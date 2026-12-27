'use strict';
// Static preview of user-supplied Wavefront OBJ and Roblox FileMesh data.
// Layout reference: https://devforum.roblox.com/t/326114
// Read only geometry, vertex normals and UVs. Never open a referenced material,
// external path, embedded script, or texture URL.
const WorkshopMesh = (() => {
  const limit = 300000;
  const text = new TextDecoder();
  function check(ok) {
    if (!ok) throw Error('Invalid or unsupported mesh. Use a static OBJ or Roblox .mesh file.');
  }
  function size(n) {
    check(n > 0 && n <= limit && Number.isInteger(n));
    return n;
  }
  function xyz(data, i, count) {
    const values = data.slice(i, i + count).map(Number);
    check(values.length === count && values.every(Number.isFinite));
    return values;
  }
  function obj(bytes) {
    const vertices = [],
      normals = [],
      uv = [],
      p = [],
      n = [],
      t = [],
      ix = [],
      seen = new Map();
    let missing = false;
    function resolve(pool, idx) {
      const i = Number(idx);
      check(i && Number.isInteger(i) && i <= pool.length && i >= -pool.length);
      return pool[i > 0 ? i - 1 : pool.length + i];
    }
    function vertex(spec) {
      const [a, b, c] = spec.split('/');
      const sign = spec.includes('-');
      if (!sign && seen.has(spec)) return seen.get(spec);
      const index = size(p.length / 3 + 1) - 1;
      if (!sign) seen.set(spec, index);
      p.push(...resolve(vertices, a));
      if (!c) missing = true;
      n.push(...(c ? resolve(normals, c) : [0, 0, 0]));
      t.push(...(b ? resolve(uv, b) : [0, 0]));
      return index;
    }
    for (const line of text.decode(bytes).split('\n')) {
      check(line.length < 200000);
      const parts = line.split('#', 1)[0].trim().split(/\s+/);
      if (parts[0] === 'v') vertices.push(xyz(parts, 1, 3));
      if (parts[0] === 'vn') normals.push(xyz(parts, 1, 3));
      if (parts[0] === 'vt') uv.push(xyz(parts, 1, 2));
      check(Math.max(vertices.length, normals.length, uv.length) <= limit);
      if (parts[0] !== 'f') continue;
      check(parts.length >= 4);
      const face = parts.slice(1).map(vertex);
      for (let i = 2; i < face.length; i++) ix.push(face[0], face[i - 1], face[i]);
      check(ix.length <= limit * 3);
    }
    return { p, n: missing ? null : n, t, ix };
  }
  function legacy(bytes) {
    const source = text.decode(bytes).trim();
    const count = size(Number(source.split(/\s/, 1)[0]));
    const p = [],
      t = [],
      n = [],
      ix = [];
    check(count * 3 <= limit);
    for (const m of source.matchAll(/\[([^\]]+)\]/g)) {
      const list = ix.length % 3;
      const values = xyz(m[1].split(','), 0, list === 2 ? 2 : 3);
      if (!list) p.push(...values);
      if (list === 1) n.push(...values);
      if (list === 2) t.push(...values);
      ix.push(ix.length);
      check(ix.length <= count * 9);
    }
    check(ix.length === count * 9);
    ix.length = count * 3;
    return { p, n, t, ix };
  }
  // Decode Draco in an isolated, short-lived worker with the bundled decoder.
  async function unpack(event) {
    try {
      const { raw, wasm, limit } = event.data;
      const d = await DracoDecoderModule({ wasmBinary: wasm });
      const buffer = new d.DecoderBuffer(),
        decoder = new d.Decoder(),
        mesh = new d.Mesh();
      buffer.Init(raw, raw.byteLength);
      if (
        decoder.GetEncodedGeometryType(buffer) !== d.TRIANGULAR_MESH ||
        !decoder.DecodeBufferToMesh(buffer, mesh).ok()
      )
        throw Error();
      const count = mesh.num_points(),
        faces = mesh.num_faces();
      if (count > limit || faces > limit || !count || !faces) throw Error();
      function values(type, components, id) {
        const i = decoder.GetAttributeId(mesh, type);
        const field = i >= 0 ? decoder.GetAttribute(mesh, i) : decoder.GetAttributeByUniqueId(mesh, id);
        if (!field?.ptr || field.num_components() !== components) return null;
        const floats = new d.DracoFloat32Array();
        if (
          !decoder.GetAttributeFloatForAllPoints(mesh, field, floats) ||
          floats.size() !== components * count
        )
          throw Error();
        const out = new Float32Array(floats.size());
        for (let j = 0; j < out.length; j++) out[j] = floats.GetValue(j);
        d.destroy(floats);
        return out;
      }
      const p = values(d.POSITION, 3, 0),
        n = values(d.NORMAL, 3, 1),
        t = values(d.TEX_COORD, 2, 2);
      if (!p) throw Error();
      const ix = new Uint32Array(faces * 3),
        face = new d.DracoInt32Array();
      for (let f = 0; f < faces; f++) {
        if (!decoder.GetFaceFromMesh(mesh, f, face)) throw Error();
        for (let j = 0; j < 3; j++) ix[f * 3 + j] = face.GetValue(j);
      }
      postMessage({ p, n, t, ix });
    } catch {
      postMessage(null);
    }
  }
  async function draco(raw) {
    const url = URL.createObjectURL(
      new Blob([WorkshopDraco.wrapper, '\nself.onmessage = ', unpack.toString(), ';'], {
        type: 'text/javascript',
      }),
    );
    let worker, timer;
    try {
      worker = new Worker(url);
      const wasm = Uint8Array.from(atob(WorkshopDraco.wasm), (c) => c.charCodeAt(0));
      return await new Promise((resolve, reject) => {
        function fail() {
          reject(Error('Cannot decode this Draco mesh. Try a static OBJ.'));
        }
        timer = setTimeout(fail, 12000);
        worker.onerror = fail;
        worker.onmessage = (e) => (e.data ? resolve(e.data) : fail());
        worker.postMessage({ raw, wasm, limit });
      });
    } finally {
      clearTimeout(timer);
      worker?.terminate();
      URL.revokeObjectURL(url);
    }
  }
  async function binary(buffer, base, version) {
    const data = new DataView(buffer),
      end = buffer.byteLength;
    const u16 = (i) => data.getUint16(i, true),
      u32 = (i) => data.getUint32(i, true),
      f32 = (i) => data.getFloat32(i, true);
    let vStart,
      verts,
      faces,
      fStart,
      stride = 40,
      lod,
      lodCount = 0,
      out,
      compressed;
    if (version < 6) {
      const header = u16(base);
      check(header >= { 2: 12, 3: 16, 4: 24, 5: 24 }[version]);
      vStart = base + header;
      if (version <= 3) {
        stride = data.getUint8(base + 2);
        check([36, 40].includes(stride) && data.getUint8(base + 3) === 12);
        if (version === 3) lodCount = u16(base + 6);
      } else lodCount = u16(base + 12);
      const start = base + (version === 3 ? 8 : 4);
      verts = size(u32(start));
      faces = size(u32(start + 4));
      fStart = vStart + stride * verts + (version >= 4 && u16(base + 14) ? 8 * verts : 0);
      lod = fStart + faces * 12;
    } else {
      let chunks = 0;
      while (base < end) {
        check(++chunks <= 1000 && base + 16 <= end);
        const tag = text
          .decode(new Uint8Array(buffer, base, 8))
          .replace(/\0/g, '')
          .trim();
        const format = u32(base + 8),
          len = u32(base + 12),
          start = base + 16;
        base = start + len;
        check(base <= end);
        if (tag === 'COREMESH') {
          check(!compressed && !verts);
          if (format === 2) {
            const length = u32(start);
            check(length > 0 && length <= len - 4);
            compressed = new Int8Array(buffer, start + 4, length);
          } else {
            check(format === 1);
            verts = size(u32(start));
            vStart = start + 4;
            fStart = vStart + stride * verts + 4;
            faces = size(u32(fStart - 4));
            check(fStart + faces * 12 <= base);
          }
        } else if (tag === 'LODS' && format === 1) {
          lodCount = u32(start + 3);
          lod = start + 7;
          check(lod + lodCount * 4 <= base);
        }
      }
    }
    if (compressed) {
      out = await draco(compressed);
      faces = out.ix.length / 3;
    } else {
      check(verts && faces && fStart + 12 * faces <= end);
      const p = new Float32Array(verts * 3),
        n = new Float32Array(verts * 3),
        t = new Float32Array(verts * 2);
      for (let v = 0; v < verts; v++) {
        const start = vStart + stride * v;
        for (let j = 0; j < 3; j++) {
          p[v * 3 + j] = f32(start + 4 * j);
          n[v * 3 + j] = f32(start + 12 + 4 * j);
        }
        t[v * 2] = f32(start + 24);
        t[v * 2 + 1] = f32(start + 28);
      }
      const ix = new Uint32Array(faces * 3);
      for (let j = 0; j < ix.length; j++) ix[j] = u32(fStart + 4 * j);
      out = { p, n, t, ix };
    }
    if (lodCount > 1) {
      const last = u32(lod + 4);
      check(lod + 4 * lodCount <= end && u32(lod) === 0 && last > 0 && last <= faces);
      out.ix = out.ix.slice(0, last * 3);
    }
    if (out.t) for (let i = 1; i < out.t.length; i += 2) out.t[i] = 1 - out.t[i];
    return out;
  }
  async function read(buffer, name = '') {
    check(buffer.byteLength <= 12 * 1024 * 1024);
    const bytes = new Uint8Array(buffer),
      header = /^version ([1-7])\.0[01]\r?\n/.exec(text.decode(bytes.subarray(0, 16)));
    check(header || /\.obj$/i.test(name));
    let result;
    try {
      result = !header
        ? obj(bytes)
        : header[1] === '1'
          ? legacy(bytes.subarray(header[0].length))
          : await binary(buffer, header[0].length, Number(header[1]));
    } catch (e) {
      if (e instanceof RangeError) check(false);
      throw e;
    }
    const { p, n, t, ix } = result;
    const count = size(p.length / 3);
    size(ix.length / 3);
    check(ix.every((i) => Number.isInteger(i) && i >= 0 && i < count));
    for (const a of [p, n, t]) if (a) check(a.every((v) => Number.isFinite(v) && Math.abs(v) < 1e10));
    const T = Stage3D,
      geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    if (t) geometry.setAttribute('uv', new T.Float32BufferAttribute(t, 2));
    geometry.setIndex(Array.from(ix));
    if (n && n.some(Boolean)) geometry.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
    else geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    const bounds = geometry.boundingBox.getSize(new T.Vector3());
    check(bounds.lengthSq() > 1e-16);
    geometry.center();
    geometry.scale(...bounds.toArray().map((d) => (d > 1e-8 ? 1 / d : 1)));
    geometry.userData.workshopAsset = true;
    return geometry;
  }
  return { read };
})();
