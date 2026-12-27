'use strict';
// A small, declarative edit language. Never run provider output as JavaScript.
// Resolve refs and validate the whole transaction against a private copy before review.
const WorkshopEdits = (() => {
  const MAX_OPS = 240,
    MAX_TEXT = 200000;
  const sample = {
    summary: 'Build a cyan launch pad that boosts players on touch.',
    ops: [
      {
        op: 'addPart',
        ref: 'pad',
        type: 'part',
        name: 'Launch pad',
        position: [0, 401.5, 14],
        size: [10, 1, 10],
        material: 'Neon',
        color: '23dacf',
      },
      { op: 'addNode', graph: 'pad', ref: 'touch', type: 'ev.touch' },
      { op: 'addNode', graph: 'pad', ref: 'boost', type: 'pl.launch', config: { vy: 95 } },
      { op: 'connect', graph: 'pad', from: 'touch', to: 'boost' },
    ],
  };
  const shapes = ['Block', 'Wedge', 'CornerWedge', 'Ball', 'Cylinder'];
  const fields = {
    ...hudFields,
    ...projectFields,
    addGraph: 'graph',
    deleteGraph: 'graph',
    duplicatePart: 'id ref name position moveBy size rotation shape color material config',
    addPart: 'ref type name position size rotation shape color material count step config',
    editPart: 'id name position size rotation shape color material moveBy config',
    deletePart: 'id',
    addNode: 'graph ref type x y config',
    editNode: 'graph id x y config',
    deleteNode: 'graph id',
    connect: 'graph from to port',
    disconnect: 'graph from to port',
    addVariable: 'name kind start per min max',
    editVariable: 'name newName kind start per min max',
    deleteVariable: 'name',
  };
  const obj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
  function check(ok, message) {
    if (!ok) throw Error(message);
  }
  function number(x, label, lo = -1000000, hi = 1000000) {
    check(
      Number.isFinite(x) && x >= lo && x <= hi,
      label + ' must be a number between ' + lo + ' and ' + hi + '.',
    );
    return x;
  }
  function vector(v, label) {
    check(Array.isArray(v) && v.length === 3, label + ' needs [x, y, z].');
    return v.map((x) => number(x, label, label === 'size' ? 0.01 : -1000000));
  }
  function name(x, label = 'Name') {
    check(
      typeof x === 'string' &&
        x.trim().length &&
        x.length <= 100 &&
        !['__proto__', 'prototype', 'constructor'].includes(x),
      label + ' must be 1–100 characters.',
    );
    return x;
  }
  function clean(value, depth = 0) {
    check(depth < 24, 'Too many nested values.');
    if (value === null || typeof value !== 'object') {
      check(typeof value !== 'number' || Number.isFinite(value), 'Non-finite number.');
      check(typeof value !== 'string' || value.length <= 8192, 'Field too long.');
      return;
    }
    for (const [k, v] of Object.entries(value)) {
      check(!['__proto__', 'prototype', 'constructor', '$studio'].includes(k), 'Reserved key: ' + k);
      clean(v, depth + 1);
    }
  }
  function parse(input) {
    let s = typeof input === 'string' ? input : JSON.stringify(input);
    check(s && s.length <= MAX_TEXT, 'Use a smaller edit (up to 200,000 characters).');
    s = s
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '');
    let data;
    try {
      data = JSON.parse(s);
    } catch {
      throw Error('Expected a JSON object with an ops list. Paste the complete response without commentary.');
    }
    clean(data);
    if (data?.tests !== undefined)
      check(Array.isArray(data.tests) && data.tests.length <= 40, 'Use up to 40 local test steps.');
    if (Array.isArray(data)) data = { ops: data };
    check(
      obj(data) &&
        Array.isArray(data.ops) &&
        (data.ops.length || data.tests?.length) &&
        data.ops.length <= MAX_OPS,
      'Supply 1–240 operations in ops.',
    );
    check(data.summary === undefined || typeof data.summary === 'string', 'Summary must be text.');
    return data;
  }
  function usesBlock(x, id) {
    if (!x || typeof x !== 'object') return false;
    return (x.k === 'block' && x.id === id) || Object.values(x).some((v) => usesBlock(v, id));
  }
  function canRemove(m, id) {
    return (
      !m.game?.spawns?.includes(id) &&
      !m.game?.teams?.some((t) => t.spawns?.includes(id)) &&
      !m.logic.some(
        (g) => (g.owner?.k === 'block' && g.owner.id === id) || g.nodes.some((n) => usesBlock(n.c, id)),
      )
    );
  }
  function plan(input) {
    const data = parse(input);
    const before = JSON.stringify(map);
    const m = JSON.parse(before),
      current = m.logic[gi];
    const rows = new Map(m.rows.map((r) => [r.id, r])),
      parts = new Map(),
      refs = new Map();
    const changes = [],
      partIds = new Set(),
      touched = new Map(),
      layout = new Map(),
      series = new Set();
    let nextPart = nextId([...m.rows, ...(m.groups || [])], 1);
    let added = 0,
      focusGraph;
    const variable = (n) => m.logic_vars?.find((x) => x.name === n);
    function record(area, title, detail, remove = false) {
      changes.push({ area, title, detail: clone(detail), remove });
    }
    function bind(ref, id, table) {
      if (ref === undefined) return;
      check(typeof ref === 'string' && /^[a-zA-Z_][\w-]{0,63}$/.test(ref), 'Use a short text ref like pad1.');
      check(!table.has(ref), 'Duplicate ref ' + ref + '.');
      table.set(ref, id);
    }
    function part(id) {
      const key = typeof id === 'string' && /^([1-9][0-9]*|0)$/.test(id) ? Number(id) : id;
      const r = rows.get(parts.get(key) ?? key);
      check(r, 'Part ' + String(id) + ' does not exist. Add it before using it.');
      return r;
    }
    function resolveGraph(key, create = false) {
      if (key === undefined || key === 'current') return current;
      let owner;
      if (key === 'world' || key?.k === 'world') owner = { k: 'world' };
      else if (key?.k === 'group') {
        check(
          m.groups?.some((x) => x.id === key.id),
          'Unknown group.',
        );
        owner = { k: 'group', id: key.id };
      } else owner = { k: 'block', id: part(key?.k === 'block' ? key.id : key).id };
      let g = m.logic.find((g) => g.owner.k === owner.k && g.owner.id === owner.id);
      if (!g && create) {
        g = { id: nextId(m.logic), owner, nodes: [], wires: [], notes: [], frames: [] };
        m.logic.push(g);
      }
      check(g, 'Graph not found. Add a node to it first.');
      return g;
    }
    function findNode(g, key) {
      const ref = refs.get(key);
      check(
        !ref || ref.graph === g,
        'Node ' +
          key +
          ' belongs to a different graph. Specify the same graph for both nodes and their wire.',
      );
      const n = g.nodes.find((n) => n.id === (ref?.id ?? key));
      check(n, 'Node ' + String(key) + ' does not exist in this graph.');
      return n;
    }
    function transform(r, o, index = 0) {
      if (o.name !== undefined) r.n = name(o.name) + (index ? ' ' + (index + 1) : '');
      if (o.size !== undefined) r.s = vector(o.size, 'size');
      if (o.rotation !== undefined) r.r = vector(o.rotation, 'rotation');
      if (o.shape !== undefined) {
        check(shapes.includes(o.shape), 'Unknown shape. Choose ' + shapes.join(', '));
        r.sh = o.shape;
      }
      if (o.color !== undefined) {
        check(typeof o.color === 'string' && /^#?[\da-f]{6}$/i.test(o.color), 'Color needs six hex digits.');
        r.c = o.color.replace('#', '');
      }
      if (o.material !== undefined) {
        check(
          o.material !== 'orig' && values.material.includes(o.material),
          'Unknown material ' + o.material,
        );
        r.m = o.material;
      }
      if (o.position && o.moveBy) {
        const target = vector(o.position, 'position'),
          delta = vector(o.moveBy, 'moveBy');
        check(
          target.every((n, i) => Math.abs(n - r.p[i] - delta[i]) < 0.0001),
          'The requested position and moveBy disagree. Use only one.',
        );
      }
      const old = r.p;
      if (o.position !== undefined) r.p = vector(o.position, 'position');
      if (o.moveBy !== undefined) r.p = vector(o.moveBy, 'moveBy').map((x, i) => rounded(old[i] + x));
      if (o.step !== undefined) r.p = vector(o.step, 'step').map((x, i) => rounded(r.p[i] + x * index));
      vector(r.p, 'position');
      if (Array.isArray(r.e)) r.e = r.e.map((x, i) => rounded(x + r.p[i] - old[i]));
      if (o.config !== undefined) {
        check(obj(o.config), 'Use config for additional part properties.');
        for (const [k, v] of Object.entries(o.config)) {
          check(
            !['id', 't', 'p', 's', 'r', 'n', 'c', 'm', 'sh'].includes(k),
            'Use the named transform fields for ' + k + '.',
          );
          if (k === 'e' && r.t === 'zipline') r.e = vector(v, 'end');
          else if (k === 'dm' && r.t === 'npc') {
            check(typeof v === 'boolean', 'dm must be boolean.');
            r.dm = v;
          } else {
            const prior = r[k] ?? OBJECTS[r.t]?.[k];
            check(
              Object.hasOwn(r, k) || Object.hasOwn(OBJECTS[r.t] || {}, k),
              'Unknown part property ' + k + '.',
            );
            check(
              ['boolean', 'string', 'number'].includes(typeof prior) && typeof v === typeof prior,
              'Check part property ' + k + '.',
            );
            if (typeof v === 'number') number(v, k);
            r[k] = v;
          }
        }
      }
    }
    function editPart(o) {
      if (o.op === 'duplicatePart') {
        check(++added <= 300, 'Too many parts.');
        const r = clone(part(o.id));
        r.id = nextPart++;
        transform(r, o);
        bind(o.ref, r.id, parts);
        rows.set(r.id, r);
        m.rows.push(r);
        partIds.add(r.id);
        record('Parts', 'Duplicate part as #' + r.id, r);
        return;
      }
      if (o.op === 'addPart') {
        const t = o.type ?? 'part',
          count = o.count ?? 1;
        check(typeof t === 'string' && Object.hasOwn(OBJECTS, t), 'Unknown part type ' + t + '.');
        check(
          Number.isInteger(count) && count > 0 && count <= 100 && added + count <= 300,
          'Add up to 100 parts per row and 300 per plan.',
        );
        check(count === 1 || o.step !== undefined, 'Provide a step vector for repeated parts.');
        if (count > 1) {
          check(vector(o.step, 'step').some(Boolean), 'Repeated parts need a nonzero step.');
          const signature = JSON.stringify([t, o.position, o.size, o.rotation, o.shape, o.step, o.count]);
          check(
            !series.has(signature),
            'Duplicate series. A single addPart with count ' +
              count +
              ' already creates all ' +
              count +
              ' parts. Remove the extra copies.',
          );
          series.add(signature);
        }
        for (let i = 0; i < count; i++) {
          const r = clone(OBJECTS[t]);
          r.id = nextPart++;
          if (t === 'npc') r.dm = true;
          if (o.position === undefined) o.position = [0, 401 + (o.size || r.s)[1] / 2, 0];
          transform(r, o, i);
          bind(o.ref === undefined ? undefined : i ? o.ref + '_' + (i + 1) : o.ref, r.id, parts);
          rows.set(r.id, r);
          m.rows.push(r);
          added++;
          partIds.add(r.id);
          record('Parts', 'Add ' + (r.n || r.t) + ' #' + r.id, r);
        }
      } else {
        const r = part(o.id);
        if (o.op === 'deletePart') {
          check(
            canRemove(m, r.id),
            'Part #' + r.id + ' still owns logic or is referenced. Keep it or remove those references first.',
          );
          m.rows.splice(m.rows.indexOf(r), 1);
          rows.delete(r.id);
          partIds.delete(r.id);
          record('Parts', 'Remove ' + objName(r) + ' #' + r.id, r, true);
        } else {
          const prev = clone(r);
          transform(r, o);
          if (!same(prev, r)) {
            partIds.add(r.id);
            record('Parts', 'Edit ' + objName(r) + ' #' + r.id, { before: prev, after: r });
          }
        }
      }
    }
    function editVariable(o) {
      const existing = variable(name(o.name));
      const add = o.op === 'addVariable';
      check(
        add ? !existing : existing,
        add ? 'Variable ' + o.name + ' already exists.' : 'No variable ' + o.name + '.',
      );
      check(!/[{}]/.test(o.name), 'Variable names cannot contain braces.');
      if (o.op === 'deleteVariable') {
        check(!variableReferences(m, o.name), 'Remove references to ' + o.name + ' before deleting it.');
        m.logic_vars.splice(m.logic_vars.indexOf(existing), 1);
        record('Variables', 'Remove ' + o.name, existing, true);
        return;
      }
      const kind = o.kind ?? existing?.kind ?? 'number';
      check(['number', 'text', 'flag'].includes(kind), 'Choose number, text or flag.');
      const v = existing || { name: o.name, kind, start: kind === 'text' ? '' : 0, per: false },
        prev = clone(v);
      if (o.newName !== undefined && o.newName !== o.name) {
        name(o.newName);
        check(!/[{}]/.test(o.newName) && !variable(o.newName), 'Use a unique variable name without braces.');
        variableReferences(m, o.name, o.newName);
        v.name = o.newName;
      }
      if (v.kind !== kind) {
        v.kind = kind;
        v.start = kind === 'text' ? '' : 0;
        delete v.min;
        delete v.max;
      }
      for (const bound of ['min', 'max'])
        if (o[bound] !== undefined) {
          check(kind === 'number', 'Only numbers have bounds.');
          if (o[bound] === null) delete v[bound];
          else v[bound] = number(o[bound], bound);
        }
      check((v.min ?? -Infinity) <= (v.max ?? Infinity), 'Minimum exceeds maximum.');
      if (o.start !== undefined) v.start = o.start;
      if (o.per !== undefined) v.per = o.per;
      check(typeof v.per === 'boolean', 'per must be true or false.');
      if (kind === 'flag' && typeof v.start === 'boolean') v.start = Number(v.start);
      check(
        kind === 'text'
          ? typeof v.start === 'string'
          : kind === 'flag'
            ? [0, 1].includes(v.start)
            : Number.isFinite(v.start),
        'Invalid starting value for ' + kind + '.',
      );
      if (add) (m.logic_vars ??= []).push(v);
      if (add || !same(prev, v))
        record('Variables', (add ? 'Add ' : 'Edit ') + o.name, add ? v : { before: prev, after: v });
    }
    const settings = projectTransaction(m, { check, number, name, bind, record, part, obj, variable });
    const ui = hudTransaction(m, { check, number, name, bind, record });
    function resolveValue(v) {
      if (!v || typeof v !== 'object') return;
      if (v.k === 'block') v.id = part(v.id).id;
      if (v.k === 'group')
        check(
          m.groups?.some((g) => g.id === v.id),
          'Unknown group ID.',
        );
      if (v.k === 'var' || (v.k === 'count' && v.w === 'var'))
        check(variable(v.n), 'Create variable ' + v.n + ' first.');
      if (nativeValue(v)) {
        if (['math', 'cmp', 'and', 'or', 'not', 'fn', 'rand'].includes(v.k))
          check('a' in v && (['not', 'fn'].includes(v.k) || 'b' in v), 'Expression needs operands.');
        if (v.k === 'math') check(['+', '-', '*', '/', '%'].includes(v.op), 'Unsupported math operator.');
        if (v.k === 'cmp') check(values.op.includes(v.op), 'Unknown comparison operator.');
        if (v.k === 'fn') check(v.f === 'round', 'Use round for fn.');
        if (v.k === 'prop')
          check(typeof v.p === 'string' && typeof v.o === 'string', 'Property needs o and p.');
        if (v.k === 'attr') check(obj(v.t) && typeof v.n === 'string', 'Attribute needs t and n.');
      }
      Object.values(v).forEach(resolveValue);
    }
    function config(n, config) {
      if (config === undefined) return;
      check(obj(config), 'config must be an object.');
      const def = spec(n.t).c;
      for (let [k, v] of Object.entries(config)) {
        check(
          Object.hasOwn(def, k) || Object.hasOwn(n.c, k),
          'Unknown ' + n.t + ' field ' + k + '. Check the catalog.',
        );
        v = ui.resolve(n.t, k, v);
        if ((k === 'team' || k === 'role') && v !== 0) v = settings.member(k, v).id;
        const x = def[k] ?? n.c[k];
        check(v !== null, 'Empty value for ' + k + '.');
        if (Array.isArray(x)) {
          check(Array.isArray(v), 'Expected an array for ' + k + '.');
          if (x.length === 3 && x.every(Number.isFinite)) vector(v, k);
        } else if (obj(x)) {
          // Small models sometimes use the same bare ref as the wire syntax.
          // Expand only in known block slots, still requiring an exact ID or ref.
          if (x.k === 'this' || x.k === 'block') {
            if (typeof v === 'string' || Number.isSafeInteger(v)) {
              v = v === 'this' && !parts.has(v) ? { k: 'this' } : { k: 'block', id: part(v).id };
            }
          }
          check(obj(v), 'Expected a target object for ' + k + '.');
          if (x.k === 'this' || x.k === 'block')
            check(['this', 'block', 'group', 'hit', 'each'].includes(v.k), 'Invalid target for ' + k + '.');
        } else if (nativeValue(v)) {
          check(
            spec(n.t)
              .layout.split(/\s+/)
              .includes(k + '*') || nativeValue(n.c[k]),
            k + ' is not an expression field.',
          );
        } else check(typeof v === typeof x, 'Wrong type for ' + n.t + '.' + k + '.');
        resolveValue(v);
        n.c[k] = v;
      }
    }
    function editLogic(o) {
      const g = resolveGraph(o.graph, o.op === 'addNode');
      const title = g.owner.k === 'world' ? 'World' : ownerName(g.owner, m) + ' #' + g.owner.id;
      if (!touched.has(g)) touched.set(g, new Set());
      const ids = touched.get(g);
      focusGraph = g;
      if (o.op === 'connect' || o.op === 'disconnect') {
        const a = findNode(g, o.from),
          b = findNode(g, o.to),
          p = o.port ?? 'then';
        const index = g.wires.findIndex((w) => w.a === a.id && w.b === b.id && w.p === p);
        const remove = o.op === 'disconnect';
        if (remove) {
          check(index !== -1, 'No matching wire to disconnect.');
          g.wires.splice(index, 1);
        } else {
          check(index === -1, 'Wire already exists.');
          check(
            ports(a.t).includes(p),
            'Invalid ' + a.t + ' port. Available: ' + (ports(a.t).join(', ') || 'none'),
          );
          check(a !== b && !isEvent(b.t) && !binding(b.t), 'Invalid wire destination.');
          g.wires.push({ a: a.id, p, b: b.id });
        }
        ids.add(a.id);
        ids.add(b.id);
        record(
          'Wires',
          title + ' · ' + (remove ? 'Disconnect ' : 'Connect ') + '#' + a.id + ' ' + p + ' → #' + b.id,
          { from: a.t, to: b.t },
          remove,
        );
        return;
      }
      const add = o.op === 'addNode';
      let n;
      if (add) {
        check(typeof o.type === 'string' && Object.hasOwn(LIB, o.type), 'Unknown node type ' + o.type + '.');
        if (!layout.has(g))
          layout.set(g, { col: 0, y: g.nodes.length ? Math.max(...g.nodes.map((n) => n.y)) + 260 : 0 });
        const pos = layout.get(g);
        if (pos.col >= 5 || (isEvent(o.type) && pos.col)) {
          pos.y += 260;
          pos.col = 0;
        }
        n = node(o.type, nextId(g.nodes), pos.col++ * 430, pos.y);
        bind(o.ref, { graph: g, id: n.id }, refs);
        g.nodes.push(n);
      } else n = findNode(g, o.id);
      if (o.op === 'deleteNode') {
        const wires = g.wires.filter((w) => w.a === n.id || w.b === n.id);
        g.nodes.splice(g.nodes.indexOf(n), 1);
        g.wires = g.wires.filter((w) => w.a !== n.id && w.b !== n.id);
        ids.delete(n.id);
        record(
          'Nodes',
          title + ' · Remove ' + n.t + ' #' + n.id + ' and ' + wires.length + ' wires',
          { node: n, wires },
          true,
        );
        return;
      }
      const prev = clone(n);
      if (o.x !== undefined) n.x = number(o.x, 'x');
      if (o.y !== undefined) n.y = number(o.y, 'y');
      config(n, o.config);
      if (add && n.t === 'ev.click') ui.resolve(n.t, 'target', n.c.target);
      if (add && ['ui.show', 'ui.hide'].includes(n.t)) ui.resolve(n.t, 'screen', n.c.screen);
      if (add || !same(prev, n)) {
        ids.add(n.id);
        record(
          'Nodes',
          title + ' · ' + (add ? 'Add ' : 'Edit ') + spec(n.t).title + ' #' + n.id,
          add ? n : { before: prev, after: n },
        );
      }
    }
    for (const [i, o] of data.ops.entries()) {
      try {
        check(
          obj(o) && typeof o.op === 'string' && Object.hasOwn(fields, o.op),
          'Unknown operation. Choose ' + Object.keys(fields).join(', ') + '.',
        );
        const keys = fields[o.op].split(' ');
        for (const k of Object.keys(o))
          check(
            k === 'op' || keys.includes(k),
            'Unexpected ' + k + ' in ' + o.op + '. Allowed: ' + fields[o.op] + '.',
          );
        if (Object.hasOwn(projectFields, o.op)) settings.edit(o);
        else if (o.op === 'addGraph') {
          const count = m.logic.length;
          focusGraph = resolveGraph(o.graph, true);
          check(m.logic.length > count, 'That graph already exists.');
          record('Graphs', 'Create ' + ownerName(focusGraph.owner, m) + ' graph', focusGraph.owner);
        } else if (o.op === 'deleteGraph') {
          const g = resolveGraph(o.graph);
          check(
            g !== current && g.owner.k !== 'world',
            'Switch away from this graph first. Keep the world graph.',
          );
          m.logic.splice(m.logic.indexOf(g), 1);
          if (focusGraph === g) focusGraph = current;
          record('Graphs', 'Remove graph and ' + g.nodes.length + ' nodes', g, true);
        } else if (Object.hasOwn(hudFields, o.op)) ui.edit(o);
        else if (o.op.endsWith('Part')) editPart(o);
        else if (o.op.endsWith('Variable')) editVariable(o);
        else editLogic(o);
      } catch (e) {
        throw Error('Step ' + (i + 1) + ': ' + e.message);
      }
    }
    validate(m);
    const after = JSON.stringify(m);
    check(new TextEncoder().encode(after).length <= MAX, 'Edited project is too large.');
    check(
      (before !== after && changes.length) || (!data.ops.length && data.tests?.length),
      'This plan makes no changes.',
    );
    const tests = (data.tests || []).map((t) => {
      check(obj(t), 'Invalid test step.');
      if (t.action === 'click' || t.action === 'element')
        t.target = ui.resolve(t.action === 'click' ? 'ev.click' : 'ui.text', 'target', t.target);
      if (t.action === 'screen') t.screen = ui.resolve('ui.show', 'screen', t.screen);
      if (t.action === 'part' || t.action === 'touch') t.id = part(t.id).id;
      if (t.action === 'trigger') {
        const g = resolveGraph(t.graph),
          n = findNode(g, t.id);
        check(isEvent(n.t), 'Trigger needs an event node.');
        t.graph = m.logic.indexOf(g);
        t.id = n.id;
      }
      return t;
    });
    const existing = new Set(checks(map).map((x) => JSON.stringify(x)));
    const warnings = checks(m).filter((x) => !existing.has(JSON.stringify(x)));
    const bad = warnings.find((w) =>
      /Undefined variable|Missing target|Missing wire|Pick a block|Choose a screen|Pick a HUD/.test(w.text),
    );
    if (bad) throw Error('Node #' + bad.id + ': ' + bad.text);
    return {
      before,
      m,
      tests,
      changes,
      warnings,
      summary: data.summary || '',
      partIds,
      touched,
      focusGraph: focusGraph ?? (m.logic.indexOf(current) !== gi ? current : null),
      uiFocus: ui.focus,
      initialGraph: gi,
    };
  }
  function apply(result) {
    check(result.changes.length, 'Tests do not change your project.');
    check(
      JSON.stringify(map) === result.before && gi === result.initialGraph,
      'The project changed. Review the edits again.',
    );
    if (sim) stopRun();
    if (tab === 'build') cancelBuild();
    closeAll();
    remember();
    map = result.m;
    const rows = map.rows.filter((r) => result.partIds.has(r.id));
    activeObject = rows[0]?.id ?? (map.rows.some((r) => r.id === activeObject) ? activeObject : null);
    if (result.focusGraph) gi = map.logic.indexOf(result.focusGraph);
    const changedNodes = graph().nodes.filter((n) => result.touched.get(graph())?.has(n.id));
    selected = new Set(changedNodes.map((n) => n.id));
    tab =
      rows.length && (!result.focusGraph || tab === 'build') ? 'build' : result.focusGraph ? 'logic' : tab;
    if (
      !rows.length &&
      !result.focusGraph &&
      result.changes.some((x) => ['Teams', 'Roles', 'Settings'].includes(x.area))
    )
      tab = 'game';
    if (result.uiFocus) {
      screenIndex = Math.max(0, map.hud.screens.indexOf(result.uiFocus));
      elementId = null;
      tab = 'ui';
    } else if (!map.hud?.screens?.[screenIndex]) {
      screenIndex = 0;
      elementId = null;
    }
    sceneReady = false;
    build.focusGraph = tab === 'build' ? result.focusGraph : null;
    renderAll(tab === 'logic');
    if (rows.length) focusParts(rows);
    if (tab === 'logic' && changedNodes.length) fitGraph(changedNodes);
    saveNow();
    toast(
      'Applied ' +
        result.changes.length +
        (result.changes.length === 1 ? ' edit' : ' edits') +
        ' · Ctrl+Z to undo' +
        (rows.length && result.focusGraph ? ' · See Build and Logic' : ''),
      4700,
    );
  }
  return { parse, plan, apply, canRemove, fields, sample, shapes };
})();
