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
const studio = runInNewContext(js.join('\n') + '\n({Preview, validate, checks, experimental, observedHudLimit})', {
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
});
test('the graph fits on one screen with no preview-only expressions', { skip: !supported }, () => {
  const map = load();
  assert.equal(studio.checks(map).length, 0);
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
      for (const value of Object.values(c)) assert.ok(depth(value) <= 4);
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

test('a keyboard-only player can draw, erase, predict, and reset', { skip: !supported }, async (t) => {
  const { run, elements, element, advance, key, initial } = startPad(t);
  await key('K', 100);
  assert.equal(element('Status').text, 'Draw a digit first');
  await key('Y', 100);
  assert.equal(element('Result').text, '7');
  assert.equal(element('Score 7').bar, 100);
  await key('L', 8);
  assert.deepEqual(elements.filter((e) => /^Row \d+$/.test(e.name)).map((e) => e.text), initial);
  for (const k of 'TFHG') await key(k);
  assert.equal(run.vars.cy, 5);
  assert.equal(run.vars.cx, 14);
  await key('J');
  assert.ok(run.vars.r5 > 0);
  await key('U');
  assert.equal(run.vars.r5, 0);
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
