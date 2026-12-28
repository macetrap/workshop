'use strict';
const paths = {
  assets: 'M3 4h18v16H3Z M3 16l5-5 4 4 3-3 6 6 M16 8.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0Z',
  folder: 'M2 6a2 2 0 012-2h5l2.5 3H20a2 2 0 012 2v9a2 2 0 01-2 2H4a2 2 0 01-2-2Z M2 10h20',
  spark: 'M10 3 12.6 10 20 13 12.6 15.7 10 23 7.3 15.7 1 13 7.3 10Z M19 1v6m-3-3h6',
  up: 'M12 16V3m-6 6 6-6 6 6M4 15v5h16v-5',
  down: 'M12 3v13m-6-6 6 6 6-6M4 16v5h16v-5',
  undo: 'M4 5v7h7M4 12c4-9 16-8 16 2 0 3-2 5-5 6',
  redo: 'M20 5v7h-7m7 0C16 3 4 4 4 14c0 3 2 5 5 6',
  play: 'M6 3v18l14-9Z',
  fit: 'M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6',
};
function icons() {
  for (const el of $$('i[data-icon]'))
    el.innerHTML =
      '<svg viewBox="0 0 24 24" fill="' +
      (el.dataset.icon === 'play' ? 'currentColor' : 'none') +
      '" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="' +
      paths[el.dataset.icon] +
      '"/></svg>';
}
function renderAll(fit = false) {
  StudioAssets.sync();
  for (const b of $$('[data-tab]')) b.classList.toggle('active', b.dataset.tab === tab);
  const logic = tab === 'logic';
  for (const id of ['canvas', 'corners', 'owner', 'tools']) $('#' + id).hidden = !logic;
  other.hidden = logic;
  hud.hidden = tab !== 'ui';
  projects.updateTitle();
  if (logic) {
    if (build.focusGraph === graph()) {
      fit = true;
      build.focusGraph = null;
    }
    renderGraph();
    if (fit) fitGraph();
    else applyView();
  } else if (tab === 'build') buildPanel();
  else if (tab === 'ui') uiPanel();
  else gamePanel();
  buildScene();
}
function changeTab(name) {
  if (tab === 'build') cancelBuild();
  if (sim) stopRun();
  closeAll();
  tab = name;
  if (target3 || name === 'build') sceneReady = false;
  renderAll();
}
function focusCanvas() {
  closeAll();
  document.body.classList.toggle('focus');
  $('#exitfocus').hidden = !document.body.classList.contains('focus');
  paintStage();
}
function projectMenu() {
  menu(...anchor($('#brand')), [
    [upper(projects.active()?.title || map.name || 'Untitled'), null],
    ['Projects · Save and open', projects.show],
    ['Roblox assets', StudioAssets.show],
    [
      projects.active() ? 'Rename Redliner map' : 'Rename project',
      () =>
        modalValue('PROJECT NAME', map.name || '', (name) => {
          modify(() => (map.name = name.trim() || 'UNTITLED'), false);
          renderAll();
        }),
    ],
    ['New empty graph', () => replaceMap(clone(BASE))],
    ['Open Pulse Gate demo', () => replaceMap(starter())],
    ['Open Digit Lab · Roblox keys', () => loadText(digitKeysCode)],
    ['Open Digit Lab', () => loadText(digitLabCode)],
    ['Import file or code', importBox],
    ['Export to Redliner', exportBox],
    ['Save project JSON', saveProject],
    ['AI chat', () => workshopChat.open()],
    ['Other AI options', () => assistant.open()],
    [
      'Switch logic graph',
      () => {
        changeTab('logic');
        graphMenu();
      },
    ],
    [
      'Find / check nodes',
      () => {
        changeTab('logic');
        findNodes();
      },
    ],
    [
      'Presets',
      () => {
        changeTab('logic');
        presets();
      },
    ],
    [
      'Space out graph',
      () => {
        changeTab('logic');
        spaceGraph();
      },
    ],
    [
      'Shortcuts and help',
      () => {
        changeTab('logic');
        docs();
      },
    ],
  ]);
}
function presets() {
  const examples = [
    [
      'ON PLAY  /  WELCOME',
      [['ev.start'], ['fl.wait'], ['pl.say', { text: 'Welcome, {player}!', style: 1 }]],
    ],
    ['JUMP PAD', [['ev.touch'], ['fl.cooldown', { seconds: 1 }], ['pl.launch']]],
    [
      'KEY ABILITY',
      [
        ['ev.key', { key: 'Q' }],
        ['fl.cooldown', { seconds: 4 }],
        ['pl.launch', { vy: 62 }],
      ],
    ],
    ['COUNTER', [['ev.key'], ['dt.add'], ['pl.say', { text: 'Score {score}', style: 2 }]]],
    ['TIMED DOOR', [['ev.interact'], ['bk.move'], ['fl.wait', { seconds: 3 }], ['bk.return']]],
    [
      'PULSE LIGHT',
      [
        ['ev.every', { seconds: 2 }],
        ['bk.visible'],
        ['fl.wait', { seconds: 0.4 }],
        ['bk.visible', { on: true }],
      ],
    ],
    [
      'ROUND COUNTDOWN',
      [
        ['ev.round'],
        ['gm.freeze', { who: 'everyone' }],
        ['fl.wait', { seconds: 3 }],
        ['gm.freeze', { who: 'everyone', on: false }],
      ],
    ],
  ];
  side(
    'PRESETS',
    '<div class="stack line"><p>Insert a chain into this graph. Pick the target blocks for object actions.</p><div class="list">' +
      examples.map(([title], i) => '<button data-preset="' + i + '">+ ' + title + '</button>').join('') +
      '</div><button id="allnodes">OPEN ALL 138 NODE TYPES</button><button id="demo">OPEN PULSE GATE</button></div>',
  );
  for (const b of $$('[data-preset]'))
    b.onclick = () => {
      const [, chain] = examples[+b.dataset.preset],
        g = graph(),
        y = g.nodes.length ? Math.round((bounds().t + bounds().h + 100) / 10) * 10 : 0;
      const items = chain.map(([t, c], i) => node(t, nextId(g.nodes) + 16 * i, i * 390, y, c));
      modify(() => {
        if (chain.some(([t]) => t === 'dt.add') && !map.logic_vars?.some((v) => v.name === 'score'))
          (map.logic_vars ??= []).push(clone(BASE.logic_vars[0]));
        g.nodes.push(...items);
        for (let j = 1; j < items.length; j++)
          g.wires.push({ a: items[j - 1].id, p: 'then', b: items[j].id });
        selected = new Set(items.map((n) => n.id));
      });
      closePanel();
      fitGraph(items);
    };
  $('#demo').onclick = () => replaceMap(starter());
  $('#allnodes').onclick = () => {
    const m = clone(BASE);
    m.name = 'NODE LIBRARY';
    const g = m.logic[0];
    let x = 0;
    for (const category of Object.keys(cats)) {
      let y = 0;
      for (const t of Object.keys(LIB).filter((k) => k.startsWith(category + '.'))) {
        g.nodes.push(node(t, nextId(g.nodes), x, y));
        y += ports(t).length > 1 ? 180 : 110;
      }
      x += 430;
    }
    replaceMap(m);
  };
}
for (const el of $$('[data-tab]')) el.onclick = () => changeTab(el.dataset.tab);
$('#ai').onclick = assistant.launch;
$('#brand').onclick = $('#project').onclick = projectMenu;
$('#undo').onclick = () => travel(true);
$('#redo').onclick = () => travel(false);
$('#projects').onclick = projects.show;
$('#assets').onclick = () => StudioAssets.show();
$('#import').onclick = importBox;
$('#export').onclick = exportBox;
$('#owner').onclick = graphMenu;
$('#counts').onclick = findNodes;
$('#docs').onclick = () => docs();
$('#vars').onclick = () => variables();
$('#presets').onclick = presets;
$('#add').onclick = () => picker(...anchor($('#add')));
$('#pop').onclick = $('#exitfocus').onclick = focusCanvas;
$('#fit').onclick = () => fitGraph();
$('#zoom').onclick = () => zoomTo(1);
$('#plus').onclick = () => zoomTo(view.z * 1.17);
$('#minus').onclick = () => zoomTo(view.z / 1.17);
$('#brushDebug').onclick = () => runScene(false);
$('#play').onclick = () => (sim ? stopRun() : startRun());
shade.onpointerdown = (e) => {
  if (e.target === shade) closeModal();
};
document.addEventListener(
  'pointerdown',
  (e) => {
    if (!popup.contains(e.target)) closePopup();
  },
  true,
);
$('#file').onchange = (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  readFile(f);
};
window.addEventListener('dragover', (e) => {
  e.preventDefault();
  if (e.dataTransfer.types.includes('Files')) document.body.classList.add('dropping');
});
window.addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) document.body.classList.remove('dropping');
});
window.addEventListener('drop', (e) => {
  e.preventDefault();
  document.body.classList.remove('dropping');
  readFile(e.dataTransfer.files[0]);
});
const typing = (e) => !!e.target.closest?.('input,select,textarea,[contenteditable]');
const gameKey = (e) => ({ Control: 'CTRL', Shift: 'SHIFT', ' ': 'SPACE' })[e.key] || e.key.toUpperCase();
window.addEventListener('keydown', (e) => {
  const ctrl = e.ctrlKey || e.metaKey,
    k = e.key.toLowerCase();
  if (k === 'escape') {
    if (tab === 'build' && (build.drag || build.placing)) {
      cancelBuild();
      return;
    }
    if (!popup.hidden) closePopup();
    else if (!shade.hidden) closeModal();
    else if (!panel.hidden) closePanel();
    else if (pending) endDraft();
    else if (sim) stopRun();
    else if (document.body.classList.contains('focus')) focusCanvas();
    else if (tab === 'build') selectPart(null);
    else select([]);
    return;
  }
  if (typing(e)) {
    if (e.key === 'Enter' && e.target.matches('#varlist input,.rail input')) e.target.blur();
    if (ctrl && k === 's' && nodes.contains(e.target)) {
      e.preventDefault();
      e.target.blur();
      exportBox();
    }
    return;
  }
  if (!shade.hidden) return;
  if (build.drag) {
    e.preventDefault();
    return;
  }
  if (ctrl && k === 'enter') {
    e.preventDefault();
    $('#play').click();
    return;
  }
  if (ctrl && k === 's') {
    e.preventDefault();
    exportBox();
    return;
  }
  if (ctrl && k === 'o') {
    e.preventDefault();
    importBox();
    return;
  }
  if (sim) {
    if (!e.repeat && !e.metaKey && !e.altKey) {
      const key = gameKey(e);
      // Distinct presses may share a 25 ms tick. Only real, mapped key
      // presses get a new step budget. Scripted events retain their cap.
      if (e.isTrusted && !sim.paused && !sim.keys.has(key) &&
          sim.events.some(({ n }) => n.t === 'ev.key' && n.c.key === key && n.c.phase === 'press'))
        sim.steps = 0;
      sim.press(key, true);
      if (k === ' ') e.preventDefault();
    }
    return;
  }

  if (ctrl && (k === 'z' || k === 'y')) {
    e.preventDefault();
    travel(k === 'z' && !e.shiftKey);
    return;
  }
  if (tab === 'build') return buildKey(e, k, ctrl);
  if (tab !== 'logic') return;
  if (k === 'tab') {
    e.preventDefault();
    const p = lastPoint || { x: canvas.clientWidth / 2, y: canvas.clientHeight / 2 };
    picker(p.x, p.y + canvas.getBoundingClientRect().top, world(p));
    return;
  }
  if (k === 'home') {
    e.preventDefault();
    fitGraph();
    return;
  }
  if (k === '?') {
    docs();
    return;
  }
  if (k === ' ') {
    spaceDown = true;
    e.preventDefault();
    return;
  }
  if (k === 'delete' || k === 'backspace') {
    e.preventDefault();
    removeSelected();
    return;
  }
  if (!ctrl && k === 'f') {
    focusCanvas();
    return;
  }
  if (ctrl && ['c', 'v', 'a', 'd', 'x', 'f'].includes(k)) {
    if (k === 'v' && !clipboard) return;
    e.preventDefault();
    if (k === 'f') findNodes();
    if (k === 'a') select(graph().nodes.map((n) => n.id));
    if (k === 'v') pasteNodes(clipboard, lastPoint ? world(lastPoint) : middle());
    if (['c', 'd', 'x'].includes(k) && selected.size) {
      copyNodes();
      if (k === 'd') pasteNodes();
      if (k === 'x') removeSelected();
    }
  }
});
window.addEventListener('keyup', (e) => {
  if (e.key === ' ') spaceDown = build.space = false;
  if (sim) sim.press(gameKey(e), false);
});
window.addEventListener('blur', () => {
  if (tab === 'build' && (build.space || build.drag || orbitDrag)) cancelBuild();
  spaceDown = false;
  sim?.keys.clear();
});
canvas.addEventListener(
  'pointerdown',
  (e) => {
    if (sim && !e.target.closest('.node')) sim.press(e.button === 2 ? 'RIGHT CLICK' : 'CLICK', true);
  },
  true,
);
window.addEventListener('pointerup', (e) => {
  if (sim) sim.press(e.button === 2 ? 'RIGHT CLICK' : 'CLICK', false);
});
window.addEventListener('paste', (e) => {
  if (!typing(e)) {
    const text = e.clipboardData.getData('text').trim();
    if (hasWorkshopPrefix(text)) loadText(text);
  }
});
window.addEventListener('pagehide', () => {
  if (document.activeElement?.tagName === 'INPUT') document.activeElement.blur();
  if (map) saveNow();
});
let oldWidth = canvas.clientWidth,
  oldHeight = canvas.clientHeight;
window.addEventListener('resize', () => {
  if (tab === 'build' && innerWidth <= 840 && (build.list || build.inspector)) {
    build.list = build.inspector = false;
    buildPanel();
  }
  if (tab === 'logic' && !sim?.scene) {
    if (view.fit) fitGraph();
    else {
      view.x += (canvas.clientWidth - oldWidth) / 2;
      view.y += (canvas.clientHeight - oldHeight) / 2;
      applyView();
    }
  }
  oldWidth = canvas.clientWidth;
  oldHeight = canvas.clientHeight;
  paintStage();
  if (tab === 'ui') paintHud();
  if (sim?.scene) paintRun(sim);
});
async function boot() {
  icons();
  let stored;
  try {
    stored = JSON.parse(localStorage.getItem(STORE));
    if (stored?.original && !stored.map && !stored.library) {
      document.body.inert = true;
      try {
        stored.map = (await decode(stored.original)).m;
      } finally {
        document.body.inert = false;
      }
    }
    if (stored?.library) {
      document.body.inert = true;
      try {
        stored = await projects.restore(stored);
      } finally {
        document.body.inert = false;
      }
    }
    if (stored) {
      map = validate(stored.map);
      gi = clamp(stored.gi || 0, 0, map.logic.length - 1);
      if (stored.view) view = stored.view;
      dirty = !!stored.dirty;
      original = stored.original || '';
      sourceJSON = original ? JSON.stringify(map) : '';
    }
  } catch {
    projects.detach();
    stored = null;
  }
  if (!stored && digitExample) {
    document.body.inert = true;
    try {
      const example = await decode(keyExample ? digitKeysCode : digitLabCode);
      map = example.m;
      original = example.code;
      sourceJSON = JSON.stringify(map);
    } finally {
      document.body.inert = false;
    }
  } else if (!stored) map = starter();
  StudioAssets.begin();
  renderAll(!stored || view.fit);
  if (projects.active()) saveNow();
  else $('#saved').textContent = stored ? 'SAVED' : '';
  if (digitExample && hasFullHud(map)) startRun();
  document.fonts.ready.then(() => {
    measure();
    drawWires();
    if (!stored || view.fit) fitGraph();
  });
}
boot();
