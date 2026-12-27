// Local edition only. See https://developers.openai.com/siwc/token-sharing-open-source
// Node 20+. Never load or exchange keys, cookies or credentials from other apps.
import { assetRoutes } from './workshop-assets.mjs';
import { createServer } from 'node:http';
import { createHash, randomBytes, randomUUID, createPublicKey, verify } from 'node:crypto';
import { readFileSync, mkdirSync, renameSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { homedir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';

const auth = 'https://auth.openai.com',
  api = 'https://api.openai.com/v1';
const tokenURL = auth + '/api/accounts/oauth/token',
  scope = 'chatgpt.tokens.use.direct';
const random = () => randomBytes(32).toString('base64url');
const fail = (msg) => {
  throw new PlanError(msg);
};
class PlanError extends Error {}
const signInAgain = 'Sign out and reconnect your ChatGPT account.';
const stalled = 'The launcher lost contact with OpenAI. Try again later.';
const idleMs = 4 * 60 * 1000;
const maxChatMs = 30 * 60 * 1000;
const interrupted =
  'ChatGPT stopped sending data before completing the reply. No changes were made. Try a smaller step.';
const timeout = () => AbortSignal.timeout(20000);
const request = (url, opts = {}) =>
  fetch(url, { signal: timeout(), ...opts, redirect: 'error', cache: 'no-store' });
const form = (url, fields) => request(url, { method: 'POST', body: new URLSearchParams(fields) });
const digest = (str) => createHash('sha256').update(str).digest('base64url');
const allowedEfforts = ['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'];

function registry(file) {
  // Only a host ID and registration metadata survive shutdown. Never store OAuth tokens.
  const data = existsSync(file)
    ? JSON.parse(readFileSync(file, 'utf8'))
    : { host: 'urn:uuid:' + randomUUID(), profiles: [] };
  function save() {
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
    const temp = file + '.' + random();
    writeFileSync(temp, JSON.stringify(data), { flag: 'wx', mode: 0o600 });
    renameSync(temp, file);
  }
  if (!existsSync(file)) save();
  return { data, save };
}

async function identity(jwt, client, nonce) {
  const parts = jwt.split('.');
  if (parts.length !== 3) throw Error();
  const decode = (part) => JSON.parse(Buffer.from(part, 'base64url').toString());
  const header = decode(parts[0]);
  if (header.alg !== 'RS256' || typeof header.kid !== 'string') throw Error();
  const keys = await request(auth + '/.well-known/jwks.json');
  if (!keys.ok) throw Error();
  const jwk = (await keys.json()).keys.find(
    (k) =>
      k.kid === header.kid && k.kty === 'RSA' && (!k.use || k.use === 'sig') && (!k.alg || k.alg === 'RS256'),
  );
  if (
    !jwk ||
    !verify(
      'RSA-SHA256',
      Buffer.from(parts[0] + '.' + parts[1]),
      createPublicKey({ key: jwk, format: 'jwk' }),
      Buffer.from(parts[2], 'base64url'),
    )
  )
    throw Error();
  const c = decode(parts[1]),
    now = Date.now() / 1000;
  if (
    c.iss !== auth ||
    c.nonce !== nonce ||
    !Number.isFinite(c.exp) ||
    c.exp <= now ||
    !Number.isFinite(c.iat) ||
    c.iat > now + 60 ||
    (c.nbf !== undefined && c.nbf > now + 60) ||
    typeof c.sub !== 'string' ||
    !c.sub ||
    !(
      c.aud === client ||
      (Array.isArray(c.aud) && c.aud.includes(client) && (c.aud.length === 1 || c.azp === client))
    ) ||
    (c.azp !== undefined && c.azp !== client)
  )
    throw Error();
  return c;
}
function grant(tokens, prior) {
  if (
    !tokens.access_token ||
    !Number.isFinite(Number(tokens.expires_in)) ||
    tokens.expires_in <= 0 ||
    (tokens.token_type && tokens.token_type.toLowerCase() !== 'bearer')
  )
    fail(signInAgain);
  if (
    (!prior || tokens.scope !== undefined) &&
    !String(tokens.scope || '')
      .split(/\s+/)
      .includes(scope)
  )
    fail('Plan access was not granted. Reconnect and allow Workshop to use your ChatGPT plan.');
  return {
    access: tokens.access_token,
    renew: tokens.refresh_token || prior?.renew,
    expires: Date.now() + tokens.expires_in * 1000,
  };
}
async function renew(session) {
  if (session.expires > Date.now() + 60000) return;
  if (!session.renew) fail(signInAgain);
  if (!session.refreshing) {
    session.refreshing = (async () => {
      const res = await form(tokenURL, {
        grant_type: 'refresh_token',
        client_id: session.profile.id,
        refresh_token: session.renew,
        resource: api,
      });
      if (!res.ok) fail(res.status >= 500 ? stalled : signInAgain);
      Object.assign(session, grant(await res.json(), session));
    })().finally(() => (session.refreshing = null));
  }
  await session.refreshing;
}
async function revoke(s) {
  if (!s) return true;
  try {
    await s.refreshing?.catch(() => {});
    if (!s.renew) return true;
    for (let i = 0; i < 2; i++) {
      if (i) await new Promise((resolve) => setTimeout(resolve, 700));
      try {
        const r = await form(auth + '/api/accounts/oauth/revoke', {
          client_id: s.profile.id,
          token_type_hint: 'refresh_token',
          token: s.renew,
        });
        if (r.status === 200) return true;
        if (r.status < 500) return false;
      } catch {}
    }
  } finally {
    s.access = s.renew = '';
  }
  return false;
}
async function openAI(session, path, body, signal) {
  await renew(session);
  if (signal.aborted) throw Error();
  const res = await request(api + path, {
    signal,
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: 'Bearer ' + session.access,
      ...(body && { 'Content-Type': 'application/json', Accept: 'text/event-stream' }),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const hints = {
      400: 'Check the model, effort and context size.',
      401: signInAgain,
      403: 'Check ChatGPT plan access and workspace permissions.',
      404: 'This model is no longer available. Sign out and reconnect.',
      429: 'ChatGPT usage or speed limit reached. Check Manage usage in settings or try again later.',
    };
    fail(hints[res.status] || 'ChatGPT is unavailable. Please try again later.');
  }
  return res;
}
async function models(s) {
  const res = await openAI(s, '/models', null, timeout());
  const rows = (await res.json()).models;
  const result = (rows || [])
    .filter((m) => m.visibility === 'list' && typeof m.slug === 'string' && /^[\w.:-]{1,90}$/.test(m.slug))
    .map((m) => ({
      id: m.slug,
      name: typeof m.display_name === 'string' ? m.display_name.slice(0, 100) : m.slug,
      levels: (m.supported_reasoning_levels || [])
        .map((x) => x.effort || x)
        .filter((x) => allowedEfforts.includes(x)),
    }));
  if (!result.length) fail('No models were listed for this ChatGPT plan. Check your account and reconnect.');
  return result;
}
// Only preview the leading human-readable field. Never send the ops payload
// until a completed response has been received.
function previewSummary(text) {
  const prefix = /^\s*\{\s*"summary"\s*:\s*"/.exec(text);
  if (!prefix) return '';
  const start = prefix[0].length;
  let end = start;
  while (end < text.length && end - start < 2048 && text[end] !== '"') {
    const step = text[end] !== '\\' ? 1 : text[end + 1] === 'u' ? 6 : 2;
    if (end + step > text.length) break;
    end += step;
  }
  try {
    return JSON.parse('"' + text.slice(start, end) + '"');
  } catch {
    return '';
  }
}

async function complete(res, progress) {
  // Never expose partial edits. Require the terminal Responses event.
  let buffer = '',
    size = 0,
    delta = '',
    phase = 'working',
    lastEvent = 0,
    lastPreview = '';
  const notes = new Map();
  const textOf = (item) =>
    (item.content || [])
      .filter((p) => p.type === 'output_text')
      .map((p) => p.text)
      .join('');
  function update(next, details) {
    phase = next;
    lastEvent = Date.now();
    progress(phase, lastEvent, delta.length, details);
  }
  function note(index, text) {
    if (notes.size >= 8 && !notes.has(index)) return;
    const value = text.slice(0, 1000);
    if (notes.get(index) === value) return;
    notes.set(index, value);
    if (value.trim() && !/^\s*[\[{]/.test(value)) update('updating', { note: value, index });
  }
  const decoder = new TextDecoder();
  function event(line) {
    if (!line.startsWith('data:')) return;
    const raw = line.slice(5).trim();
    if (!raw) return;
    if (raw === '[DONE]') fail(interrupted);
    let e;
    try {
      e = JSON.parse(raw);
    } catch {
      fail('ChatGPT returned a damaged reply. Please try again.');
    }
    if (!e) return;
    const index = Number.isInteger(e.output_index) ? e.output_index : 0;
    if (e.type === 'response.created' || e.type === 'response.in_progress') update('accepted');
    if (e.type === 'response.queued') update('queued');
    if (e.type === 'response.output_item.added') {
      if (e.item?.type === 'reasoning') update('reasoning');
      if (e.item?.type === 'message' && e.item.phase === 'commentary') note(index, '');
    }
    if (
      e.type === 'response.output_item.done' &&
      e.item?.type === 'message' &&
      e.item.phase === 'commentary'
    ) {
      note(index, textOf(e.item) || notes.get(index) || '');
      update('accepted');
    }
    if (e.type === 'response.output_text.delta' && typeof e.delta === 'string') {
      if (notes.has(index)) {
        note(index, notes.get(index) + e.delta);
        return;
      }
      delta += e.delta;
      if (delta.length > 200000) fail('Reply too long. Ask for one smaller step.');
      const preview = previewSummary(delta.slice(0, 2200));
      const changed = preview && preview !== lastPreview;
      if (changed) lastPreview = preview;
      update('writing', changed ? { preview } : undefined);
    }
    if (e?.type === 'response.incomplete') {
      if (e.response?.incomplete_details?.reason === 'max_output_tokens')
        fail('ChatGPT reached its reply limit. Ask for one smaller step.');
      fail('ChatGPT could not finish the reply. Try a smaller request.');
    }
    if (['error', 'response.failed'].includes(e?.type))
      fail('ChatGPT reported a failed request. Try again later or simplify the request.');
    if (e.type === 'response.completed') {
      if (e.response?.status !== 'completed') fail(interrupted);
      const messages = (e.response.output || []).filter((o) => o.type === 'message');
      const parts = messages.filter((o) => o.phase !== 'commentary').flatMap((o) => o.content || []);
      if (parts.some((p) => p.type === 'refusal')) fail('ChatGPT declined this request.');
      const result =
        parts
          .filter((p) => p.type === 'output_text')
          .map((p) => p.text)
          .join('') || (messages.length ? '' : delta);
      if (!result || result.length > 200000) fail('No usable response. Try a smaller request.');
      return result;
    }
  }
  progress(phase, lastEvent, 0);
  for await (const chunk of res.body) {
    size += chunk.length;
    if (size > 8000000) fail('Response too large. Ask for a smaller change.');
    buffer += decoder.decode(chunk, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop();
    for (const line of lines) {
      const result = event(line);
      if (result) return result;
    }
    // Keep-alives reset the idle timeout but never advance the last model update.
    progress(phase, lastEvent, delta.length);
  }
  return event(buffer + decoder.decode()) || fail(interrupted);
}
async function chat(s, { model, effort, instructions, input }, signal, progress) {
  const choice = s.models.find((m) => m.id === model);
  if (
    !choice ||
    typeof instructions !== 'string' ||
    !Array.isArray(input) ||
    input.length < 1 ||
    input.length > 13 ||
    !input.every((m) => ['assistant', 'user'].includes(m.role) && typeof m.content === 'string') ||
    input.at(-1).role !== 'user' ||
    (effort && !(choice.levels.length ? choice.levels : allowedEfforts).includes(effort))
  )
    fail('Check the selected model and message.');
  const response = await openAI(
    s,
    '/responses',
    {
      model,
      store: false,
      stream: true,
      instructions:
        instructions +
        '\nFor a complex task or when asked to respond first, send a brief user-facing commentary message first if supported. Say what you plan to check or build in plain language. For long tasks, give short factual progress notes in separate commentary messages. Never include internal reasoning, JSON or partial edits in commentary. The final answer alone must be exactly one JSON object with summary first, then ops, and optional tests. No Markdown. If separate commentary is unavailable, start directly with the JSON summary.',
      input: input.map(({ role, content }) => ({ role, content })),
      ...(effort && { reasoning: { effort } }),
    },
    signal,
  );
  return complete(response, progress);
}

export function createPlanServer(file, launch) {
  const { data, save } = registry(file);
  let active = null,
    pending = null,
    issue = '',
    running = null,
    signingOut = false;
  function start(index, uri) {
    if (active || signingOut || pending?.exchanging) fail('Finish the current connection first.');
    const profile = Number.isInteger(index) ? data.profiles[index] : null;
    issue = '';
    const a = (pending = {
      uri,
      profile,
      state: random(),
      nonce: random(),
      verifier: random(),
      until: Date.now() + 300000,
    });
    const q = new URLSearchParams({
      client_id: profile?.id || 'dynamic_agent_client',
      ...(!profile && { agent_name_hint: 'Redliner Studio' }),
      ext_agent_host_id: data.host,
      ...(profile?.needsConsent && { prompt: 'consent' }),
      response_type: 'code',
      redirect_uri: uri,
      scope: 'openid profile email offline_access resource.invoke ' + scope,
      resource: api,
      state: a.state,
      nonce: a.nonce,
      code_challenge_method: 'S256',
      code_challenge: digest(a.verifier),
    });
    return auth + '/api/accounts/authorize?' + q;
  }
  async function callback(params) {
    const a = pending;
    if (!a || a.exchanging || a.state !== params.get('state') || Date.now() > a.until) return false;
    a.exchanging = true;
    let account;
    try {
      if (params.has('error')) fail('Sign-in was declined or cancelled. Try again when ready.');
      const id = params.get('client_id') || a.profile?.id;
      if (
        !id ||
        !/^[-\w.]{5,200}$/.test(id) ||
        id === 'dynamic_agent_client' ||
        (a.profile && id !== a.profile.id) ||
        (params.has('iss') && params.get('iss') !== auth) ||
        !params.get('code')
      )
        throw Error();
      const res = await form(tokenURL, {
        grant_type: 'authorization_code',
        client_id: id,
        code: params.get('code'),
        code_verifier: a.verifier,
        redirect_uri: a.uri,
        resource: api,
      });
      if (!res.ok) fail('OpenAI could not complete sign-in. Please try again.');
      const tokens = await res.json();
      const claims = await identity(tokens.id_token, id, a.nonce);
      const previous = data.profiles.find((x) => x.id === id);
      if (previous && previous.subject !== digest(claims.sub)) throw Error();
      const profile = previous || {
        id,
        subject: digest(claims.sub),
        label: 'Account ' + (data.profiles.length + 1),
      };
      if (!previous) data.profiles.push(profile);
      profile.needsConsent = !String(tokens.scope || '')
        .split(/\s+/)
        .includes(scope);
      save();
      account = {
        sessionId: random(),
        profile,
        ...grant(tokens),
        email: typeof claims.email === 'string' ? claims.email.slice(0, 180) : '',
      };
      account.models = await models(account);
      if (pending !== a || a.until < Date.now()) throw Error();
      active = account;
      issue = '';
      return true;
    } catch (err) {
      if (pending === a)
        issue =
          err instanceof PlanError
            ? err.message
            : 'Sign-in could not be verified. Check your clock and internet connection, then retry.';
      if (account) void revoke(account);
      return false;
    } finally {
      if (pending === a) pending = null;
    }
  }
  function info() {
    if (pending && pending.until < Date.now()) {
      pending = null;
      issue = 'Sign-in timed out. Try again.';
    }
    return {
      liveUpdates: true,
      pending: !!pending,
      issue,
      profiles: data.profiles.map((x) => x.label),
      ...(active && {
        sessionId: active.sessionId,
        account: [active.profile.label, active.email].filter(Boolean).join(' · '),
        models: active.models,
        welcome: !active.profile.welcomed,
      }),
    };
  }
  async function logout() {
    const old = active;
    active = null;
    pending = null;
    running?.ctl.abort();
    signingOut = true;
    issue = '';
    try {
      if (!(await revoke(old)))
        issue = 'Signed out here. Revocation was not confirmed. Disconnect Workshop in ChatGPT settings.';
    } finally {
      signingOut = false;
    }
  }
  const preview = assetRoutes();
  const server = createServer(async (req, res) => {
    const local = '127.0.0.1:' + server.address().port,
      origin = 'http://' + local;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    const send = (status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    try {
      if (req.headers.host !== local) return send(403, {});
      if (req.url === '/assets/thumbs') return preview(req, res, local);
      if (req.method === 'GET') {
        if (req.url === '/') {
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(readFileSync(new URL('./offline/index.html', import.meta.url)));
          return;
        }
        if (req.url.startsWith('/auth/callback?')) {
          const ok = await callback(new URL(req.url, origin).searchParams);
          res.writeHead(303, { Location: ok ? '/connected' : '/return' });
          res.end();
          return;
        }
        if (['/connected', '/return'].includes(req.url)) {
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(
            '<!doctype html><meta charset="utf-8"><title>Workshop</title><p style="font:18px system-ui;margin:12vh auto;width:min(460px,90%)">Return to the Workshop tab to continue. You can close this tab.</p><script>window.close()</script>',
          );
          return;
        }
        return send(404, {});
      }
      if (
        req.method !== 'POST' ||
        req.headers.origin !== origin ||
        req.headers['x-workshop-session'] !== launch ||
        req.headers['content-type'] !== 'application/json'
      )
        return send(403, {});
      let size = 0,
        chunks = [];
      for await (const c of req) {
        size += c.length;
        if (size > 320000) return send(413, { error: 'Choose less project context.' });
        chunks.push(c);
      }
      const body = JSON.parse(Buffer.concat(chunks).toString());
      switch (req.url) {
        case '/plan/start':
          return send(200, { url: start(body.index, origin + '/auth/callback') });
        case '/plan/status':
          return send(200, info());
        case '/plan/cancel':
          pending = null;
          issue = '';
          return send(200, info());
        case '/plan/signout':
          await logout();
          return send(200, info());
        case '/plan/welcome':
          if (active) {
            active.profile.welcomed = true;
            save();
          }
          return send(200, {});
        case '/plan/stop':
          if (!active || body.sessionId !== active.sessionId) return send(401, {});
          if (running && typeof body.requestId === 'string' && running.id === body.requestId)
            running.ctl.abort();
          return send(200, {});
        case '/plan/chat': {
          if (!active || body.sessionId !== active.sessionId)
            return send(401, {
              error: 'Your session changed. Reload this tab and check the active account.',
            });
          if (running && !running.ctl.signal.aborted)
            return send(409, { error: 'Wait for the other response to finish.' });
          const ctl = new AbortController();
          running = { ctl, id: body.requestId };
          const stream = req.headers.accept === 'application/x-ndjson';
          let state = { phase: 'waiting', lastEvent: 0, chars: 0 };
          let reported = 0,
            pendingUpdate;
          const heartbeat = (details) => {
            if (stream && !res.destroyed && !ctl.signal.aborted) {
              reported = Date.now();
              res.write(JSON.stringify({ ...state, ...details }) + '\n');
            }
          };
          // Coalesce partial text. Always flush the last update before switching items.
          const flush = () => {
            clearTimeout(pendingUpdate);
            pendingUpdate = null;
            if (pendingText) heartbeat(pendingText);
            pendingText = null;
          };
          let pendingText = null;
          const finish = (status, data) => {
            if (res.destroyed) return;
            if (stream) return res.end(JSON.stringify(data) + '\n');
            return send(status, data);
          };
          res.once('close', () => ctl.abort());
          const idle = setTimeout(
            () =>
              ctl.abort(
                new PlanError(
                  'No data from ChatGPT for 4 minutes. Try a smaller step or a lower reasoning effort.',
                ),
              ),
            idleMs,
          );
          const limit = setTimeout(
            () =>
              ctl.abort(
                new PlanError('Workshop reached its 30-minute limit. Split the request into smaller steps.'),
              ),
            maxChatMs,
          );
          // Only incoming data resets the idle timer, never our own heartbeats.
          const pulse = stream ? setInterval(heartbeat, 10000) : null;
          try {
            if (stream) {
              res.writeHead(200, { 'Content-Type': 'application/x-ndjson' });
              heartbeat();
            }
            const result = await chat(active, body, ctl.signal, (phase, lastEvent, chars, details) => {
              idle.refresh();
              if (!stream) return;
              const changed = phase !== state.phase;
              if (changed || (details && pendingText && details.index !== pendingText.index)) flush();
              state = { phase, lastEvent, chars };
              if (details) pendingText = details;
              if (changed || Date.now() - reported >= 180) {
                if (pendingText) flush();
                else heartbeat();
              } else if (details && !pendingUpdate) pendingUpdate = setTimeout(flush, 180);
            });
            ctl.signal.throwIfAborted();
            flush();
            return finish(200, { result });
          } catch (err) {
            const reason = ctl.signal.aborted ? ctl.signal.reason : err;
            const error =
              reason instanceof PlanError
                ? reason.message
                : ctl.signal.aborted
                  ? 'Request stopped.'
                  : stalled;
            return finish(ctl.signal.aborted ? 408 : 400, { error });
          } finally {
            if (running?.ctl === ctl) running = null;
            clearTimeout(idle);
            clearTimeout(limit);
            clearInterval(pulse);
            clearTimeout(pendingUpdate);
          }
        }
        default:
          return send(404, {});
      }
    } catch (err) {
      send(400, { error: err instanceof PlanError ? err.message : stalled });
    }
  });
  server.requestTimeout = 20000;
  server.logout = logout;
  return server;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const launch = random();
  const file = join(
    process.env.LOCALAPPDATA || join(homedir(), '.local', 'share'),
    'RedlinerStudio',
    'registrations.json',
  );
  const server = createPlanServer(file, launch);
  server.on('error', () => {
    console.error('Close the previous Workshop launcher and try again.');
    process.exitCode = 1;
  });
  server.listen(48774, '127.0.0.1', () => {
    const url = 'http://127.0.0.1:48774/#workshop=' + launch;
    console.log('Keep this window open. Press Ctrl+C to stop Workshop.');
    if (process.platform === 'win32') {
      const child = spawn('explorer.exe', [url], { windowsHide: true, stdio: 'ignore' });
      child.once('error', () => console.log('Could not open your browser automatically.'));
      console.log('If the editor did not open, use this private link. Do not share it.\n' + url);
    } else console.log('Open this private local link in your browser:', url);
  });
  process.once('SIGINT', async () => {
    server.close();
    await server.logout();
    process.exit(0);
  });
}
