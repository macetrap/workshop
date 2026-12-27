'use strict';
// Cooperative, single-player preview. All state is isolated from the exported map.
const compare = (a, op, b) =>
  ({ '=': a == b, '==': a == b, '!=': a != b, '>': a > b, '<': a < b, '>=': a >= b, '<=': a <= b })[op] ??
  false;
function calculate(a, op, b) {
  const x = Number(a) || 0,
    y = Number(b) || 0;
  switch (String(op).toLowerCase()) {
    case '+':
      return x + y;
    case '-':
      return x - y;
    case '*':
      return x * y;
    case '/':
      return y ? x / y : 0;
    case '%':
      return y ? x % y : 0;
    case 'min':
      return Math.min(x, y);
    case 'max':
      return Math.max(x, y);
    case 'pow':
      return x ** y;
    case 'join':
      return String(a) + String(b);
    case 'and':
      return +(!!a && !!b);
    case 'or':
      return +(!!a || !!b);
    default:
      return +compare(a, op, b);
  }
}
const chooseInt = (a, b) =>
  Math.floor(Math.random() * (Math.abs(Math.floor(a) - Math.floor(b)) + 1)) + Math.floor(Math.min(a, b));
class Preview {
  active() {
    return this.testing ? !this.finished : sim === this;
  }
  constructor(m, testing = false) {
    this.testing = testing;
    this.totalSteps = 0;
    this.m = clone(m);
    this.time = 0;
    this.steps = 0;
    this.timers = [];
    this.cool = new Map();
    this.keys = new Set();
    this.paused = false;
    this.vars = Object.fromEntries((m.logic_vars || []).map((x) => [x.name, x.start]));
    this.store = new Map();
    this.player = {
      health: m.game?.health || 100,
      'max health': m.game?.health || 100,
      lives: m.game?.lives || 0,
      gravity: m.game?.gravity || 100,
      username: 'Player',
      'display name': 'Player',
      speed: 0,
      'up speed': 0,
      x: 0,
      y: 0,
      z: 0,
      kills: 0,
      deaths: 0,
    };
    this.blocks = new Map(this.m.rows.map((b) => [b.id, b]));
    this.startBlocks = new Map(m.rows.map((b) => [b.id, b]));
    this.events = [];
    this.links = [];
    this.connections = new Map();
    this.warnings = new Set();
    this.when = new Map();
    this.questions = [];
    this.scene = false;
    this.tweens = new Map();
    this.dirtyScene = true;
    this.changedHud = new Set();
    this.m.logic.forEach((g, index) => {
      const ns = new Map(g.nodes.map((n) => [n.id, n]));
      for (const n of g.nodes) {
        if (isEvent(n.t)) this.events.push({ n, index });
        if (binding(n.t)) this.links.push({ n, index });
        this.connections.set(n, new Map());
      }
      for (const w of g.wires) {
        const a = ns.get(w.a),
          b = ns.get(w.b);
        if (!a || !b) continue;
        const paths = this.connections.get(a);
        if (!paths.has(w.p)) paths.set(w.p, []);
        paths.get(w.p).push(b);
      }
    });
  }
  log(text, warn = false) {
    if (!this.active()) return;
    const el = document.createElement('div');
    el.className = warn ? 'warning' : '';
    el.innerHTML = '<b>' + this.time.toFixed(2) + '  </b>' + esc(short(text, 250));
    const trace = $('#trace');
    trace.append(el);
    if (trace.children.length > 180) trace.firstChild.remove();
    // Batch scrolling so a large graph does not force layout after every node.
    if (!this.scrollPending) {
      this.scrollPending = true;
      requestAnimationFrame(() => {
        this.scrollPending = false;
        if (trace.isConnected) trace.scrollTop = trace.scrollHeight;
      });
    }
  }
  warn(text) {
    if (!this.warnings.has(text)) {
      this.warnings.add(text);
      this.log(text, true);
    }
  }
  show(text) {
    this.log('“' + text + '”');
    if (this.testing) return;
    $('#message').textContent = text;
    $('#message').hidden = false;
    this.hideAt = this.time + 2.4;
  }
  monitor() {
    if (this.testing || !this.active() || (this.scene && document.body.classList.contains('paint-mode')))
      return;
    $('#monitor').textContent =
      Object.entries(this.vars)
        .map(([a, b]) => a + ' = ' + short(b, 50))
        .join('   ·   ') +
      '\nHP ' +
      this.player.health +
      '   GRAVITY ' +
      this.player.gravity +
      '%';
    $('#clock').textContent = this.time.toFixed(1) + 's';
  }
  wait(s) {
    return new Promise((resolve) =>
      this.timers.push({ at: this.time + Math.max(0.001, Number(s) || 0), resolve }),
    );
  }
  tick() {
    if (!this.active() || this.paused) return;
    this.time += 0.025;
    this.steps = 0;
    if (!this.testing && this.time >= this.hideAt) $('#message').hidden = true;
    const due = this.timers.filter((x) => x.at <= this.time + 1e-8);
    this.timers = this.timers.filter((x) => x.at > this.time + 1e-8);
    for (const task of due) task.resolve();
    for (const [r, animation] of this.tweens) {
      const a = clamp((this.time - animation.start) / animation.duration, 0, 1);
      const factor =
        animation.ease === 'linear'
          ? a
          : animation.ease === 'back'
            ? 1 + (a - 1) ** 2 * (2.7 * a - 1)
            : animation.ease === 'bounce'
              ? 1 - Math.abs(Math.cos(a * Math.PI * 2.5)) * (1 - a)
              : a * a * (3 - 2 * a);
      for (const key of Object.keys(animation.to))
        r[key] = animation.from[key].map((v, i) => v + (animation.to[key][i] - v) * factor);
      if (a >= 1 - 1e-8) {
        Object.assign(r, animation.to);
        this.tweens.delete(r);
      }
      this.dirtyScene = true;
    }
    for (const e of this.events) {
      if (e.n.t === 'ev.every' && this.time + 1e-8 >= e.next) {
        e.next += Math.max(0.1, Number(e.n.c.seconds) || 1);
        this.fire(e);
      }
      if (e.n.t === 'ev.when') {
        const now = !!this.value(e.n.c.cond, { index: e.index });
        if (now && !this.when.get(e.n)) this.fire(e);
        this.when.set(e.n, now);
      }
    }
    for (const { n, index } of this.links) {
      const ctx = { index },
        v = this.value(n.c.value, ctx);
      if (n.t === 'bk.bind') for (const r of this.targets(n.c.target, ctx)) this.property(r, n.c.prop, v);
      else this.ui(n.t, { ...n.c, value: v }, ctx);
    }
    if (this.scene && (this.dirtyScene || this.links.length)) {
      paintRun(this);
      this.dirtyScene = false;
    }
    this.monitor();
  }
  begin() {
    this.log('Run started · single player');
    for (const e of this.events) if (e.n.t === 'ev.every') e.next = Math.max(0.1, Number(e.n.c.seconds) || 1);
    if (!this.testing) this.timer = setInterval(() => this.tick(), 25);
    this.emit('ev.start');
    this.monitor();
  }
  stop() {
    this.finished = true;
    clearInterval(this.timer);
    this.timers = [];
    this.questions = [];
    this.paused = true;
  }
  emit(t, filter = () => true, ctx = {}) {
    for (const e of this.events) if (e.n.t === t && filter(e.n.c)) this.fire(e, ctx);
  }
  press(key, down) {
    if (this.paused || this.keys.has(key) === down) return;
    if (down) this.keys.add(key);
    else this.keys.delete(key);
    this.emit('ev.key', (c) => c.key === key && c.phase === (down ? 'press' : 'release'));
  }
  async fire(e, context = {}) {
    const ctx = { ...context, index: e.index, depth: (context.depth || 0) + 1 };
    if (ctx.depth > 48) {
      this.warn('Message or function recursion stopped');
      return;
    }
    if (e.n.c?.target?.k === 'block') ctx.hit = e.n.c.target.id;
    try {
      await this.run(e.n, ctx);
      return ctx.result;
    } catch (err) {
      this.warn('Stopped chain · ' + err.message);
    }
  }
  async next(n, ctx, p = 'then') {
    for (const child of this.connections.get(n)?.get(p) || []) {
      if (ctx.returned || !this.active()) return;
      await this.run(child, ctx);
    }
  }
  targets(v, ctx) {
    if (v?.k === 'this') v = this.m.logic[ctx.index]?.owner;
    if (v?.k === 'group') return this.m.rows.filter((r) => r.g === v.id);
    const id = v?.k === 'each' ? ctx.each : v?.k === 'hit' ? ctx.hit : v?.id;
    return this.blocks.has(id) ? [this.blocks.get(id)] : [];
  }
  getSource(name, ctx) {
    const key = String(name).replace(/^@/, '').replaceAll('_', ' ').toLowerCase();
    if (Object.hasOwn(this.vars, name)) return this.vars[name];
    if (name === 'player') return 'Player';
    if (Object.hasOwn(this.player, key)) return this.player[key];
    const dummies = this.m.rows.filter((r) => r.dm);
    const vals = {
      'time playing': this.time,
      'run time': this.time + (this.extraTime || 0),
      'loop index': ctx.loop || 0,
      'last result': ctx.last ?? 0,
      'random 0-1': Math.random(),
      'players playing': 1,
      'players alive': +(this.player.health > 0),
      'is alive': +(this.player.health > 0),
      'dummies alive': dummies.filter((x) => (x.hp ?? 100) > 0).length,
      'dummies total': dummies.length,
      'round state': this.round || 'wait',
      'round number': this.roundNo || 0,
      'round time left': Math.max(0, (this.m.game?.round?.length ?? 120) - this.time),
    };
    if (Object.hasOwn(vals, key)) return vals[key];
    return undefined;
  }
  value(v, ctx) {
    if (nativeValue(v)) {
      const ev = (x) => this.value(x, ctx);
      switch (v.k) {
        case 'var':
          return this.vars[v.n] ?? 0;
        case 'math':
        case 'cmp':
          return calculate(ev(v.a), v.op, ev(v.b));
        case 'and':
          return +(!!ev(v.a) && !!ev(v.b));
        case 'or':
          return +(!!ev(v.a) || !!ev(v.b));
        case 'not':
          return +!ev(v.a);
        case 'rand':
          return chooseInt(ev(v.a), ev(v.b));
        case 'fn':
          if (v.f === 'round') return Math.round(Number(ev(v.a)));
          break;
        case 'attr':
          return this.targets(v.t, ctx)[0]?.attrs?.get(v.n) ?? 0;
        case 'prop':
          if (v.o === 'function' && v.p === 'result') return ctx.last ?? 0;
          if (v.o === 'world' && v.p === 'time') return this.time;
          if (v.o === 'player' && v.p === 'run_time') return this.time + (this.extraTime || 0);
          if (v.o === 'player' && Object.hasOwn(this.player, v.p)) return this.player[v.p];
          if (v.o === 'block' && 'xyz'.split('').includes(v.p))
            return this.targets(v.t, ctx)[0]?.p?.['xyz'.indexOf(v.p)] ?? 0;
          break;
        case 'count':
          if (v.w === 'all') return 1;
          if (v.w === 'alive') return +(this.player.health > 0);
          if (v.w === 'team' || v.w === 'role') return +(this.player[v.w] === v.t);
          if (v.w === 'var') return +compare(this.vars[v.n], v.op, v.v);
      }
      this.warn('No preview data for ' + nativeLabel(v) + ' · using zero');
      return 0;
    }
    if (!isExpr(v)) return v;
    const operand = (x) => this.getSource(x, ctx) ?? (Number.isFinite(Number(x)) ? Number(x) : String(x));
    let answer;
    switch (v.$studio) {
      case 'variable':
        answer = this.vars[v.name];
        break;
      case 'math':
      case 'and':
      case 'or':
      case 'compare':
        answer = calculate(operand(v.a), v.op, operand(v.b));
        break;
      case 'not':
        answer = +!operand(v.a);
        break;
      case 'round':
        answer = Math.round(Number(operand(v.a)));
        break;
      case 'random':
        answer = chooseInt(operand(v.a), operand(v.b));
        break;
      case 'player':
      case 'world':
      case 'function':
        answer = this.getSource(v.name, ctx);
        break;
      case 'count':
        answer =
          v.name === 'blocks'
            ? this.blocks.size
            : v.name === 'players'
              ? 1
              : this.getSource('dummies total', ctx);
        break;
      case 'attribute':
        answer = this.blocks.get(v.id)?.attrs?.get(v.name);
        break;
      case 'block': {
        const r = this.blocks.get(v.id);
        if (!r) break;
        if (/^[rs]?[xyz]$/.test(v.name))
          answer = r[v.name.length === 1 ? 'p' : v.name[0]]?.['xyz'.indexOf(v.name.at(-1))] ?? 0;
        else
          answer = {
            'dummy health': r.hp ?? 100,
            'dummy is alive': +((r.hp ?? 100) > 0),
            'is moving': +(r.moving > this.time),
            transparency: r.transparency || 0,
          }[v.name];
        break;
      }
      case 'saved':
        answer = this.store.get(v.name);
        break;
    }
    if (answer === undefined) {
      this.warn('No preview data for ' + exprText(v) + ' · using constant');
      return v.base;
    }
    return answer;
  }
  text(v, ctx) {
    return String(v ?? '')
      .replace(/\{([^}]+)\}/g, (all, k) => this.getSource(k, ctx) ?? all)
      .slice(0, 4096);
  }
  assign(name, v, ctx) {
    if (!Object.hasOwn(this.vars, name)) {
      this.warn('Unknown variable ' + name);
      return;
    }
    if (typeof v === 'string') v = v.slice(0, 4096);
    const def = this.m.logic_vars.find((x) => x.name === name);
    if (def?.kind === 'number' && typeof v === 'number')
      v = clamp(v, def.min ?? -Infinity, def.max ?? Infinity);
    if (!Object.is(v, this.vars[name])) {
      this.dirtyScene = true;
      this.vars[name] = v;
      this.log(name + ' = ' + v);
      this.emit('ev.var', (c) => c.name === name, ctx);
    }
  }
  property(r, prop, value) {
    if (/^[rs]?[xyz]$/.test(prop)) {
      const key = prop.length === 1 ? 'p' : prop[0];
      (r[key] ??= [0, 0, 0])['xyz'.indexOf(prop.at(-1))] = Number(value);
    } else if (
      ['visible', 'collide', 'transparency', 'reflectance', 'enabled', 'material', 'color'].includes(prop)
    )
      r[prop === 'color' ? 'c' : prop] = value;
  }
  ui(t, c, ctx) {
    this.dirtyScene = true;
    const screen = this.m.hud?.screens?.find((s) => s.id === (c.screen ?? c.target?.s));
    if (!screen) {
      this.warn('Pick a UI screen');
      return;
    }
    if (t === 'ui.show' || t === 'ui.hide') {
      screen.start = t === 'ui.show';
      this.log(screen.name + (screen.start ? ' shown' : ' hidden'));
      return;
    }
    const el = screen.els.find((x) => x.id === c.target?.e);
    if (!el) {
      this.warn('Pick a UI element');
      return;
    }
    this.changedHud.add(el);
    if (t === 'ui.text') el.text = this.text(c.text, ctx);
    else if (t === 'ui.visible') el.shown = c.on;
    else if (['x', 'y', 'rot', 'w', 'h', 'alpha', 'shown', 'bar'].includes(c.prop || 'bar'))
      el[c.prop || 'bar'] = c.value;
    if (t !== 'ui.bind') this.log(el.name + ' · ' + (el.text || c.value || 'updated'));
  }
  async prompt(t, c, ctx) {
    return new Promise((resolve) => {
      this.questions.push({ t, c, ctx, resolve });
      if (!this.testing && this.questions.length === 1) this.ask();
    });
  }
  ask() {
    const root = $('#question');
    root.replaceChildren();
    if (!this.questions.length) return;
    const { t, c, ctx, resolve } = this.questions[0];
    const done = (value) => {
      this.questions.shift();
      resolve(value);
      this.ask();
    };
    root.innerHTML = '<p>' + esc(this.text(c.speaker, ctx)) + ' · ' + esc(this.text(c.text, ctx)) + '</p>';
    if (t === 'st.ask') {
      for (const p of ['a', 'b', 'c'])
        if (c[p] && c[p] !== '-') {
          const b = document.createElement('button');
          b.textContent = this.text(c[p], ctx);
          b.onclick = () => done(p);
          root.append(b);
        }
    } else {
      const el = document.createElement('input'),
        b = document.createElement('button');
      b.textContent = 'OK';
      b.onclick = () => done(el.value);
      root.append(el, b);
      el.focus();
    }
  }
  async run(n, ctx) {
    if (!this.active() || ctx.returned) return;
    if (this.paused) await this.wait(0.001);
    if (!this.active()) return;
    if (++this.steps > 1200 || (this.testing && ++this.totalSteps > 12000)) {
      this.paused = true;
      if (!this.testing) $('#pause').textContent = 'RESUME';
      throw Error('Too many steps without a delay. Add WAIT.');
    }
    const t = n.t,
      c = Object.fromEntries(Object.entries(n.c).map(([k, v]) => [k, this.value(v, ctx)]));
    const el = !this.testing && ctx.index === gi && boxes.get(n.id)?.el;
    if (el && !ctx.quiet) {
      el.classList.add('pulse');
      clearTimeout(el.glow);
      el.glow = setTimeout(() => el.classList.remove('pulse'), 330);
    }
    if (isEvent(t) || !ctx.quiet)
      this.log(
        spec(t).title + (c.key && typeof c.key === 'string' ? ' ' + c.key : c.name ? ' ' + c.name : ''),
      );
    let port = 'then',
      yes;
    const current = this.vars[c.name];
    const add = (val, x = c.value) => (c.mode === 'add' ? Number(val || 0) + Number(x) : x);
    switch (t) {
      case 'fl.wait':
        await this.wait(c.seconds);
        break;
      case 'fl.once':
      case 'fl.cooldown':
        if ((this.cool.get(n) || 0) > this.time + 1e-7) {
          this.log('Blocked · ' + spec(t).title);
          return;
        }
        this.cool.set(n, t === 'fl.once' ? Infinity : this.time + Number(c.seconds));
        break;
      case 'fl.chance':
        yes = Math.random() * 100 < Number(c.percent);
        break;
      case 'fl.if':
        yes = compare(c.a, c.op, c.b);
        break;
      case 'fl.ifvar':
        yes = compare(current, c.op, c.value);
        break;
      case 'fl.ifkey':
        yes = this.keys.has(c.key);
        break;
      case 'fl.ifteam':
        yes = this.player.team === c.team;
        break;
      case 'fl.ifrole':
        yes = this.player.role === c.role;
        break;
      case 'fl.ray':
        this.warn('Raycast is simulated as MISS');
        port = 'miss';
        break;
      case 'fl.each':
      case 'fl.pick': {
        const match =
          !c.skip &&
          (c.who === 'everyone' ||
            (c.who === 'team' && this.player.team === c.team) ||
            (c.who === 'alive' && this.player.health > 0) ||
            (c.who === 'where' && compare(this.vars[c.wname], c.wop, c.wvalue)));
        if (t === 'fl.pick') port = match ? 'found' : 'none';
        else {
          if (match) await this.next(n, ctx, 'loop');
          port = 'done';
        }
        break;
      }
      case 'fl.swap':
        this.warn('No second player in preview');
        break;
      case 'fl.repeat':
      case 'fl.for':
      case 'fl.forever':
      case 'fl.eachblock': {
        const objects = t === 'fl.eachblock' ? this.targets(c.target, ctx) : null;
        const total = objects
          ? objects.length
          : t === 'fl.repeat'
            ? clamp(Math.floor(c.count), 0, 100)
            : t === 'fl.for'
              ? c.step
                ? Math.floor((c.to - c.from) / c.step) + 1
                : 0
              : Infinity;
        const prior = [ctx.loop, ctx.each];
        let burst = 0;
        for (let i = 0; i < total && this.active() && !ctx.returned; i++) {
          const before = this.time;
          ctx.quiet = burst > 0;
          ctx.loop = t === 'fl.for' ? Number(c.from) + i * Number(c.step) : i + 1;
          if (objects) ctx.each = objects[i].id;
          if (t === 'fl.for') this.assign(c.name, ctx.loop, ctx);
          await this.next(n, ctx, 'loop');
          if (this.time > before) burst = 0;
          else if (++burst > 500 && t !== 'fl.forever') {
            this.warn('Loop stopped · add a WAIT');
            return;
          } else if (t === 'fl.forever') {
            if (!this.connections.get(n)?.get('loop')?.length) {
              this.warn('Loop stopped · no LOOP connection');
              return;
            }
            this.warn('Preview polls a no-delay loop every 0.1s. Add WAIT for Workshop.');
            await this.wait(0.1);
          }
        }
        [ctx.loop, ctx.each] = prior;
        ctx.quiet = false;
        port = 'done';
        break;
      }
      case 'fl.call': {
        const fn = this.events.find((e) => e.n.t === 'ev.func' && e.n.c.name === c.name);
        if (fn) {
          const result = this.fire(fn, ctx);
          if (c.wait) ctx.last = await result;
        } else this.warn('Function not found · ' + c.name);
        break;
      }
      case 'fl.return':
        ctx.result = this.text(c.value, ctx);
        ctx.returned = true;
        return;
      case 'dt.set':
        this.assign(c.name, c.value, ctx);
        break;
      case 'dt.add':
        this.assign(c.name, Number(current || 0) + Number(c.value), ctx);
        break;
      case 'dt.change':
        this.assign(c.name, calculate(current, c.op, c.value), ctx);
        break;
      case 'dt.flip':
        this.assign(c.name, +!current, ctx);
        break;
      case 'dt.random':
        this.assign(c.name, chooseInt(c.a, c.b), ctx);
        break;
      case 'dt.reset':
        this.assign(c.name, this.m.logic_vars?.find((v) => v.name === c.name)?.start ?? 0, ctx);
        break;
      case 'dt.text':
        this.assign(c.name, this.text(c.text, ctx), ctx);
        break;
      case 'dt.send':
        this.emit('ev.message', (x) => x.name === c.name, ctx);
        break;
      case 'st.ask':
        port = await this.prompt(t, c, ctx);
        break;
      case 'st.input': {
        const answer = await this.prompt(t, c, ctx);
        this.assign(c.name, answer, ctx);
        yes = c.answer === '-' || c.answer === answer;
        break;
      }
      case 'pl.say':
      case 'st.say':
      case 'st.objective':
        this.show(this.text(c.text, ctx));
        break;
      case 'pl.stat':
        if (typeof c.stat === 'string' && !['__proto__', 'prototype', 'constructor'].includes(c.stat))
          this.player[c.stat] = add(this.player[c.stat]);
        break;
      case 'pl.health':
      case 'pl.kill': {
        const old = this.player.health;
        this.player.health = t === 'pl.kill' ? 0 : Math.max(0, add(old));
        if (this.player.health === 0 && old > 0) {
          this.player.deaths++;
          this.emit('ev.death', undefined, ctx);
        }
        break;
      }
      case 'pl.time':
        this.extraTime = (this.extraTime || 0) + Number(c.value);
        break;
      case 'pl.launch':
        this.player['up speed'] = add(this.player['up speed'], c.vy);
        this.player.speed = Math.hypot(c.vx, c.vz);
        break;
      case 'pl.teleport': {
        const r = this.targets(c.target, ctx)[0];
        if (r) [this.player.x, this.player.y, this.player.z] = r.p;
        break;
      }
      case 'gm.gravity':
        this.player.gravity = c.value;
        break;
      case 'gm.team':
        this.player.team = c.team;
        this.player['team number'] = c.team;
        break;
      case 'gm.role':
        if (this.player.role !== c.role) {
          this.player.role = c.role;
          this.player['role number'] = c.role;
          this.emit('ev.role', undefined, ctx);
        }
        break;
      case 'gm.lives':
        this.player.lives = add(this.player.lives);
        break;
      case 'gm.freeze':
        this.player.frozen = c.on;
        break;
      case 'gm.eliminate':
        this.player['is eliminated'] = 1;
        this.emit('ev.out', undefined, ctx);
        break;
      case 'gm.revive':
        this.player['is eliminated'] = 0;
        this.player.health = this.player['max health'];
        this.emit('ev.spawn', undefined, ctx);
        break;
      case 'gm.start':
      case 'gm.finish':
        this.round = t === 'gm.start' ? 'start' : 'end';
        if (this.round === 'start') this.roundNo = (this.roundNo || 0) + 1;
        this.emit('ev.round', (x) => x.phase === this.round, ctx);
        break;
      default:
        if (isEvent(t)) break;
        if (t.startsWith('ui.')) this.ui(t, c, ctx);
        else if (t.startsWith('bk.')) {
          this.dirtyScene = true;
          const rows = this.targets(c.target, ctx);
          if (!rows.length) this.warn('No block target for ' + spec(t).title);
          for (const r of rows) {
            switch (t) {
              case 'bk.move':
              case 'bk.rotate':
              case 'bk.return': {
                const initial = this.startBlocks.get(r.id);
                const from = { p: [...r.p], r: [...(r.r || [0, 0, 0])] },
                  to = {};
                if (t === 'bk.return') {
                  to.p = [...initial.p];
                  to.r = [...(initial.r || [0, 0, 0])];
                } else {
                  const key = t === 'bk.move' ? 'p' : 'r';
                  to[key] = from[key].map((a, i) => a + Number((c.offset || c.degrees)[i]));
                }
                if (c.seconds > 0)
                  this.tweens.set(r, {
                    from,
                    to,
                    start: this.time,
                    duration: Number(c.seconds),
                    ease: c.ease,
                  });
                else {
                  this.tweens.delete(r);
                  Object.assign(r, to);
                }
                r.moving = this.time + Number(c.seconds);
                this.log(objName(r) + ' → ' + (to.p || to.r).join(', '));
                break;
              }
              case 'bk.stop':
                this.tweens.delete(r);
                r.moving = 0;
                break;
              case 'bk.color':
                r.c = c.color;
                break;
              case 'bk.visible':
                r.visible = c.on;
                break;
              case 'bk.collide':
                r.collide = c.on;
                break;
              case 'bk.open':
                r.visible = r.collide = false;
                if (c.seconds > 0)
                  this.wait(c.seconds).then(() => {
                    r.visible = r.collide = true;
                    this.dirtyScene = true;
                  });
                break;
              case 'bk.attr':
                (r.attrs ??= new Map()).set(c.name, c.value);
                break;
              case 'bk.set':
                this.property(
                  r,
                  c.prop,
                  c.prop === 'color'
                    ? c.color
                    : c.prop === 'material'
                      ? c.material
                      : ['visible', 'collide', 'enabled'].includes(c.prop)
                        ? c.on
                        : c.value,
                );
                break;
              case 'bk.dstat':
                if (c.stat === 'max_health') r.maxHp = add(r.maxHp ?? 100);
                else this.warn('Trace only · ' + c.stat);
                break;
              case 'bk.dhealth': {
                const old = r.hp ?? 100;
                r.hp = add(old);
                if (old > 0 && r.hp <= 0)
                  this.emit('ev.dummy', (x) => x.any || this.targets(x.target, ctx).includes(r), {
                    ...ctx,
                    hit: r.id,
                  });
                break;
              }
              case 'bk.drespawn':
                r.hp = r.maxHp || 100;
                break;
              default:
                this.warn('Trace only · ' + spec(t).title);
                break;
            }
          }
          if (c.wait && Number(c.seconds) > 0) await this.wait(c.seconds);
        } else if (t.startsWith('sv.') && c.key?.n) {
          this.warn('Saved data is temporary in preview');
          const key = c.key.n;
          this.store.set(
            key,
            t === 'sv.add'
              ? (this.store.get(key) || 0) + c.value
              : t === 'sv.text'
                ? this.text(c.text, ctx)
                : t === 'sv.reset'
                  ? 0
                  : c.value,
          );
        } else this.warn('Trace only · ' + spec(t).title);
    }
    if (!this.active()) return;
    if (yes !== undefined) port = yes ? 'yes' : 'no';
    if (port !== 'then' && !ctx.quiet) this.log('→ ' + upper(port));
    await this.next(n, ctx, port);
  }
}
function startRun() {
  closeAll();
  if (tab !== 'logic') changeTab('logic');
  if (sim) stopRun();
  const run = (sim = new Preview(map));
  const root = $('#runner');
  root.hidden = false;
  document.body.classList.add('running');
  $('#play').innerHTML = '■ STOP';
  $('#play').className = 'black';
  root.innerHTML =
    '<div class="row"><h3 class="grow">LOGIC PREVIEW</h3><span class="micro" id="clock"></span><button id="pause">PAUSE</button><button id="restart">RESET</button></div><div class="row"><button id="viewlogic" class="grow active">LOGIC</button><button id="viewscene" class="grow">SCENE</button></div><p>Press a mapped key or trigger an event. “Trace only” effects don’t run here.</p><div class="row wrap" id="keys"></div><div class="row"><select class="grow" id="eventPick" aria-label="Event">' +
    run.events
      .map(
        ({ n, index }, i) =>
          '<option value="' +
          i +
          '">' +
          esc(
            spec(n.t).title +
              ' ' +
              (n.c.name || n.c.key || '') +
              ' · #' +
              n.id +
              ' / ' +
              ownerName(map.logic[index].owner),
          ) +
          '</option>',
      )
      .join('') +
    '</select><button id="trigger" class="yellow">TRIGGER</button></div><div id="question" class="row wrap"></div><h4>LIVE VALUES</h4><div id="monitor"></div><div class="row"><h4 class="grow">TRACE</h4><button id="clear">CLEAR</button></div><div id="trace"></div><button id="end">STOP PREVIEW</button>';
  for (const key of new Set(run.events.filter((e) => e.n.t === 'ev.key').map((e) => e.n.c.key))) {
    const b = document.createElement('button');
    b.textContent = key;
    b.className = 'paper';
    b.onpointerdown = (e) => {
      b.setPointerCapture(e.pointerId);
      run.press(key, true);
    };
    b.onpointerup = b.onpointercancel = () => run.press(key, false);
    b.onclick = (e) => {
      if (e.detail === 0) {
        run.press(key, true);
        run.press(key, false);
      }
    };
    $('#keys').append(b);
  }
  $('#trigger').disabled = !run.events.length;
  $('#trigger').onclick = () => {
    if (!run.paused) run.fire(run.events[+$('#eventPick').value]);
  };
  $('#pause').onclick = () => {
    run.paused = !run.paused;
    run.keys.clear();
    $('#pause').textContent = run.paused ? 'RESUME' : 'PAUSE';
  };
  $('#restart').onclick = startRun;
  $('#end').onclick = stopRun;
  $('#clear').onclick = () => $('#trace').replaceChildren();
  $('#viewscene').onclick = () => runScene(true);
  $('#viewlogic').onclick = () => runScene(false);
  run.oldView = { ...view };
  fitGraph();
  run.begin();
  if (run.m.hud?.screens?.some((s) => s.start && brushScreen(s))) runScene(true);
}
function stopRun() {
  if (!sim) return;
  const run = sim;
  if (run.scene) runScene(false);
  sim = null;
  run.stop();
  $('#runner').hidden = true;
  $('#runner').replaceChildren();
  $('#message').hidden = true;
  document.body.classList.remove('running');
  $('#play').innerHTML = icon('play') + 'RUN';
  $('#play').className = 'yellow';
  icons();
  view = run.oldView;
  applyView();
}
