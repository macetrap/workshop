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
const studio = runInNewContext(js.join('\n') + '\n({Preview, validate, checks, experimental, observedHudLimit, nodeOverflow, firstLongUiText, reviewChecks})', {
  window: { addEventListener() {} },
  document: {
    querySelector: () => ({ addEventListener() {} }),
    documentElement: { hasAttribute: () => false },
  },
  location: { search: '' }, URLSearchParams, TextEncoder, structuredClone, clearInterval,
});
const supported = typeof zlib.zstdDecompressSync === 'function';
function load(encoded = code) {
  const bytes = zlib.zstdDecompressSync(Buffer.from(encoded.slice(5), 'base64'));
  return studio.validate(JSON.parse(bytes.toString()));
}

test('the keyboard download and bundled example contain the same Workshop code', () => {
  assert.match(code, /^RLW1:[A-Za-z0-9+/]+=*$/);
  assert.equal(code, browserCode);
  assert.equal(code, source('Digit-Lab-3.txt'));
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
function startPad(t, map = load()) {
  const run = new studio.Preview(map, true);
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
    run.totalSteps = 0; // Keep the test runner's per-action guard independent of prior keystrokes.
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
  assert.equal(element('Row 6').text, '○'.repeat(14) + '◙' + '○'.repeat(13));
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
  await key('J');
  assert.equal(element('Result').text, '?', 'starting a new stroke immediately clears stale scores');
  assert.ok(elements.filter((e) => e.t === 'bar').every((e) => !e.bar));
  await key('L', 8);
  assert.equal(element('Result').text, '?');
  assert.ok(elements.filter((e) => e.t === 'bar').every((e) => !e.bar));
});

test('clearing mid-read cancels the previous result and allows another read', { skip: !supported }, async (t) => {
  const { run, elements, element, advance, key, initial } = startPad(t);
  run.press('Y', true);
  run.press('Y', false);
  await advance(18);
  assert.equal(run.vars.busy, 2);
  await key('L', 100);
  assert.equal(element('Result').text, '?');
  assert.deepEqual(elements.filter((e) => /^Row \d+$/.test(e.name)).map((e) => e.text), initial);
  assert.ok(elements.filter((e) => e.t === 'bar').every((e) => !e.bar));
  await key('Y', 100);
  assert.equal(element('Result').text, '7');
});

test('SET TEXT review measures encoded bytes without altering the setting', () => {
  const node = { id: 32, t: 'ui.text', c: { text: '○'.repeat(20) } };
  const project = { logic: [{ nodes: [] }, { nodes: [node] }] };
  assert.equal(studio.firstLongUiText(project), null);
  node.c.text += '+';
  const issue = studio.firstLongUiText(project);
  assert.deepEqual([issue.i, issue.id, issue.bytes], [1, 32, 61]);
  assert.equal(node.c.text, '○'.repeat(20) + '+');
  node.t = 'dt.text';
  assert.equal(studio.firstLongUiText(project), null);
});

// Model the clipping seen on import. This is deliberately confined to the test.
// The editor should preserve the original code, including long text.
function withShortTextFields(map) {
  for (const n of map.logic.flatMap((g) => g.nodes)) {
    if (n.t !== 'ui.text' && n.t !== 'dt.text') continue;
    const clipped = Buffer.from(n.c.text).subarray(0, 60).toString();
    n.c.text = clipped.includes('\uFFFD') ? '###' : clipped;
  }
  return map;
}
test('the recording’s short rows reproduce on v2 and stay full on v3', { skip: !supported }, async (t) => {
  const old = load(source('Digit-Lab-2.txt'));
  assert.equal(studio.firstLongUiText(old).bytes, 84);
  const prev = startPad(t, withShortTextFields(old));
  await prev.key('L', 10);
  assert.equal(prev.element('Row 1').text, '○'.repeat(20));
  assert.equal(prev.element('Row 6').text, '###');
  const map = load();
  assert.equal(studio.firstLongUiText(map), null);
  const { run, element, key, initial } = startPad(t, withShortTextFields(map));
  assert.equal(element('Title').text, 'DIGIT LAB  3');
  assert.equal(initial[5], '○'.repeat(14) + '◘' + '○'.repeat(13));
  for (let cycle = 0; cycle < 4; cycle++) {
    await key('Y', 100);
    assert.equal(element('Result').text, '7');
    for (let y = 0; y < 28; y++) {
      const text = element('Row ' + (y + 1)).text;
      const bits = ['l', 'r'].map((half) => run.vars[half + y].toString(2).padStart(14, '0')).join('');
      assert.match(text, /^[○●◘◙]{28}$/u);
      assert.equal(text.replace(/[○◘]/gu, '0').replace(/[●◙]/gu, '1'), bits);
    }
    await key('L', 10);
    for (let y = 0; y < 28; y++) {
      assert.equal(element('Row ' + (y + 1)).text, initial[y]);
      assert.equal(run.vars['l' + y] + run.vars['r' + y], 0);
    }
    assert.equal(element('Result').text, '?');
    assert.equal(element('Tool').text, 'PEN UP');
  }
});

test('clear cancels a held movement until a fresh press', { skip: !supported }, async (t) => {
  const { run, key, element, initial, advance } = startPad(t);
  await key('J');
  run.press('G', true);
  await advance(30);
  assert.ok(run.vars.cy > 6);
  await key('L', 35);
  run.press('G', false);
  assert.deepEqual([run.vars.cx, run.vars.cy, run.vars.pen], [14, 5, 0]);
  for (let y = 0; y < 28; y++) assert.equal(element('Row ' + (y + 1)).text, initial[y]);
  await key('G', 16);
  assert.equal(run.vars.cy, 6);
  await key('K', 90);
  assert.equal(element('Status').text, 'Draw a digit first');
});

test('keyboard strokes stay put when centering, retrying or reading again', { skip: !supported }, async (t) => {
  const { run, key, element, initial, advance } = startPad(t);
  const go = async (x, y) => {
    for (const [k, delta] of [
      [x < run.vars.cx ? 'F' : 'H', Math.abs(x - run.vars.cx)],
      [y < run.vars.cy ? 'T' : 'G', Math.abs(y - run.vars.cy)],
    ]) for (let i = 0; i < delta; i++) await key(k);
    assert.deepEqual([run.vars.cx, run.vars.cy], [x, y]);
  };
  const rows = () => initial.map((_, i) => element('Row ' + (i + 1)).text);
  const stroke = async ([[x, y], ...path]) => {
    await go(x, y);
    await key('J');
    for (const point of path) await go(...point);
    await key('J');
  };
  // Horizontal caps on a 1, a small 5 to the right of center, and a stepped 7.
  const samples = [
    [1, [[[9, 5], [16, 5]], [[14, 5], [14, 18]], [[12, 18], [22, 18]]]],
    [5, [[[21, 5], [14, 5], [14, 11], [22, 11], [22, 16], [15, 16]]]],
    [7, [[[3, 4], [22, 4], [22, 8], [17, 8], [17, 10], [14, 10], [14, 13],
      [11, 13], [11, 16], [8, 16], [8, 19], [6, 19], [6, 21], [3, 21]]]],
  ];
  for (const [digit, lines] of samples) {
    await key('L', 10);
    for (const line of lines) await stroke(line);
    const before = rows();
    run.press('K', true);
    run.press('K', false);
    await advance(20);
    assert.equal(run.vars.busy, 2);
    await key('K', 110);
    assert.equal(element('Result').text, String(digit));
    assert.deepEqual(rows(), before);
    await key('K', 90);
    assert.equal(element('Result').text, String(digit));
    assert.deepEqual(rows(), before);
  }
});

test('a missing paint message, lost reset timer or stalled sample can recover', { skip: !supported }, async (t) => {
  const { run, key, element, advance, initial } = startPad(t);
  const events = run.events;
  const interrupt = (name) => {
    run.events = events.filter((e) => e.n.t !== 'ev.message' || e.n.c.name !== name);
    assert.ok(run.events.length < events.length);
  };
  const press = (k) => {
    run.press(k, true);
    run.press(k, false);
  };
  interrupt('Save row');
  press('J');
  await advance(3);
  assert.equal(run.vars.busy, 1);
  run.events = events;
  await advance(26);
  assert.equal(run.vars.busy, 0);
  await key('G');
  assert.equal(run.vars.cy, 6);
  assert.ok(run.vars.r6 > 0);
  await advance(35);
  press('L');
  await advance(1);
  assert.equal(run.vars.busy, 3);
  assert.equal(run.timers.length, 1);
  run.timers.length = 0; // Drop the original reset continuation.
  await key('L', 25);
  assert.equal(run.vars.r6, 0);
  for (let i = 0; i < 28; i++) assert.equal(element('Row ' + (i + 1)).text, initial[i]);
  interrupt('Patch 1');
  press('Y');
  await advance(95);
  assert.equal(run.vars.busy, 2);
  run.events = events;
  await key('K', 110);
  assert.equal(element('Result').text, '7');
});
