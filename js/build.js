'use strict';
// Build gestures use a transient row. Only a completed gesture writes to the map.
const build = {
  mode: 'move',
  step: 1,
  angle: 15,
  drag: null,
  ghost: null,
  placing: null,
  focusGraph: null,
  list: innerWidth > 840,
  inspector: innerWidth > 840,
  space: false,
};
const gizmo = $('#gizmo'),
  buildHint = $('#buildHint');
const axes = ['#ff585e', '#49da85', '#5eacff'];
const rad = Math.PI / 180;
const vec = (a = [0, 0, 0]) => new Stage3D.Vector3(...a);
const rounded = (x) => Math.round(x * 10000) / 10000;
const gridValue = (x, step) => (step ? Math.round(x / step) * step : x);
const activeRow = () => map.rows.find((r) => r.id === activeObject);
// Decals are laid down with a 90 degree pitch before their world yaw.
function applyRotation(object, row) {
  object.rotation.set(...(row.r || [0, 0, 0]).map((x) => x * rad), row.t === 'decal' ? 'YXZ' : 'XYZ');
}
function localAxes(row) {
  const pivot = new Stage3D.Group();
  applyRotation(pivot, row);
  return [0, 1, 2].map((i) => vec().setComponent(i, 1).applyQuaternion(pivot.quaternion));
}
function stagePoint(e) {
  const b = stage.getBoundingClientRect();
  return { x: e.clientX - b.left, y: e.clientY - b.top };
}
function projectPoint(v) {
  const w = stage.clientWidth,
    h = stage.clientHeight;
  if (flat) {
    const x = v.x - orbit.at[0],
      z = v.z - orbit.at[2],
      s = (h * 0.8) / orbit.r;
    return {
      x: w / 2 + s * (x * Math.cos(orbit.az) - z * Math.sin(orbit.az)),
      y: h / 2 + s * (x * Math.sin(orbit.az) + z * Math.cos(orbit.az)),
    };
  }
  const p = v.clone().project(camera);
  return p.z < -1 || p.z > 1 ? null : { x: ((1 + p.x) * w) / 2, y: ((1 - p.y) * h) / 2 };
}
function cameraRay(p) {
  if (flat) {
    const s = orbit.r / (stage.clientHeight * 0.8),
      x = (p.x - stage.clientWidth / 2) * s,
      z = (p.y - stage.clientHeight / 2) * s;
    return {
      origin: vec([
        orbit.at[0] + x * Math.cos(orbit.az) + z * Math.sin(orbit.az),
        1e6,
        orbit.at[2] - x * Math.sin(orbit.az) + z * Math.cos(orbit.az),
      ]),
      direction: vec([0, -1, 0]),
    };
  }
  ray.setFromCamera({ x: (p.x / stage.clientWidth) * 2 - 1, y: 1 - (2 * p.y) / stage.clientHeight }, camera);
  return ray.ray;
}
function planePoint(p, origin, normal) {
  const r = cameraRay(p),
    den = r.direction.dot(normal);
  if (Math.abs(den) < 0.0001) return null;
  const t = origin.clone().sub(r.origin).dot(normal) / den;
  return t < 0 ? null : r.origin.clone().addScaledVector(r.direction, t);
}
function stageHit(p) {
  if (flat) {
    const o = cameraRay(p).origin;
    let hit;
    for (const row of map.rows.slice(0, 2500)) {
      if (!row.p || !row.s) continue;
      const dx = o.x - row.p[0],
        dz = o.z - row.p[2],
        a = (row.r?.[1] || 0) * rad;
      if (
        Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) <= row.s[0] / 2 &&
        Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) <= row.s[2] / 2
      ) {
        const y = row.p[1] + row.s[1] / 2;
        if (!hit || y >= hit.point.y) hit = { row, point: vec([o.x, y, o.z]) };
      }
    }
    return hit;
  }
  cameraRay(p);
  const hit = ray.intersectObjects(meshes, true)[0];
  let object = hit?.object;
  while (object && object.userData.id == null) object = object.parent;
  if (object) return { row: map.rows.find((r) => r.id === object.userData.id), point: hit.point };
}
// Project a box using the same orientation and dimensions as the renderer.
function boxLines(row, fill = false) {
  const dirs = localAxes(row),
    origin = vec(row.p),
    corners = [];
  for (let j = 0; j < 8; j++) {
    const v = origin.clone();
    dirs.forEach((d, i) => v.addScaledVector(d, (((j >> i) & 1 ? 1 : -1) * (row.s?.[i] || 2)) / 2));
    corners.push(projectPoint(v));
  }
  const points = (ids) =>
    ids
      .map((i) => corners[i])
      .filter(Boolean)
      .map((p) => p.x + ',' + p.y)
      .join(' ');
  let s = '';
  for (const face of [
    [0, 1, 3, 2],
    [4, 5, 7, 6],
    [0, 1, 5, 4],
    [2, 3, 7, 6],
    [0, 2, 6, 4],
    [1, 3, 7, 5],
  ]) {
    if (face.every((i) => corners[i])) s += `<polygon points="${points(face)}"/>`;
  }
  return `<g stroke="${fill ? '#fff' : '#ffdb27'}" stroke-width="1.1" fill="${fill ? '#edf3ff34' : '#ffe04d0c'}">${s}</g>`;
}
function paintGizmo() {
  if (tab !== 'build' || !orbit || !stage.clientHeight) {
    gizmo.replaceChildren();
    buildHint.hidden = true;
    return;
  }
  const row = build.ghost || activeRow();
  const drag = build.drag;
  let html = '';
  if (drag?.changed) html = boxLines(drag.row, true);
  if (!row?.p || (build.placing && !build.ghost)) {
    gizmo.replaceChildren();
    return;
  }
  html += boxLines(row, !!build.placing);
  const origin = vec(row.p),
    center = projectPoint(origin);
  if (!center || build.mode === 'select' || build.placing) {
    gizmo.innerHTML = html;
    return;
  }
  const unit = flat
    ? orbit.r / (stage.clientHeight * 0.8)
    : (2 * origin.distanceTo(camera.position) * Math.tan((camera.fov * rad) / 2)) / stage.clientHeight;
  const dirs = localAxes(row),
    size = row.s || [2, 2, 2];
  const rings = build.mode === 'rotate',
    scale = build.mode === 'scale';
  const handles = [];
  for (let i = 0; i < 3; i++) {
    if (flat && (rings ? i !== 1 : i === 1)) continue;
    const axis = dirs[i],
      color = axes[i],
      name = 'XYZ'[i];
    if (rings) {
      const r = clamp((Math.max(...size) * 0.55) / unit + 24, 56, Math.min(164, stage.clientHeight * 0.36));
      const pts = [];
      for (let j = 0; j <= 96; j++) {
        const a = (Math.PI * 2 * j) / 96;
        const pt = projectPoint(
          origin
            .clone()
            .addScaledVector(dirs[(i + 1) % 3], Math.sin(a) * r * unit)
            .addScaledVector(dirs[(i + 2) % 3], Math.cos(a) * r * unit),
        );
        if (pt) pts.push(pt.x + ',' + pt.y);
      }
      const opacity = drag?.axis != null && drag.axis !== i ? 0.32 : 1;
      handles.push(
        `<g data-axis="${i}" class="handle ring" opacity="${opacity}" stroke="${color}" fill="none"><title>Rotate ${name}</title><polyline points="${pts.join(' ')}" stroke-width="3"/><polyline points="${pts.join(' ')}" class="hit"/></g>`,
      );
      continue;
    }
    for (const sign of [-1, 1]) {
      const unitPt = projectPoint(origin.clone().addScaledVector(axis, unit * sign));
      if (!unitPt) continue;
      let dx = unitPt.x - center.x,
        dy = unitPt.y - center.y;
      const mag = Math.hypot(dx, dy);
      if (mag < 0.07) continue;
      dx /= mag;
      dy /= mag;
      const face = projectPoint(origin.clone().addScaledVector(axis, (sign * size[i]) / 2));
      const reach = face ? Math.hypot(face.x - center.x, face.y - center.y) : 0;
      const left = build.list ? ($('.building .rail:not(.right)')?.offsetWidth || 0) + 14 : 0;
      const right = build.inspector ? ($('.building .rail.right')?.offsetWidth || 0) + 14 : 0;
      const maxReach =
        Math.min(
          1e5,
          (dx > 0 ? stage.clientWidth - right - center.x : center.x - left) / Math.max(0.001, Math.abs(dx)),
          (dy > 0 ? stage.clientHeight - 76 - center.y : center.y) / Math.max(0.001, Math.abs(dy)),
        ) - 28;
      const len = Math.min(
        Math.max(scale ? 50 : 66, reach + 38),
        Math.max(42, maxReach),
        Math.max(stage.clientHeight * 0.45, 120),
      );
      const x = center.x + dx * len,
        y = center.y + dy * len;
      const start = Math.min(len - 30, Math.max(10, reach));
      const shape = scale
        ? '<rect x="-7" y="-7" width="14" height="14" rx="2"/>'
        : '<path d="M11 0 -8 -7 -8 7Z"/>';
      handles.push(
        `<g data-axis="${i}" data-sign="${sign}" class="handle" fill="${color}" stroke="${color}" transform="translate(${x} ${y}) rotate(${Math.atan2(dy, dx) / rad})"><title>${scale ? 'Resize' : 'Move'} ${sign > 0 ? '+' : '−'}${name}</title><path d="M0 0 H${start - len}" stroke-width="2.6"/><path d="M0 0 H${start - len}" class="hit"/><circle r="15" fill="transparent" stroke="none"/>${shape}</g>`,
      );
    }
  }
  gizmo.innerHTML =
    html +
    handles.join('') +
    (build.mode === 'move'
      ? `<circle class="centerGrip" cx="${center.x}" cy="${center.y}" r="7" fill="#fff" stroke="#111" stroke-width="1.6"><title>Drag on the ground plane</title></circle>`
      : '');
}
function setPreview(row) {
  build.ghost = row;
  if (!build.placing) {
    const mesh = meshes.find((m) => m.userData.id === row.id);
    if (mesh) {
      const grid = scene.children.find((o) => o.userData.floor === row.id);
      if (grid) grid.visible = false;
      mesh.position.set(...row.p);
      applyRotation(mesh, row);
      mesh.scale.set(...(row.s || [2, 2, 2]));
    }
    paintStage();
    for (const input of $$('#props [data-vector]')) {
      const [key, i] = input.dataset.vector.split('.');
      input.value = row[key]?.[i] || 0;
    }
  } else paintGizmo();
}
function buildStatus(text) {
  buildHint.textContent = text;
  buildHint.hidden = !text;
}
function startTransform(e, row, axis, sign = 1, touchPoint) {
  const p = stagePoint(e),
    center = vec(row.p),
    dir = localAxes(row)[axis],
    mode = axis == null ? 'ground' : build.mode;
  if (mode === 'select') return;
  const d = { pointer: e.pointerId, row, axis, sign, mode, p, center, dir, changed: false };
  if (mode === 'ground') {
    d.origin = touchPoint || center;
    d.normal = vec([0, 1, 0]);
  } else if (mode === 'rotate') {
    d.normal = dir;
    d.origin = center;
    d.angle = 0;
  } else {
    d.origin = center.clone().addScaledVector(dir, (sign * (row.s?.[axis] || 2)) / 2);
    // Use the plane containing the axis that faces the camera most directly.
    const sight = flat ? vec([0, 1, 0]) : camera.position.clone().sub(center);
    d.normal = sight.addScaledVector(dir, -sight.dot(dir)).normalize();
  }
  d.start = planePoint(p, d.origin, d.normal);
  if (mode === 'rotate') d.previous = d.start?.clone().sub(center).normalize();
  if (!d.start) {
    buildStatus('Orbit slightly to see this axis');
    return;
  }
  stage.setPointerCapture(e.pointerId);
  build.drag = d;
  stage.classList.add('transforming');
}
function updateTransform(e) {
  const d = build.drag;
  if (!d || e.pointerId !== d.pointer) return;
  const p = stagePoint(e);
  if (!d.changed && Math.hypot(p.x - d.p.x, p.y - d.p.y) < 3) return;
  const pt = planePoint(p, d.origin, d.normal);
  if (!pt) return;
  const delta = pt.clone().sub(d.start),
    row = clone(d.row),
    step = e.altKey ? 0 : build.step;
  const c = d.center.clone();
  let line;
  if (d.mode === 'rotate') {
    const next = pt.sub(c).normalize();
    d.angle += Math.atan2(d.dir.dot(d.previous.clone().cross(next)), d.previous.dot(next)) / rad;
    d.previous = next;
    const angle = gridValue(d.angle, e.altKey ? 0 : build.angle);
    const pivot = new Stage3D.Group();
    applyRotation(pivot, row);
    pivot.rotateOnWorldAxis(d.dir, angle * rad);
    row.r = pivot.rotation
      .toArray()
      .slice(0, 3)
      .map((a) => rounded(a / rad));
    line = 'Rotate ' + 'XYZ'[d.axis] + '   ' + rounded(angle) + '°';
  } else {
    if (d.mode === 'ground') {
      c.x += gridValue(delta.x, step);
      c.z += gridValue(delta.z, step);
    } else {
      let distance = gridValue(delta.dot(d.dir), step);
      if (d.mode === 'scale') {
        row.s ??= [2, 2, 2];
        const len = row.s[d.axis];
        const newLen = clamp(rounded(len + d.sign * distance), 0.05, 100000);
        row.s[d.axis] = newLen;
        distance = (d.sign * (newLen - len)) / 2;
      }
      c.addScaledVector(d.dir, distance);
    }
    if (!c.toArray().every((n) => Number.isFinite(n) && Math.abs(n) < 1000000)) return;
    row.p = c.toArray().map(rounded);
    if (Array.isArray(row.e) && d.mode !== 'scale')
      row.e = row.e.map((v, i) => rounded(v + row.p[i] - d.row.p[i]));
    line = d.mode === 'scale' ? 'Size   ' + row.s.join(' × ') : 'Position   ' + row.p.join('   /   ');
  }
  d.changed = true;
  setPreview(row);
  buildStatus(line);
}
function endTransform(commit) {
  const d = build.drag,
    row = build.ghost;
  build.drag = build.ghost = null;
  stage.classList.remove('transforming');
  buildStatus('');
  if (!d) return;
  if (stage.hasPointerCapture(d.pointer)) stage.releasePointerCapture(d.pointer);
  if (commit && d.changed && row && !same(row, d.row) && map.rows.includes(d.row)) {
    modify(() => Object.assign(d.row, row), false);
  }
  if (tab === 'build' && d.changed) {
    refreshScene();
    buildPanel();
  }
}

function cancelBuild() {
  orbitDrag = null;
  build.space = false;
  endTransform(false);
  const placing = build.placing;
  build.placing = null;
  build.ghost = null;
  buildStatus('');
  stage.classList.remove('placing');
  if (placing && tab === 'build') {
    paintGizmo();
    buildPanel();
  }
}
function focusParts(rows) {
  const valid = rows.filter((r) => r?.p);
  if (!valid.length) return;
  const lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity];
  for (const row of valid)
    row.p.forEach((x, i) => {
      const half = (row.s?.[i] || 1) / 2;
      lo[i] = Math.min(lo[i], x - half);
      hi[i] = Math.max(hi[i], x + half);
    });
  orbit.at = lo.map((x, i) => (x + hi[i]) / 2);
  const width = stage.clientWidth;
  const available = Math.max(
    width * 0.46,
    width -
      (build.list && width > 840 ? width * 0.18 : 0) -
      (build.inspector && width > 840 ? Math.max(260, width * 0.22) : 0),
  );
  orbit.r = clamp(
    Math.max(...hi.map((x, i) => x - lo[i])) * 1.8 * Math.max(1, stage.clientHeight / available),
    8,
    20000,
  );
  paintStage();
}
function placeAt(e, commit) {
  const p = stagePoint(e),
    hit = stageHit(p);
  const point = hit?.point || planePoint(p, vec([0, 400, 0]), vec([0, 1, 0]));
  if (!point) {
    build.ghost = null;
    paintGizmo();
    return;
  }
  const b = clone(build.placing),
    snap = e.altKey ? 0 : build.step;
  const top =
    hit?.row?.s && hit.row.p && !hit.row.r?.some((x) => x) ? hit.row.p[1] + hit.row.s[1] / 2 : point.y;
  b.p = [gridValue(point.x, snap), top + b.s[1] / 2, gridValue(point.z, snap)].map(rounded);
  if (b.e) b.e = [b.p[0] + 20, ...b.p.slice(1)];
  if (b.t === 'npc') b.dm = true;
  if (!commit) {
    setPreview(b);
    return;
  }
  b.id = nextId([...map.rows, ...(map.groups || [])], 1);
  modify(() => map.rows.push(b), false);
  activeObject = b.id;
  build.mode = 'move';
  build.placing = build.ghost = null;
  stage.classList.remove('placing');
  buildStatus('');
  refreshScene();
  buildPanel();
}
function chooseBuildPart() {
  const entries = [
    ['Platform', { ...OBJECTS.part, s: [16, 1, 16] }],
    ['Wall', { ...OBJECTS.part, s: [16, 12, 2] }],
    ['Ramp', { ...OBJECTS.part, sh: 'Wedge', s: [16, 8, 16] }],
    ['Cylinder', { ...OBJECTS.part, sh: 'Cylinder', s: [8, 8, 8] }],
    ['Sphere', { ...OBJECTS.part, sh: 'Ball', s: [8, 8, 8] }],
    ...Object.entries(OBJECTS)
      .filter(([key]) => key !== 'part')
      .map(([key, b]) => [
        { runwall: 'Run wall', pad: 'Jump pad', boost: 'Boost strip', bounce: 'Bounce pad' }[key] || key,
        b,
      ]),
  ];
  modal(
    'PLACE OBJECT',
    '<div id="blockShelf">' +
      entries
        .map(
          ([title, b], i) =>
            `<button data-place="${i}"><span class="partSample ${b.sh || b.t}"></span>${upper(title)}</button>`,
        )
        .join('') +
      '</div>',
    'wide',
  );
  for (const el of $$('[data-place]', dialog))
    el.onclick = () => {
      const [title, obj] = entries[+el.dataset.place];
      closeModal();
      activeObject = null;
      build.placing = obj;
      build.ghost = null;
      stage.classList.add('placing');
      buildStatus('Click to place ' + upper(title) + '   ·   Esc to cancel');
      refreshScene();
      buildPanel();
    };
}
function selectPart(id) {
  if (id === activeObject) return;
  activeObject = id;
  refreshScene();
  buildPanel();
}
stage.oncontextmenu = (e) => e.preventDefault();
stage.onpointerdown = (e) => {
  if (!orbit || !e.isPrimary || build.drag || orbitDrag) return;
  if (document.activeElement?.matches('input,select,textarea')) document.activeElement.blur();
  const p = stagePoint(e);
  if (tab === 'build' && e.button === 0 && !e.shiftKey && !build.space) {
    if (build.placing) {
      placeAt(e, true);
      return;
    }
    const handle = e.target.closest('[data-axis]');
    if (handle && activeRow()) {
      startTransform(e, activeRow(), +handle.dataset.axis, Number(handle.dataset.sign || 1));
      return;
    }
    const grip = e.target.closest('.centerGrip');
    const hit = grip ? { row: activeRow() } : stageHit(p);
    if (hit?.row?.p) {
      const selected = hit.row.id === activeObject;
      // Let a drag across an unselected baseplate orbit the view.
      const floor = !selected && hit.row.s?.[0] >= 64 && hit.row.s?.[2] >= 64;
      if (!floor) {
        selectPart(hit.row.id);
        if (build.mode === 'move') {
          startTransform(e, hit.row, null, 1, hit.point);
          return;
        }
      }
    }
    orbitDrag = { pick: hit?.row?.id ?? null };
  }
  stage.setPointerCapture(e.pointerId);
  orbitDrag = {
    ...orbitDrag,
    pointer: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    pan: e.button === 2 || e.button === 1 || e.shiftKey,
    start: clone(orbit),
  };
};
stage.onpointermove = (e) => {
  if (build.drag) {
    updateTransform(e);
    return;
  }
  if (!orbitDrag) {
    if (tab === 'build' && build.placing) placeAt(e, false);
    return;
  }
  if (orbitDrag.pointer !== e.pointerId) return;
  const dx = e.clientX - orbitDrag.x,
    dy = e.clientY - orbitDrag.y,
    s = orbitDrag.start;
  if (!orbitDrag.moved && Math.hypot(dx, dy) < 4) return;
  orbitDrag.moved = true;
  if (orbitDrag.pan) {
    const speed = (s.r / stage.clientHeight) * (flat ? 1.25 : 1);
    orbit.at[0] = s.at[0] - (dx * Math.cos(s.az) + dy * Math.sin(s.az)) * speed;
    orbit.at[2] = s.at[2] + (dx * Math.sin(s.az) - dy * Math.cos(s.az)) * speed;
  } else {
    orbit.az = s.az - dx * 0.008;
    orbit.pitch = clamp(s.pitch + dy * 0.006, 0.04, 1.57);
  }
  paintStage();
};
stage.onpointerup = (e) => {
  if (build.drag?.pointer === e.pointerId) {
    updateTransform(e);
    endTransform(true);
    return;
  }
  const d = orbitDrag;
  if (!d || d.pointer !== e.pointerId) return;
  orbitDrag = null;
  if (!d.moved && tab === 'build' && 'pick' in d) selectPart(d.pick);
};
stage.onpointercancel = stage.onlostpointercapture = (e) => {
  if (orbitDrag?.pointer === e.pointerId) orbitDrag = null;
  if (build.drag?.pointer === e.pointerId) endTransform(false);
};
stage.onwheel = (e) => {
  if (!orbit || build.drag) return;
  e.preventDefault();
  orbit.r = clamp(orbit.r * Math.exp(Math.sign(e.deltaY) * 0.11), 2, 20000);
  paintStage();
  if (build.placing) placeAt(e, false);
};
const buildIcons = {
  select: 'M5 3 20 13 13 14 10 21Z',
  move: 'M12 2v20M2 12h20M9 5l3-3 3 3M5 9l-3 3 3 3M19 9l3 3-3 3M9 19l3 3 3-3',
  scale: 'M4 14v6h6M20 10V4h-6M4 20 20 4M4 9V4h5M15 20h5v-5',
  rotate: 'M4 9a8.5 8.5 0 1 1 1 8M4 3v6h6',
  snap: 'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18',
  list: 'M4 6h2m3 0h11M4 12h2m3 0h11M4 18h2m3 0h11',
  props: 'M3 6h9m4 0h5M3 12h2m4 0h12M3 18h10m4 0h4M12 4v4h4V4zM5 10v4h4v-4zM13 16v4h4v-4z',
  block: 'm3 7 9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10',
};
function buildIcon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${buildIcons[name] || paths[name]}"/></svg>`;
}
function buildTools(r) {
  other.className = 'building' + (build.list ? ' has-list' : '') + (build.inspector ? ' has-props' : '');
  const tools = ['select', 'move', 'scale', 'rotate'];
  const labels = ['Select', 'Move', 'Resize', 'Rotate'];
  const rotary = build.mode === 'rotate';
  const step = rotary ? build.angle : build.step;
  const hint = build.placing
    ? 'Place object'
    : flat
      ? 'Top view'
      : ['Drag to orbit', 'Drag part or axis', 'Drag a face handle', 'Drag a ring'][
          tools.indexOf(build.mode)
        ];
  const dock = $('.launcher');
  dock.innerHTML = `<div class="buildHelp"><span>${hint}</span><span>Space + drag to orbit &nbsp; · &nbsp; Right drag to pan &nbsp; · &nbsp; Alt for free</span></div>
  <button id="partList" class="${build.list ? 'pressed' : ''}" title="Object list" aria-label="Object list">${buildIcon('list')}</button>
  <div class="divider"></div>
  ${tools.map((tool, i) => `<button data-tool="${tool}" class="${tool === build.mode && !build.placing ? 'pressed' : ''}" title="${labels[i]} (${i + 1})" aria-label="${labels[i]}" aria-pressed="${tool === build.mode && !build.placing}"><small>${i + 1}</small>${buildIcon(tool)}<b>${labels[i]}</b></button>`).join('')}
  <div class="divider"></div>
  <button id="placePart" aria-label="Place object" title="Choose a part and click in the world to place it" class="${build.placing ? 'pressed' : ''}">${buildIcon('block')}<span>+ OBJECT</span></button>
  <label class="snapStep" title="${rotary ? 'Rotation snap in degrees' : 'Snap in studs'}">${buildIcon('snap')}<select id="snapStep" aria-label="Snap">${(rotary ? [0, 1, 5, 15, 30, 45, 90] : [0, 0.1, 0.25, 0.5, 1, 2, 4, 8]).map((n) => `<option value="${n}" ${n === step ? 'selected' : ''}>${n ? n + (rotary ? '°' : '') : 'OFF'}</option>`).join('')}</select></label>
  <button id="centerStage" title="${r ? 'Frame selected (F) · Shift for all' : 'Frame all (Home)'}" aria-label="Frame">${buildIcon('fit')}</button>
  <button id="partProps" class="${build.inspector ? 'pressed' : ''}" title="Properties" aria-label="Properties">${buildIcon('props')}</button>
  <button class="yellow" id="goLogic">LOGIC</button>`;
  if (r) {
    const index = map.rows.indexOf(r);
    const item = $('#left [data-item="' + index + '"]');
    item?.classList.add('active');
    if (item && build.list) {
      const list = $('#left .list');
      if (item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight)
        list.scrollTop = Math.max(0, item.offsetTop - list.clientHeight / 2);
    }
  }
  $('#partList').onclick = () => {
    build.list = !build.list;
    if (innerWidth <= 840 && build.list) build.inspector = false;
    buildPanel();
    paintGizmo();
  };
  $('#partProps').onclick = () => {
    build.inspector = !build.inspector;
    if (innerWidth <= 840 && build.inspector) build.list = false;
    buildPanel();
    paintGizmo();
  };
  $('#placePart').onclick = () => {
    cancelBuild();
    chooseBuildPart();
  };
  $('#snapStep').onchange = (e) => {
    build[rotary ? 'angle' : 'step'] = Number(e.target.value);
    e.target.blur();
  };
  for (const button of $$('[data-tool]', dock))
    button.onclick = () => {
      cancelBuild();
      build.mode = button.dataset.tool;
      buildPanel();
      paintGizmo();
    };
  $('#centerStage').onclick = (e) => {
    if (r?.p && !e.shiftKey) focusParts([r]);
    else {
      resetStage();
      buildScene();
    }
  };
  $('#goLogic').onclick = () => changeTab('logic');
  const history = document.createElement('div');
  history.className = 'buildHistory';
  history.innerHTML = `<button aria-label="Undo" title="Undo (Ctrl+Z)" ${undo.length ? '' : 'disabled'}>${buildIcon('undo')}</button><button aria-label="Redo" title="Redo (Ctrl+Y)" ${redo.length ? '' : 'disabled'}>${buildIcon('redo')}</button>`;
  history.firstChild.onclick = () => travel(true);
  history.lastChild.onclick = () => travel(false);
  other.append(history);
}
function buildKey(e, k, ctrl) {
  if (k === ' ') {
    e.preventDefault();
    build.space = true;
    return;
  }
  if (build.drag) return;
  if (['1', '2', '3', '4'].includes(k) && !ctrl) {
    $$('[data-tool]')[+k - 1]?.click();
    return;
  }
  if (k === 'home') {
    e.preventDefault();
    resetStage();
    buildScene();
  }
  if (k === 'f' && !ctrl) $('#centerStage')?.click();
  if (k === 'd' && ctrl) {
    e.preventDefault();
    $('#dupobject')?.click();
  }
  if (k === 'delete' || k === 'backspace') {
    e.preventDefault();
    $('#delobject')?.click();
  }
}
