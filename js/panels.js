'use strict';
const popup = $('#popup'),
  panel = $('#panel'),
  dialog = $('#dialog'),
  shade = $('#shade');
const closeButton = '<button class="close paper" aria-label="Close">×</button>';
function closePopup() {
  popup.hidden = true;
  popup.replaceChildren();
}
function closePanel() {
  panel.hidden = true;
  panel.replaceChildren();
}
function closeModal() {
  if ($('#assetGallery')) StudioAssets.close();
  if ($('#aiBody')) assistant.close();
  shade.hidden = true;
  dialog.replaceChildren();
}
function closeAll() {
  closePopup();
  closePanel();
  closeModal();
  endDraft();
}
function modal(title, body, cls = '') {
  closeAll();
  dialog.className = cls;
  dialog.innerHTML = closeButton + (title ? '<h3>' + esc(title) + '</h3>' : '') + body;
  shade.hidden = false;
  $('.close', dialog).onclick = closeModal;
}
function side(title, body, extras = '') {
  closePopup();
  panel.innerHTML =
    '<div class="row"><h3 class="grow">' + esc(title) + '</h3>' + extras + closeButton + '</div>' + body;
  panel.hidden = false;
  $('.close', panel).onclick = closePanel;
}
function showPopup(x, y, html, cls = '') {
  popup.className = cls;
  popup.innerHTML = html;
  popup.hidden = false;
  popup.style.left = popup.style.top = '0px';
  popup.style.left = clamp(x, 5, innerWidth - popup.offsetWidth - 6) + 'px';
  popup.style.top = clamp(y, 5, innerHeight - popup.offsetHeight - 5) + 'px';
  popup.scrollTop = 0;
}
function anchor(el) {
  const r = el.getBoundingClientRect();
  return [r.left, r.bottom + 5];
}
function menu(x, y, items) {
  showPopup(
    x,
    y,
    items
      .map(([name, fn, cl], i) =>
        fn
          ? '<button data-menu="' + i + '" class="' + (cl || '') + '">' + esc(name) + '</button>'
          : '<div class="grouphead">' + esc(name) + '</div>',
      )
      .join(''),
  );
  for (const el of $$('[data-menu]', popup))
    el.onclick = () => {
      const fn = items[+el.dataset.menu][1];
      closePopup();
      fn();
    };
}
function modalValue(title, initial, apply, multi = false) {
  modal(
    title,
    '<div class="stack">' +
      (multi ? '<textarea rows="12" id="value"></textarea>' : '<input id="value">') +
      '<div class="error"></div><button class="black" id="confirm">APPLY</button></div>',
  );
  const input = $('#value');
  input.value = initial;
  input.focus();
  input.select();
  $('#confirm').onclick = () => {
    try {
      apply(input.value);
      closeModal();
    } catch (e) {
      $('.error', dialog).textContent = e.message;
    }
  };
  input.onkeydown = (e) => {
    if (e.key === 'Enter' && (!multi || e.ctrlKey)) {
      e.preventDefault();
      $('#confirm').click();
    }
  };
}
function customValue(n, k, v) {
  modalValue(upper(k), v, (s) => {
    const value = typeof v === 'number' ? Number(s) : s;
    if (typeof value === 'number' && !Number.isFinite(value)) throw Error('Enter a number.');
    modify(() => (n.c[k] = value));
  });
}
function rawConfig(n) {
  modalValue(
    spec(n.t).title + '  /  CONFIG JSON',
    JSON.stringify(n.c, null, 2),
    (s) => {
      const val = JSON.parse(s);
      if (!val || typeof val !== 'object') throw Error('Use an object or an empty array.');
      modify(() => (n.c = val));
    },
    true,
  );
}
function listSearch(box, items, pick) {
  const input = $('input', box),
    list = $('.scroll', box);
  const fill = () => {
    const term = input.value.toLowerCase().trim();
    let group = '',
      html = '';
    items.forEach(([a, b, keywords], i) => {
      if (!(a + ' ' + b + ' ' + (keywords || '')).toLowerCase().includes(term)) return;
      if (a && group !== a) {
        group = a;
        html += '<div class="grouphead">' + esc(a) + '</div>';
      }
      html += '<button data-item="' + i + '">' + esc(b) + '</button>';
    });
    list.innerHTML = html || '<p style="padding:10px">No matches</p>';
    list.scrollTop = 0;
    for (const el of $$('[data-item]', list))
      el.onclick = () => pick(items[+el.dataset.item], +el.dataset.item);
  };
  input.oninput = fill;
  input.onkeydown = (e) => {
    if (e.key === 'Enter') $('button[data-item]', list)?.click();
  };
  fill();
  input.focus();
}
const searchHTML = (placeholder) =>
  '<div class="search"><input autocomplete="off" placeholder="' +
  esc(placeholder) +
  '"></div><div class="scroll list"></div>';
function targets(includeWorld = true) {
  const list = includeWorld ? [['', 'WORLD', '', { k: 'world' }]] : [];
  for (const g of map.groups || [])
    list.push(['GROUPS', objName(g), 'group ' + g.id, { k: 'group', id: g.id }]);
  for (const r of map.rows)
    list.push([upper(r.t) + 'S', objName(r) + '  ·  #' + r.id, 'block ' + r.id, { k: 'block', id: r.id }]);
  return list;
}
function graphMenu() {
  const list = map.logic.map((g, i) => [
    'GRAPHS',
    upper(ownerName(g.owner)) + '  ·  ' + g.nodes.length + ' NODES',
    '',
    i,
  ]);
  list.push(
    ...targets()
      .filter((x) => !map.logic.some((g) => g.owner?.k === x[3].k && g.owner?.id === x[3].id))
      .map((x) => ['ADD GRAPH · ' + (x[0] || 'WORLD'), ...x.slice(1)]),
  );
  showPopup(...anchor($('#owner')), searchHTML('SEARCH GRAPHS / BLOCKS'), 'picker');
  listSearch(popup, list, ([, , , v]) => (typeof v === 'number' ? switchGraph(v) : openGraph(v)));
}
function targetPicker(el, n, k, set) {
  const v = n.c[k] ?? spec(n.t).c[k];
  if (v?.n !== undefined) {
    modalValue('SAVED KEY  /  STORE AND NAME', JSON.stringify(v), (s) => {
      const a = JSON.parse(s);
      if (!Number.isFinite(a?.s) || typeof a?.n !== 'string') throw Error('Use {"s":0,"n":"name"}');
      set(a);
    });
    return;
  }
  const ui = v?.e !== undefined;
  const items = ui
    ? (map.hud?.screens || []).flatMap((s) =>
        s.els.map((e) => [s.name, e.name + ' · ' + upper(e.t), e.id, { s: s.id, e: e.id }]),
      )
    : targets(false);
  const top = ui
    ? ''
    : '<div class="row search">' +
      ['this', 'hit', 'each', 'pick']
        .map(
          (name) =>
            '<button data-ref="' +
            name +
            '" class="' +
            (v?.k === name || (v?.k === 'this' && graph().owner.k === 'world' && name === 'pick')
              ? 'active'
              : '') +
            '">' +
            upper(name) +
            '</button>',
        )
        .join('') +
      '</div>';
  showPopup(
    ...anchor(el),
    '<div class="row split"><h4 style="padding-left:8px">' +
      (ui ? 'ELEMENT' : 'BLOCK') +
      '</h4>' +
      closeButton +
      '</div><div class="search"><input placeholder="SEARCH"></div>' +
      top +
      '<div class="scroll list"></div>',
    'picker',
  );
  $('.close', popup).onclick = closePopup;
  for (const btn of $$('[data-ref]', popup))
    btn.onclick = () => {
      if (btn.dataset.ref === 'pick') {
        $('input', popup).focus();
        return;
      }
      set({ k: btn.dataset.ref });
      closePopup();
    };
  listSearch(popup, items, ([, , , value]) => {
    closePopup();
    set(value);
  });
  if (!items.length) $('.scroll', popup).textContent = 'Add a target in ' + (ui ? 'UI' : 'BUILD') + ' first.';
}
function picker(x, y, p, link) {
  closeAll();
  showPopup(x, y, searchHTML('SEARCH NODES'), 'picker');
  const input = $('input', popup),
    list = $('.scroll', popup);
  function fill() {
    const term = input.value.toLowerCase().trim();
    let category = '',
      h = '';
    for (const [t, s] of Object.entries(LIB)) {
      if (link && (link.reverse ? !ports(t).length : isEvent(t) || binding(t))) continue;
      if (!(s.title + ' ' + t + ' ' + s.label + ' ' + cat(t)[0]).toLowerCase().includes(term)) continue;
      if (category !== cat(t)[0]) {
        category = cat(t)[0];
        h += '<div class="grouphead">' + category + '</div>';
      }
      h +=
        '<div class="row"><button class="grow" data-add="' +
        t +
        '"><span class="dot" style="--cat:' +
        cat(t)[1] +
        '"></span>' +
        esc(s.title) +
        '</button><button class="q" title="Node docs" data-help="' +
        t +
        '">?</button></div>';
    }
    list.innerHTML = h || '<p style="padding:10px">No matching nodes</p>';
    list.scrollTop = 0;
  }
  list.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.add) {
      closePopup();
      addNode(b.dataset.add, p, link);
    }
    if (b.dataset.help) docs(b.dataset.help, p, link);
  };
  input.onkeydown = (e) => {
    if (e.key === 'Enter') $('[data-add]', list)?.click();
  };
  input.oninput = fill;
  fill();
  input.focus();
}
function docs(initial = 'guide', pos, link) {
  modal(
    '',
    '<div class="docsnav"><h3>LOGIC DOCS</h3><input placeholder="Search nodes"><div class="scroll"></div></div><article class="docbody"></article>',
    'docs',
  );
  const nav = $('.docsnav .scroll'),
    article = $('.docbody'),
    input = $('.docsnav input');
  let current = initial;
  function index() {
    const term = input.value.toLowerCase().trim();
    let h = '',
      last = '';
    for (const [t, name] of [
      ['guide', 'HOW LOGIC WORKS'],
      ['values', 'VALUES'],
      ...Object.entries(LIB).map(([t, s]) => [t, s.title]),
    ]) {
      if (!(name + ' ' + t + ' ' + spec(t).label + ' ' + cat(t)[0]).toLowerCase().includes(term)) continue;
      const known = Object.hasOwn(LIB, t);
      if (known && last !== cat(t)[0]) {
        last = cat(t)[0];
        h += '<div class="grouphead">' + last + '</div>';
      }
      h +=
        '<button data-doc="' +
        t +
        '" class="' +
        (current === t ? 'chosen' : '') +
        '">' +
        (known ? '<span class="dot" style="--cat:' + cat(t)[1] + '"></span>' : '') +
        name +
        '</button>';
    }
    nav.innerHTML = h;
  }
  const card = (title, text) => '<div class="doccard"><b>' + esc(title) + '</b>' + esc(text) + '</div>';
  function page(t) {
    current = t;
    index();
    article.scrollTop = 0;
    if (t === 'guide') {
      article.innerHTML =
        '<h2>HOW LOGIC WORKS</h2><h4>BUILD A CHAIN</h4>Start with a yellow event. Drag its right dot to the left dot on an action. A branch chooses a named output. Drop a wire on blank space to add a connected node.<h4>CANVAS</h4>' +
        card('TAB · RIGHT CLICK', 'Open the node picker. Use ? beside a node for its settings.') +
        card(
          'MOVE · CONNECT',
          'Drag the grid to pan and scroll to zoom. Click a wire to remove it. Right-click a node for configuration JSON. Hold Alt to move without snapping.',
        ) +
        card(
          'SELECT · EDIT',
          'Shift-drag to box-select. Shift-click adds to the selection. Ctrl+C / V / D copy, paste or duplicate. Delete removes nodes. Ctrl+Z / Y undo and redo.',
        ) +
        card(
          'HOME · F · CTRL+F',
          'Frame the graph, focus the canvas or find a node. Click the graph name to change owners. Space Out in the project menu separates crowded nodes without changing wires.',
        ) +
        card(
          'PLAYER · OTHER · THIS',
          'Player starts the chain. Other is a second participant. This refers to the owner of a block or group graph. In a world graph, pick a block explicitly.',
        ) +
        card(
          'RUN · CTRL+ENTER',
          'The local simulator tests logic with one player. Trigger keys or events and inspect variables and the trace. Physics, NPC behavior, networking, audio and persistent storage are not Roblox emulation.',
        ) +
        card(
          'IMPORT · EXPORT',
          'Drop a complete RLW1 file here or paste its code. Export keeps the entire map. Use project JSON to retain preview expressions. In Build, drag a part or use 2 for Move, 3 for Resize and 4 for Rotate. Hold Alt for free motion. Right-click nodes or select a part to edit with AI. Check the prompt before sharing it. The saved indicator refers to local browser storage.',
        ) +
        card(
          'COMPATIBILITY',
          'The library uses observed node IDs and example defaults. Unobserved port names, some selectors and some effects are inferred. Check a copy in Workshop before replacing a map.',
        );
      return;
    }
    if (t === 'values') {
      article.innerHTML =
        '<h2>VALUES</h2><h4>THE PURPLE ƒ</h4>Choose an expression instead of a constant. Number fields and text templates can be exported. Use the expression menu to build nested Workshop values. Studio preview options require project JSON.<h4>SOURCES</h4>' +
        card('VARIABLE', 'Read a named value. Use {score} or {player} inside text.') +
        card(
          'BLOCK',
          'Position, rotation, size, movement, visibility, distance, dummy health and attributes.',
        ) +
        card(
          'PLAYER · OTHER',
          'Health, speed, position, checkpoint, time, team, role, kills, lives and deaths.',
        ) +
        card('WORLD', 'Time playing, players, round, dummies alive, loop index, laser hit and distance.') +
        card('FUNCTION', 'Use the last result of a call. A return ends that function.') +
        card(
          'MATH · COMPARE',
          'Combine numeric sources and variables. True is 1 and false is 0. A preview source without runtime data uses a fallback.',
        );
      return;
    }
    const s = spec(t),
      d = s.doc,
      can = !link || (link.reverse ? ports(t).length : !isEvent(t) && !binding(t));
    article.innerHTML =
      '<span class="chip" style="--cat:' +
      cat(t)[1] +
      ';color:' +
      (isEvent(t) ? '#111' : 'white') +
      '">' +
      cat(t)[0] +
      '</span><h2>' +
      esc(s.title) +
      '</h2>' +
      (can ? '<button id="docadd" class="black">ADD TO CANVAS</button>' : '') +
      (d.does ? '<h4>WHAT IT DOES</h4>' + esc(d.does) : '') +
      (d.use ? '<h4>WHEN TO USE IT</h4>' + esc(d.use) : '') +
      (d.settings || Object.keys(s.c).length
        ? '<h4>SETTINGS</h4>' +
          (d.settings
            ? d.settings
                .split(/;\s*(?=[A-Z][A-Z_ ]+ - )/)
                .map((x) => {
                  const [a, ...b] = x.split(' - ');
                  return b.length ? card(a, b.join(' - ')) : card('OPTIONS', a);
                })
                .join('')
            : Object.entries(s.c)
                .map(([k, v]) => card(upper(k), 'Default: ' + JSON.stringify(v)))
                .join(''))
        : '') +
      '<h4>CONNECTIONS</h4>' +
      (isEvent(t)
        ? card('START', 'This starts a chain.')
        : binding(t)
          ? card('LINK', 'Runs continuously without an input wire.')
          : card('IN', 'Wire something into the left side to run this node.')) +
      ports(t)
        .map((p) =>
          card(
            upper(p),
            {
              then: 'Runs next, after this node has done its job.',
              yes: 'Runs when the check passes.',
              no: 'Runs when the check fails.',
              loop: 'Runs once per pass.',
              done: 'Runs after the loop finishes.',
            }[p] || 'Runs for this outcome.',
          ),
        )
        .join('') +
      (d.example ? '<h4>EXAMPLE</h4><pre>' + esc(d.example) + '</pre>' : '') +
      ['tip', 'warning', 'notes'].map((k) => (d[k] ? '<h4>' + upper(k) + '</h4>' + esc(d[k]) : '')).join('');
    if (can)
      $('#docadd').onclick = () => {
        closeAll();
        addNode(t, pos, link);
      };
  }
  nav.onclick = (e) => {
    const b = e.target.closest('[data-doc]');
    if (b) page(b.dataset.doc);
  };
  input.oninput = index;
  input.onkeydown = (e) => {
    if (e.key === 'Enter') $('button', nav)?.click();
  };
  page(initial);
  $('.chosen', nav)?.scrollIntoView({ block: 'nearest' });
}
// In a recorded import, SET TEXT kept only 20 of 28 three-byte glyphs.
// The initial HUD and text assembled from short variables displayed all 28.
// Warn about the stored node setting only. Never trim a user's project.
function firstLongUiText(project) {
  for (const [i, graph] of project.logic.entries()) {
    for (const n of graph.nodes) {
      if (n.t !== 'ui.text' || typeof n.c?.text !== 'string' || n.c.text.length <= 20) continue;
      const bytes = new TextEncoder().encode(n.c.text).length;
      if (bytes > 60)
        return { i, id: n.id, bytes, text: 'SET TEXT may be shortened in Redliner (' + bytes + ' UTF-8 bytes)' };
    }
  }
  return null;
}
function reviewChecks(project) {
  const issues = checks(project);
  const longText = firstLongUiText(project);
  if (longText) issues.unshift(longText);
  const overflow = nodeOverflow(project);
  if (overflow) issues.unshift(overflow);
  return issues;
}
function findNodes() {
  const issues = reviewChecks(map);
  const items = [
    ...issues.map((a) => ['CHECKS', a.text + ' · #' + a.id, '', a.i, a.id]),
    ...map.logic.flatMap((g, i) =>
      g.nodes.map((n) => [
        ownerName(g.owner),
        spec(n.t).title + '  #' + n.id,
        n.t + ' ' + JSON.stringify(n.c),
        i,
        n.id,
      ]),
    ),
  ];
  side(
      'FIND  /  ' + issues.length + (issues.length === 1 ? ' CHECK' : ' CHECKS'),
    searchHTML('Name, ID or setting'),
    '<button id="spaceGraph">SPACE OUT</button>',
  );
  $('#spaceGraph').onclick = spaceGraph;
  listSearch(panel, items, ([, , , i, id]) => {
    if (gi !== i) switchGraph(i, false);
    const n = getNode(id);
    if (n) {
      select([id]);
      fitGraph([n], 1.4);
    }
  });
}
function variables(add = false) {
  if (add) {
    let i = 1;
    while (map.logic_vars?.some((v) => v.name === 'number' + i)) i++;
    modify(() => {
      (map.logic_vars ??= []).push({ name: 'number' + i, kind: 'number', start: 0, per: false });
    });
  }
  const vars = map.logic_vars || [];
  side(
    'VARIABLES',
    '<div id="varlist"></div>',
    '<button id="clean">CLEAN UP</button><button class="black" id="newvar">+ ADD</button>',
  );
  $('#newvar').onclick = () => variables(true);
  const references = (name, rename) => variableReferences(map, name, rename);
  $('#clean').onclick = () => {
    const unused = vars.filter((v) => !references(v.name));
    if (!unused.length) return toast('No unused variables found.');
    confirmBox(
      'CLEAN UP',
      'Remove ' +
        unused.map((v) => v.name).join(', ') +
        '? Only references in known fields and templates are checked.',
      () => {
        modify(() => (map.logic_vars = vars.filter((v) => !unused.includes(v))));
        variables();
      },
    );
  };
  vars.forEach((v, i) => {
    const row = document.createElement('div');
    row.className = 'varrow';
    row.innerHTML =
      '<input class="vname" aria-label="Variable name" value="' +
      esc(v.name) +
      '">' +
      closeButton +
      '<select aria-label="Type"><option value="number">NUMBER</option><option value="flag">YES / NO</option><option value="text">TEXT</option></select>' +
      (v.kind === 'flag'
        ? '<button class="initial">' + (v.start ? 'YES' : 'NO') + '</button>'
        : '<input class="initial" title="Starting value" aria-label="Start" value="' + esc(v.start) + '">') +
      '<button class="scope ' +
      (v.per ? 'on' : '') +
      '">' +
      (v.per ? 'PER PLAYER' : 'SHARED') +
      '</button>';
    $('#varlist').append(row);
    const update = (fn) => {
      modify(fn);
      variables();
    };
    $('.vname', row).onchange = (e) => {
      const name = e.target.value.trim();
      if (!name || /[{}]/.test(name) || vars.some((w) => w !== v && w.name === name)) {
        e.target.value = v.name;
        toast('Choose a unique name without braces.');
        return;
      }
      modify(() => {
        references(v.name, name);
        v.name = name;
      });
      e.target.value = name;
    };
    $('.close', row).onclick = () => {
      const refs = references(v.name);
      const remove = () => update(() => vars.splice(i, 1));
      if (refs)
        confirmBox('DELETE VARIABLE', v.name + ' has ' + refs + ' references. Delete it anyway?', remove);
      else remove();
    };
    $('select', row).value = v.kind;
    $('select', row).onchange = (e) =>
      update(() => {
        v.kind = e.target.value;
        v.start = v.kind === 'text' ? '' : 0;
      });
    $('.scope', row).onclick = () => update(() => (v.per = !v.per));
    if (v.kind === 'number') {
      const bounds = document.createElement('div');
      bounds.className = 'row bounds';
      for (const key of ['min', 'max']) {
        const label = document.createElement('span');
        label.className = 'micro';
        label.textContent = upper(key);
        bounds.append(label);
        const field = document.createElement('input');
        field.type = 'number';
        field.step = 'any';
        field.placeholder = 'NONE';
        field.value = v[key] ?? '';
        field.title = 'Optional ' + key + ' · inferred Workshop field, tested in preview';
        field.setAttribute('aria-label', key);
        field.onchange = () => {
          if (field.value === '') {
            modify(() => delete v[key]);
            return;
          }
          const num = Number(field.value);
          if (
            !Number.isFinite(num) ||
            (key === 'min' && num > (v.max ?? Infinity)) ||
            (key === 'max' && num < (v.min ?? -Infinity))
          ) {
            field.value = v[key] ?? '';
            return toast('Minimum must not exceed maximum.');
          }
          modify(() => (v[key] = num));
          toast('Limits affect preview. Their Workshop field names are inferred.');
        };
        bounds.append(field);
      }
      row.append(bounds);
    }
    if (v.kind === 'flag') $('.initial', row).onclick = () => update(() => (v.start = v.start ? 0 : 1));
    else
      $('.initial', row).onchange = (e) => {
        const val = v.kind === 'number' ? Number(e.target.value) : e.target.value;
        if (v.kind === 'number' && !Number.isFinite(val)) {
          e.target.value = v.start;
          return toast('Enter a number');
        }
        modify(() => (v.start = val));
      };
  });
  if (add) {
    const input = $$('.vname', panel).at(-1);
    input.focus();
    input.select();
  }
}
function exprText(v) {
  if (!isExpr(v)) return String(v);
  if (v.$studio === 'variable') return v.name;
  if (['math', 'compare', 'and', 'or'].includes(v.$studio)) return v.a + ' ' + v.op + ' ' + v.b;
  if (v.$studio === 'random') return 'random ' + v.a + '–' + v.b;
  if (v.$studio === 'round' || v.$studio === 'not') return v.$studio + ' ' + v.a;
  return v.$studio + ' · ' + v.name;
}
const exprSources = {
  block: [
    'x',
    'y',
    'z',
    'rx',
    'ry',
    'rz',
    'sx',
    'sy',
    'sz',
    'transparency',
    'move progress',
    'is moving',
    'dummy health',
    'dummy is alive',
    'dummy is parrying',
    'distance to player',
    'players touching',
  ],
  player: [
    'health',
    'max health',
    'speed',
    'up speed',
    'is alive',
    'x',
    'y',
    'z',
    'run time',
    'is practice run',
    'checkpoint',
    'display name',
    'username',
    'user id',
    'account age',
    'is map owner',
    'has premium',
    'team',
    'team number',
    'role',
    'role number',
    'lives',
    'is eliminated',
    'kills',
    'deaths',
  ],
  world: [
    'time playing',
    'players playing',
    'random 0-1',
    'round state',
    'round time left',
    'round number',
    'players alive',
    'round winner',
    'players needed',
    'dummies alive',
    'dummies total',
    'loop index',
    'laser distance',
    'laser hit x',
    'laser hit y',
    'laser hit z',
  ],
  function: ['last result'],
  count: ['players', 'dummies', 'blocks'],
};
exprSources.other = exprSources.player;
function optHTML(list, v) {
  return list
    .map(
      (x) =>
        '<option value="' + esc(x) + '" ' + (x === v ? 'selected' : '') + '>' + esc(upper(x)) + '</option>',
    )
    .join('');
}
function nativeValue(v) {
  return (
    v &&
    typeof v === 'object' &&
    ['var', 'attr', 'prop', 'board', 'math', 'cmp', 'fn', 'rand', 'count', 'and', 'or', 'not'].includes(v.k)
  );
}
function nativeLabel(v) {
  if (!nativeValue(v)) return String(v);
  const a = nativeLabel(v.a),
    b = nativeLabel(v.b),
    target = v.t?.id != null ? '#' + v.t.id : v.t?.k;
  switch (v.k) {
    case 'var':
      return v.n;
    case 'attr':
      return target + '.' + v.n;
    case 'prop':
      return (v.o === 'block' ? target : v.o) + '.' + v.p;
    case 'board':
      return 'rank(' + v.s + ')';
    case 'count':
      return (
        'count(' + (v.w === 'var' ? v.n + ' ' + v.op + ' ' + v.v : v.w + (v.t != null ? ' ' + v.t : '')) + ')'
      );
    case 'fn':
      return v.f + '(' + a + ')';
    case 'rand':
      return 'random(' + a + ', ' + b + ')';
    case 'not':
      return 'NOT(' + a + ')';
    default:
      return '(' + a + ' ' + (v.op || upper(v.k)) + ' ' + b + ')';
  }
}
function expression(n, k) {
  const fallback = spec(n.t).c[k] ?? 0,
    old = n.c[k] ?? fallback;
  if (isExpr(old)) return studioExpression(n, k);
  const root = { value: clone(old) },
    vars = (map.logic_vars || []).map((x) => x.name);
  const modes = {
    constant: 'Constant',
    var: 'Variable',
    prop: 'Property',
    attr: 'Attribute',
    board: 'Player rank',
    count: 'Count',
    math: 'Math',
    fn: 'Round',
    rand: 'Random',
    cmp: 'Compare',
    and: 'AND',
    or: 'OR',
    not: 'NOT',
  };
  const ops = ['=', '!=', '>', '<', '>=', '<='];
  const props = {
    player: ['health', 'run_time'],
    other: ['health'],
    world: ['time'],
    block: ['x', 'dummy_grounded'],
    function: ['result'],
  };
  function create(mode, a) {
    const name = vars[0] || 'score';
    switch (mode) {
      case 'var':
        return { k: mode, n: name };
      case 'prop':
        return { k: mode, o: 'player', p: 'health' };
      case 'attr':
        return { k: mode, t: { k: 'this' }, n: 'penalty' };
      case 'board':
        return { k: mode, o: 'player', s: 0, f: 'rank' };
      case 'count':
        return { k: mode, w: 'all' };
      case 'math':
      case 'cmp':
        return { k: mode, op: mode === 'math' ? '+' : '>', a, b: 1 };
      case 'fn':
        return { k: mode, f: 'round', a };
      case 'not':
        return { k: mode, a };
      default:
        return { k: mode, a, b: 1 };
    }
  }
  side(
    'VALUE',
    '<div class="stack line"><div id="expressionText" class="micro" style="color:#6532ae;overflow-wrap:anywhere"></div><div id="tree"></div><button id="setexpr" class="black">APPLY</button><button id="legacy">STUDIO PREVIEW OPTIONS</button></div>',
  );
  const tree = $('#tree'),
    label = () => ($('#expressionText').textContent = nativeLabel(root.value));
  function paint() {
    tree.replaceChildren();
    function branch(parent, obj, key, title, base) {
      const v = obj[key],
        mode = nativeValue(v) ? v.k : 'constant';
      const box = document.createElement('div');
      box.className = 'stack line';
      box.style.cssText = 'border-left:3px solid #9971d8;padding:6px 0 6px 10px;min-width:0';
      parent.append(box);
      function control(el, text) {
        const l = document.createElement('label');
        l.className = 'micro';
        l.textContent = text;
        l.style.minWidth = '0';
        el.style.cssText = 'display:block;width:100%;margin-top:4px';
        el.setAttribute('aria-label', text);
        l.append(el);
        box.append(l);
        return el;
      }
      function select(text, list, value, change) {
        const el = control(document.createElement('select'), text);
        for (const entry of list) {
          const [id, name] = Array.isArray(entry) ? entry : [entry, entry];
          el.add(new Option(name, id));
        }
        if (!Array.from(el.options).some((o) => o.value === String(value)))
          el.add(new Option(String(value), value));
        el.value = value;
        el.onchange = () => {
          change(el.value);
          paint();
        };
      }
      function input(text, o, p) {
        const el = control(document.createElement('input'), text),
          num = typeof o[p] === 'number';
        if (num) {
          el.type = 'number';
          el.step = 'any';
          el.required = true;
        }
        el.value = o[p];
        el.oninput = () => {
          o[p] = num ? el.valueAsNumber : el.value;
          label();
        };
      }
      function target() {
        select(
          'Target',
          [['this', 'This block'], ...map.rows.map((r) => [r.id, '#' + r.id + ' ' + objName(r)])],
          v.t?.id ?? v.t?.k,
          (id) => (v.t = id === 'this' ? { k: 'this' } : { k: 'block', id: Number(id) }),
        );
      }
      select(title, Object.entries(modes), mode, (m) => {
        obj[key] = m === 'constant' ? base : create(m, v);
      });
      if (mode === 'constant') {
        if (typeof v === 'boolean') select('Value', ['true', 'false'], v, (s) => (obj[key] = s === 'true'));
        else input('Value', obj, key);
        return;
      }
      if (mode === 'prop') {
        select('Source', Object.keys(props), v.o, (o) => {
          v.o = o;
          v.p = props[o][0];
          if (o === 'block') v.t = { k: 'this' };
          else delete v.t;
        });
        select('Property', props[v.o] || [], v.p, (p) => (v.p = p));
        if (v.o === 'block') target();
      }
      if (mode === 'attr') {
        target();
        input('Attribute', v, 'n');
      }
      if (mode === 'board') input('Board slot', v, 's');
      if (mode === 'count')
        select(
          'Players',
          ['all', 'alive', 'team', 'role', 'var'],
          v.w,
          (w) =>
            (obj[key] = {
              k: 'count',
              w,
              ...(['team', 'role'].includes(w)
                ? { t: 1 }
                : w === 'var'
                  ? { n: vars[0] || 'score', op: '=', v: 1 }
                  : {}),
            }),
        );
      if (mode === 'var' || (mode === 'count' && v.w === 'var'))
        select('Variable', vars, v.n, (x) => (v.n = x));
      if (mode === 'count' && ['team', 'role'].includes(v.w)) input(upper(v.w), v, 't');
      if ('op' in v)
        select('Operator', mode === 'math' ? ['+', '-', '*', '/', '%'] : ops, v.op, (x) => (v.op = x));
      if (mode === 'count' && v.w === 'var') input('Match value', v, 'v');
      for (const p of ['a', 'b']) if (p in v) branch(box, v, p, upper(p), 0);
    }
    branch(tree, root, 'value', 'Expression', fallback);
    label();
  }
  $('#legacy').onclick = () => studioExpression(n, k);
  $('#setexpr').onclick = () => {
    for (const el of tree.querySelectorAll('input')) if (!el.reportValidity()) return;
    function missing(v) {
      return (
        nativeValue(v) &&
        (((v.k === 'var' || (v.k === 'count' && v.w === 'var')) && !vars.includes(v.n)) ||
          missing(v.a) ||
          missing(v.b))
      );
    }
    if (missing(root.value)) return toast('Create the variable in Variables first.');
    modify(() => (n.c[k] = root.value));
    closePanel();
  };
  paint();
}

function studioExpression(n, k) {
  const old = n.c[k] ?? spec(n.t).c[k],
    constant = nativeValue(old) ? spec(n.t).c[k] : isExpr(old) ? old.base : old;
  const type = typeof constant,
    plain = type === 'boolean' ? 'boolean' : type === 'string' ? 'text' : 'number';
  const modes = [
    plain,
    ...'variable block attribute player other world function count saved board math round random compare and or not'.split(
      ' ',
    ),
  ];
  let draft = isExpr(old) ? clone(old) : { $studio: plain, base: constant },
    current = draft.$studio;
  const vars = (map.logic_vars || []).map((v) => v.name);
  side(
    'VALUE',
    '<div class="stack line"><div style="color:#6532ae;overflow-wrap:anywhere" class="micro" id="expressionText"></div><div class="row wrap" id="modes">' +
      modes.map((x) => '<button data-mode="' + x + '">' + upper(x) + '</button>').join('') +
      '</div><div class="stack line" id="arguments"></div><div class="notice" id="exprnote">Preview only. Project JSON retains this expression. Redliner export requires a constant.</div><button class="black" id="setexpr">APPLY</button></div>',
  );
  const label = () =>
    ($('#expressionText').textContent = current === plain ? String(draft.base) : exprText(draft));
  function paint() {
    for (const el of $$('[data-mode]', panel)) el.classList.toggle('active', el.dataset.mode === current);
    $('#exprnote').hidden = current === plain;
    const box = $('#arguments');
    let h = '';
    if (current === plain)
      h =
        type === 'boolean'
          ? '<select data-arg="base">' + optHTML(['on', 'off'], draft.base ? 'on' : 'off') + '</select>'
          : '<input aria-label="Constant" data-arg="base" value="' + esc(draft.base) + '">';
    else if (current === 'variable') {
      draft.name ??= vars[0] || '';
      h =
        '<div class="row wrap">' +
        vars
          .map(
            (x, i) =>
              '<button class="' +
              (draft.name === x ? 'active' : '') +
              '" data-v="' +
              i +
              '">' +
              esc(x) +
              '</button>',
          )
          .join('') +
        '<button id="addVariable">+ VARIABLE</button></div>';
    } else if (['math', 'compare', 'and', 'or', 'round', 'not', 'random'].includes(current)) {
      draft.a ??= current === 'random' ? '0' : vars[0] || '0';
      draft.b ??= '1';
      const ops =
        current === 'math'
          ? ['+', '-', '*', '/', '%', 'min', 'max', 'pow', 'join']
          : current === 'compare'
            ? values.op
            : [current];
      draft.op ??= ops[0];
      const operand = (key) =>
        '<input class="grow" aria-label="Operand ' +
        key +
        '" data-arg="' +
        key +
        '" list="operands" value="' +
        esc(draft[key]) +
        '">';
      h =
        '<div class="row">' +
        operand('a') +
        (!['not', 'round'].includes(current)
          ? '<select data-arg="op">' + optHTML(ops, draft.op) + '</select>' + operand('b')
          : '') +
        '</div><datalist id="operands">' +
        optHTML(vars.concat(['@loop_index', '@last_result', '@health', '@run_time'])) +
        '</datalist><p>Use numbers, variable names or a listed @ value.</p>';
    } else {
      if (['block', 'attribute'].includes(current)) {
        draft.id ??= map.rows[0]?.id;
        h +=
          '<select data-arg="id">' +
          map.rows
            .map(
              (r) =>
                '<option value="' +
                r.id +
                '" ' +
                (r.id === draft.id ? 'selected' : '') +
                '>' +
                esc(objName(r)) +
                '</option>',
            )
            .join('') +
          '</select>';
      }
      const choices = exprSources[current];
      draft.name ??= choices?.[0] || '';
      h += choices
        ? '<select data-arg="name">' + optHTML(choices, draft.name) + '</select>'
        : '<input data-arg="name" placeholder="Name" value="' + esc(draft.name) + '">';
    }
    box.innerHTML = h;
    label();
    for (const el of $$('[data-arg]', box))
      el.oninput = () => {
        draft[el.dataset.arg] =
          el.dataset.arg === 'id'
            ? Number(el.value)
            : el.dataset.arg === 'base' && type === 'boolean'
              ? el.value === 'on'
              : el.value;
        label();
      };
    for (const el of $$('[data-v]', box))
      el.onclick = () => {
        draft.name = vars[+el.dataset.v];
        paint();
      };
    if ($('#addVariable')) $('#addVariable').onclick = () => variables(true);
  }
  for (const b of $$('[data-mode]', panel))
    b.onclick = () => {
      current = b.dataset.mode;
      draft = { $studio: current, base: constant };
      paint();
    };
  $('#arguments').onkeydown = (e) => {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') $('#setexpr').click();
  };
  $('#setexpr').onclick = () => {
    let value = draft;
    if (current === plain) {
      value = type === 'number' ? Number(draft.base) : draft.base;
      if (type === 'number' && !Number.isFinite(value)) return toast('Enter a number.');
    } else if (current === 'variable' && !vars.includes(draft.name)) return toast('Choose a variable.');
    modify(() => (n.c[k] = value));
    closePanel();
  };
  paint();
}
function confirmBox(title, text, action, label = 'CONTINUE') {
  modal(
    title,
    '<div class="stack"><p>' +
      esc(text) +
      '</p><div class="row end"><button id="cancel">CANCEL</button><button class="black" id="accept">' +
      esc(label) +
      '</button></div></div>',
  );
  $('#cancel').onclick = closeModal;
  $('#accept').onclick = () => {
    closeModal();
    action();
  };
}
function replaceMap(m, code = '', previews) {
  const count = m.logic.reduce((a, g) => a + g.nodes.length, 0);
  const run = () =>
    install(m, code, 'Opened ' + (m.name || 'project') + ' · ' + count + ' nodes', null, previews);
  if (projects.active()) return projects.leave(run);
  if (dirty || undo.length || $('#saved').textContent === 'UNSAVED')
    confirmBox(
      'OPEN ' + (m.name || 'PROJECT'),
      count +
        ' nodes in ' +
        m.logic.length +
        ' graph(s). This replaces the current browser draft. Cancel and use Projects to save this draft first if you want to keep it.',
      run,
      'OPEN',
    );
  else run();
}
function importBox() {
  modal(
    'IMPORT PROJECT',
    '<div class="stack"><button class="dropzone" id="browse">CHOOSE FILE OR DROP HERE</button><p>Redliner .txt, .rlw1 or Studio project .json. Imports are local.</p><label class="previewImport"><input id="previewImport" type="checkbox"><span><strong>Load Roblox previews with this project</strong><small>' +
      (AssetCache.local
        ? 'Send asset IDs directly to Roblox through this launcher.'
        : 'Send asset IDs through RoProxy (third party) to Roblox.') +
      ' You can also choose this later in Assets.</small></span></label><label class="micro" for="code">OR PASTE A WORKSHOP CODE</label><textarea id="code" rows="6" spellcheck="false" placeholder="RLW1:…"></textarea><div class="error"></div><button id="load" class="black">IMPORT</button></div>',
  );
  $('#previewImport').checked = AssetCache.remembered();
  $('#browse').onclick = () => $('#file').click();
  $('#load').onclick = () => loadText($('#code').value);
}
async function loadText(text) {
  try {
    const previews = $('#previewImport')?.checked;
    const { m, code } = await decode(text);
    replaceMap(m, code, previews);
  } catch (e) {
    const err = $('#dialog .error');
    if (err) err.textContent = e.message;
    else toast(e.message, 5200);
  }
}
async function readFile(f) {
  if (!f) return;
  if (f.size > MAX) return toast('Choose a file smaller than 32 MB.');
  try {
    await loadText(await f.text());
  } catch (e) {
    toast(e.message);
  }
}
function saveProject() {
  download(filename() + '.json', JSON.stringify(map, null, 2));
  toast('Project JSON saved');
}
// The recorded import stopped at layer 80. Preserve every layer and
// leave the export available, even above the observed cutoff.
const observedHudLimit = 80;
function hudExportNotice(project) {
  const screens = project.hud?.screens || [];
  const large = screens.filter((s) => s.els.length > observedHudLimit);
  const brush = screens.some(brushScreen);
  const warnings = [];
  const overflow = nodeOverflow(project);
  const longText = firstLongUiText(project);
  if (overflow) {
    const count = project.logic.reduce((n, g) => n + g.nodes.length, 0);
    const at = project.logic[overflow.i];
    const name = esc(ownerName(at.owner, project));
    warnings.push(
      'In one import, Redliner stopped at 1,500 nodes across all graphs. This project has ' +
      count.toLocaleString('en-US') + '. It may lose nodes starting at ' + name + ' #' + overflow.id +
      '. Choose Review to locate it. Studio keeps every node.',
    );
  }
  if (longText) {
    warnings.push(
      'Redliner shortened a SET TEXT value to 60 bytes in one test. ' +
      esc(ownerName(project.logic[longText.i].owner, project)) + ' #' + longText.id + ' uses ' + longText.bytes +
      ' bytes. Choose Review to find it. Try composing the label from short text variables.',
    );
  }
  if (large.length) {
    const s = large[0];
    warnings.push(
      esc(s.name || 'Screen') + ' has ' + s.els.length + ' layers. ' +
        (large.length > 1 ? (large.length - 1) + ' more screens also exceed ' + observedHudLimit + '. ' : '') +
        'Redliner kept only the first ' + observedHudLimit + ' on a screen in our test. This export keeps every layer.',
    );
  }
  if (brush) warnings.push('Drag painting works in Studio. Redliner may lock the mouse. Add ON KEY controls for gameplay.');
  if (!warnings.length) return '';
  const keyboardCopy = (original === digitLabCode && brush) ||
    ((overflow || longText) && project.name === 'Digit Lab Keys' &&
      screens.some((s) => s.els.some((e) => e.name === 'Try sample')));
  return (
    '<div class="notice hudLimit" role="status">' + warnings.join(' ') +
    (keyboardCopy
      ? '<button id="downloadKeys" class="paper">DOWNLOAD DIGIT LAB 3</button>' +
        '<small>Get a separate copy with the revised drawing pad. Your edits stay in this project.</small>'
      : '') + '</div>'
  );
}
async function exportBox() {
  if (sim) stopRun();
  const special = experimental(map),
    issues = reviewChecks(map);
  modal(
    'EXPORT PROJECT',
    '<div class="stack"><p>' +
      esc(map.name) +
      ' · ' +
      map.rows.length +
      ' objects · ' +
      map.logic.length +
      (map.logic.length === 1 ? ' graph · ' : ' graphs · ') +
      map.logic.reduce((a, g) => a + g.nodes.length, 0) +
      ' nodes</p>' +
      hudExportNotice(map) +
      (issues.length
        ? '<button id="issues" class="notice">' + issues.length +
          (issues.length === 1 ? ' GRAPH CHECK' : ' GRAPH CHECKS') + '  ·  REVIEW</button>'
        : '') +
      (special.length
        ? '<div class="notice">' +
          special.length +
          ' preview expression(s) have no verified RLW1 encoding. Save a project JSON to retain them, or export a copy with their original constants.</div><button id="flatten">USE ORIGINAL CONSTANTS IN EXPORT COPY</button>'
        : '') +
      '<div id="ready" class="stack" hidden><label class="micro" for="encoded">REDLINER WORKSHOP CODE</label><textarea id="encoded" rows="5" spellcheck="false" readonly></textarea><div class="row"><button id="copycode" class="paper grow">COPY CODE</button><button class="yellow grow" id="savecode">DOWNLOAD .TXT</button></div></div><div class="error"></div><button id="saveproject">SAVE PROJECT JSON</button></div>',
  );
  $('#saveproject').onclick = saveProject;
  const keyboardCopy = $('#downloadKeys');
  if (keyboardCopy) keyboardCopy.onclick = () => download('Digit-Lab-Roblox.txt', digitKeysCode);
  if ($('#issues'))
    $('#issues').onclick = () => {
      closeAll();
      changeTab('logic');
      findNodes();
    };
  async function prepare(m) {
    const ready = $('#ready');
    try {
      const code = await encode(m);
      if (!ready.isConnected) return;
      $('#encoded').value = code;
      ready.hidden = false;
      $('#savecode').onclick = () => download(filename() + '.txt', code);
      $('#copycode').onclick = async () => {
        $('#encoded').select();
        try {
          await navigator.clipboard.writeText(code);
          toast('Code copied');
        } catch {
          toast(document.execCommand('copy') ? 'Code copied' : 'Press Ctrl+C to copy the selected code');
        }
      };
    } catch (e) {
      if (ready.isConnected) $('#dialog .error').textContent = e.message;
    }
  }
  if (!special.length) await prepare(map);
  else
    $('#flatten').onclick = () => {
      const m = clone(map);
      for (const { n, k, v } of experimental(m)) n.c[k] = v.base;
      $('#flatten').hidden = true;
      prepare(m);
    };
}

function variableReferences(m, name, rename) {
  let count = 0;
  function visit(o, t) {
    if (!o || typeof o !== 'object') return;
    for (const [k, v] of Object.entries(o)) {
      if (typeof v === 'object') visit(v, t);
      else if (typeof v === 'string') {
        if (
          ((k === 'n' && (o.k === 'var' || (o.k === 'count' && o.w === 'var'))) ||
            (isVar(t, k) && !isExpr(o)) ||
            k === 'v' ||
            k === 'var' ||
            (isExpr(o) && ['a', 'b', 'name'].includes(k))) &&
          v === name
        ) {
          count++;
          if (rename) o[k] = rename;
        } else if (v.includes('{' + name + '}')) {
          count++;
          if (rename) o[k] = v.replaceAll('{' + name + '}', '{' + rename + '}');
        }
      }
    }
  }
  for (const g of m.logic) for (const n of g.nodes) visit(n.c, n.t);
  visit(m.hud, 'hud');
  visit(m.game, 'game');
  return count;
}
