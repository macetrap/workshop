// node --test tests/digit-keys.test.mjs (Node 22.15+ with Zstandard).
// Exercise the downloadable Workshop graph in the real single-player simulator.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import * as zlib from 'node:zlib';

const source = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8').trim();
const code = source('Digit-Lab-Roblox.txt');
const browserCode = runInNewContext(source('js/digit-keys.js') + '\ndigitKeysCode');
const js = ['library', 'model', 'graph', 'panels', 'sim'].map((name) => source('js/' + name + '.js'));
const studio = runInNewContext(js.join('\n') + '\n({Preview, validate, checks, experimental, observedHudLimit, nodeOverflow, reviewChecks})', {
  window: { addEventListener() {} },
  document: {
    querySelector: () => ({ addEventListener() {} }),
    documentElement: { hasAttribute: () => false },
  },
  location: { search: '' }, URLSearchParams, structuredClone, clearInterval,
});
const supported = typeof zlib.zstdDecompressSync === 'function';
function load() {
  const bytes = zlib.zstdDecompressSync(Buffer.from(code.slice(5), 'base64'));
  return studio.validate(JSON.parse(bytes.toString()));
}

test('the keyboard download and bundled example contain the same Workshop code', () => {
  assert.match(code, /^RLW1:[A-Za-z0-9+/]+=*$/);
  assert.equal(code, browserCode);
  assert.equal(code, source('Digit-Lab-2.txt'));
  assert.ok(code.length < 25000);
});
test('the import warning counts nodes across graphs and points to the first excess node', () => {
  const group = (count) => ({ nodes: Array.from({ length: count }, (_, i) => ({ id: (i + 1) * 16 })) });
  const project = { logic: [group(1000), group(0), group(500)] };
  assert.equal(studio.nodeOverflow(project), null);
  project.logic.push(group(0), group(1));
  assert.equal(studio.nodeOverflow(project).i, 4);
  assert.equal(studio.nodeOverflow(project).id, 16);
  project.logic[0] = group(999);
  project.logic[2] = group(502);
  assert.equal(studio.nodeOverflow(project).i, 2);
  assert.equal(studio.nodeOverflow(project).id, 502 * 16);
  assert.equal(project.logic[2].nodes.length, 502);
});
test('the graph fits on one screen with no preview-only expressions', { skip: !supported }, () => {
  const map = load();
  assert.equal(studio.checks(map).length, 0);
  assert.equal(studio.reviewChecks(map).length, 0);
  assert.ok(map.logic.flatMap((g) => g.nodes).length <= 1300);
  assert.ok(map.logic.flatMap((g) => g.wires).length < 1500);
  assert.ok(Buffer.byteLength(JSON.stringify(map)) < 250000);
  for (const { nodes } of map.logic) {
    assert.ok(nodes.length > 0);
    const local = nodes.filter((n) => n.t === 'ev.func').map((n) => n.c.name);
    for (const n of nodes) {
      if (n.t === 'fl.call') assert.ok(local.includes(n.c.name) && n.c.wait);
      if (n.t === 'dt.text') assert.ok(!n.c.text.includes('{' + n.c.name + '}'));
    }
  }
  assert.equal(studio.experimental(map).length, 0);
  assert.equal(map.hud.screens.length, 1);
  const entries = map.hud.screens[0].els;
  assert.ok(entries.length <= studio.observedHudLimit);
  assert.equal(entries.filter((e) => /^Row \d+$/.test(e.name)).length, 28);
  assert.ok(map.logic_vars.length <= 100);
  function depth(v) {
    if (!v || typeof v !== 'object') return 0;
    if (v.k === 'math') return 1 + Math.max(depth(v.a), depth(v.b));
    return 0;
  }
  for (const { nodes } of map.logic)
    for (const { c } of nodes)
      for (const value of Object.values(c)) assert.ok(depth(value) <= 3);
});
function startPad(t) {
  const run = new studio.Preview(load(), true);
  t.after(() => run.stop());
  run.log = () => {};
  run.begin();
  const elements = run.m.hud.screens[0].els;
  const element = (name) => elements.find((e) => e.name === name);
  const flush = () => new Promise((resolve) => setImmediate(resolve));
  async function advance(frames) {
    await flush();
    for (let i = 0; i < frames; i++) {
      run.tick();
      await flush();
    }
    assert.equal(run.paused, false, [...run.warnings].join(', '));
    assert.equal(run.warnings.size, 0);
  }
  async function key(k, frames = 1) {
    run.press(k, true);
    run.press(k, false);
    await advance(frames);
    assert.equal(run.vars.busy, 0);
  }
  const initial = elements.filter((e) => /^Row \d+$/.test(e.name)).map((e) => e.text);
  return { run, elements, element, advance, key, initial };
}

test('blank paper, the sample and clearing work without mouse input', { skip: !supported }, async (t) => {
  const { elements, element, key, initial } = startPad(t);
  await key('K', 100);
  assert.equal(element('Status').text, 'Draw a digit first');
  await key('Y', 100);
  assert.equal(element('Result').text, '7');
  assert.equal(element('Score 7').bar, 100);
  await key('L', 8);
  assert.deepEqual(elements.filter((e) => /^Row \d+$/.test(e.name)).map((e) => e.text), initial);
});

test('a new direction gets its own repeat delay', { skip: !supported }, async (t) => {
  const { run, key, advance } = startPad(t);
  await key('T', 9);
  run.press('H', true);
  await advance(7);
  assert.equal(run.vars.cx, 15);
  assert.equal(run.vars.cy, 4);
  await advance(12);
  run.press('H', false);
  assert.ok(run.vars.cx > 15);
  const stop = run.vars.cx;
  await advance(20);
  assert.equal(run.vars.cx, stop);
});

test('a keyboard-only player can draw, erase, predict, and reset', { skip: !supported }, async (t) => {
  const { run, elements, element, advance, key, initial } = startPad(t);
  for (const k of 'TFHG') await key(k);
  assert.equal(run.vars.cy, 5);
  assert.equal(run.vars.cx, 14);
  await key('J');
  assert.ok(run.vars.r5 > 0);
  assert.equal(element('Row 6').text, '○'.repeat(14) + 'X' + '○'.repeat(13));
  await key('U');
  assert.equal(run.vars.r5, 0);
  assert.equal(element('Row 6').text, initial[5]);
  await key('J');
  run.press('G', true);
  await advance(94);
  run.press('G', false);
  assert.ok(run.vars.cy > 19 && run.vars.cy < 25);
  await key('K', 100);
  assert.equal(element('Result').text, '1');
  await key('L', 8);
  assert.equal(element('Result').text, '?');
  assert.ok(elements.filter((e) => e.t === 'bar').every((e) => !e.bar));
});

test('clearing mid-read cancels the previous result and allows another read', { skip: !supported }, async (t) => {
  const { run, elements, element, advance, key, initial } = startPad(t);
  run.press('Y', true);
  run.press('Y', false);
  await advance(4);
  assert.equal(run.vars.busy, 2);
  await key('L', 100);
  assert.equal(element('Result').text, '?');
  assert.deepEqual(elements.filter((e) => /^Row \d+$/.test(e.name)).map((e) => e.text), initial);
  assert.ok(elements.filter((e) => e.t === 'bar').every((e) => !e.bar));
  await key('Y', 100);
  assert.equal(element('Result').text, '7');
});
