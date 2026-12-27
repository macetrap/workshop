'use strict';
// HUD transactions use the same captured templates as the manual UI tab.
const hudFields = {
  addScreen: 'ref name start',
  editScreen: 'id name start',
  deleteScreen: 'id',
  addElement:
    'screen ref type name text x y w h shown size color bg bg_t corner rot bold fill max img config',
  editElement: 'screen id name text x y w h shown size color bg bg_t corner rot bold fill max img config',
  deleteElement: 'screen id',
};
function hudTransaction(m, { check, number, name, bind, record }) {
  const screens = new Map(),
    elements = new Map();
  let focus = null;
  const getScreens = () => m.hud?.screens || [];
  function id() {
    const h = m.hud;
    const n = Math.max(Number(h.next) || 16, nextId(getScreens().flatMap((s) => [s, ...s.els])));
    check(Number.isSafeInteger(n + 16), 'Invalid HUD ID counter.');
    h.next = n + 16;
    return n;
  }
  function screen(key) {
    const s = getScreens().find((s) => s.id === (screens.get(key) ?? key));
    check(s, 'Screen ' + key + ' not found. Add it first.');
    return s;
  }
  function target(key) {
    if (typeof key === 'string' || Number.isSafeInteger(key)) key = { e: key };
    const ref = elements.get(key?.e);
    const sid = key?.s ?? ref?.s;
    const eid = ref?.e ?? key?.e;
    const s = sid === undefined ? getScreens().find((row) => row.els.some((e) => e.id === eid)) : screen(sid);
    check(s && (!ref || s.id === ref.s), 'Choose the screen that owns the UI element.');
    const el = s.els.find((x) => x.id === eid);
    check(el, 'UI element ' + key?.e + ' not found on ' + s.name + '.');
    return { s, el };
  }
  function resolve(type, k, v) {
    if (k === 'screen' && ['ui.show', 'ui.hide'].includes(type)) return screen(v).id;
    if (k === 'target' && (type === 'ev.click' || type.startsWith('ui.'))) {
      const { s, el } = target(v);
      if (type === 'ev.click') check(el.t === 'button', 'ON BUTTON CLICK needs a button.');
      if (type === 'ui.bar') check(el.t === 'bar', 'SET BAR needs a bar.');
      return { s: s.id, e: el.id };
    }
    return v;
  }
  function makeScreen(o) {
    m.hud ??= { ...clone(BASE.hud), screens: [], next: 16 };
    m.hud.screens ??= [];
    check(o.start === undefined || typeof o.start === 'boolean', 'start must be true or false.');
    const s = {
      id: id(),
      name: name(o.name ?? 'Screen ' + (getScreens().length + 1)),
      els: [],
      start: o.start ?? true,
    };
    bind(o.ref, s.id, screens);
    m.hud.screens.push(s);
    focus = s;
    return s;
  }
  function hex(value) {
    check(typeof value === 'string' && /^#?[0-9a-f]{6}$/i.test(value), 'Use six hex digits for UI colors.');
    return value.replace('#', '');
  }
  function fields(el, props) {
    for (let [key, value] of Object.entries(props)) {
      check(
        Object.hasOwn(el, key) && !['t', 'piece', 'p', 'id'].includes(key),
        'Unsupported ' + el.t + ' field ' + key + '.',
      );
      if (key === 'name') value = name(value);
      else if (['bg', 'color', 'fill', 'tint', 'stroke', 'outline', 'grad', 'shadow'].includes(key))
        value = hex(value);
      else if (['x', 'y', 'ax', 'ay'].includes(key) || key.endsWith('_t')) number(value, key, 0, 1);
      else if (['w', 'h', 'size', 'max'].includes(key)) number(value, key, 1, key === 'max' ? 1000000 : 8192);
      else if (typeof el[key] === 'number') number(value, key, -8192, 8192);
      else
        check(
          typeof value === typeof el[key] && ['string', 'boolean'].includes(typeof value),
          'Check ' + key + ' on ' + el.t + '.',
        );
      el[key] = value;
    }
  }
  function add(s, type, props, ref) {
    const template = ELEMENTS.find((t) => (t.piece || t.t) === type);
    check(template, 'Unknown UI element type ' + type + '.');
    const el = clone(template);
    el.id = id();
    fields(el, props);
    if (!props.name && s.els.some((x) => x.name === el.name)) el.name += el.id;
    bind(ref, { s: s.id, e: el.id }, elements);
    s.els.push(el);
    return el;
  }
  function referenced(s, el) {
    return m.logic.some((g) =>
      g.nodes.some(
        (n) =>
          (n.c?.target?.s === s.id && (!el || n.c.target.e === el.id)) ||
          (!el && n.c?.screen === s.id && n.t.startsWith('ui.')),
      ),
    );
  }
  function edit(o) {
    if (o.op === 'addScreen') {
      const s = makeScreen(o);
      record('Screens', 'Add screen · ' + s.name, s);
      return;
    }
    if (o.op.endsWith('Screen')) {
      const s = screen(o.id),
        before = clone(s);
      focus = s;
      if (o.op === 'deleteScreen') {
        check(!referenced(s), 'Remove logic references before deleting this screen.');
        getScreens().splice(getScreens().indexOf(s), 1);
        focus = getScreens()[0] || null;
        record('Screens', 'Remove screen · ' + s.name + ' and ' + s.els.length + ' elements', s, true);
      } else {
        if (o.name !== undefined) s.name = name(o.name);
        if (o.start !== undefined) {
          check(typeof o.start === 'boolean', 'start must be true or false.');
          s.start = o.start;
        }
        if (!same(before, s)) record('Screens', 'Edit screen · ' + s.name, { before, after: s });
      }
      return;
    }
    const { op, screen: key, id: element, ref, type, config = {}, ...props } = o;
    check(
      config && typeof config === 'object' && !Array.isArray(config),
      'Element config must be an object.',
    );
    const updates = { ...config, ...props };
    if (op === 'addElement') {
      const s = screen(key);
      focus = s;
      const el = add(s, type, updates, ref);
      record('Elements', s.name + ' · Add ' + type + ' · ' + el.name, el);
      return;
    }
    const { s, el } = target({ s: key, e: element });
    focus = s;
    if (op === 'deleteElement') {
      check(
        !referenced(s, el) && !s.els.some((e) => e.p === el.id),
        'Remove logic references and children before deleting this element.',
      );
      s.els.splice(s.els.indexOf(el), 1);
      record('Elements', s.name + ' · Remove ' + el.name, el, true);
    } else {
      const before = clone(el);
      fields(el, updates);
      if (!same(before, el)) record('Elements', s.name + ' · Edit ' + el.name, { before, after: el });
    }
  }
  return {
    edit,
    resolve,
    get focus() {
      return focus;
    },
  };
}
