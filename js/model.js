'use strict';
// The editor operates on the decoded map. UI state is kept outside it.
const $ = (sel, root = document) => root.querySelector(sel),
  $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const clone = (v) => structuredClone(v),
  clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const upper = (s) =>
    String(s ?? '')
      .replaceAll('_', ' ')
      .toUpperCase(),
  same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const color = (v, def = '555962') => (/^[0-9a-f]{6}$/i.test(v) ? v : def);
const icon = (k) => '<i data-icon="' + k + '"></i>';
const cats = {
  ev: ['EVENTS', '#ffd500'],
  fl: ['FLOW', '#0e8974'],
  bk: ['BLOCKS', '#316cd3'],
  pl: ['PLAYERS', '#c33558'],
  dt: ['DATA', '#7945c9'],
  ui: ['UI', '#b45009'],
  sn: ['SOUND', '#137093'],
  gm: ['GAME', '#bd1e30'],
  st: ['STORY', '#455969'],
  sv: ['SAVED DATA', '#16703e'],
};
const cat = (t) => cats[t.split('.')[0]] || ['CUSTOM', '#626876'];
const isEvent = (t) => t.startsWith('ev.'),
  binding = (t) => ['bk.bind', 'ui.bind'].includes(t);
const spec = (t) => (Object.hasOwn(LIB, t) ? LIB[t] : { title: t, label: t, layout: '', c: {}, doc: {} });
function ports(t) {
  if (['fl.if', 'fl.ifkey', 'fl.ifvar', 'fl.ifteam', 'fl.ifrole', 'fl.chance', 'st.input'].includes(t))
    return ['yes', 'no'];
  if (['fl.repeat', 'fl.for', 'fl.eachblock', 'fl.each'].includes(t)) return ['loop', 'done'];
  if (t === 'fl.forever') return ['loop'];
  if (t === 'fl.ray') return ['hit', 'miss'];
  if (t === 'fl.pick') return ['found', 'none'];
  if (t === 'st.ask') return ['a', 'b', 'c'];
  return binding(t) || t === 'fl.return' ? [] : ['then'];
}
const objName = (r) => r?.n || r?.name || (r ? upper(r.t || 'group') + ' ' + r.id : 'PICK');
const ownerName = (o, m = map) =>
  !o || o.k === 'world'
    ? 'WORLD'
    : objName((o.k === 'group' ? m.groups : m.rows)?.find((r) => r.id === o.id)) || upper(o.k);
const nextId = (arr, step = 16) =>
  step * (1 + Math.floor(arr.reduce((a, b) => Math.max(a, Number(b.id) || 0), 0) / step));
function node(t, id, x, y, fields) {
  const c = clone(spec(t).c);
  return { t, id, x, y, c: fields ? Object.assign(Array.isArray(c) ? {} : c, fields) : c };
}
function starter() {
  const m = clone(BASE),
    g = m.logic[0];
  m.name = 'PULSE GATE';
  m.rows.push({ id: 3, t: 'part', n: 'Gate', p: [0, 405, -12], s: [24, 8, 2], m: 'Neon', c: '32d9db' });
  for (const s of [-1, 1]) {
    for (const z of [32, 10, -12, -34]) {
      m.rows.push(
        { id: m.rows.length + 1, t: 'part', p: [14 * s, 407, z], s: [3, 12, 5], c: '212536' },
        { id: m.rows.length + 2, t: 'part', p: [14 * s, 413, z], s: [3, 0.5, 5], m: 'Neon', c: 'ffd500' },
      );
    }
    m.rows.push({
      id: m.rows.length + 1,
      t: 'part',
      p: [10 * s, 401.04, 0],
      s: [0.35, 0.08, 94],
      m: 'Neon',
      c: '32d9db',
    });
  }
  const target = { k: 'block', id: 3 };
  function add(t, x, y, c) {
    const n = node(t, nextId(g.nodes), x, y, c);
    g.nodes.push(n);
    return n.id;
  }
  function link(a, b, p = 'then') {
    g.wires.push({ a, b, p });
    return b;
  }
  const start = add('ev.start', 0, 0),
    wait = link(start, add('fl.wait', 290, 20, { seconds: 0.5 }));
  link(wait, add('pl.say', 660, 0, { text: 'Press E to charge', style: 2 }));
  let k = add('ev.key', 0, 120),
    cool = link(k, add('fl.cooldown', 290, 120, { seconds: 0.5 }));
  link(cool, add('dt.add', 660, 120));
  let change = add('ev.var', 0, 250),
    test = link(change, add('fl.ifvar', 290, 220, { name: 'score', op: '>=', value: 3 }));
  const once = link(test, add('fl.once', 575, 220), 'yes');
  link(once, add('dt.send', 830, 220, { name: 'open' }));
  link(test, add('pl.say', 660, 325, { text: 'Charge {score} / 3', style: 2 }), 'no');
  let gate = add('ev.message', 0, 450, { name: 'open' }),
    move = link(gate, add('bk.move', 290, 430, { target }));
  link(move, add('pl.say', 660, 450, { text: 'Gate open!', style: 1 }));
  return m;
}
// An example link never replaces the user's normal recovery draft.
const exampleName = new URLSearchParams(location.search).get('example');
// Keep prior example drafts accessible at their original URL.
const keyEdition3 = exampleName === 'digits-keys-3' || document.documentElement.hasAttribute('data-digit-keys');
const keyEdition2 = exampleName === 'digits-keys-2';
const keyExample =
  exampleName === 'digits-keys' || keyEdition2 || keyEdition3;
const digitExample =
  keyExample || exampleName === 'digits' || document.documentElement.hasAttribute('data-digit-example');
const STORE = keyEdition3 ? 'rl-studio-digit-keys-v3'
  : keyEdition2 ? 'rl-studio-digit-keys-v2'
  : keyExample ? 'rl-studio-digit-keys-v1' : digitExample ? 'rl-studio-digit-example-v1' : 'rl-studio-v1';
let map,
  gi = 0,
  tab = 'logic',
  selected = new Set(),
  view = { x: 0, y: 0, z: 1 },
  undo = [],
  redo = [],
  sim = null;
let dirty = false,
  original = '',
  sourceJSON = '',
  saveTimer,
  toastTimer,
  activeObject = null,
  screenIndex = 0,
  elementId = null;
const graph = () => map.logic[gi],
  getNode = (id) => graph().nodes.find((n) => n.id === id);
function toast(msg, ms = 3100) {
  const e = $('#toast');
  e.textContent = msg;
  e.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (e.hidden = true), ms);
}
let projectRevision = 0;
function remember() {
  projectRevision++;
  dirty = true;
  const snapshot = JSON.stringify({ map, gi, activeObject });
  if (undo.at(-1) !== snapshot) undo.push(snapshot);
  if (undo.length > 60) undo.shift();
  while (undo.length > 2 && undo.reduce((v, s) => v + s.length, 0) > 24000000) undo.shift();
  redo = [];
  changed();
}
function changed() {
  $('#saved').textContent = 'SAVING';
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 300);
  $('#undo').disabled = !undo.length;
  $('#redo').disabled = !redo.length;
  if ($('.buildHistory')) {
    $('.buildHistory').firstChild.disabled = !undo.length;
    $('.buildHistory').lastChild.disabled = !redo.length;
  }
}
function saveNow() {
  clearTimeout(saveTimer);
  StudioAssets.sync();
  return projects.save();
}
function travel(back) {
  if (tab === 'build') cancelBuild();
  const from = back ? undo : redo,
    to = back ? redo : undo;
  if (!from.length) return;
  projectRevision++;
  if (sim) stopRun();
  closeAll();
  to.push(JSON.stringify({ map, gi, activeObject }));
  const snap = JSON.parse(from.pop()),
    different = gi !== snap.gi;
  map = snap.map;
  gi = snap.gi;
  selected.clear();
  activeObject = elementId = null;
  screenIndex = 0;
  if (tab === 'build') {
    activeObject = map.rows.some((r) => r.id === snap.activeObject) ? snap.activeObject : null;
    sceneReady = false;
  } else resetStage();
  renderAll(different);
  changed();
}
function modify(fn, redraw = true) {
  if (sim) stopRun();
  remember();
  fn();
  if (redraw) renderGraph();
}
function switchGraph(index, fit = true) {
  if (tab === 'build') cancelBuild();
  if (sim) stopRun();
  closeAll();
  gi = index;
  selected.clear();
  tab = 'logic';
  if (target3) sceneReady = false;
  renderAll(fit);
  changed();
}
function openGraph(o) {
  let i = map.logic.findIndex((g) => g.owner?.k === o.k && g.owner?.id === o.id);
  if (i < 0) {
    remember();
    i = map.logic.push({ id: nextId(map.logic), owner: o, nodes: [], wires: [], frames: [], notes: [] }) - 1;
  }
  switchGraph(i);
}
function install(m, code = '', label = '', saved = null, previews) {
  clearTimeout(saveTimer);
  projects.detach();
  projectRevision++;
  assistant.reset();
  build.focusGraph = null;
  if (sim) stopRun();
  if (tab === 'build') cancelBuild();
  closeAll();
  map = m;
  gi = map.logic.findIndex((g) => g.nodes.length > 0);
  if (gi < 0) gi = 0;
  if (saved) {
    gi = clamp(saved.draft.gi || 0, 0, map.logic.length - 1);
    if (saved.draft.view) view = saved.draft.view;
  }
  dirty = !!saved?.draft.dirty;
  original = code;
  sourceJSON = code ? JSON.stringify(m) : '';
  undo = [];
  redo = [];
  selected.clear();
  tab = 'logic';
  activeObject = elementId = null;
  screenIndex = 0;
  resetStage();
  StudioAssets.begin(previews);
  renderAll(!saved?.draft.view || view.fit);
  if (saved) projects.bind(saved.entry, saved.data);
  else saveNow();
  if (label)
    toast(label + (StudioAssets.count() ? ' · ' + StudioAssets.count() + ' Roblox IDs in Assets' : ''));
}
// Reject dangerous sizes before handing an untrusted frame to the WASM allocator.
const MAX = 32 * 1024 * 1024;
function frameInfo(b) {
  if (b.length < 6 || b[0] !== 40 || b[1] !== 181 || b[2] !== 47 || b[3] !== 253)
    throw Error('The code does not contain a Zstandard frame.');
  const flags = b[4],
    single = !!(flags & 32),
    n = [single ? 1 : 0, 2, 4, 8][flags >> 6],
    at = 5 + Number(!single) + [0, 1, 2, 4][flags & 3];
  if (at + n > b.length || flags & 8) throw Error('Invalid frame header.');
  let size = n === 2 ? 256 : 0;
  for (let i = 0; i < n; i++) size += b[at + i] * 256 ** i;
  if (size > MAX) throw Error('Decoded project exceeds 32 MB.');
  return { size, checksum: !!(flags & 4) };
}
function validate(m) {
  if (m?.v === 4 && m.logic == null && Array.isArray(m.rows)) m.logic = [];
  if (!m || !Array.isArray(m.logic) || !Array.isArray(m.rows))
    throw Error('This is not a Redliner map. Expected rows and logic arrays.');
  if (m.logic.length > 3000 || m.rows.length > 100000) throw Error('Project is too large for this editor.');
  for (const key of ['groups', 'logic_vars'])
    if (m[key] != null && !Array.isArray(m[key])) throw Error('Invalid ' + key + ' list.');
  if (!m.logic.length) {
    const g = clone(BASE.logic[0]);
    g.id = 16;
    m.logic.push(g);
  }
  if (m.hud != null) {
    const h = m.hud;
    for (const k of ['screens', 'styles', 'sounds'])
      if (h[k] != null && (!Array.isArray(h[k]) || h[k].some((x) => !x)))
        throw Error('Invalid HUD ' + k + ' list.');
    if (h.screens?.some((s) => !Array.isArray(s.els) || s.els.some((e) => !e || typeof e !== 'object')))
      throw Error('Invalid screen elements.');
  }
  for (const list of [m.groups, m.logic_vars, m.game?.teams, m.game?.roles]) {
    if (list != null && (!Array.isArray(list) || list.some((x) => !x || typeof x !== 'object')))
      throw Error('Invalid list in project.');
  }
  for (const g of m.logic) {
    if (
      !g ||
      !g.owner ||
      !Array.isArray(g.nodes) ||
      !Array.isArray(g.wires) ||
      g.nodes.length > 6000 ||
      g.wires.length > 24000
    )
      throw Error('Invalid or oversized graph.');
    const ids = new Set();
    for (const n of g.nodes) {
      if (
        !n ||
        !Number.isSafeInteger(n.id) ||
        ids.has(n.id) ||
        typeof n.t !== 'string' ||
        !Number.isFinite(n.x) ||
        !Number.isFinite(n.y) ||
        !n.c ||
        typeof n.c !== 'object'
      )
        throw Error('Malformed node or duplicate node ID.');
      ids.add(n.id);
    }
    if (
      g.wires.some(
        (w) => !w || typeof w.p !== 'string' || !Number.isSafeInteger(w.a) || !Number.isSafeInteger(w.b),
      )
    )
      throw Error('Invalid wire.');
  }
  if (
    m.rows.some(
      (r) =>
        !r ||
        typeof r.t !== 'string' ||
        !Number.isSafeInteger(r.id) ||
        [r.p, r.s, r.r].some(
          (v) => v != null && (!Array.isArray(v) || v.length !== 3 || !v.every(Number.isFinite)),
        ),
    )
  )
    throw Error('Invalid map object.');
  return m;
}
// Only the prefix is case-insensitive. The Base64 payload must remain intact.
function hasWorkshopPrefix(text) {
  return /^RLW1:/i.test(text);
}
async function decode(text) {
  text = text.trim();
  if (text.length > MAX) throw Error('File too large.');
  let code = '',
    json = text;
  if (hasWorkshopPrefix(text)) {
    const data = text.slice(5).replace(/\s/g, '');
    if (!data || !/^[\w+/]+=*$/.test(data) || data.includes('_')) throw Error('Invalid Base64 in RLW1.');
    const b = Uint8Array.from(atob(data), (c) => c.charCodeAt(0)),
      info = frameInfo(b);
    await Codec.ready;
    let bytes;
    try {
      bytes = Codec.decompress(b, { defaultHeapSize: MAX });
    } catch {
      throw Error('Cannot decompress this code. Check for missing characters.');
    }
    json = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    if (info.size && !info.checksum) code = 'RLW1:' + data;
  } else if (!text.startsWith('{')) throw Error('Paste the complete RLW1: code or open a project JSON.');
  let m = JSON.parse(json);
  validate(m);
  return { m, code };
}
function isExpr(v) {
  return !!v && typeof v === 'object' && typeof v.$studio === 'string';
}
function experimental(m) {
  const out = [];
  for (const g of m.logic)
    for (const n of g.nodes)
      for (const [k, v] of Object.entries(n.c)) if (isExpr(v)) out.push({ g, n, k, v });
  return out;
}
async function encode(m) {
  if (experimental(m).length) throw Error('Preview expressions must be converted before Redliner export.');
  const json = JSON.stringify(m);
  if (original && json === sourceJSON) return original;
  const raw = new TextEncoder().encode(json);
  if (raw.length > MAX) throw Error('Project exceeds 32 MB.');
  await Codec.ready;
  // Keep large maps on the fast path. For typical Workshop maps compare
  // a denser frame too, so editing an imported code costs less space.
  let b = Codec.compress(raw, 3);
  if (raw.length <= 1024 * 1024 && b.length > 8192) {
    try {
      const dense = Codec.compress(raw, 12);
      if (dense.length < b.length) b = dense;
    } catch {
      // Extra compression is optional. Verify the fast frame below.
    }
  }
  const info = frameInfo(b);
  if (info.size !== raw.length || info.checksum || new TextDecoder().decode(Codec.decompress(b)) !== json)
    throw Error('RLW1 verification failed.');
  let s = '';
  for (let i = 0; i < b.length; i += 16384) s += String.fromCharCode(...b.subarray(i, i + 16384));
  return 'RLW1:' + btoa(s);
}
function download(name, data) {
  const a = document.createElement('a'),
    url = URL.createObjectURL(new Blob([data], { type: 'text/plain;charset=utf-8' }));
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
function filename() {
  return (String(map.name || 'Redliner').replace(/[^a-zA-Z0-9_-]+/g, '_') || 'map').slice(0, 75);
}
// In one in-game import the last surviving node was #1500 in file order.
// Report the first at risk without dropping nodes or changing simulator checks.
const observedNodeLimit = 1500;
function nodeOverflow(m) {
  let remaining = observedNodeLimit;
  for (const [i, g] of m.logic.entries()) {
    if (g.nodes.length > remaining)
      return { i, id: g.nodes[remaining].id, text: 'First node beyond the observed 1,500-node import limit' };
    remaining -= g.nodes.length;
  }
  return null;
}
function checks(m) {
  const out = [],
    vars = new Set((m.logic_vars || []).map((v) => v.name)),
    objects = new Set(m.rows.map((r) => r.id)),
    groups = new Set((m.groups || []).map((g) => g.id));
  const events = m.logic.flatMap((g) => g.nodes.filter((n) => isEvent(n.t)));
  m.logic.forEach((g, i) => {
    const ids = new Set(g.nodes.map((n) => n.id)),
      reach = new Set(g.nodes.filter((n) => isEvent(n.t) || binding(n.t)).map((n) => n.id));
    const add = (id, text) => out.push({ i, id, text });
    const adj = new Map();
    for (const w of g.wires) {
      if (!ids.has(w.a) || !ids.has(w.b)) add(w.a, 'Missing wire endpoint');
      if (!adj.has(w.a)) adj.set(w.a, []);
      adj.get(w.a).push(w.b);
    }
    for (const id of reach) for (const b of adj.get(id) || []) reach.add(b);
    for (const n of g.nodes) {
      if (!reach.has(n.id)) add(n.id, 'No path from an event');
      if (!Object.hasOwn(LIB, n.t)) add(n.id, 'Unknown type retained');
      const limit = n.t === 'ev.every' || n.t === 'fl.cooldown' ? 0.1 : 0;
      if (
        typeof n.c.seconds === 'number' &&
        (n.c.seconds < limit ||
          n.c.seconds > (['bk.move', 'bk.rotate', 'bk.return'].includes(n.t) ? 60 : 600))
      )
        add(n.id, 'Duration outside documented range');
      if (n.t === 'fl.repeat' && typeof n.c.count === 'number' && (n.c.count < 1 || n.c.count > 100))
        add(n.id, 'REPEAT count should be 1–100');
      if (n.t === 'fl.for' && n.c.step === 0) add(n.id, 'FOR step cannot be zero');
      if (n.t === 'fl.chance' && (n.c.percent < 0 || n.c.percent > 100)) add(n.id, 'Chance should be 0–100%');
      if (n.t === 'ui.show' || n.t === 'ui.hide')
        if (!m.hud?.screens?.some((x) => x.id === n.c.screen)) add(n.id, 'Choose a screen');
      if (n.t.startsWith('sv.') && n.c.key && !n.c.key.n) add(n.id, 'Choose a saved key');
      if (isVar(n.t, 'name') && visibleField(n, 'name') && !vars.has(n.c.name))
        add(n.id, 'Undefined variable ' + n.c.name);
      if (
        ['dt.send', 'fl.call'].includes(n.t) &&
        !events.some((e) => e.t === (n.t === 'dt.send' ? 'ev.message' : 'ev.func') && e.c.name === n.c.name)
      )
        add(n.id, 'No receiver for ' + n.c.name);
      for (const [key, v] of Object.entries(n.c)) {
        if (!v || typeof v !== 'object') continue;
        if ((v.k === 'block' && !objects.has(v.id)) || (v.k === 'group' && !groups.has(v.id)))
          add(n.id, 'Missing target ' + v.id);
        if (
          v.k === 'this' &&
          g.owner?.k === 'world' &&
          ['target', 'at', 'from', 'where', 'to'].includes(key) &&
          visibleField(n, key) &&
          !n.c.any
        )
          add(n.id, 'Pick a block or group');
        if (
          'e' in v &&
          's' in v &&
          !m.hud?.screens?.some((s) => s.id === v.s && s.els?.some((el) => el.id === v.e))
        )
          add(n.id, 'Pick a HUD element');
        if (isExpr(v)) add(n.id, 'Preview expression in ' + key);
      }
    }
  });
  return out;
}
