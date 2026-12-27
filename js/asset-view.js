'use strict';
// Media is a view of the current project. Selection, tools, and export still use
// the original rows and HUD elements.
const StudioAssets = (() => {
  let catalog = new Map(),
    lookup,
    lastMap,
    revision,
    repaintTimer,
    refreshDialog;
  const get = (key) => AssetCache.get(key);
  const assetName = (item) => item.names[0] || item.uses[0]?.label || [...item.kinds][0];
  const status = (key) =>
    get(key)?.geometry
      ? '3D mesh'
      : get(key)?.status || (AssetCache.enabled ? 'Load on select' : 'Previews off');
  function sync(force = false) {
    if (!map || (!force && lastMap === map && revision === projectRevision)) return;
    revision = projectRevision;
    lastMap = map;
    lookup = AssetRefs.libraries(map.hud);
    catalog = AssetRefs.scan(map);
    const control = $('#assets');
    control.title = 'Roblox assets · ' + catalog.size + ' IDs';
    control.classList.toggle('hasAssets', !!catalog.size);
    $('b', control).textContent = catalog.size || '';
    for (const b of $$('[data-open-assets]'))
      b.textContent = 'ROBLOX ASSETS' + (catalog.size ? '  ·  ' + catalog.size : '');
    AssetCache.sync(catalog);
  }
  function begin(previews) {
    clearTimeout(repaintTimer);
    lastMap = null;
    refreshDialog = null;
    AssetCache.reset(previews);
    sync();
  }
  function imageId(e) {
    return AssetRefs.resolve(e.img ?? e.image ?? e.imageId, 'Image', lookup);
  }
  function hudImage(el, e, edit = false) {
    const key = imageId(e),
      pic = get(key);
    el.classList.add('assetImage');
    el.dataset.asset = key;
    el.replaceChildren();
    if (!pic?.image) {
      if (edit) {
        el.classList.add('assetPlaceholder');
        const name = e.name || 'Image';
        el.textContent = name + ' · ' + (key ? status(key) : e.img ? 'Missing ID' : 'Choose image');
      }
      return;
    }
    el.classList.remove('assetPlaceholder');
    const tint = color(e.tint, 'ffffff').toLowerCase();
    let child;
    if (tint === 'ffffff') {
      child = pic.image.cloneNode();
      child.alt = e.name || 'Image';
      child.draggable = false;
    } else {
      // Multiply RGB while retaining the original alpha (including soft edges).
      if (!pic.tints) pic.tints = new Map();
      let source = pic.tints.get(tint);
      if (!source) {
        source = document.createElement('canvas');
        source.width = pic.image.naturalWidth;
        source.height = pic.image.naturalHeight;
        const ctx = source.getContext('2d');
        ctx.drawImage(pic.image, 0, 0);
        const alpha = ctx.getImageData(0, 0, source.width, source.height);
        const rgb = tint.match(/../g).map((v) => parseInt(v, 16) / 255);
        for (let i = 0; i < alpha.data.length; i += 4)
          for (let j = 0; j < 3; j++) alpha.data[i + j] *= rgb[j];
        ctx.putImageData(alpha, 0, 0);
        if (pic.tints.size >= 4) pic.tints.delete(pic.tints.keys().next().value);
        pic.tints.set(tint, source);
      }
      child = source.cloneNode();
      child.getContext('2d').drawImage(source, 0, 0);
    }
    const fit = String(e.fit).toLowerCase();
    child.style.objectFit =
      fit === 'stretch' ? 'fill' : ['crop', 'cover'].includes(fit) ? 'cover' : 'contain';
    child.style.opacity = clamp(1 - (Number(e.img_t) || 0), 0, 1);
    el.append(child);
  }
  function worldMesh(mesh, row) {
    const ref = AssetRefs.rowInfo(row);
    const key = AssetRefs.id(row[ref.mesh]);
    const tex = AssetRefs.id(row[ref.texture]);
    const T = Stage3D;
    const shape = get(key)?.geometry;
    const material = mesh.material;
    if (!material) return;
    if (shape) {
      mesh.geometry.dispose();
      mesh.geometry = shape;
      material.side = T.DoubleSide;
      material.color.setHex(parseInt(color(row.c, 'ffffff'), 16));
    } else if (key && get(key)?.image) {
      // A public thumbnail is a camera-facing card inside a faint bounding box.
      // Keep the box as the picking surface and the source of the transform gizmo.
      material.opacity = 0.13;
      material.transparent = true;
      material.depthWrite = false;
      const sprite = new T.Sprite(
        new T.SpriteMaterial({ map: AssetCache.texture(key), transparent: true, depthWrite: false }),
      );
      sprite.raycast = () => {};
      mesh.add(sprite);
      mesh.userData.preview = true;
      return;
    }
    if (!tex || !get(tex)?.image || (row.t === 'mesh' && !shape)) return;
    const texture = AssetCache.texture(tex);
    if (row.t === 'decal') {
      mesh.geometry.dispose();
      mesh.geometry = new T.PlaneGeometry(1, 1).rotateY(Math.PI);
      material.dispose();
      mesh.material = new T.MeshBasicMaterial({
        map: texture,
        transparent: true,
        side: T.DoubleSide,
        color: parseInt(color(row.c, 'ffffff'), 16),
        alphaTest: 0.005,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      });
    } else {
      material.map = texture;
      material.transparent = true;
      material.color.setHex(parseInt(color(row.c, 'ffffff'), 16));
    }
  }
  function flatImage(ctx, row) {
    const ref = AssetRefs.rowInfo(row);
    const image = get(AssetRefs.id(row[ref.mesh] ?? row[ref.texture]))?.image;
    if (!image) return;
    const w = row.s[0],
      h = row.t === 'decal' && Math.abs(Math.sin((row.r?.[0] || 0) * rad)) > 0.7 ? row.s[1] : row.s[2];
    ctx.drawImage(image, row.p[0] - w / 2, row.p[2] - h / 2, w, h);
  }
  function stamp(el, key) {
    const value = get(key);
    el.replaceChildren();
    if (value?.image) {
      const img = value.image.cloneNode();
      img.draggable = false;
      img.alt = 'Asset ' + key;
      el.append(img);
    } else el.textContent = status(key);
  }
  function redraw() {
    if (!map) return;
    if ($('#assetGallery')) refreshDialog?.();
    for (const tile of $$('[data-asset-tile]')) stamp(tile, tile.dataset.assetTile);
    // Don't discard a move in progress or interrupt an active paint stroke.
    clearTimeout(repaintTimer);
    repaintTimer = setTimeout(() => {
      if (build.drag || stroke || $('.hudEl:active')) {
        redraw();
        return;
      }
      if (
        map.rows
          .slice(0, 2500)
          .some((r) => r.t === 'decal' || r.t === 'mesh' || r.tex || Object.keys(AssetRefs.rowInfo(r)).length)
      )
        refreshScene();
      if (tab === 'ui') paintHud();
      if (sim?.scene) {
        sim.hudKey = null;
        paintRun(sim);
      }
    }, 85);
  }
  AssetCache.listen(redraw);
  function jump(use) {
    closeModal();
    if (use.screen != null) {
      screenIndex = use.screen;
      elementId = use.element;
      changeTab('ui');
      $('.list .active', $('#left'))?.scrollIntoView({ block: 'nearest' });
    } else if (use.row != null) {
      activeObject = use.row;
      build.inspector = true;
      if (innerWidth <= 840) build.list = false;
      changeTab('build');
      if (activeRow()) focusParts([activeRow()]);
    } else if (use.graph != null) {
      switchGraph(use.graph, false);
      const n = getNode(use.node);
      if (n) {
        select([use.node]);
        fitGraph([n], 1.4);
      }
    }
  }
  function tile(root, key, title) {
    if (!key) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'assetTile paper';
    b.innerHTML =
      '<span class="assetThumb" data-asset-tile="' +
      key +
      '"></span><span>' +
      esc(title) +
      '<small>' +
      key +
      '</small></span>';
    b.title = 'Open asset ' + key;
    b.onclick = () => show(key);
    stamp(b.firstChild, key);
    root.append(b);
  }
  function browse(root) {
    const b = document.createElement('button');
    b.className = 'paper assetBrowse';
    b.dataset.openAssets = '';
    b.textContent = 'ROBLOX ASSETS' + (catalog.size ? '  ·  ' + catalog.size : '');
    b.onclick = () => show();
    root.append(b);
  }
  function imageFields(root, e) {
    const key = imageId(e);
    tile(root, key, 'VIEW IMAGE');
    const pick = document.createElement('select');
    pick.setAttribute('aria-label', 'Project image');
    pick.add(new Option('No image', ''));
    for (const entry of AssetRefs.library(map.hud, 'Image'))
      if (entry.id != null)
        pick.add(
          new Option(
            (entry.name || 'Image') + ' · ' + (AssetRefs.entryId(entry) || 'Missing ID'),
            'c:' + entry.id,
          ),
        );
    if (e.img && !Array.from(pick.options).some((o) => o.value === String(e.img)))
      pick.add(new Option(String(e.img), String(e.img)));
    pick.value = e.img || '';
    pick.onchange = () => {
      modify(() => {
        e.img = pick.value;
      }, false);
      sync();
      uiPanel();
    };
    root.append(pick);
    const add = document.createElement('button');
    add.className = 'assetBrowse';
    add.textContent = '+ USE ROBLOX IMAGE ID';
    add.onclick = () =>
      modalValue('ROBLOX IMAGE OR DECAL ID', key, (value) => {
        const asset = AssetRefs.id(value);
        if (!asset) throw Error('Enter a Roblox asset ID or rbxassetid:// link.');
        const h = map.hud;
        if (h.images != null && !Array.isArray(h.images)) throw Error('Unknown image library format.');
        const existing = h.images?.find((x) => AssetRefs.entryId(x) === asset && x?.id != null);
        const next = Math.max(
          Number(h.next) || 16,
          nextId(
            [
              ...h.screens.flatMap((s) => [s, ...s.els]),
              ...AssetRefs.library(h, 'Image'),
              ...AssetRefs.library(h, 'Sound'),
            ].filter((x) => Number.isSafeInteger(x.id)),
          ),
        );
        if (!Number.isSafeInteger(next + 16)) throw Error('Invalid library counter.');
        modify(() => {
          if (!existing) {
            (h.images ??= []).push({ id: next, name: 'IMAGE ' + (h.images.length + 1), asset });
            h.next = next + 16;
          }
          e.img = 'c:' + (existing?.id ?? next);
        }, false);
        sync();
        uiPanel();
      });
    root.append(add);
    const fit = document.createElement('select');
    fit.setAttribute('aria-label', 'Image fit');
    for (const mode of new Set(['fit', 'stretch', 'crop', e.fit].filter(Boolean)))
      fit.add(new Option('Image · ' + upper(mode), mode));
    fit.value = e.fit || 'fit';
    fit.onchange = () => {
      modify(() => {
        e.fit = fit.value;
      }, false);
      paintHud();
    };
    root.append(fit);
    propBox(root, e, 'tint', 'Tint', 'ffffff', paintHud, 'color');
    propBox(root, e, 'img_t', 'Fade', 0, paintHud);
  }
  function partFields(root, r) {
    const info = AssetRefs.rowInfo(r);
    function field(name, label) {
      tile(root, AssetRefs.id(r[name]), label);
      const el = document.createElement('label');
      el.innerHTML = '<span>' + label + '</span><input inputmode="numeric" placeholder="Roblox ID">';
      const input = el.lastChild;
      input.value = r[name] ?? '';
      input.onchange = () => {
        const key = AssetRefs.id(input.value);
        if (input.value.trim() && !key) {
          input.value = r[name] ?? '';
          return toast('Enter a valid Roblox asset ID.');
        }
        modify(() => {
          if (!key) delete r[name];
          else
            r[name] = typeof r[name] === 'string' || !Number.isSafeInteger(Number(key)) ? key : Number(key);
        }, false);
        sync();
        refreshScene();
        buildPanel();
      };
      root.append(el);
    }
    if (info.mesh || r.t === 'mesh') {
      field(info.mesh || 'mesh', 'Mesh');
      const note = document.createElement('small');
      note.className = 'assetTip';
      note.textContent = 'Mesh IDs use inferred field names. Verify in Redliner.';
      root.append(note);
    }
    if (info.texture || ['mesh', 'decal'].includes(r.t))
      field(info.texture || 'tex', r.t === 'decal' ? 'Decal' : 'Texture');
  }
  // Reuse the main WebGL context. Copy one rendered frame to the gallery and
  // immediately restore the editing camera, even if rendering fails.
  let stopTurntable = () => {};
  function turntable(root, key, item, geometry) {
    stopTurntable();
    const T = Stage3D;
    const surface = document.createElement('canvas');
    surface.tabIndex = 0;
    surface.setAttribute('aria-label', '3D preview. Drag or use arrow keys to rotate.');
    root.append(surface);
    const ctx = surface.getContext('2d');
    const usedRow = item.uses.find((u) => u.row != null)?.row;
    const projectRow = map.rows.find((r) => r.id === usedRow);
    const src = projectRow || {};
    const texture = AssetCache.texture(AssetRefs.id(src[AssetRefs.rowInfo(src).texture]));
    const material = new T.MeshStandardMaterial({
      color: parseInt(color(src.c, texture ? 'ffffff' : 'cdd6e4'), 16),
      roughness: 0.74,
      side: T.DoubleSide,
      map: texture,
      transparent: !!texture,
    });
    const preview = new T.Scene(),
      group = new T.Group(),
      model = new T.Mesh(geometry, material);
    const scale = src.s || [1, 1, 1];
    const max = Math.max(0.01, ...scale.map(Math.abs));
    model.scale.set(...scale.map((v) => v / max));
    group.add(model);
    const light = new T.DirectionalLight(0xfff1dd, 2.4);
    light.position.set(4, 6, 4);
    preview.add(group, new T.HemisphereLight(0xffffff, 0xa4b6d1, 1.7), light);
    const angle = (get(key).angle ??= { x: 0.16, y: -0.46 });
    function draw() {
      if (!surface.isConnected || !renderer) return;
      const target = renderer.domElement,
        size = Math.min(target.width, target.height);
      if (!size) return;
      const width = root.clientWidth,
        height = root.clientHeight;
      if (!width || !height) return;
      const ratio = Math.min(width / height, target.width / target.height);
      const w = Math.min(target.width, target.height * ratio),
        h = w / ratio;
      const cam = new T.PerspectiveCamera(42, target.width / target.height, 0.01, 25);
      cam.position.z = (2.25 * target.height) / Math.min(w, h);
      group.rotation.set(angle.x, angle.y, 0);
      try {
        renderer.render(preview, cam);
        surface.width = Math.round(width * 1.5);
        surface.height = Math.round(height * 1.5);
        const fit = Math.min(surface.width / w, surface.height / h);
        ctx.drawImage(
          target,
          (target.width - w) / 2,
          (target.height - h) / 2,
          w,
          h,
          (surface.width - fit * w) / 2,
          (surface.height - fit * h) / 2,
          fit * w,
          fit * h,
        );
      } finally {
        renderer.render(scene, camera);
      }
    }
    let last = null;
    function rotate(dx, dy) {
      angle.y += dx;
      angle.x = clamp(angle.x + dy, -Math.PI / 2, Math.PI / 2);
      draw();
    }
    surface.onpointerdown = (e) => {
      surface.setPointerCapture(e.pointerId);
      last = e;
    };
    surface.onlostpointercapture = () => (last = null);
    surface.onpointermove = (e) => {
      if (!last || last.pointerId !== e.pointerId) return;
      rotate((e.clientX - last.clientX) * 0.012, (e.clientY - last.clientY) * 0.012);
      last = e;
    };
    surface.onkeydown = (e) => {
      const delta = {
        ArrowUp: [0, -0.15],
        ArrowDown: [0, 0.15],
        ArrowRight: [0.15, 0],
        ArrowLeft: [-0.15, 0],
      }[e.key];
      if (delta) {
        e.preventDefault();
        rotate(...delta);
      }
    };
    const resize = new ResizeObserver(draw);
    resize.observe(root);
    draw();
    stopTurntable = () => {
      resize.disconnect();
      material.dispose();
      stopTurntable = () => {};
    };
  }
  function close() {
    refreshDialog = null;
    stopTurntable();
  }
  function show(initial = '') {
    sync(true);
    const C = AssetCache;
    const source = C.local ? 'your local launcher to Roblox' : 'RoProxy (a third-party service) to Roblox';
    modal(
      'ROBLOX ASSETS',
      '<div id="assetGallery"><div class="assetNotice"><div><strong id="assetCount"></strong>' +
        '<p id="assetDisclosure">Load public previews by sending asset IDs through ' +
        source +
        '. Images load from Roblox’s CDN. Project files stay here.</p>' +
        '<label><input type="checkbox" id="assetAlways"> Automatically load previews on future imports here</label></div>' +
        '<button id="assetEnable" class="yellow"></button></div>' +
        '<div class="assetColumns"><div class="assetPicker"><input id="assetSearch" type="search" aria-label="Search assets" placeholder="Search names, types or IDs">' +
        '<div id="assetList"></div></div><div id="assetDetail"></div></div>' +
        '<div class="assetFooter"><span id="assetSummary" role="status"></span>' +
        (!C.cloud
          ? '<a href="https://macetrap.github.io/workshop/Workshop-Assets.zip" target="_blank" rel="noopener noreferrer">Download local assets launcher ↗</a>'
          : '') +
        '<button id="assetRetry">RETRY MISSING</button></div></div>',
      'assetDialog',
    );
    const list = $('#assetList'),
      detail = $('#assetDetail'),
      search = $('#assetSearch'),
      always = $('#assetAlways'),
      enable = $('#assetEnable');
    const all = Array.from(catalog.values());
    let selectedKey = catalog.has(initial) ? initial : all[0]?.id,
      filter = '',
      page = 0,
      linkedError = '',
      reading = false;
    const pageSize = 60;
    const current = () => $('#assetList') === list;
    const isMesh = (item) => item.kinds.has('Mesh');
    function selectItem(key) {
      selectedKey = key;
      linkedError = '';
      if (C.enabled && !get(key)?.status) C.load(false, key);
      render();
    }
    const title = (item) => [...item.kinds].join(' / ');
    const match = (item) =>
      !filter ||
      [item.id, title(item), ...item.names, ...item.uses.map((use) => use.label)]
        .join(' ')
        .toLowerCase()
        .includes(filter);
    function render() {
      if (!current()) return;
      const visible = all.filter(match),
        slice = visible.slice(page * pageSize, (page + 1) * pageSize);
      if (!slice.some((item) => item.id === selectedKey)) selectedKey = slice[0]?.id;
      const oldScroll = list.scrollTop,
        oldHorizontal = list.scrollLeft,
        oldDetail = detail.scrollTop;
      const keyboardFocus = document.activeElement?.dataset.key;
      const prior = detail.dataset.key;
      detail.dataset.key = selectedKey || '';
      list.replaceChildren();
      const amount = catalog.size;
      $('#assetCount').textContent = amount + ' ASSET' + (amount === 1 ? '' : 'S') + ' IN THIS PROJECT';
      $('#assetDisclosure').textContent = C.enabled
        ? 'Public previews use ' +
          (C.local ? 'Roblox directly' : 'RoProxy and Roblox') +
          '. Files and preview links stay outside your export. Turning off clears this preview session.'
        : 'Load public previews by sending asset IDs through ' +
          source +
          '. Images load from Roblox’s CDN. Project files stay here.';
      enable.textContent = C.enabled ? 'TURN OFF' : 'LOAD PREVIEWS';
      enable.className = C.enabled ? 'paper' : 'yellow';
      const ready = all.filter((item) => get(item.id)?.image || get(item.id)?.geometry).length;
      const errors = all.filter(
        (item) => get(item.id)?.status && !get(item.id)?.image && !get(item.id)?.geometry,
      );
      $('#assetSummary').textContent = C.busy
        ? 'Loading previews…  ' + ready + ' / ' + amount
        : C.enabled
          ? ready +
            ' / ' +
            amount +
            ' available' +
            (errors.length ? ' · Some IDs may be private, pending or blocked.' : '')
          : 'Preview files stay in this tab. Your Redliner IDs are unchanged.';
      $('#assetRetry').hidden = !C.enabled || C.busy || !errors.length;
      if (!slice.length) {
        stopTurntable();
        list.textContent = all.length ? 'No matches' : 'No Roblox asset IDs found';
        detail.innerHTML =
          '<p>' +
          (all.length
            ? 'Try a different search.'
            : 'Select an image layer in UI to add a Roblox ID, or import a project that uses assets.') +
          '</p>';
        return;
      }
      for (const item of slice) {
        const b = document.createElement('button');
        b.className = 'assetRow' + (item.id === selectedKey ? ' current' : '');
        b.dataset.key = item.id;
        b.setAttribute('aria-pressed', String(item.id === selectedKey));
        b.innerHTML =
          '<span class="assetThumb"></span><span class="assetRowName"><small>' +
          esc(title(item)) +
          '</small><strong>' +
          esc(assetName(item)) +
          '</strong><code>' +
          item.id +
          '</code></span>';
        stamp(b.firstChild, item.id);
        b.onclick = () => selectItem(item.id);
        list.append(b);
      }
      if (visible.length > pageSize) {
        const pages = document.createElement('div');
        pages.className = 'row';
        for (const [label, offset, disabled] of [
          ['Previous', -1, !page],
          ['Next', 1, (page + 1) * pageSize >= visible.length],
        ]) {
          const b = document.createElement('button');
          b.textContent = label;
          b.disabled = disabled;
          b.onclick = () => {
            page += offset;
            list.scrollTop = 0;
            selectItem(visible[page * pageSize].id);
          };
          pages.append(b);
        }
        list.append(pages);
      }
      list.scrollTop = oldScroll;
      list.scrollLeft = oldHorizontal;
      if (keyboardFocus) $('.current', list)?.focus({ preventScroll: true });
      const item = catalog.get(selectedKey),
        key = item.id,
        rec = get(key);
      const mesh = isMesh(item);
      const canLink = mesh || ['Image', 'Texture', 'Decal'].some((k) => item.kinds.has(k));
      detail.innerHTML =
        '<div class="assetHero assetThumb"></div>' +
        '<div class="assetMeta"><strong>' +
        esc(title(item)) +
        '</strong><span>' +
        esc(
          rec?.geometry
            ? '3D · ' + (rec.geometry.index?.count || rec.geometry.attributes.position.count) / 3 + ' faces'
            : mesh && rec?.image
              ? '2D thumbnail'
              : status(key),
        ) +
        '</span></div>' +
        '<div class="assetId"><code>' +
        key +
        '</code><button class="paper" id="assetCopy">COPY ID</button><a target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" href="https://create.roblox.com/store/asset/' +
        key +
        '">Roblox ↗</a></div>' +
        '<div class="assetUsages"><h4>' +
        (item.total ? 'USED IN ' + item.total + ' PLACE' + (item.total === 1 ? '' : 'S') : 'LIBRARY ONLY') +
        '</h4></div>' +
        (canLink
          ? '<div class="assetActions"><button id="linkAsset" class="paper">' +
            (mesh ? 'LINK .OBJ OR .MESH' : 'LINK IMAGE') +
            '</button>' +
            (mesh && C.cloud ? '<button id="assetCloud" class="black">LOAD 3D BY ID</button>' : '') +
            (rec?.geometry || rec?.linked ? '<button id="unlinkAsset">UNLINK</button>' : '') +
            '</div>'
          : '') +
        '<p class="assetTip"></p>';
      if (rec?.geometry && !flat) turntable(detail.firstChild, key, item, rec.geometry);
      else {
        stopTurntable();
        stamp(detail.firstChild, key);
      }
      const tip = $('.assetTip', detail);
      tip.textContent = reading
        ? 'Opening preview…'
        : linkedError ||
          (mesh
            ? rec?.geometry
              ? flat
                ? '3D viewing needs WebGL.'
                : 'Drag to rotate. Open the part in Build to see it in place.'
              : 'Roblox’s public preview is flat. Link your mesh file for 3D' +
                (C.cloud
                  ? ' or load by ID with Start 3D and an Open Cloud key.'
                  : ', or use Start 3D in the Assets download with Open Cloud.')
            : canLink
              ? 'You can use a local PNG, JPEG or WebP for this ID until you reopen the project.'
              : 'Roblox may only provide a thumbnail for this type.');
      if (linkedError) tip.classList.add('error');
      for (const use of item.uses) {
        const available = use.row != null || use.screen != null || use.graph != null;
        const b = document.createElement(available ? 'button' : 'span');
        const section =
          use.row != null ? 'Build' : use.screen != null ? 'UI' : use.graph != null ? 'Logic' : '';
        b.textContent = (section ? section + '   /   ' : '') + use.label + (section ? '  ↗' : '');
        b.title = use.label + ' · ' + use.field;
        if (available) b.onclick = () => jump(use);
        $('.assetUsages', detail).append(b);
      }
      $('#assetCopy').onclick = async () => {
        try {
          await navigator.clipboard.writeText(key);
          toast('Copied asset ID');
        } catch {
          const range = document.createRange();
          range.selectNodeContents($('.assetId code'));
          const sel = window.getSelection();
          sel.removeAllRanges();
          sel.addRange(range);
          toast('ID selected. Copy with Ctrl+C.');
        }
      };
      async function link(file) {
        if (!current() || reading) return;
        reading = true;
        linkedError = '';
        render();
        try {
          await C.link(key, file, mesh);
        } catch (e) {
          if (key === selectedKey) linkedError = e.message;
        } finally {
          reading = false;
          render();
        }
      }
      if (canLink) {
        const hero = detail.firstChild;
        hero.title = mesh ? 'Drop an OBJ or .mesh file here' : 'Drop a PNG, JPEG or WebP here';
        hero.ondragover = (e) => {
          e.preventDefault();
          e.stopPropagation();
        };
        hero.ondrop = (e) => {
          e.preventDefault();
          e.stopPropagation();
          document.body.classList.remove('dropping');
          if (e.dataTransfer.files[0]) link(e.dataTransfer.files[0]);
        };
        const b = $('#linkAsset');
        b.disabled = reading;
        b.onclick = () => {
          const input = document.createElement('input');
          input.type = 'file';
          input.accept = mesh ? '.obj,.mesh' : '.png,.jpg,.jpeg,.webp';
          input.onchange = () => {
            if (input.files[0]) link(input.files[0]);
          };
          input.click();
        };
        if ($('#assetCloud')) {
          $('#assetCloud').disabled = reading;
          $('#assetCloud').onclick = () => link(null);
        }
        if ($('#unlinkAsset'))
          $('#unlinkAsset').onclick = () => {
            C.unlink(key);
            linkedError = '';
            render();
          };
      }
      detail.scrollTop = prior === key ? oldDetail : 0;
    }
    page = Math.max(0, Math.floor(all.findIndex((x) => x.id === selectedKey) / pageSize));
    always.checked = C.remembered();
    always.onchange = () => {
      C.remember(always.checked);
      if (always.checked) C.setEnabled(true);
      render();
    };
    enable.onclick = () => {
      C.setEnabled(!C.enabled);
      if (!C.enabled) always.checked = false;
      render();
    };
    $('#assetRetry').onclick = () => {
      C.load(true);
      render();
    };
    search.oninput = () => {
      filter = search.value.trim().toLowerCase();
      page = 0;
      list.scrollTop = list.scrollLeft = 0;
      linkedError = '';
      render();
    };
    refreshDialog = render;
    render();
    $('.assetRow.current', list)?.scrollIntoView({ block: 'nearest' });
  }

  return {
    begin,
    sync,
    show,
    close,
    browse,
    partFields,
    imageFields,
    hudImage,
    worldMesh,
    flatImage,
    count: () => catalog.size,
  };
})();
