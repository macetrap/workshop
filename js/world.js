'use strict';
// Workshop scene. Asset previews are optional and never change picking IDs.
const stage = $('#stage'),
  other = $('#other'),
  hud = $('#hud');
let renderer,
  scene,
  camera,
  ray,
  meshes = [],
  orbit = null,
  target3 = null,
  sceneReady = false,
  flat = false;
function resetStage() {
  sceneReady = false;
  orbit = null;
}
function refreshScene() {
  sceneReady = false;
  buildScene();
}
function extent() {
  const points = map.rows.filter((r) => Array.isArray(r.p) && r.p.length === 3);
  const min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity];
  for (const r of points)
    for (let i = 0; i < 3; i++) {
      const x = Number(r.p[i]) || 0,
        d = Math.abs(Number(r.s?.[i]) || 1) / 2;
      min[i] = Math.min(min[i], x - d);
      max[i] = Math.max(max[i], x + d);
    }
  if (!points.length) return { at: [0, 400, 0], size: 95 };
  return { at: min.map((x, i) => (x + max[i]) / 2), size: Math.max(12, ...max.map((x, i) => x - min[i])) };
}
function buildScene() {
  if (sceneReady) {
    paintStage();
    return;
  }
  const T = Stage3D,
    ext = extent();
  orbit ??= { az: 0.58, pitch: 0.59, r: ext.size * 1.15, at: ext.at };
  if (!renderer && !flat) {
    try {
      const surface = document.createElement('canvas'),
        gl = surface.getContext('webgl2', { antialias: true, alpha: true, preserveDrawingBuffer: true });
      if (!gl) throw Error('No WebGL');
      renderer = new T.WebGLRenderer({
        canvas: surface,
        context: gl,
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
      });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
      stage.prepend(surface);
      camera = new T.PerspectiveCamera(54, 1, 0.05, 150000);
      ray = new T.Raycaster();
    } catch {
      flat = true;
      stage.prepend(document.createElement('canvas'));
    }
  }
  sceneReady = true;
  if (flat) {
    paintStage();
    return;
  }
  if (scene)
    scene.traverse((o) => {
      if (!o.isSprite && !o.geometry?.userData.workshopAsset) o.geometry?.dispose();
      if (o.material) for (const m of [].concat(o.material)) m.dispose();
    });
  scene = new T.Scene();
  meshes = [];
  target3 = null;
  const ambient = new T.HemisphereLight(0xf1f7ff, 0x778290, 1.8),
    sun = new T.DirectionalLight(0xffeed2, 2.1);
  sun.position.set(60, 90, 50);
  scene.add(ambient, sun);
  const ground = new T.Mesh(
    new T.PlaneGeometry(ext.size * 7, ext.size * 7),
    new T.MeshStandardMaterial({ color: 0x2c3037 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(ext.at[0], 399.94, ext.at[2]);
  scene.add(ground);
  const grid = new T.GridHelper(
    Math.ceil((ext.size * 3) / 8) * 8,
    Math.min(200, Math.ceil((ext.size * 3) / 8)),
    0x767050,
    0x434750,
  );
  grid.position.set(ext.at[0], 400, ext.at[2]);
  scene.add(grid);
  const colors = {
    part: 'd4d5d9',
    grapple: 'f7d71c',
    spawn: '31ddc3',
    boost: 'ffcb14',
    bounce: 'f546ce',
    checkpoint: 'fbc411',
    npc: 'd4af86',
    trigger: 'ff7521',
    finish: 'da285d',
    runwall: '6f7784',
    prop: 'a37a49',
    vfx: '7df6ff',
  };
  for (const row of map.rows.slice(0, 2500)) {
    if (!Array.isArray(row.p)) continue;
    const [x, y, z] = (row.s || [2, 2, 2]).map((n) => Math.max(0.025, Number(n) || 0.1));
    if (tab === 'build' && row.t === 'part' && x >= 64 && z >= 64 && !row.r?.some(Boolean)) {
      const gridSize = Math.floor(Math.min(x, z) / 4) * 4;
      const tile = new T.GridHelper(gridSize, Math.min(180, gridSize / 4), 0xc1a742, 0x8191aa);
      tile.position.set(row.p[0], row.p[1] + y / 2 + 0.012, row.p[2]);
      tile.material.transparent = true;
      tile.material.opacity = 0.29;
      tile.userData.floor = row.id;
      scene.add(tile);
    }
    const lit = row.m === 'Neon' || ['spawn', 'grapple', 'vfx', 'bounce', 'boost'].includes(row.t);
    const col = parseInt(color(row.c, colors[row.t] || 'aebdd4'), 16);
    const ghost = ['trigger', 'checkpoint', 'finish'].includes(row.t);
    const mat = lit
      ? new T.MeshBasicMaterial({ color: col })
      : new T.MeshStandardMaterial({
          color: col,
          roughness: 0.7,
          metalness: row.m === 'Metal' ? 0.5 : 0.04,
          transparent: ghost,
          opacity: ghost ? 0.32 : 1,
        });
    let geom = new T.BoxGeometry(1, 1, 1);
    if (row.sh === 'Ball' || row.t === 'grapple') geom = new T.SphereGeometry(0.5, 18, 12);
    if (row.sh === 'Cylinder') {
      geom = new T.CylinderGeometry(0.5, 0.5, 1, 20);
      geom.rotateZ(Math.PI / 2);
    }
    if (row.sh === 'Wedge' || row.sh === 'CornerWedge') {
      const p = geom.attributes.position;
      for (let i = 0; i < p.count; i++) if (p.getZ(i) < 0 && p.getY(i) > 0) p.setY(i, -0.5);
      geom.computeVertexNormals();
    }
    const mesh = row.t === 'npc' ? mannequin(T, mat) : new T.Mesh(geom, mat);
    StudioAssets.worldMesh(mesh, row);
    mesh.userData.id = row.id;
    mesh.scale.set(x, y, z);
    mesh.position.set(...row.p);
    applyRotation(mesh, row);
    scene.add(mesh);
    meshes.push(mesh);
    if (row.id === activeObject && tab === 'build') {
      target3 = mesh;
    }
  }
  paintStage();
}
function paintStage() {
  if (!orbit) return;
  const w = stage.clientWidth,
    h = stage.clientHeight;
  if (!w || !h) return;
  if (flat) {
    const surface = $('canvas', stage);
    surface.width = w;
    surface.height = h;
    const ctx = surface.getContext('2d'),
      s = (h / orbit.r) * 0.8;
    ctx.fillStyle = '#303641';
    ctx.fillRect(0, 0, w, h);
    ctx.translate(w / 2, h / 2);
    ctx.scale(s, s);
    ctx.rotate(orbit.az);
    ctx.translate(-orbit.at[0], -orbit.at[2]);
    const rows = (sim?.scene ? sim.m : map).rows.slice(0, 2500);
    const height = (r) => (r.p?.[1] || 0) + (r.s?.[1] || 0) / 2;
    if (tab === 'build' && build.ghost && !build.placing) {
      const index = rows.findIndex((r) => r.id === build.ghost.id);
      if (index >= 0) rows[index] = build.ghost;
    }
    for (const r of rows.sort((a, b) => height(a) - height(b)))
      if (r.p && r.s && r.visible !== false) {
        ctx.save();
        ctx.translate(r.p[0], r.p[2]);
        ctx.rotate(-(r.r?.[1] || 0) * rad);
        ctx.translate(-r.p[0], -r.p[2]);
        ctx.fillStyle = '#' + color(r.c, '8797ae');
        ctx.fillRect(r.p[0] - r.s[0] / 2, r.p[2] - r.s[2] / 2, r.s[0], r.s[2]);
        StudioAssets.flatImage(ctx, r);
        ctx.strokeStyle = r.id === activeObject ? '#ffd500' : '#ffffff42';
        ctx.lineWidth = 1 / s;
        ctx.strokeRect(r.p[0] - r.s[0] / 2, r.p[2] - r.s[2] / 2, r.s[0], r.s[2]);
        ctx.restore();
      }
    paintGizmo();
    return;
  }
  if (!renderer) return;
  const ratio = renderer.getPixelRatio();
  if (
    renderer.domElement.width !== Math.floor(w * ratio) ||
    renderer.domElement.height !== Math.floor(h * ratio)
  )
    renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  const { r, az, pitch, at } = orbit;
  camera.position.set(
    at[0] + r * Math.cos(pitch) * Math.sin(az),
    at[1] + r * Math.sin(pitch),
    at[2] + r * Math.cos(pitch) * Math.cos(az),
  );
  camera.lookAt(...at);
  renderer.render(scene, camera);
  paintGizmo();
}
let orbitDrag = null;
function rails(title, second) {
  other.className = '';
  other.innerHTML =
    '<div class="rail stack"><h3>' +
    esc(title) +
    '</h3><div id="left" class="stack"></div></div><div class="rail right"><h3>' +
    esc(second) +
    '</h3><div id="right" class="stack line"></div></div><div class="launcher row"></div>';
}
function propBox(root, obj, key, label, def = '', after = () => {}, type = '') {
  const value = obj[key] ?? def,
    prop = document.createElement('label');
  prop.innerHTML = '<span>' + esc(label) + '</span>';
  const el = document.createElement('input');
  if (typeof value === 'boolean') {
    el.type = 'checkbox';
    el.checked = value;
  } else if (type === 'color') {
    el.type = 'color';
    el.value = '#' + color(value);
  } else {
    el.value = value;
    if (typeof value === 'number') {
      el.type = 'number';
      el.step = 'any';
    }
  }
  el.onchange = () => {
    const v =
      typeof value === 'boolean'
        ? el.checked
        : type === 'color'
          ? el.value.slice(1)
          : typeof value === 'number'
            ? Number(el.value)
            : el.value;
    if (typeof v === 'number' && !Number.isFinite(v)) return;
    modify(() => (obj[key] = v), false);
    after();
  };
  prop.append(el);
  root.append(prop);
}
function objectJSON(r, after) {
  modalValue(
    'EDIT PROPERTIES',
    JSON.stringify(r, null, 2),
    (s) => {
      const next = JSON.parse(s);
      if (!next || next.id !== r.id || next.t !== r.t) throw Error('Keep the original ID and type.');
      if (
        r.p &&
        (!Array.isArray(next.p) ||
          !Array.isArray(next.s) ||
          [next.p, next.s, next.r ?? [0, 0, 0]].some(
            (v) => !Array.isArray(v) || v.length !== 3 || !v.every(Number.isFinite),
          ))
      )
        throw Error('Expected three numbers for position, size and rotation.');
      modify(() => {
        for (const k of Object.keys(r)) delete r[k];
        Object.assign(r, next);
      }, false);
      after();
    },
    true,
  );
}
function buildPanel() {
  const r = map.rows.find((x) => x.id === activeObject);
  rails('BUILD', r ? upper(objName(r)) : 'WORLD');
  const left = $('#left'),
    right = $('#right');
  left.innerHTML = '<button id="addobject" class="black">+ OBJECT</button>' + searchHTML('Find blocks');
  StudioAssets.browse(left);
  listSearch(
    left,
    map.rows.map((x) => ['', x.n || x.name ? objName(x) + ' · ' + x.id : objName(x), x.t, x.id]),
    ([, , , id]) => {
      cancelBuild();
      activeObject = id;
      if (innerWidth <= 840) build.list = false;
      refreshScene();
      buildPanel();
    },
  );
  document.activeElement?.blur();
  $('#addobject').title = 'Add at the center of the view. Use + Object below to place with the cursor.';
  $('#addobject').textContent = '+ QUICK ADD';
  $('#addobject').onclick = () =>
    menu(
      ...anchor($('#addobject')),
      Object.keys(OBJECTS).map((t) => [
        upper(t),
        () => {
          if (build.placing) cancelBuild();
          const b = clone(OBJECTS[t]);
          b.id = nextId([...map.rows, ...(map.groups || [])], 1);
          b.p = [Math.round(orbit.at[0]), 401 + (b.s?.[1] || 1) / 2, Math.round(orbit.at[2])];
          if (b.e) ((b.e = [...b.p]), (b.e[0] += 20));
          if (t === 'npc') b.dm = true;
          modify(() => map.rows.push(b), false);
          activeObject = b.id;
          refreshScene();
          buildPanel();
        },
      ]),
    );
  if (r) {
    right.innerHTML =
      '<div class="micro">' +
      esc(upper(r.t)) +
      ' · #' +
      r.id +
      '</div><button class="black" id="editlogic">OPEN BLOCK LOGIC</button><button class="paper" id="partAI">EDIT WITH AI</button><div id="props"></div><button id="rawobject">EDIT JSON</button><div class="row"><button id="dupobject" class="grow">DUPLICATE</button><button class="danger grow" id="delobject">DELETE</button></div>';
    $('#partAI').onclick = assistant.editSelection;
    $('#editlogic').onclick = () => openGraph({ k: 'block', id: r.id });
    const props = $('#props');
    propBox(props, r, 'n', 'Name', '', () => buildPanel());
    StudioAssets.partFields(props, r);
    for (const [key, label] of [
      ['p', 'Position'],
      ['s', 'Size'],
      ['r', 'Rotation'],
    ]) {
      const v = r[key] || [0, 0, 0];
      const wrap = document.createElement('div');
      wrap.className = 'row';
      wrap.innerHTML = '<div style="min-width:54px" class="micro">' + label + '</div>';
      for (let i = 0; i < 3; i++) {
        const el = document.createElement('input');
        el.type = 'number';
        el.step = 'any';
        el.dataset.vector = key + '.' + i;
        el.value = v[i];
        el.title = 'XYZ'[i];
        el.className = 'grow';
        el.style.padding = '7px 3px';
        el.onchange = () => {
          modify(() => {
            (r[key] ??= [0, 0, 0])[i] = key === 's' ? Math.max(0.01, Number(el.value)) : Number(el.value);
          }, false);
          refreshScene();
        };
        wrap.append(el);
      }
      wrap.style.marginBottom = '5px';
      props.append(wrap);
    }
    propBox(props, r, 'c', 'Color', 'ffffff', refreshScene, 'color');
    if (r.t === 'npc') propBox(props, r, 'dm', 'Dummy', false, refreshScene);
    if (r.t === 'part') propBox(props, r, 'm', 'Material', 'Plastic', refreshScene);
    $('#rawobject').onclick = () =>
      objectJSON(r, () => {
        StudioAssets.sync();
        refreshScene();
        buildPanel();
      });
    $('#dupobject').onclick = () => {
      const c = clone(r);
      c.id = nextId([...map.rows, ...(map.groups || [])], 1);
      c.p[0] += 5;
      if (Array.isArray(c.e)) c.e[0] += 5;
      modify(() => map.rows.push(c), false);
      activeObject = c.id;
      refreshScene();
      buildPanel();
    };
    $('#delobject').onclick = () => {
      if (!WorkshopEdits.canRemove(map, r.id)) return toast('Remove logic references first.');
      modify(() => map.rows.splice(map.rows.indexOf(r), 1), false);
      activeObject = null;
      refreshScene();
      buildPanel();
    };
  } else {
    right.innerHTML =
      '<p>Select an object in the scene or the list to edit its target and open its logic.</p><div id="world"></div>';
    if (map.world)
      for (const [k, l] of [
        ['tm', 'Time'],
        ['br', 'Brightness'],
        ['den', 'Density'],
        ['amb', 'Ambient'],
        ['fc', 'Fog'],
      ])
        propBox($('#world'), map.world, k, l, 0, () => {}, ['amb', 'fc'].includes(k) ? 'color' : '');
  }
  buildTools(r);
}
// Opt in by naming adjacent button elements Brush_*. No project-specific
// drawing state: each hit fires the button's own ON BUTTON CLICK graph.
const brushButton = (e) => e.t === 'button' && /^Brush_/i.test(e.name);
const brushScreen = (screen) => screen.els.some(brushButton);
// The in-game capture uses about 1,024 UI units at a desktop width of
// 1,280. Limit this estimate to opaque full-screen menus with the game
// HUD switched off. The browser brush layout uses its own 1,280-unit grid.
function desktopMenu(project, screen) {
  const panel = screen?.els?.[0];
  return (
    project.hud?.game_hud === 'hidden' &&
    panel?.t === 'panel' && panel.shown !== false && panel.shown !== 0 && panel.bg_t === 0 &&
    !panel.rot && !panel.alpha && (panel.ax ?? 0.5) === 0.5 && (panel.ay ?? 0.5) === 0.5 &&
    panel.x === 0.5 && panel.y === 0.5 && panel.w >= 1024 && panel.h >= 576 &&
    !brushScreen(screen)
  );
}
const hasFullHud = (project) =>
  project.hud?.screens?.some((s) => s.start && (brushScreen(s) || desktopMenu(project, s)));
function hudFrame(fixed, desktop = false) {
  const w = hud.clientWidth,
    h = hud.clientHeight;
  const scale = Math.min(w / 1280, h / 720);
  const width = fixed ? scale * 1280 : w,
    height = fixed ? scale * 720 : h;
  return {
    scale: desktop ? scale * 1.25 : scale,
    width,
    height,
    x: (t) => (w - width) / 2 + t * width + 'px',
    y: (t) => (h - height) / 2 + t * height + 'px',
  };
}
let stroke;
function paintStroke(ev) {
  const line = stroke;
  if (!line || line.id !== ev.pointerId || line.run !== sim || sim.paused || !sim.scene) return;
  const dx = ev.clientX - line.x,
    dy = ev.clientY - line.y;
  const count = Math.min(1024, Math.max(1, Math.ceil(Math.hypot(dx, dy) / line.pitch)));
  for (let i = 1; i <= count; i++) {
    const hit = document.elementFromPoint(line.x + (dx * i) / count, line.y + (dy * i) / count);
    if (!hit?.hasAttribute('data-brush') || !hud.contains(hit) || line.seen.has(hit)) continue;
    line.seen.add(hit);
    hit.click();
  }
  line.x = ev.clientX;
  line.y = ev.clientY;
}
hud.addEventListener('pointerdown', (ev) => {
  if (!sim?.scene || sim.paused || ev.button !== 0 || !ev.isPrimary || !ev.target.hasAttribute('data-brush'))
    return;
  ev.preventDefault();
  const r = ev.target.getBoundingClientRect();
  stroke = {
    id: ev.pointerId,
    run: sim,
    x: ev.clientX,
    y: ev.clientY,
    pitch: Math.max(1, Math.min(r.width, r.height) * 0.45),
    seen: new Set(),
  };
  hud.setPointerCapture(ev.pointerId);
  paintStroke(ev);
});
hud.addEventListener('pointermove', paintStroke);
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
  hud.addEventListener(event, (ev) => {
    if (stroke?.id !== ev.pointerId) return;
    if (event === 'pointerup') paintStroke(ev);
    stroke = null;
  });
function paintHud() {
  hud.replaceChildren();
  const screen = map.hud?.screens?.[screenIndex];
  if (!screen) return;
  const desktop = desktopMenu(map, screen);
  const frame = hudFrame(desktop || brushScreen(screen), desktop),
    { scale } = frame;
  for (const e of screen.els || []) {
    const el = document.createElement('div');
    el.className = 'hudEl' + (elementId === e.id ? ' chosen' : '');
    const alpha = Math.round(255 * clamp(1 - (e.bg_t ?? 1), 0, 1))
      .toString(16)
      .padStart(2, '0');
    const place = () =>
      Object.assign(el.style, {
        left: frame.x(e.x),
        top: frame.y(e.y),
        width: e.w * scale + 'px',
        height: e.h * scale + 'px',
        transform:
          'translate(' +
          -100 * (e.ax ?? 0.5) +
          '%,' +
          -100 * (e.ay ?? 0.5) +
          '%) rotate(' +
          (Number(e.rot) || 0) +
          'deg)',
      });
    place();
    Object.assign(el.style, {
      color: '#' + color(e.color, 'ffffff'),
      backgroundColor: '#' + color(e.bg, '111418') + alpha,
      borderRadius: (e.corner || 0) * scale + 'px',
      fontSize: (e.size || 15) * scale + 'px',
      fontWeight: e.bold ? 700 : 400,
      opacity: e.shown === false ? 0.35 : 1,
    });
    el.textContent = e.text ?? (e.t === 'panel' ? '' : upper(e.piece || e.name));
    if (e.t === 'bar') {
      el.style.background =
        'linear-gradient(90deg,#' + color(e.fill, 'ffd500') + ' 65%,#' + color(e.bg, '191c20') + ' 65%)';
      el.textContent = '';
    }
    if (e.t === 'game') el.style.outline = '1px dashed white';
    if (e.t === 'image') StudioAssets.hudImage(el, e, true);
    el.onpointerdown = (ev) => {
      ev.preventDefault();
      const x = ev.clientX,
        y = ev.clientY,
        ox = e.x,
        oy = e.y;
      el.setPointerCapture(ev.pointerId);
      let moved = false;
      el.onpointermove = (p) => {
        if (!moved && Math.hypot(p.clientX - x, p.clientY - y) < 3) return;
        if (!moved) remember();
        moved = true;
        e.x = clamp(Math.round((ox + (p.clientX - x) / frame.width) * 1000) / 1000, 0, 1);
        e.y = clamp(Math.round((oy + (p.clientY - y) / frame.height) * 1000) / 1000, 0, 1);
        place();
      };
      el.onpointerup = el.onpointercancel = () => {
        elementId = e.id;
        if (moved) changed();
        uiPanel();
      };
    };
    hud.append(el);
  }
}
function uiPanel() {
  StudioAssets.sync();
  const screens = map.hud?.screens || [],
    s = screens[screenIndex],
    e = s?.els?.find((x) => x.id === elementId);
  rails('UI', upper(e?.name || 'SCREEN'));
  const left = $('#left'),
    right = $('#right');
  function makeId() {
    const id = Math.max(map.hud.next || 16, nextId(screens.flatMap((x) => [x, ...x.els])));
    map.hud.next = id + 16;
    return id;
  }
  if (s) {
    left.innerHTML =
      '<div class="row wrap" id="types"></div><div class="grouphead">LAYERS</div><div class="list"></div>';
    StudioAssets.browse(left);
    $('#types').after($('.assetBrowse', left));
    const count = $('.grouphead', left);
    count.textContent = 'LAYERS · ' + s.els.length;
    if (s.els.length > observedHudLimit) {
      const notice = document.createElement('div');
      notice.className = 'notice hudLimit';
      notice.textContent = 'Redliner kept only the first ' + observedHudLimit + ' layers in an import test.';
      count.after(notice);
    }
    for (const tmpl of ELEMENTS) {
      const key = tmpl.piece || tmpl.t,
        b = document.createElement('button');
      b.className = 'paper grow';
      b.textContent = upper(key);
      b.onclick = () => {
        modify(() => {
          const item = clone(tmpl);
          elementId = item.id = makeId();
          if (s.els.some((z) => z.name === item.name)) item.name += item.id;
          s.els.push(item);
        }, false);
        uiPanel();
      };
      $('#types').append(b);
    }
    for (const item of s.els) {
      const b = document.createElement('button');
      b.textContent = upper(item.name);
      if (e === item) b.className = 'active';
      b.onclick = () => {
        elementId = item.id;
        uiPanel();
      };
      $('.list', left).append(b);
    }
    if (e) {
      const fields = document.createElement('div');
      right.append(fields);
      if (e.t === 'image') StudioAssets.imageFields(fields, e);
      for (const key of [
        'name',
        'text',
        'x',
        'y',
        'w',
        'h',
        'rot',
        'shown',
        'size',
        'color',
        'bg',
        'bg_t',
        'fill',
        'max',
        ...(e.t === 'image' ? [] : ['img']),
      ])
        if (key in e)
          propBox(
            fields,
            e,
            key,
            key,
            e[key],
            key === 'name' ? uiPanel : paintHud,
            ['bg', 'color', 'fill'].includes(key) ? 'color' : '',
          );
      const more = document.createElement('button');
      more.textContent = 'EDIT JSON';
      more.onclick = () => objectJSON(e, uiPanel);
      right.append(more);
      const del = document.createElement('button');
      del.className = 'danger';
      del.textContent = 'DELETE ELEMENT';
      del.onclick = () => {
        if (map.logic.some((g) => g.nodes.some((n) => n.c.target?.e === e.id && n.c.target?.s === s.id)))
          return toast('Remove node references first.');
        modify(() => s.els.splice(s.els.indexOf(e), 1), false);
        elementId = null;
        uiPanel();
      };
      right.append(del);
      const ask = document.createElement('button');
      ask.className = 'paper';
      ask.textContent = 'ASK AI ABOUT ELEMENT';
      ask.onclick = () => assistant.editSelection();
      right.append(ask);
    } else {
      propBox(right, s, 'name', 'Name', 'HUD', uiPanel);
      propBox(right, s, 'start', 'At start', true);
      right.insertAdjacentHTML(
        'beforeend',
        '<p>Drag elements to position them. Pick an element in the layer list to change its settings.</p>',
      );
    }
  }
  const bar = $('.launcher');
  for (const [i, screen] of screens.entries()) {
    const b = document.createElement('button');
    b.textContent = upper(screen.name);
    if (i === screenIndex) b.className = 'yellow';
    b.onclick = () => {
      screenIndex = i;
      elementId = null;
      uiPanel();
    };
    bar.append(b);
  }
  const add = document.createElement('button');
  add.textContent = '+ SCREEN';
  add.onclick = () => {
    modify(() => {
      map.hud ??= clone(BASE.hud);
      map.hud.screens ??= [];
      screenIndex = map.hud.screens.length;
      map.hud.screens.push({ id: makeId(), name: 'Screen ' + (screenIndex + 1), els: [], start: false });
    }, false);
    elementId = null;
    uiPanel();
  };
  bar.append(add);
  paintHud();
}
function gamePanel() {
  const g = map.game;
  if (!g) {
    other.innerHTML = '<button class="launcher" id="makegame">ADD GAME SETTINGS</button>';
    $('#makegame').onclick = () => {
      modify(() => (map.game = clone(BASE.game)), false);
      gamePanel();
    };
    return;
  }
  other.className = 'game';
  other.innerHTML =
    '<div class="gamecards"></div><div class="rail right stack"><h3>ROUND FLOW</h3><div id="rounds"></div><h3>GAME</h3><div id="rules"></div><button id="gamejson">EDIT GAME JSON</button></div>';
  const cards = $('.gamecards');
  function section(title) {
    const el = document.createElement('div');
    el.className = 'gamecard';
    el.innerHTML = '<h4><span class="chip">' + title + '</span></h4><div class="row"></div>';
    cards.append(el);
    return $('.row', el);
  }
  function choice(wrap, title, active, action) {
    const b = document.createElement('button');
    b.textContent = upper(title);
    b.className = active ? 'active' : '';
    b.onclick = () => {
      modify(action, false);
      gamePanel();
    };
    wrap.append(b);
  }
  const flow = section('ROUND FLOW');
  if (g.round) {
    choice(flow, 'Free Play', !g.round.on, () => (g.round.on = false));
    choice(flow, 'Use Rounds', g.round.on, () => (g.round.on = true));
    for (const [k, v] of Object.entries(g.round))
      if (typeof v !== 'object')
        propBox($('#rounds'), g.round, k, upper(k), v, k === 'on' ? gamePanel : () => {});
  }
  const loadout = section('GUN');
  for (const v of ['any', ...weapons, 'off']) choice(loadout, v, g.gun === v, () => (g.gun = v));
  const melee = section('MELEE');
  for (const v of ['any', ...melees, 'off']) choice(melee, v, g.melee === v, () => (g.melee = v));
  const systems = section('SYSTEMS');
  for (const [k, v] of Object.entries(g.sys || {})) choice(systems, k, v, () => (g.sys[k] = !v));
  const teams = section('TEAMS');
  for (const t of g.teams || []) choice(teams, t.name, false, () => {});
  const roles = section('ROLES');
  roles.textContent = (g.roles || []).map((r) => r.name).join(', ') || 'NONE';
  const add = document.createElement('button');
  add.textContent = '+ TEAM';
  add.onclick = () =>
    modalValue('TEAM NAME', 'Team ' + ((g.teams || []).length + 1), (name) => {
      modify(() => {
        g.teams ??= [];
        const id = nextId(g.teams, 1);
        g.team_seq = id;
        g.teams.push({ name, id, spawns: [], gun: 'any', melee: 'any', color: '17a35a' });
      }, false);
      gamePanel();
    });
  teams.append(add);
  for (const [i, t] of (g.teams || []).entries()) teams.children[i].onclick = () => objectJSON(t, gamePanel);
  const spawns = section('SPAWNS');
  spawns.textContent = map.rows.filter((x) => x.t === 'spawn').length + ' MAP SPAWNS';
  for (const k of ['gravity', 'lives', 'respawn_time', 'health', 'damage', 'friendly', 'outlines', 'save'])
    if (k in g) propBox($('#rules'), g, k, upper(k), g[k]);
  $('#gamejson').onclick = () =>
    modalValue(
      'GAME JSON',
      JSON.stringify(g, null, 2),
      (s) => {
        const d = JSON.parse(s);
        if (
          !d ||
          typeof d !== 'object' ||
          Array.isArray(d) ||
          !Array.isArray(d.teams || []) ||
          !Array.isArray(d.roles || [])
        )
          throw Error('Invalid game settings');
        modify(() => (map.game = d), false);
        gamePanel();
      },
      true,
    );
}

// Neutral six-part proxy, dimensioned to the target's saved bounding box.
function mannequin(T, mat) {
  const root = new T.Group();
  const cloth = new T.MeshStandardMaterial({ color: 0x374354 }),
    boots = new T.MeshStandardMaterial({ color: 0x242938 });
  function part(m, x, y, w, h, d) {
    const shape = new T.Mesh(new T.BoxGeometry(w, h, d), m);
    shape.position.set(x, y, 0);
    root.add(shape);
  }
  part(mat, 0, 0.384, 0.34, 0.23, 0.73);
  part(cloth, 0, 0.078, 0.51, 0.37, 0.95);
  for (const sign of [-1, 1]) {
    part(mat, sign * 0.389, 0.06, 0.21, 0.39, 0.84);
    part(boots, sign * 0.132, -0.301, 0.24, 0.396, 0.86);
  }
  return root;
}
function runScene(show) {
  if (!sim || show === sim.scene) return;
  closeAll();
  sim.scene = show;
  stroke = null;
  const painting = show && hasFullHud(sim.m);
  document.body.classList.toggle('paint-mode', !!painting);
  $('#brushDebug').hidden = !painting;
  document.body.classList.toggle('scene-mode', show);
  $('#viewscene').classList.toggle('active', show);
  $('#viewlogic').classList.toggle('active', !show);
  hud.hidden = !show;
  hud.replaceChildren();
  if (show) {
    sim.sceneOrbit = clone(orbit);
    sim.hudKey = null;
    paintRun(sim);
  } else {
    orbit = sim.sceneOrbit;
    refreshScene();
    applyView();
  }
}
function paintRun(run) {
  if (!run.scene || run !== sim) return;
  if (!flat)
    for (const mesh of meshes) {
      const r = run.blocks.get(mesh.userData.id);
      if (!r) continue;
      mesh.visible = r.visible !== false && r.visible !== 0 && (r.hp ?? 1) > 0;
      if (Array.isArray(r.p)) mesh.position.set(...r.p);
      applyRotation(mesh, r);
      if (Array.isArray(r.s)) mesh.scale.set(...r.s);
      if (mesh.material) {
        if (r.c) mesh.material.color.setHex(parseInt(color(r.c), 16));
        if (r.transparency != null) {
          mesh.material.transparent = true;
          mesh.material.opacity = 1 - clamp(r.transparency, 0, 1);
        }
      }
    }
  const screens = run.m.hud?.screens?.filter((s) => s.start) || [];
  const desktop = screens.some((s) => desktopMenu(run.m, s));
  const fixed = desktop || screens.some(brushScreen);
  if (!fixed) paintStage();
  const frame = hudFrame(fixed, desktop),
    { scale } = frame;
  const key = fixed
    ? [hud.clientWidth, hud.clientHeight, ...screens.map((s) => s.id)].join(':')
    : JSON.stringify([screens, run.vars, hud.clientWidth, hud.clientHeight]);
  if (!fixed && run.hudKey === key) return;
  // Keep paint targets stable during a stroke. Refresh paint cells in place,
  // and update other HUD elements normally.
  const reuse = fixed && run.hudKey === key;
  if (!reuse) {
    hud.replaceChildren();
    run.hudNodes = new Map();
  }
  run.hudKey = key;
  for (const screen of screens)
    for (const e of screen.els) {
      let el = run.hudNodes.get(e);
      // UI properties are updated by Preview.ui; untouched paint cells can be
      // retained even while a stroke changes variables on each pointer move.
      if (el && brushButton(e) && !run.changedHud?.has(e) && !String(e.text || '').includes('{')) continue;
      if (e.shown === false || e.shown === 0 || e.t === 'game') {
        if (el) el.hidden = true;
        continue;
      }
      if (!el) {
        el = document.createElement(e.t === 'button' ? 'button' : 'div');
        run.hudNodes.set(e, el);
        hud.append(el);
      }
      el.hidden = false;
      el.className = 'hudEl';
      const alpha = Math.round(255 * clamp(1 - (e.bg_t ?? 1), 0, 1))
        .toString(16)
        .padStart(2, '0');
      Object.assign(el.style, {
        left: frame.x(e.x),
        top: frame.y(e.y),
        width: e.w * scale + 'px',
        height: e.h * scale + 'px',
        transform:
          'translate(' +
          -100 * (e.ax ?? 0.5) +
          '%,' +
          -100 * (e.ay ?? 0.5) +
          '%) rotate(' +
          (Number(e.rot) || 0) +
          'deg)',
        color: '#' + color(e.color, 'ffffff'),
        backgroundColor: '#' + color(e.bg, '111418') + alpha,
        borderRadius: (e.corner || 0) * scale + 'px',
        fontSize: (e.size || 15) * scale + 'px',
        fontWeight: e.bold ? 700 : 400,
        opacity: 1 - (Number(e.alpha) || 0),
        pointerEvents: e.t === 'button' ? 'auto' : 'none',
      });
      el.textContent = run.text(e.text || '', {});
      if (e.t === 'image') StudioAssets.hudImage(el, e);
      if (e.t === 'bar') {
        const ratio = clamp((e.bar ?? run.vars[e.v] ?? 0) / Math.max(1, e.max || 100), 0, 1);
        el.style.background =
          'linear-gradient(90deg,#' +
          color(e.fill, 'ffd500') +
          ' ' +
          ratio * 100 +
          '%,#' +
          color(e.bg, '111418') +
          ' ' +
          ratio * 100 +
          '%)';
      }
      if (e.t === 'button') {
        const brush = brushButton(e);
        if (brush) {
          el.dataset.brush = e.name;
          el.tabIndex = -1;
          el.setAttribute('aria-label', e.name);
        }
        el.style.cursor = brush ? 'crosshair' : 'pointer';
        el.onclick = (event) => {
          if (brush && event.detail > 0) return;
          if (!run.paused) run.emit('ev.click', (c) => c.target?.s === screen.id && c.target?.e === e.id);
        };
      }
    }
  run.changedHud?.clear();
}
