'use strict';
// Only ID lookups go over the network. Never fetch URLs from a project. Keep
// thumbnail data, local files, and decoded geometry outside the export/undo tree.
const AssetCache = (() => {
  const local = /^http:\/\/127\.0\.0\.1:4877[345]$/.test(location.origin);
  const cloud = location.origin === 'http://127.0.0.1:48775';
  let session = '';
  if (cloud) {
    session = new URLSearchParams(location.hash.slice(1)).get('assets') || '';
    if (location.hash) history.replaceState(null, '', '/');
    try {
      if (session) sessionStorage.setItem('rl-asset-session', session);
      else session = sessionStorage.getItem('rl-asset-session') || '';
    } catch {}
  }
  const rememberKey = 'rl-asset-previews-v1-' + (local ? 'direct' : 'relay');
  const records = new Map();
  let controller = new AbortController(),
    enabled = false,
    busy = false;
  let catalog = new Map(),
    onUpdate = () => {},
    scheduled = false;
  const pending = new Set();
  function update() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      onUpdate();
    });
  }
  function record(key) {
    if (!records.has(key)) records.set(key, {});
    return records.get(key);
  }
  function release(item) {
    if (item.url) URL.revokeObjectURL(item.url);
    item.texture?.dispose();
    item.geometry?.dispose();
  }
  function reset(previews) {
    controller.abort();
    controller = new AbortController();
    busy = enabled = false;
    pending.clear();
    for (const item of records.values()) release(item);
    records.clear();
    catalog = new Map();
    enabled = previews ?? remembered();
  }
  function remember(value) {
    try {
      localStorage.setItem(rememberKey, value ? 'on' : 'off');
    } catch {
      toast('Browser storage unavailable. This setting lasts until you reopen the project.');
    }
  }
  function remembered() {
    try {
      return localStorage.getItem(rememberKey) === 'on';
    } catch {
      return false;
    }
  }
  function setEnabled(value) {
    if (!value) {
      const items = catalog;
      remember(false);
      reset(false);
      catalog = items;
    } else {
      enabled = true;
      load();
    }
    update();
  }
  function sync(items) {
    catalog = items;
    for (const [key, item] of records)
      if (!items.has(key)) {
        pending.delete(key);
        records.delete(key);
        release(item);
      }
    if (enabled) load();
  }
  async function bounded(response, limit) {
    if (!response.ok || !response.body || Number(response.headers.get('content-length')) > limit)
      throw Error(response.status === 429 ? 'Rate limited' : 'Preview unavailable');
    const reader = response.body.getReader(),
      parts = [];
    let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if ((size += value.length) > limit) throw Error('File too large');
        parts.push(value);
      }
    } finally {
      await reader.cancel().catch(() => {});
    }
    return new Blob(parts);
  }
  const remote = { credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer' };
  const signalFor = (scope, ms) => AbortSignal.any([scope.signal, AbortSignal.timeout(ms)]);
  async function lookup(ids, scope) {
    const size = catalog.size <= 24 ? '700x700' : '420x420';
    const response = await fetch(
      local
        ? '/assets/thumbs'
        : 'https://thumbnails.roproxy.com/v1/assets?assetIds=' +
            ids.join(',') +
            '&size=' +
            size +
            '&format=Png&isCircular=false',
      {
        ...remote,
        signal: signalFor(scope, 14000),
        ...(local
          ? {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ ids, size }),
            }
          : {}),
      },
    );
    const result = JSON.parse(await (await bounded(response, 160000)).text());
    if (!Array.isArray(result.data)) throw Error('No previews returned');
    return new Map(result.data.map((row) => [String(row?.targetId), row]));
  }
  function allowedUrl(url) {
    if (typeof url !== 'string' || url.length > 2048) return false;
    return /^https:\/\/(?:tr|t\d+)\.rbxcdn\.com\/[a-zA-Z0-9._/-]+$/.test(url);
  }
  async function picture(blob) {
    const bytes = new Uint8Array(await blob.slice(0, 24).arrayBuffer());
    const tag = String.fromCharCode(...bytes);
    const type = tag.startsWith('\x89PNG\r\n\x1a\n')
      ? 'png'
      : tag.startsWith('\xff\xd8\xff')
        ? 'jpeg'
        : tag.startsWith('RIFF') && tag.slice(8, 12) === 'WEBP'
          ? 'webp'
          : '';
    if (!type) throw Error('Choose a PNG, JPEG or WebP image.');
    const url = URL.createObjectURL(blob.slice(0, blob.size, 'image/' + type));
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
      if (!image.naturalWidth || image.naturalWidth * image.naturalHeight > 4096 * 4096) throw Error();
      return { url, image };
    } catch {
      URL.revokeObjectURL(url);
      throw Error('Image unreadable or over 16 megapixels.');
    }
  }
  async function fetchOne(key, row, scope) {
    const item = records.get(key);
    if (!item || scope !== controller || item.linked) return;
    const state = row?.state;
    if (state !== 'Completed' || !allowedUrl(row.imageUrl)) {
      item.status =
        state === 'Blocked' ? 'Blocked by Roblox' : state === 'Pending' ? 'Still processing' : 'Unavailable';
      update();
      return;
    }
    try {
      const response = await fetch(row.imageUrl, { ...remote, signal: signalFor(scope, 18000) });
      const pic = await picture(await bounded(response, 5 * 1024 * 1024));
      if (scope !== controller || records.get(key) !== item || item.linked) return release(pic);
      Object.assign(item, pic, { status: 'Preview' });
    } catch {
      if (!item.linked) item.status = 'Image failed';
    }
    update();
  }
  async function pump(scope) {
    if (busy) return;
    busy = true;
    while (scope === controller && pending.size) {
      let keys = Array.from(pending).slice(0, 25);
      keys.forEach((key) => pending.delete(key));
      for (let attempt = 0; keys.length && attempt < 3; attempt++) {
        try {
          if (attempt) await new Promise((resolve) => setTimeout(resolve, attempt * 1400));
          if (scope !== controller) return;
          const rows = await lookup(keys, scope);
          if (scope !== controller) return;
          const retry = [],
            queue = [];
          for (const key of keys) {
            const row = rows.get(key);
            if (attempt < 2 && ['Pending', 'InReview', 'TemporarilyUnavailable'].includes(row?.state))
              retry.push(key);
            else queue.push(key);
          }
          await Promise.all(
            Array.from({ length: 5 }, async () => {
              while (queue.length && scope === controller) {
                const key = queue.shift();
                await fetchOne(key, rows.get(key), scope);
              }
            }),
          );
          keys = retry;
        } catch (err) {
          if (scope !== controller) return;
          const limited = err.message === 'Rate limited';
          for (const key of [...keys, ...pending]) {
            const item = records.get(key);
            if (item && !item.image) item.status = limited ? 'Rate limited' : 'Connection failed';
          }
          pending.clear();
          break;
        }
      }
    }
    if (scope === controller) {
      busy = false;
      update();
    }
  }
  function load(retry = false, chosen = '') {
    if (!enabled) return;
    const ids = chosen ? [chosen] : catalog.keys();
    for (const key of ids) {
      if (!catalog.has(key)) continue;
      const old = records.get(key);
      if (old?.image || old?.status === 'Loading' || (old?.status && !retry)) continue;
      if (!chosen && records.size >= 96 && !old) continue;
      const item = record(key);
      item.status = 'Loading';
      pending.add(key);
    }
    if (pending.size) {
      pump(controller);
      update();
    }
  }
  function texture(key) {
    const item = records.get(key);
    if (!item?.image) return null;
    if (!item.texture) {
      const tex = new Stage3D.Texture(item.image);
      tex.colorSpace = Stage3D.SRGBColorSpace;
      tex.needsUpdate = true;
      item.texture = tex;
    }
    return item.texture;
  }
  async function link(key, file, mesh = false) {
    const scope = controller;
    if (!catalog.has(key)) return;
    if (file && file.size > 12 * 1024 * 1024) throw Error('Choose a file under 12 MB.');
    if (!file) {
      if (!cloud || !mesh) throw Error('Use the local launcher.');
      const response = await fetch('/assets/mesh', {
        ...remote,
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Asset-Session': session },
        body: JSON.stringify({ id: key }),
        signal: signalFor(scope, 30000),
      });
      if (!response.ok)
        throw Error(
          {
            401: 'Open Start 3D.cmd with a valid Roblox Open Cloud key.',
            403: 'Roblox denied access to this mesh.',
            404: 'No mesh found for this ID.',
            415: 'This asset is not a supported FileMesh.',
            429: 'Roblox rate limit. Retry later.',
          }[response.status] || 'Could not load this mesh.',
        );
      file = await bounded(response, 12 * 1024 * 1024);
    }
    const result = mesh
      ? {
          geometry: await WorkshopMesh.read(await file.arrayBuffer(), file.name),
          source: file.name || 'Roblox',
        }
      : { ...(await picture(file)), linked: true, status: 'Local image' };
    if (scope !== controller || !catalog.has(key)) return release(result);
    const item = record(key);
    if (mesh) item.geometry?.dispose();
    else {
      release({ ...item, geometry: null });
      delete item.texture;
      delete item.tints;
    }
    Object.assign(item, result);
    update();
  }
  function unlink(key) {
    const item = records.get(key);
    if (!item) return;
    if (item.geometry) {
      item.geometry.dispose();
      delete item.geometry;
      delete item.source;
    } else if (item.linked) {
      release(item);
      records.delete(key);
      load(true, key);
    }
    update();
  }
  return {
    local,
    cloud,
    reset,
    sync,
    load,
    texture,
    link,
    unlink,
    setEnabled,
    remember,
    remembered,
    get enabled() {
      return enabled;
    },
    get busy() {
      return busy;
    },
    get: (key) => records.get(key),
    listen: (fn) => (onUpdate = fn),
  };
})();
