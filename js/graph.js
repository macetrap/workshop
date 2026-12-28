'use strict';
const canvas = $('#canvas'),
  nodes = $('#nodes'),
  svg = $('#wires'),
  plane = $('#graph');
let drag = null,
  lastPoint = null,
  clipboard = null,
  pending = null,
  spaceDown = false,
  portCache = new Map(),
  boxes = new Map();
const isVar = (t, k) =>
  k === 'wname' ||
  (k === 'name' &&
    ((t.startsWith('dt.') && t !== 'dt.send') ||
      ['fl.for', 'fl.ifvar', 'fl.pick', 'ev.var', 'st.input'].includes(t)));
const weapons = ['Castigate', 'Revolt', 'Phoenix', 'Siege', 'Monarch', 'Fatekeepers'],
  melees = ['Redliner', 'Liberator', 'Fists'];
const keyNames = 'E Q R F G T Y U Z X C V B H J K L N M 1 2 3 4 5 6 7 8 9 0 CLICK SHIFT CTRL SPACE'
  .split(' ')
  .concat('RIGHT CLICK');
const values = {
  key: keyNames,
  phase: ['press', 'release'],
  op: ['=', '!=', '<', '>', '<=', '>='],
  per: ['everyone', 'player'],
  as: ['attacker', 'victim'],
  kind: ['any', 'melee', 'gun'],
  ease: ['smooth', 'linear', 'back', 'bounce'],
  how: ['random', 'most', 'least'],
  who: ['player', 'other', 'everyone'],
  mode: ['set', 'add'],
  slot: ['gun', 'melee'],
  system: Object.keys(BASE.game.sys),
  winner: ['auto', 'player', 'other', 'team', 'nobody'],
  gun: ['default', ...weapons, 'off'],
  melee: ['default', ...melees, 'off'],
  way: ['forward', 'back', 'left', 'right', 'to_player', 'from_player', 'to_block'],
  hits: ['anything', 'players', 'blocks'],
  dir: ['forward', 'back', 'left', 'right', 'up', 'down', 'player', 'block'],
  material: [
    'orig',
    'SmoothPlastic',
    'Plastic',
    'Neon',
    'Glass',
    'ForceField',
    'Metal',
    'DiamondPlate',
    'CorrodedMetal',
    'Foil',
    'Concrete',
    'Brick',
    'Cobblestone',
    'Granite',
    'Marble',
    'Slate',
    'Pebble',
    'Wood',
    'WoodPlanks',
    'Fabric',
    'Grass',
    'Sand',
    'Ice',
    'Basalt',
    'Asphalt',
    'Rock',
  ],
};
const propertyNames = [
  'x',
  'y',
  'z',
  'rx',
  'ry',
  'rz',
  'sx',
  'sy',
  'sz',
  'transparency',
  'reflectance',
  'visible',
  'collide',
];
function options(n, k) {
  const t = n.t,
    c = n.c;
  if (isVar(t, k)) return (map.logic_vars || []).map((x) => [x.name, x.name]);
  if (k === 'style') return [[0, 'PLAIN'], ...(map.hud?.styles || []).map((x) => [x.id, x.name])];
  if (k === 'screen') return (map.hud?.screens || []).map((x) => [x.id, x.name]);
  if (k === 'team' || k === 'role') return (map.game?.[k + 's'] || []).map((x) => [x.id, x.name]);
  if (k === 'sound')
    return [
      ...new Set([
        '',
        'b:Misc/BLIP',
        'b:Misc/NOTIF',
        'b:Misc/LEVELUP',
        'b:Combat/EXPLOSION',
        ...(map.hud?.sounds || []).map((x) => String(x.id)),
      ]),
    ].map((s) => [s, s.split('/').at(-1) || 'NONE']);
  if (k === 'key' && t.startsWith('sv.')) return null;
  const specific = {
    'ev.round.phase': ['wait', 'lobby', 'start', 'end'],
    'ev.fire.gun': ['any', ...weapons],
    'ev.fire.when': ['draw', 'fire'],
    'dt.change.op': ['+', '-', '*', '/', '%', 'min', 'max', 'pow', 'join'],
    'fl.each.who': ['everyone', 'alive', 'team', 'where'],
    'fl.pick.who': ['everyone', 'alive', 'team', 'where'],
    'fl.ray.from': ['block', 'player', 'other'],
    'bk.set.prop': [...propertyNames, 'material', 'color', 'enabled'],
    'bk.bind.prop': propertyNames,
    'bk.vfxset.prop': ['rate', 'size', 'speed', 'lifetime', 'time_scale', 'color'],
    'bk.vfxplay.mode': ['play', 'stop', 'pause', 'resume'],
    'bk.dmove.mode': ['stop', 'forward', 'back', 'left', 'right'],
    'bk.dai.mode': ['chase', 'idle', 'off'],
    'bk.dprotect.kind': ['iframes', 'off'],
    'bk.dstat.stat': ['max_health', 'health', 'speed', 'damage'],
    'bk.dtrait.trait': ['aggression', 'accuracy', 'reaction'],
    'pl.stat.stat': ['bullets', 'health', 'max_health', 'speed'],
    'bk.dgoto.to': ['player', 'block'],
    'bk.dgrapple.to': ['player', 'block'],
    'bk.dshoot.at': ['player', 'block'],
    'bk.dlook.at': ['player', 'block'],
    'ui.bind.prop': ['bar', 'x', 'y', 'rot', 'w', 'h', 'alpha', 'shown'],
    'ui.prop.prop': ['x', 'y', 'rot', 'w', 'h', 'alpha'],
  };
  const list = specific[t + '.' + k] || values[k === 'wop' ? 'op' : k];
  return Array.isArray(list) ? list.map((x) => [x, upper(x)]) : null;
}
function visibleField(n, k) {
  const c = n.c,
    t = n.t;
  if (k === 'where') return [c.to, c.at, c.way].some((v) => v === 'block' || v === 'to_block');
  if (k === 'gun' && c.slot) return c.slot === 'gun';
  if (k === 'melee') return c.slot === 'melee';
  if (k === 'team' && ['fl.pick', 'fl.each', 'gm.finish'].includes(t))
    return c.who === 'team' || c.winner === 'team';
  if (['wname', 'wop', 'wvalue'].includes(k)) return c.who === 'where';
  if (t === 'fl.pick' && k === 'name') return c.how !== 'random';
  if (t === 'fl.ray' && k === 'to') return c.dir === 'block';
  if (t === 'fl.ray' && k === 'target') return c.from === 'block';
  if (t === 'bk.set' || t === 'bk.vfxset') {
    if (k === 'color' || k === 'material') return c.prop === k;
    if (k === 'on') return ['visible', 'collide', 'enabled'].includes(c.prop);
    if (k === 'value') return !['color', 'material', 'visible', 'collide', 'enabled'].includes(c.prop);
  }
  return true;
}
function targetText(v) {
  if (v?.k === 'this') return 'PICK';
  if (v?.k === 'block' || v?.k === 'group') return ownerName(v);
  if (v?.k) return upper(v.k);
  if (v?.e !== undefined)
    return map.hud?.screens?.find((s) => s.id === v.s)?.els?.find((e) => e.id === v.e)?.name || 'PICK';
  return v?.n || 'PICK';
}
function boolName(n, k, v) {
  const pair =
    k === 'wait'
      ? ['NOWAIT', 'WAIT']
      : k === 'loop'
        ? ['ONCE', 'LOOP']
        : k === 'any'
          ? ['SPECIFIC', 'ANY']
          : n.t === 'ui.visible'
            ? ['HIDDEN', 'SHOWN']
            : ['OFF', 'ON'];
  return pair[+!!v];
}
const short = (s, max = 23) => (String(s).length > max ? String(s).slice(0, max - 1) + '…' : String(s));
function field(n, k, fx) {
  const v = n.c[k] ?? spec(n.t).c[k],
    t = n.t,
    attr =
      ' data-k="' +
      esc(k) +
      '" aria-label="' +
      esc(spec(t).title + ' ' + k) +
      '" title="' +
      esc(upper(k) + ' · ' + (typeof v === 'object' ? JSON.stringify(v) : v)) +
      '"';
  const btn = (s, cl = '', a = 'choose') =>
    '<button' + attr + ' class="' + cl + '" data-edit="' + a + '">' + esc(short(s)) + '</button>';
  if (nativeValue(v)) return btn(nativeLabel(v), 'expr', 'fx');
  if (isExpr(v)) return btn(exprText(v), 'expr', 'fx');
  if (k === 'params') return btn(v?.length ? '(' + v.length + ')' : '+', 'on', 'raw');
  if (Array.isArray(v) && v.length === 3)
    return (
      '<span class="vec">' +
      v
        .map(
          (x, i) =>
            '<b style="color:' +
            ['#bb4348', '#178769', '#3973c0'][i] +
            '">' +
            'XYZ'[i] +
            '</b><input' +
            attr +
            ' data-axis="' +
            i +
            '" value="' +
            esc(x) +
            '" style="width:' +
            clamp(String(x).length * 6 + 4, 18, 35) +
            'px">',
        )
        .join('') +
      '</span>'
    );
  if (v && typeof v === 'object') {
    if (v.k || 'e' in v || 'n' in v)
      return btn(targetText(v), 'choice ' + (v.k ? 'block' : 'variable ui-ref'), 'target');
    return btn('JSON', 'expr', 'raw');
  }
  if (k === 'color') return '<input type="color" value="#' + color(v) + '"' + attr + '>';
  let h = '';
  const opts = options(n, k);
  if (opts) {
    const label =
      opts.find((p) => p[0] === v)?.[1] ?? (k === 'role' || k === 'team' ? upper(k) + ' ' + v : v || 'PICK');
    h = btn(
      label,
      isVar(t, k)
        ? 'choice variable'
        : ['screen', 'style', 'sound'].includes(k)
          ? 'choice variable ui-ref'
          : '',
    );
  } else if (typeof v === 'boolean')
    h = btn(boolName(n, k, v), v && ['wait', 'loop', 'cond', 'any'].includes(k) ? 'on' : '', 'toggle');
  else {
    const numeric = typeof v === 'number',
      suffix =
        numeric && ['seconds', 'hold', 'windup'].includes(k)
          ? 's'
          : numeric && ['percent', 'volume'].includes(k)
            ? '%'
            : '';
    const txt = k === 'order' && !v ? 'ANY' : String(v ?? '') + suffix;
    h =
      '<input' +
      attr +
      ' value="' +
      esc(txt) +
      '" data-value="' +
      esc(v) +
      '" data-type="' +
      (numeric ? 'number' : 'text') +
      '" style="width:' +
      clamp(txt.length * 5.6 + 18, 32, 171) +
      'px">';
  }
  return (
    h +
    (fx
      ? '<button class="fn" title="Value expression · ' +
        esc(k) +
        '" data-k="' +
        esc(k) +
        '" data-edit="fx">ƒ</button>'
      : '')
  );
}
function nodeHTML(n, extra) {
  const t = n.t,
    s = spec(t),
    event = isEvent(t),
    out = [...new Set([...ports(t), ...(extra || [])])],
    multiple = out.length > 1;
  let parts = '',
    prefix = [];
  for (const token of s.layout.split(' ').filter(Boolean)) {
    if (/^[A-Z]/.test(token)) {
      prefix.push(token.replaceAll('_', ' '));
      continue;
    }
    const key = token.replace('*', '');
    if (visibleField(n, key))
      parts +=
        '<span class="part">' +
        (prefix.length ? '<em>' + esc(prefix.join(' ')) + '</em>' : '') +
        field(n, key, token.endsWith('*')) +
        '</span>';
    prefix = [];
  }
  if (prefix.length) parts += '<span class="solo">' + esc(prefix.join(' ')) + '</span>';
  if (!Object.hasOwn(LIB, t)) parts += '<button data-edit="raw">JSON</button>';
  const port = (p) => '<div class="port" title="' + esc(upper(p)) + '" data-out="' + esc(p) + '"></div>';
  if (out.length === 1 && out[0] !== 'then') parts += '<span class="solo">' + esc(upper(out[0])) + '</span>';
  return (
    '<div data-id="' +
    n.id +
    '" data-type="' +
    esc(t) +
    '" class="node' +
    (event ? ' event' : '') +
    (selected.has(n.id) ? ' selected' : '') +
    '" style="left:' +
    n.x +
    'px;top:' +
    n.y +
    'px;--cat:' +
    cat(t)[1] +
    '">' +
    (!event && !binding(t) ? '<div class="port in" title="IN"></div>' : '') +
    '<div class="parts"><span class="tag" title="' +
    esc(s.title + ' · ' + n.id) +
    '">' +
    esc(s.label) +
    '</span>' +
    parts +
    '</div>' +
    (multiple
      ? '<div class="ports">' +
        out.map((p) => '<div class="portrow">' + esc(upper(p)) + port(p) + '</div>').join('') +
        '</div>'
      : out.map(port).join('')) +
    '</div>'
  );
}
function renderGraph() {
  const g = graph(),
    extra = new Map();
  for (const w of g.wires) {
    if (!extra.has(w.a)) extra.set(w.a, new Set());
    extra.get(w.a).add(w.p);
  }
  nodes.innerHTML = g.nodes.map((n) => nodeHTML(n, extra.get(n.id))).join('');
  const counts = $('#counts');
  const overflow = nodeOverflow(map);
  counts.textContent = g.nodes.length + ' NODES  ·  ' + g.wires.length + ' WIRES' +
    (overflow ? '  ·  ⚠ OVER 1,500 TOTAL' : '');
  counts.title = overflow ? 'Find the first node Redliner may drop on import' : 'Find nodes and check graph';
  $('#empty').hidden = !!g.nodes.length;
  $('#undo').disabled = !undo.length;
  $('#redo').disabled = !redo.length;
  $('#owner').textContent = upper(ownerName(g.owner));
  projects.updateTitle();
  measure();
  drawWires();
}
function measure() {
  portCache.clear();
  boxes.clear();
  for (const el of nodes.children) {
    const id = +el.dataset.id,
      box = { w: el.offsetWidth, h: el.offsetHeight, el };
    boxes.set(id, box);
    for (const port of $$('.port', el)) {
      let y = port.offsetTop,
        p = port.offsetParent;
      while (p && p !== el) {
        y += p.offsetTop;
        p = p.offsetParent;
      }
      portCache.set(id + ':' + (port.dataset.out ?? 'in'), [port.classList.contains('in') ? 0 : box.w, y]);
    }
  }
}
function curve(x, y, x2, y2) {
  const d = Math.max(45, Math.abs(x2 - x) * 0.45);
  return 'M' + x + ' ' + y + ' C' + (x + d) + ' ' + y + ' ' + (x2 - d) + ' ' + y2 + ' ' + x2 + ' ' + y2;
}
function drawWires() {
  const byId = new Map(graph().nodes.map((n) => [n.id, n]));
  svg.innerHTML =
    graph()
      .wires.map((w, i) => {
        const a = byId.get(w.a),
          b = byId.get(w.b);
        if (!a || !b) return '';
        const [x, y] = portCache.get(a.id + ':' + w.p) || [boxes.get(a.id)?.w || 100, 22],
          dy = portCache.get(b.id + ':in')?.[1] || 22;
        const path = curve(a.x + x, a.y + y, b.x, b.y + dy);
        return (
          '<path class="hitwire" data-wire="' +
          i +
          '" d="' +
          path +
          '"/><path class="wire" d="' +
          path +
          '" stroke="' +
          (isEvent(a.t) ? '#14181e' : cat(a.t)[1]) +
          '"/>'
        );
      })
      .join('') + '<path id="draft" class="wire" stroke="#ffd500" style="stroke-width:3.5"/>';
}
function applyView() {
  plane.style.transform = 'translate(' + view.x + 'px,' + view.y + 'px) scale(' + view.z + ')';
  $('#zoom').textContent = Math.round(view.z * 100) + '%';
  canvas.style.backgroundPosition = view.x + 'px ' + view.y + 'px';
}
function bounds(list = graph().nodes) {
  let l = Infinity,
    r = -Infinity,
    t = Infinity,
    b = -Infinity;
  for (const n of list) {
    const box = boxes.get(n.id);
    l = Math.min(l, n.x);
    r = Math.max(r, n.x + (box?.w || 250));
    t = Math.min(t, n.y);
    b = Math.max(b, n.y + (box?.h || 60));
  }
  return { l, t, w: r - l, h: b - t };
}
function fitGraph(list = graph().nodes, max = 1.6) {
  const mobile = !$('#runner').hidden && innerWidth <= 740,
    left = !$('#runner').hidden && !mobile ? $('#runner').offsetWidth + 20 : 0,
    w = Math.max(90, canvas.clientWidth - left),
    h = canvas.clientHeight * (mobile ? 0.55 : 1);
  if (!list.length) {
    view = { x: w / 2, y: h / 2, z: 1, fit: true };
    applyView();
    return;
  }
  const b = bounds(list),
    z = clamp(Math.min((w - Math.min(w * 0.14, 170)) / b.w, (h - 110) / b.h), 0.045, max);
  view = {
    fit: list === graph().nodes,
    x: left + (w - b.w * z) / 2 - b.l * z,
    y: (h - 22 - b.h * z) / 2 - b.t * z,
    z,
  };
  applyView();
}
function local(e) {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
const world = (p) => ({ x: (p.x - view.x) / view.z, y: (p.y - view.y) / view.z });
const middle = () => world({ x: canvas.clientWidth / 2, y: canvas.clientHeight / 2 });
function zoomTo(z, p = { x: canvas.clientWidth / 2, y: canvas.clientHeight / 2 }) {
  view.fit = false;
  const a = world(p);
  view.z = clamp(z, 0.04, 2.6);
  view.x = p.x - a.x * view.z;
  view.y = p.y - a.y * view.z;
  applyView();
}
function select(ids) {
  selected = new Set(ids);
  for (const [id, box] of boxes) box.el.classList.toggle('selected', selected.has(id));
}
function addNode(t, pos, link) {
  const g = graph(),
    id = nextId(g.nodes),
    p = pos || middle();
  let x = Math.round((p.x - (pos ? 0 : 80)) / 10) * 10,
    y = Math.round((p.y - (pos ? 0 : 20)) / 10) * 10;
  if (!link) {
    const startY = y,
      margin = 24;
    let tries = 0;
    while (
      g.nodes.some(
        (a) =>
          x < a.x + (boxes.get(a.id)?.w || 200) + margin &&
          x + 220 > a.x &&
          y < a.y + (boxes.get(a.id)?.h || 44) + 12 &&
          y + 64 > a.y,
      ) &&
      tries < g.nodes.length * 5
    ) {
      tries++;
      y = startY + Math.ceil(tries / 2) * (tries % 2 ? 90 : -90);
    }
  }
  if (link?.reverse) x -= 300;
  const n = node(t, id, x, y);
  if (isVar(t, 'name') && !map.logic_vars?.some((v) => v.name === n.c.name) && map.logic_vars?.length)
    n.c.name = map.logic_vars[0].name;
  modify(() => {
    g.nodes.push(n);
    selected = new Set([id]);
    if (link) {
      if (link.reverse) g.wires.push({ a: id, p: ports(t)[0], b: link.id });
      else g.wires.push({ a: link.id, p: link.p, b: id });
    }
  });
  const box = boxes.get(id);
  view.fit = false;
  if (n.x * view.z + view.x + box.w * view.z > canvas.clientWidth - 25)
    view.x = canvas.clientWidth - 25 - (n.x + box.w) * view.z;
  if (n.y * view.z + view.y < 25) view.y = 25 - n.y * view.z;
  if (n.x * view.z + view.x < 25) view.x = 25 - n.x * view.z;
  if (n.y * view.z + view.y + box.h * view.z > canvas.clientHeight - 45)
    view.y = canvas.clientHeight - 45 - (n.y + box.h) * view.z;
  applyView();
}
function removeSelected() {
  if (!selected.size) return;
  modify(() => {
    const g = graph();
    g.nodes = g.nodes.filter((n) => !selected.has(n.id));
    g.wires = g.wires.filter((w) => !selected.has(w.a) && !selected.has(w.b));
    selected.clear();
  });
}
function copyNodes() {
  if (!selected.size) return;
  clipboard = clone({
    nodes: graph().nodes.filter((n) => selected.has(n.id)),
    wires: graph().wires.filter((w) => selected.has(w.a) && selected.has(w.b)),
  });
}
function pasteNodes(data = clipboard, position = null) {
  if (!data?.nodes.length) return;
  const b = bounds(data.nodes),
    g = graph(),
    ids = new Map();
  const dx = position ? Math.round(position.x - b.l) : 30,
    dy = position ? Math.round(position.y - b.t) : 80;
  modify(() => {
    let id = nextId(g.nodes);
    for (const n of clone(data.nodes)) {
      ids.set(n.id, id);
      g.nodes.push({ ...n, id, x: n.x + dx, y: n.y + dy });
      id += 16;
    }
    g.wires.push(...clone(data.wires).map((w) => ({ ...w, a: ids.get(w.a), b: ids.get(w.b) })));
    selected = new Set(ids.values());
  });
}
function unlink(i) {
  modify(() => graph().wires.splice(i, 1));
}
function connect(a, p, b) {
  if (
    a === b ||
    isEvent(getNode(b).t) ||
    binding(getNode(b).t) ||
    graph().wires.some((w) => w.a === a && w.p === p && w.b === b)
  )
    return;
  modify(() => graph().wires.push({ a, p, b }));
}

const touches = new Map();
function drawDraft(d, p) {
  const start = getNode(d.id),
    offset = portCache.get(d.id + ':' + (d.reverse ? 'in' : d.p));
  if (!offset || !start) return;
  const a = [start.x + offset[0], start.y + offset[1]];
  $('#draft')?.setAttribute('d', d.reverse ? curve(p.x, p.y, ...a) : curve(...a, p.x, p.y));
}
function endDraft() {
  pending = null;
  $('#draft')?.removeAttribute('d');
  $('.port.hot')?.classList.remove('hot');
}
function dropPort(d, el) {
  if (!el) return false;
  const target = +el.closest('.node').dataset.id;
  if (d.reverse && el.hasAttribute('data-out')) connect(target, el.dataset.out, d.id);
  else if (!d.reverse && el.classList.contains('in')) connect(d.id, d.p, target);
  else return false;
  endDraft();
  return true;
}
canvas.addEventListener('pointerdown', (e) => {
  if (e.button === 2 || e.target.closest('input,button')) return;
  if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
  closePopup();
  const p = local(e),
    w = world(p),
    el = e.target.closest('.node'),
    id = +el?.dataset.id,
    port = e.target.closest('.port');
  if (e.pointerType === 'touch') {
    touches.set(e.pointerId, p);
    if (touches.size === 2) {
      const [a, b] = touches.values();
      drag = {
        type: 'pinch',
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        z: view.z,
        point: world({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }),
      };
      endDraft();
      return;
    }
  }
  e.preventDefault();
  canvas.focus({ preventScroll: true });
  if (pending) {
    const old = pending;
    endDraft();
    if (port && dropPort(old, port)) return;
    if (!el) {
      picker(e.clientX, e.clientY, w, old);
      return;
    }
  }
  const base = { p, w, id, ptr: e.pointerId };
  if (e.button === 1 || spaceDown) {
    drag = { ...base, type: 'pan', v: { ...view } };
  } else if (port) {
    drag = { ...base, type: 'wire', reverse: port.classList.contains('in'), pname: port.dataset.out };
    drag.port = { id, p: drag.pname, reverse: drag.reverse };
    drawDraft(drag.port, w);
  } else if (el) {
    if (e.shiftKey || e.ctrlKey || e.metaKey) {
      if (selected.has(id)) {
        select([...selected].filter((x) => x !== id));
        return;
      }
      select([...selected, id]);
    } else if (!selected.has(id)) select([id]);
    drag = {
      ...base,
      type: 'move',
      orig: graph()
        .nodes.filter((a) => selected.has(a.id))
        .map((n) => [n, n.x, n.y]),
    };
  } else if (e.target.hasAttribute('data-wire')) {
    unlink(+e.target.dataset.wire);
    return;
  } else if (e.shiftKey || e.ctrlKey) drag = { ...base, type: 'box', set: [...selected] };
  else {
    select([]);
    drag = { ...base, type: 'pan', v: { ...view } };
  }
  if (drag?.type === 'pan') canvas.classList.add('panning');
  if (drag) canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  const p = local(e);
  lastPoint = p;
  if (touches.has(e.pointerId)) touches.set(e.pointerId, p);
  if (pending) drawDraft(pending, world(p));
  if (!drag) return;
  view.fit = false;
  if (drag.type === 'pinch') {
    if (touches.size !== 2) return;
    const [a, b] = touches.values();
    view.z = clamp((drag.z * Math.hypot(a.x - b.x, a.y - b.y)) / Math.max(1, drag.dist), 0.04, 2.6);
    view.x = (a.x + b.x) / 2 - drag.point.x * view.z;
    view.y = (a.y + b.y) / 2 - drag.point.y * view.z;
    applyView();
    return;
  }
  if (e.pointerId !== drag.ptr) return;
  const dx = p.x - drag.p.x,
    dy = p.y - drag.p.y;
  if (!drag.moved && Math.hypot(dx, dy) < 3) return;
  if (drag.type === 'move' && !drag.moved) {
    if (sim) stopRun();
    remember();
  }
  drag.moved = true;
  if (drag.type === 'pan') {
    view.x = drag.v.x + dx;
    view.y = drag.v.y + dy;
    applyView();
  }
  if (drag.type === 'move') {
    const snap = e.altKey ? 1 : 10;
    for (const [n, x, y] of drag.orig) {
      n.x = x + Math.round(dx / view.z / snap) * snap;
      n.y = y + Math.round(dy / view.z / snap) * snap;
      const el = boxes.get(n.id).el;
      el.style.left = n.x + 'px';
      el.style.top = n.y + 'px';
    }
    drawWires();
  }
  if (drag.type === 'wire') {
    drawDraft(drag.port, world(p));
    $('.port.hot')?.classList.remove('hot');
    document.elementFromPoint(e.clientX, e.clientY)?.closest('.port')?.classList.add('hot');
  }
  if (drag.type === 'box') {
    const l = Math.min(p.x, drag.p.x),
      t = Math.min(p.y, drag.p.y),
      r = world({ x: l, y: t }),
      b = world({ x: l + Math.abs(dx), y: t + Math.abs(dy) });
    const rect = $('#marquee');
    rect.hidden = false;
    Object.assign(rect.style, {
      left: l + 'px',
      top: t + 'px',
      width: Math.abs(dx) + 'px',
      height: Math.abs(dy) + 'px',
    });
    select([
      ...drag.set,
      ...graph()
        .nodes.filter(
          (n) => n.x < b.x && n.y < b.y && n.x + boxes.get(n.id).w > r.x && n.y + boxes.get(n.id).h > r.y,
        )
        .map((n) => n.id),
    ]);
  }
});
function endPointer(e) {
  touches.delete(e.pointerId);
  if (!drag || (drag.type !== 'pinch' && drag.ptr !== e.pointerId)) return;
  const d = drag;
  drag = null;
  canvas.classList.remove('panning');
  $('#marquee').hidden = true;
  if (d.type === 'move' && d.moved) changed();
  if (d.type === 'wire') {
    endDraft();
    if (e.type === 'pointercancel') return;
    if (!d.moved) {
      pending = d.port;
      return;
    }
    const target = document.elementFromPoint(e.clientX, e.clientY),
      el = target?.closest('.node');
    const port = target?.closest('.port') || el?.querySelector(d.reverse ? '[data-out]' : '.in');
    if (!dropPort(d.port, port) && !el && canvas.contains(target))
      picker(e.clientX, e.clientY, world(local(e)), d.port);
  }
}
for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, endPointer);
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    if (drag) return;
    if (e.shiftKey) {
      view.fit = false;
      view.x -= e.deltaY;
      applyView();
    } else
      zoomTo(view.z * Math.exp(-Math.sign(e.deltaY) * Math.min(0.14, Math.abs(e.deltaY) * 0.003)), local(e));
  },
  { passive: false },
);
canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  endDraft();
  const el = e.target.closest('.node');
  if (el) {
    const n = getNode(+el.dataset.id);
    if (!selected.has(n.id)) select([n.id]);
    menu(e.clientX, e.clientY, [
      [spec(n.t).title + '  ·  #' + n.id, null],
      ['Node docs', () => docs(n.t)],
      ['Edit configuration', () => rawConfig(n)],
      ['Edit selection with AI', assistant.editSelection],
      [
        'Duplicate',
        () => {
          copyNodes();
          pasteNodes();
        },
      ],
      ['Copy', copyNodes],
      [
        'Disconnect',
        () =>
          modify(() => {
            graph().wires = graph().wires.filter((w) => !selected.has(w.a) && !selected.has(w.b));
          }),
      ],
      ['Delete', removeSelected, 'danger'],
    ]);
  } else if (e.target.hasAttribute('data-wire')) unlink(+e.target.dataset.wire);
  else picker(e.clientX, e.clientY, world(local(e)));
});
nodes.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  const n = getNode(+btn.closest('.node').dataset.id),
    k = btn.dataset.k,
    v = n.c[k] ?? spec(n.t).c[k],
    set = (value) => modify(() => (n.c[k] = value));
  const rect = btn.getBoundingClientRect();
  switch (btn.dataset.edit) {
    case 'toggle':
      set(!v);
      break;
    case 'choose': {
      const rows = options(n, k).map(([x, label]) => [label, () => set(x), same(x, v) ? 'active' : '']);
      if (isVar(n.t, k)) rows.push(['+ VARIABLE', () => variables(true)]);
      if (['role', 'team'].includes(k)) rows.push(['EDIT GAME', () => changeTab('game')]);
      if (k === 'screen') rows.push(['EDIT UI', () => changeTab('ui')]);
      rows.push(['Custom value…', () => customValue(n, k, v)]);
      menu(rect.left, rect.bottom + 3, rows);
      break;
    }
    case 'target':
      targetPicker(btn, n, k, set);
      break;
    case 'raw':
      rawConfig(n);
      break;
    case 'fx':
      expression(n, k);
      break;
  }
});
nodes.addEventListener('focusin', (e) => {
  const el = e.target;
  if (el.dataset.type) {
    el.value = el.dataset.value;
    el.select();
  }
});
nodes.addEventListener('focusout', (e) => {
  const el = e.target;
  if (!(el instanceof HTMLInputElement) || !el.isConnected) return;
  const n = getNode(+el.closest('.node').dataset.id),
    k = el.dataset.k;
  if (!n) return;
  const prev = n.c[k] ?? spec(n.t).c[k];
  if (el.type === 'color') return;
  const raw = el.value;
  let value = raw;
  if (el.dataset.axis !== undefined) {
    value = [...prev];
    value[+el.dataset.axis] = Number(raw);
  } else if (el.dataset.type === 'number') value = Number(raw.replace(/[s%]$/i, ''));
  if (
    (Array.isArray(value) && value.some((x) => !Number.isFinite(x))) ||
    (typeof value === 'number' && !Number.isFinite(value))
  ) {
    toast('Enter a number');
    value = prev;
  }
  if (!same(value, prev)) {
    if (sim) stopRun();
    remember();
    n.c[k] = value;
  }
  // Keep other controls mounted so a click directly into the next input works.
  const suffix =
    el.dataset.type === 'number' && ['seconds', 'hold', 'windup'].includes(k)
      ? 's'
      : el.dataset.type === 'number' && ['percent', 'volume'].includes(k)
        ? '%'
        : '';
  if (Array.isArray(value)) el.value = value[+el.dataset.axis];
  else {
    el.dataset.value = value;
    el.value = k === 'order' && !value ? 'ANY' : String(value) + suffix;
    el.style.width = clamp(el.value.length * 5.6 + 18, 32, 171) + 'px';
  }
  measure();
  drawWires();
});
nodes.addEventListener('change', (e) => {
  const el = e.target;
  if (el.type !== 'color') return;
  const n = getNode(+el.closest('.node').dataset.id);
  modify(() => (n.c[el.dataset.k] = el.value.slice(1)));
});
nodes.addEventListener('keydown', (e) => {
  if (e.target.tagName !== 'INPUT') return;
  if (e.key === 'Escape')
    e.target.value =
      e.target.dataset.value ??
      getNode(+e.target.closest('.node').dataset.id).c[e.target.dataset.k][+e.target.dataset.axis];
  if (['Escape', 'Enter'].includes(e.key)) e.target.blur();
});

// Non-destructive until requested. Preserve row/column order and every wire.
function spaceGraph() {
  closeAll();
  const sorted = [...graph().nodes].sort((a, b) => a.x - b.x || a.y - b.y);
  if (sorted.length < 2) return toast('Add at least two nodes to space out a graph.');
  const columns = [];
  for (const n of sorted) {
    let col = columns.at(-1);
    if (!col || n.x - col.start > 90) {
      col = { start: n.x, nodes: [] };
      columns.push(col);
    }
    col.nodes.push(n);
  }
  const positions = [];
  let nextX = -Infinity;
  for (const column of columns) {
    const left = Math.max(nextX, column.start);
    let nextY = -Infinity,
      maxW = 0;
    for (const n of column.nodes.sort((a, b) => a.y - b.y)) {
      const b = boxes.get(n.id),
        y = Math.max(nextY, n.y);
      maxW = Math.max(maxW, b.w);
      nextY = y + Math.ceil((b.h + 25) / 10) * 10;
      positions.push([n, left, y]);
    }
    nextX = left + Math.ceil((maxW + 90) / 10) * 10;
  }
  if (positions.every(([n, x, y]) => x === n.x && y === n.y)) return toast('Nodes are already spaced out.');
  modify(() => {
    for (const [n, x, y] of positions) {
      n.x = x;
      n.y = y;
    }
  });
  fitGraph();
  toast('Spaced out graph · Ctrl+Z to undo');
}
