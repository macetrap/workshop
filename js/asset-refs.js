'use strict';
// Index references without changing the project. Library IDs and Roblox asset IDs
// belong to different namespaces (e.g. img = "c:48" references hud.images).
const AssetRefs = (() => {
  const digits = /^[1-9]\d{0,18}$/;
  function id(value) {
    if (typeof value === 'number') return Number.isSafeInteger(value) && value > 0 ? String(value) : '';
    if (typeof value !== 'string' || value.length > 1024) return '';
    const text = value.trim();
    if (digits.test(text)) return text;
    const uri = /^rbxassetid:\/\/([1-9]\d{0,18})$/i.exec(text);
    if (uri) return uri[1];
    if (/^rbxthumb:\/\//i.test(text)) {
      const params = new URLSearchParams(text.slice(11));
      const key = params.get('id');
      return /^asset$/i.test(params.get('type')) && digits.test(key) ? key : '';
    }
    if (!/^https?:\/\//i.test(text)) return '';
    try {
      const u = new URL(text);
      if (!/^(?:www\.|create\.|assetdelivery\.)?roblox\.com$/i.test(u.hostname)) return '';
      const key = /^\/(?:v1\/)?asset\/?$/i.test(u.pathname)
        ? u.searchParams.get('id')
        : /^\/(?:library|catalog|store\/asset|marketplace\/asset|v[12]\/assetId)\/(\d+)(?:\/|$)/i.exec(
            u.pathname,
          )?.[1];
      return digits.test(key) ? key : '';
    } catch {
      return '';
    }
  }
  const aliases = {
    Image: 'image img icon thumbnail photo picture logo imagelabel imagebutton',
    Texture:
      'texture tex texturemap colormap normalmap metalnessmap roughnessmap skyboxbk skyboxdn skyboxft skyboxlf skyboxrt skyboxup',
    Decal: 'decal',
    Mesh: 'mesh meshpart filemesh',
    Sound: 'sound audio music',
    Animation: 'animation anim',
    Model: 'model',
    Video: 'video',
    Asset: 'asset robloxasset roblox content',
  };
  const kinds = new Map();
  for (const [kind, names] of Object.entries(aliases))
    for (const key of names.split(' ')) kinds.set(key, kind);
  const norm = (key) => key.toLowerCase().replace(/[_ -]/g, '');
  function kindOf(key, parent) {
    const k = norm(key);
    if (
      parent === 'mesh' &&
      [
        'mid',
        'ms',
        'msid',
        'msh',
        'mshid',
        'mesh',
        'm',
        'meshasset',
        'meshassetid',
        'meshpartid',
        'filemeshid',
      ].includes(k)
    )
      return 'Mesh';
    if (parent === 'mesh' && ['tid', 'tx', 'tex', 'texid', 'texture', 'textureid'].includes(k))
      return 'Texture';
    if (
      parent === 'decal' &&
      ['tex', 'texid', 'image', 'img', 'texture', 'textureid', 'decal', 'did'].includes(k)
    )
      return 'Decal';
    const label = k.replace(/id$/, '');
    const kind = kinds.get(label) || kinds.get(label.replace(/asset$/, ''));
    if (kind === 'Asset' && kinds.has(parent)) return kinds.get(parent);
    return kind;
  }
  function library(hud, type) {
    const source = type === 'Sound' ? hud?.sounds : hud?.images;
    return Array.isArray(source) ? source.filter((x) => x && typeof x === 'object') : [];
  }
  const entryId = (item) => id(item?.asset ?? item?.assetId ?? item?.asset_id ?? item?.src);
  function libraries(hud) {
    const lookup = {};
    for (const type of ['Image', 'Sound']) {
      lookup[type] = new Map(library(hud, type).map((item) => [String(item.id), entryId(item)]));
    }
    return lookup;
  }
  function resolve(value, type, lookup) {
    const ref = typeof value === 'string' && /^c:(\d+)$/i.exec(value.trim());
    if (ref) return lookup[type === 'Sound' ? 'Sound' : 'Image'].get(ref[1]) || '';
    return id(value);
  }
  function rowInfo(r) {
    const result = {};
    for (const [field, value] of Object.entries(r)) {
      const kind = kindOf(field, r.t);
      if (!kind || !id(value)) continue;
      if (kind === 'Mesh') result.mesh = field;
      else if (['Decal', 'Texture', 'Image'].includes(kind)) result.texture ??= field;
    }
    return result;
  }
  function scan(project) {
    const items = new Map();
    const lookup = libraries(project.hud);
    function add(key, type, location) {
      if (!key) return;
      let item = items.get(key);
      if (!item) {
        item = { id: key, kinds: new Set(), uses: [], names: [], total: 0 };
        items.set(key, item);
      }
      item.kinds.add(type);
      if (location.library) {
        if (location.label && item.names.length < 8) item.names.push(location.label);
      } else {
        item.total++;
        if (item.uses.length < 100) item.uses.push(location);
      }
    }
    for (const type of ['Image', 'Sound']) {
      for (const item of library(project.hud, type))
        add(entryId(item), type, { library: true, label: String(item.name || '') });
    }
    function visit(obj, location, parent = '', depth = 0, inherited) {
      // Workshop numeric expression trees can contain hundreds of thousands of operands.
      if (!obj || depth > 24 || typeof obj !== 'object' || obj.k === 'math') return;
      for (const [field, value] of Object.entries(obj)) {
        if (value == null || field === 'id' || typeof value === 'boolean') continue;
        const type =
          kindOf(field, parent) || (Array.isArray(obj) || field === 'value' ? inherited : undefined);
        if (typeof value === 'object') {
          visit(value, location, typeof value.t === 'string' ? value.t : '', depth + 1, type);
        } else if (
          type ||
          (typeof value === 'string' && /^(rbxassetid|rbxthumb|https?):\/\//i.test(value.trim()))
        ) {
          const key = resolve(value, type, lookup);
          if (key) add(key, type || 'Asset', { ...location, field });
        }
      }
    }
    for (const row of project.rows) visit(row, { label: objName(row), row: row.id }, row.t);
    for (const [index, screen] of (project.hud?.screens || []).entries())
      for (const el of screen.els)
        visit(el, { label: screen.name + ' / ' + (el.name || el.t), screen: index, element: el.id }, el.t);
    for (const [graph, g] of project.logic.entries())
      for (const node of g.nodes)
        visit(node.c, { label: spec(node.t).title + ' #' + node.id, graph, node: node.id });
    const { rows, logic, hud, ...rest } = project;
    const { images, sounds, screens, ...other } = hud || {};
    visit(other, { label: 'HUD settings' });
    visit(rest, { label: 'Project settings' });
    return items;
  }
  return { id, scan, rowInfo, resolve, library, libraries, entryId };
})();
