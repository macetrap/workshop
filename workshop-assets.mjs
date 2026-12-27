// Optional loopback-only asset service for Redliner Studio. Node.js 20+.
// Public thumbnail requests work without sign-in. Full FileMesh delivery is
// confined to the standalone asset launcher and a deliberate request per ID.
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { stdin, stdout } from 'node:process';

const valid = (id) => typeof id === 'string' && /^[1-9]\d{0,18}$/.test(id);
const maxBytes = 12 * 1024 * 1024;
async function limited(stream, max) {
  let total = 0;
  const chunks = [];
  for await (const chunk of stream) {
    if ((total += chunk.length) > max) throw Error('oversize');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
async function json(response) {
  return JSON.parse((await limited(response.body, 160000)).toString());
}
const options = () => ({ signal: AbortSignal.timeout(12500), redirect: 'error' });
export function assetRoutes({ key, session } = {}) {
  let active = 0;
  return async function serve(req, res, local) {
    const reply = (code, body = {}) => {
      if (!res.destroyed) {
        res.writeHead(code, {
          'Content-Type': Buffer.isBuffer(body) ? 'application/octet-stream' : 'application/json',
        });
        res.end(Buffer.isBuffer(body) ? body : JSON.stringify(body));
      }
    };
    if (
      req.headers.host !== local ||
      req.headers.origin !== 'http://' + local ||
      req.method !== 'POST' ||
      req.headers['content-type'] !== 'application/json'
    )
      return reply(403);
    if (active >= 4) return reply(429);
    active++;
    try {
      let payload;
      try {
        payload = JSON.parse((await limited(req, 1600)).toString());
      } catch {
        return reply(400);
      }
      if (req.url === '/assets/thumbs') {
        const { ids, size } = payload || {};
        if (
          !Array.isArray(ids) ||
          !ids.length ||
          ids.length > 25 ||
          !ids.every(valid) ||
          !['420x420', '700x700'].includes(size)
        )
          return reply(400);
        const result = await fetch(
          'https://thumbnails.roblox.com/v1/assets?assetIds=' +
            ids.join(',') +
            '&size=' +
            size +
            '&format=Png&isCircular=false',
          options(),
        );
        if (!result.ok) return reply(result.status === 429 ? 429 : 502);
        const { data } = await json(result);
        if (!Array.isArray(data)) return reply(502);
        return reply(200, {
          data: data
            .filter((x) => ids.includes(String(x.targetId)))
            .map(({ targetId, state, imageUrl }) => ({ targetId, state, imageUrl })),
        });
      }
      if (req.url !== '/assets/mesh') return reply(404);
      if (!key || !session || req.headers['x-asset-session'] !== session) return reply(401);
      if (!valid(payload?.id)) return reply(400);
      // Only the official asset delivery endpoint receives the key. Do not
      // forward any browser headers, redirects, signed URLs, or error bodies.
      const asset = await fetch('https://apis.roblox.com/asset-delivery-api/v1/assetId/' + payload.id, {
        ...options(),
        headers: { 'x-api-key': key },
      });
      if (!asset.ok) return reply([401, 403, 404, 429].includes(asset.status) ? asset.status : 502);
      const { location } = await json(asset);
      if (typeof location !== 'string') return reply(404);
      const link = new URL(location);
      if (
        link.protocol !== 'https:' ||
        link.port ||
        link.username ||
        link.password ||
        !/^(?:[a-z0-9-]+\.)*rbxcdn\.com$/i.test(link.hostname)
      )
        return reply(502);
      const response = await fetch(link, options());
      if (!response.ok || Number(response.headers.get('content-length')) > maxBytes) return reply(502);
      const data = await limited(response.body, maxBytes);
      if (!/^version [1-7]\.0[01]\r?\n/.test(data.subarray(0, 16).toString('latin1'))) return reply(415);
      return reply(200, data);
    } catch {
      return reply(502);
    } finally {
      active--;
    }
  };
}
export function assetServer(key = '', session = '') {
  const route = assetRoutes({ key, session });
  const server = createServer((req, res) => {
    const local = '127.0.0.1:' + server.address().port;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    if (req.headers.host !== local) {
      res.writeHead(403);
      res.end();
      return;
    }
    if (req.method === 'GET' && req.url === '/') {
      try {
        const html = readFileSync(new URL('./offline/index.html', import.meta.url));
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
      } catch {
        res.writeHead(500);
        res.end('Extract all the files in the launcher ZIP first.');
      }
      return;
    }
    return route(req, res, local);
  });
  server.requestTimeout = 20000;
  return server;
}

async function readKey() {
  if (!stdin.isTTY) throw Error('Use an interactive terminal for 3D authorization.');
  stdout.write('Paste your Roblox Open Cloud key for mesh previews (hidden). Press Enter to skip.\n');
  return new Promise((resolve) => {
    let value = '';
    stdin.setRawMode(true);
    stdin.setEncoding('utf8');
    stdin.resume();
    function read(chunk) {
      for (const char of chunk) {
        if (char === '\x03') process.exit(0);
        if (char === '\r' || char === '\n') {
          stdin.off('data', read);
          stdin.setRawMode(false);
          stdin.pause();
          resolve(value.trim());
          return;
        }
        if (char === '\b' || char === '\x7f') value = value.slice(0, -1);
        else if (char >= ' ') value += char;
      }
    }
    stdin.on('data', read);
  });
}
async function start() {
  const key = process.argv.includes('--key') ? await readKey() : '';
  const session = key ? randomBytes(27).toString('base64url') : '';
  const server = assetServer(key, session);
  server.on('error', () => {
    console.error('Close any previous asset launcher and try again.');
    process.exitCode = 1;
  });
  server.listen(48775, '127.0.0.1', () => {
    const url = 'http://127.0.0.1:48775/' + (session ? '#assets=' + session : '');
    console.log('Redliner Studio · Roblox previews' + (key ? ' · 3D by ID enabled' : ''));
    console.log('Keep this window open. Press Ctrl+C to stop. Do not share the local link.');
    if (process.platform === 'win32') {
      const child = spawn('explorer.exe', [url], { windowsHide: true, stdio: 'ignore' });
      child.once('error', () => console.log('Open privately in your browser: ' + url));
    } else console.log('Open privately in your browser: ' + url);
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  start().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
