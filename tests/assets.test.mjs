// node --test tests/assets.test.mjs. All requests stay on loopback or use fixtures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { assetServer } from '../workshop-assets.mjs';
const source = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const refs = runInNewContext(source('js/asset-refs.js') + '\nAssetRefs', {
  URL,
  URLSearchParams,
  objName: (r) => r.t,
  spec: (t) => ({ title: t }),
});
test('separate project keys from Roblox IDs, including unused library entries and repeated IDs', () => {
  const m = {
    rows: [
      { t: 'mesh', id: 1, mid: 1086413449, tex: 1461576423 },
      { t: 'decal', id: 2, tex: 1818 },
      { t: 'prop', id: 3, pid: 'pillar' },
    ],
    hud: {
      images: [
        { id: 48, asset: '1818' },
        { id: 64, asset: '100000000000001' },
      ],
      sounds: [{ id: 48, asset: '9125402735' }],
      screens: [
        {
          name: 'HUD',
          id: 16,
          els: [
            { t: 'image', id: 32, img: 'c:48' },
            { t: 'button', id: 80, sound: 'b:Misc/BLIP' },
          ],
        },
      ],
    },
    logic: [{ nodes: [{ t: 'sn.play', id: 160, c: { sound: 'c:48', target: { k: 'block', id: 2 } } }] }],
    game: { gravity: 1200000 },
    world: { br: 8, fc: '111111' },
  };
  const before = JSON.stringify(m);
  const items = refs.scan(m);
  assert.equal(JSON.stringify(m), before);
  assert.deepEqual([...items.keys()].sort(), [
    '100000000000001',
    '1086413449',
    '1461576423',
    '1818',
    '9125402735',
  ]);
  assert.equal(items.get('1818').total, 2);
  assert.equal(items.get('1818').uses.find((u) => u.element === 32).screen, 0);
  assert.equal(items.get('9125402735').uses[0].node, 160);
  assert.equal(items.get('100000000000001').total, 0);
  assert.equal(refs.rowInfo(m.rows[0]).mesh, 'mid');
  assert.equal(refs.rowInfo(m.rows[0]).texture, 'tex');
});
test('only extract numeric IDs from supported Roblox forms', () => {
  for (const v of [
    'rbxassetid://1818',
    'rbxthumb://type=Asset&id=1818&w=420&h=420',
    'https://www.roblox.com/asset/?id=1818',
    'https://create.roblox.com/store/asset/1818/Example',
    '1818',
    1818,
  ])
    assert.equal(refs.id(v), '1818');
  for (const v of [
    0,
    -1,
    1.23,
    Number.MAX_SAFE_INTEGER + 1,
    'c:1818',
    'b:1818',
    'https://example.com/?id=1818',
    'https://roblox.com.example.com/asset/?id=1818',
    'rbxthumb://type=Avatar&id=1818',
    '1818&other=0',
    'javascript:1818',
  ])
    assert.equal(refs.id(v), '');
});
test('mesh reader checks face indices, ignores external materials, and keeps the highest detail level', async () => {
  const mesh = runInNewContext(
    source('assets/Stage3D.js') + '\n' + source('js/asset-mesh.js') + '\nWorkshopMesh',
    { TextDecoder },
  );
  const encode = (s) => new TextEncoder().encode(s).buffer;
  const obj = 'mtllib ignore.mtl\nv 0 0 0\nv 0 2 0\nv 0 2 3\nv 0 0 3\nf -4 -3 -2 -1\n';
  const g = await mesh.read(encode(obj), 'test.obj');
  assert.equal(g.index.count, 6);
  assert.equal(g.attributes.position.getY(0), -0.5);
  await assert.rejects(mesh.read(encode(obj + 'f 1 2 5'), 'a.obj'));
  await assert.rejects(mesh.read(encode('version 7.00\nCOREMESH')));
  const buf = new ArrayBuffer(13 + 16 + 3 * 40 + 24 + 12),
    view = new DataView(buf);
  new Uint8Array(buf).set(new TextEncoder().encode('version 3.01\n'));
  new Uint8Array(buf, 13).set([16, 0, 40, 12, 4, 0, 3, 0, 3, 0, 0, 0, 2, 0, 0, 0]);
  view.setFloat32(29 + 40, 1, true);
  view.setFloat32(29 + 80 + 4, 1, true);
  [0, 1, 2, 0, 1, 2, 0, 1, 2].forEach((v, i) => view.setUint32(149 + i * 4, v, true));
  assert.equal((await mesh.read(buf)).index.count, 3);
  view.setUint32(149, 4, true);
  await assert.rejects(mesh.read(buf));
});
test('asset launcher restricts requests and keeps the key on the delivery request only', async (t) => {
  const actual = globalThis.fetch;
  const calls = [];
  let link = 'https://c0.rbxcdn.com/sample';
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    calls.push({ url: String(url), opts });
    if (String(url).startsWith('https://thumbnails.roblox.com/'))
      return Response.json({ data: [{ targetId: 1818, state: 'Completed' }, { targetId: 444 }] });
    if (String(url).startsWith('https://apis.roblox.com/')) return Response.json({ location: link });
    return new Response('version 2.00\nexample');
  });
  const server = assetServer('fixture-key', 'session');
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const root = 'http://127.0.0.1:' + server.address().port;
  const post = (path, body, origin = root, session = 'session') =>
    actual(root + '/assets/' + path, {
      method: 'POST',
      headers: { origin, 'Content-Type': 'application/json', 'X-Asset-Session': session },
      body: JSON.stringify(body),
    });
  const query = { ids: ['1818'], size: '700x700' };
  assert.equal((await post('thumbs', query, 'https://example.org')).status, 403);
  assert.equal((await post('thumbs', { ...query, ids: ['1818&other'] })).status, 400);
  assert.equal((await post('thumbs', { ...query, ids: Array(26).fill('1818') })).status, 400);
  assert.equal((await post('mesh', { id: '1818' }, root, 'wrong')).status, 401);
  assert.equal((await post('mesh', { id: '../bad' })).status, 400);
  assert.equal(calls.length, 0);
  assert.deepEqual((await (await post('thumbs', query)).json()).data, [
    { targetId: 1818, state: 'Completed' },
  ]);
  assert.equal((await post('mesh', { id: '1086413449' })).status, 200);
  assert.match(calls[1].url, /^https:\/\/apis\.roblox\.com\/asset-delivery-api\/v1\/assetId\/1086413449$/);
  assert.deepEqual(
    calls.map((c) => c.opts.headers?.['x-api-key']),
    [undefined, 'fixture-key', undefined],
  );
  assert(calls.every((c) => c.opts.redirect === 'error'));
  for (const denied of [
    'https://rbxcdn.com.example.com/file',
    'http://c0.rbxcdn.com/file',
    'https://localhost:8080/',
  ]) {
    link = denied;
    assert.equal((await post('mesh', { id: '1086413449' })).status, 502);
    assert(calls.every((c) => c.url !== denied));
  }
});
