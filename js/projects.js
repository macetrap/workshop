'use strict';
// The recovery draft remains readable by older editors. Named projects live in
// IndexedDB, with a small separate catalog so listing projects never loads maps.
const projects = (() => {
  let connection,
    active = null,
    lastData = '',
    writes = Promise.resolve(),
    issue = '';
  const uid = () => crypto.randomUUID();
  const unavailable = 'Project storage is unavailable. Allow site storage or download project JSON.';
  const conflict = 'This save changed in another tab or was deleted. Save a copy to keep your edits.';
  function database() {
    if (!connection)
      connection = new Promise((resolve, reject) => {
        const open = indexedDB.open('redliner-studio-projects', 1);
        open.onupgradeneeded = () => {
          open.result
            .createObjectStore('catalog', { keyPath: 'id' })
            .createIndex('name', 'key', { unique: true });
          open.result.createObjectStore('projects');
        };
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          db.onversionchange = () => {
            db.close();
            connection = null;
          };
          resolve(db);
        };
      }).catch((e) => {
        connection = null;
        throw e;
      });
    return connection;
  }
  function explain(e) {
    if (e?.name === 'ConstraintError') return 'That name is already in use. Try a different name.';
    if (e?.name === 'QuotaExceededError')
      return 'This browser is out of space. Download project JSON to keep a copy.';
    return e instanceof Error && !(e instanceof DOMException) && e.name === 'Error' ? e.message : unavailable;
  }
  async function transaction(write, action) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['catalog', 'projects'], write ? 'readwrite' : 'readonly');
      let answer, failure;
      tx.oncomplete = () => resolve(answer);
      tx.onabort = () => reject(failure || tx.error);
      const fail = (e) => {
        failure = e;
        tx.abort();
      };
      action(
        tx.objectStore('catalog'),
        tx.objectStore('projects'),
        (value) => {
          answer = value;
        },
        fail,
      );
    });
  }
  function list() {
    return transaction(false, (catalog, store, done) => {
      const req = catalog.getAll();
      req.onsuccess = () => done(req.result.sort((a, b) => b.updated - a.updated));
    });
  }
  function read(id) {
    return transaction(false, (catalog, store, done) => {
      const entry = catalog.get(id),
        data = store.get(id);
      data.onsuccess = () => done({ entry: entry.result, data: data.result });
    });
  }
  // Compare the version and write both stores in one transaction. An old tab
  // can neither overwrite a newer version nor resurrect a deleted project.
  function commit(previous, next, data) {
    return transaction(true, (catalog, store, done, fail) => {
      const put = () => {
        if (!next) {
          catalog.delete(previous.id);
          store.delete(previous.id);
          return;
        }
        catalog.put(next);
        if (data !== undefined) store.put(data, next.id);
      };
      if (!previous) return put();
      const req = catalog.get(previous.id);
      req.onsuccess = () => {
        if (req.result?.version !== previous.version) return fail(Error(conflict));
        put();
      };
    });
  }
  function named(title) {
    title = title.trim();
    if (!title || title.length > 90) throw Error('Use a project name between 1 and 90 characters.');
    return { title, key: title.normalize('NFKC').toLowerCase() };
  }
  function entry(title, id = uid()) {
    return {
      id,
      ...named(title),
      version: uid(),
      updated: Date.now(),
      nodes: map.logic.reduce((sum, g) => sum + g.nodes.length, 0),
      parts: map.rows.length,
      screens: map.hud?.screens?.length || 0,
    };
  }
  function snapshot() {
    return JSON.stringify({
      map,
      gi,
      view: sim ? sim.oldView : view,
      dirty,
      original: original && sourceJSON === JSON.stringify(map) ? original : '',
    });
  }
  function recover(data, link) {
    try {
      // An unchanged imported map can be restored from its compressed code.
      // Avoid storing the same large project twice in the recovery slot.
      let text = data;
      if (!link && data.length > 1000000 && original && sourceJSON === JSON.stringify(map)) {
        const compact = JSON.parse(data);
        delete compact.map;
        text = JSON.stringify(compact);
      }
      if (link)
        text =
          data.slice(0, -1) + ',"library":' + JSON.stringify({ id: link.id, version: link.version }) + '}';
      localStorage.setItem(STORE, text);
      return true;
    } catch {
      // Large maps can exceed localStorage while fitting in IndexedDB.
      if (link)
        try {
          localStorage.setItem(STORE, JSON.stringify({ library: { id: link.id, version: link.version } }));
        } catch {}
      return false;
    }
  }
  function updateTitle() {
    const title = active?.title || map.name || 'Untitled';
    $('#project').textContent = upper(title);
    $('#project').title = active ? title + ' · Redliner map: ' + (map.name || 'Untitled') : 'Project menu';
    document.title = title + ' · Redliner Studio';
  }
  function status(text, explanation) {
    updateTitle();
    $('#saved').textContent = text;
    $('#saved').title =
      explanation ||
      (active ? 'Autosaved to ' + active.title : 'Browser draft · Open Projects to save a named copy');
    $('#saved').classList.toggle('saveError', text === 'UNSAVED');
    $('#projects').classList.toggle('saveError', text === 'UNSAVED');
    $('#projects').title = explanation || (active ? 'Projects · ' + active.title : 'Save and open projects');
    $('#projects').classList.toggle('linked', !!active);
  }
  function bind(item, data) {
    active = item;
    lastData = data;
    issue = '';
    recover(data, item);
    status('SAVED');
  }
  function save() {
    const data = snapshot();
    if (!active) {
      const ok = recover(data, null);
      status(ok ? 'SAVED' : 'UNSAVED', ok ? '' : unavailable);
      return;
    }
    if (data === lastData && !issue)
      return writes.then(() => {
        if (active && data === lastData && !issue) status('SAVED');
      });
    const id = active.id,
      next = entry(active.title, id);
    lastData = data;
    recover(data, active);
    status('SAVING');
    writes = writes.then(async () => {
      if (active?.id !== id) return;
      try {
        await commit(active, next, data);
        if (active?.id !== id) return;
        active = next;
        issue = '';
        if (data === lastData) {
          recover(data, next);
          status('SAVED');
        }
      } catch (e) {
        if (active?.id !== id) return;
        const message = explain(e);
        if (issue !== message) toast(message, 6000);
        issue = message;
        status('UNSAVED', issue);
      }
    });
    return writes;
  }
  async function flush() {
    clearTimeout(saveTimer);
    if (!active) return;
    await save();
    if (issue) throw Error(issue);
  }
  async function restore(stored) {
    if (!stored?.library) return stored;
    try {
      const { entry: item, data } = await read(stored.library.id);
      if (!item || !data) throw Error(conflict);
      const saved = JSON.parse(data);
      validate(saved.map);
      if (stored.map) {
        const { library, ...local } = stored;
        if (JSON.stringify(local) !== data) {
          if (item.version !== library.version) throw Error(conflict);
          active = item;
          lastData = data;
          return local;
        }
      }
      active = item;
      lastData = data;
      return saved;
    } catch (e) {
      toast(explain(e), 6000);
      return stored.map ? stored : null;
    }
  }
  function detach() {
    active = null;
    lastData = '';
    issue = '';
  }
  function leave(start) {
    if (!active) return start();
    const revision = projectRevision,
      id = active.id;
    flush()
      .then(() => {
        if (revision !== projectRevision || active?.id !== id)
          throw Error('The project changed. Try opening again.');
        start();
      })
      .catch((e) => toast(explain(e), 6000));
  }
  function show() {
    if (build.drag || drag) return toast('Finish dragging before opening Projects.');
    if (sim) stopRun();
    modal(
      'PROJECTS',
      `
      <div class="libraryBody">
        <div class="libCurrent">
          <div class="libHeading"><span id="libKind" class="micro"></span><button id="libBackup">DOWNLOAD JSON</button></div>
          <strong id="libTitle"></strong>
          <form id="libForm"><input id="libName" maxlength="90" required placeholder="Project name" aria-label="Project name" autocomplete="off"><button class="yellow" id="libSave">SAVE PROJECT</button></form>
          <div id="libStatus" role="status"></div>
        </div>
        <div class="libHeading"><span class="micro" id="libTotal">SAVED PROJECTS</span><button id="libNew">+ NEW PROJECT</button></div>
        <input type="search" id="libSearch" placeholder="Search projects" aria-label="Search projects" hidden>
        <div id="libList">Loading projects…</div>
        <div class="libFoot">Saved in this browser on this device. Clearing site data removes these projects. Download JSON for a backup.</div>
      </div>`,
      'libraryDialog',
    );
    const body = $('.libraryBody'),
      form = $('#libForm'),
      input = $('#libName'),
      listEl = $('#libList'),
      search = $('#libSearch'),
      msg = $('#libStatus');
    let items = [],
      busy = false;
    const present = () => body.isConnected;
    const notify = (text, bad = false) => {
      msg.textContent = text;
      msg.classList.toggle('error', bad);
    };
    function current() {
      if (!present()) return;
      $('#libKind').textContent = active ? 'CURRENT PROJECT' : 'CURRENT DRAFT';
      $('#libTitle').textContent = active?.title || map.name || 'Untitled';
      $('#libSave').textContent = active ? 'SAVE AS' : 'SAVE PROJECT';
      input.value = active
        ? active.title.slice(0, 85) + ' copy'
        : String(map.name || 'Untitled').slice(0, 90);
      if (issue) notify(issue, true);
      else
        notify(
          active
            ? 'Changes autosave here. Save As starts a separate copy.'
            : 'Choose a name to start autosaving this map. The Redliner map name stays the same.',
        );
    }
    async function run(task) {
      if (busy || !present()) return;
      busy = true;
      body.inert = true;
      try {
        await task();
      } catch (e) {
        if (present()) notify(explain(e), true);
        else toast(explain(e), 5000);
      } finally {
        busy = false;
        body.inert = false;
      }
    }
    async function refresh() {
      items = await list();
      if (!present()) return;
      search.hidden = items.length < 4 && !search.value;
      $('#libTotal').textContent = 'SAVED PROJECTS  ·  ' + items.length;
      render();
    }
    function render() {
      listEl.replaceChildren();
      const term = search.value.toLowerCase().trim();
      for (const item of items) {
        if (!item.title.toLowerCase().includes(term)) continue;
        const selected = active?.id === item.id;
        const row = document.createElement('div');
        row.className = 'libRow' + (selected ? ' current' : '');
        row.innerHTML = `<div class="libInfo"><strong></strong><small></small></div><div class="libActions"><button class="libOpen black">OPEN</button><button class="libRename">RENAME</button><button class="libDelete danger">DELETE</button></div>`;
        $('strong', row).textContent = item.title;
        const count = (n, label) => n + ' ' + label + (n === 1 ? '' : 's');
        $('small', row).textContent = [
          count(item.nodes, 'node'),
          count(item.parts, 'part'),
          count(item.screens, 'screen'),
          new Date(item.updated).toLocaleString(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
          }),
        ].join(' · ');
        const open = $('.libOpen', row);
        if (selected && !issue) {
          open.textContent = 'CURRENT';
          open.disabled = true;
        }
        const openProject = () =>
          run(async () => {
            const revision = projectRevision;
            await flush();
            const { entry: target, data } = await read(item.id);
            if (!present()) return;
            if (revision !== projectRevision) throw Error('The current map changed. Try opening again.');
            if (!target || !data) throw Error('This project no longer exists. Reopen Projects to refresh.');
            const draft = JSON.parse(data);
            validate(draft.map);
            install(draft.map, draft.original || '', 'Opened ' + target.title, {
              entry: target,
              draft,
              data,
            });
          });
        open.onclick = () => {
          if (active || (!dirty && !undo.length && $('#saved').textContent !== 'UNSAVED'))
            return openProject();
          const prompt = document.createElement('div');
          prompt.className = 'libEdit';
          prompt.innerHTML =
            '<span></span><button>CANCEL</button><button class="black">OPEN WITHOUT SAVING</button>';
          $('span', prompt).textContent =
            'Replace the current draft with “' + item.title + '”? Cancel to save your draft above first.';
          $('button', prompt).onclick = render;
          $('.black', prompt).onclick = openProject;
          row.replaceChildren(prompt);
        };
        $('.libRename', row).onclick = () => editRow(row, item, false);
        $('.libDelete', row).onclick = () => editRow(row, item, true);
        listEl.append(row);
      }
      if (!listEl.childElementCount)
        listEl.textContent = items.length
          ? 'No matching projects.'
          : 'No saved projects yet. Save the current draft above.';
    }
    function editRow(row, item, remove) {
      const editor = document.createElement('form');
      editor.className = 'libEdit';
      editor.innerHTML =
        (remove ? '<span></span>' : '<input required maxlength="90" aria-label="Rename project">') +
        '<button type="button">CANCEL</button><button class="' +
        (remove ? 'danger' : 'black') +
        '">' +
        (remove ? 'DELETE' : 'RENAME') +
        '</button>';
      row.replaceChildren(editor);
      const field = $('input', editor);
      if (remove)
        $('span', editor).textContent =
          'Delete “' +
          item.title +
          '” from this browser?' +
          (active?.id === item.id ? ' The map stays open as a draft.' : '');
      else {
        field.value = item.title;
        field.focus();
        field.select();
      }
      $('button', editor).onclick = render;
      editor.onsubmit = (e) => {
        e.preventDefault();
        run(async () => {
          const selected = active?.id === item.id;
          if (selected) await flush();
          if (!present()) return;
          const previous = selected ? active : item;
          if (remove && selected && !recover(lastData, null))
            throw Error(
              'The current map is too large for draft storage. Download JSON and switch projects before deleting it.',
            );
          const next = remove ? null : { ...previous, ...named(field.value), version: uid() };
          try {
            await commit(previous, next);
          } catch (e) {
            if (remove && selected) recover(lastData, previous);
            throw e;
          }
          if (selected && active?.id === item.id) {
            if (remove) {
              detach();
              saveNow();
            } else bind(next, lastData);
          }
          current();
          await refresh();
          notify(remove ? 'Project removed.' : 'Project renamed.');
        });
      };
    }
    form.onsubmit = (e) => {
      e.preventDefault();
      run(async () => {
        const title = named(input.value).title;
        if (active && !issue) await flush();
        if (!present()) return;
        const revision = projectRevision,
          data = snapshot(),
          item = entry(title);
        await commit(null, item, data);
        if (!present() || revision !== projectRevision) {
          toast('Saved a copy as ' + title);
          return;
        }
        bind(item, data);
        search.value = '';
        current();
        await refresh();
        notify('Saved “' + title + '”. Changes now autosave here.');
      });
    };
    search.oninput = render;
    $('#libNew').onclick = () => replaceMap(clone(BASE));
    $('#libBackup').onclick = saveProject;
    current();
    run(async () => {
      try {
        if (active && !issue) await flush().catch(() => current());
        await refresh();
      } catch (e) {
        listEl.textContent = 'Could not load projects.';
        throw e;
      }
    });
  }
  return { show, save, leave, restore, detach, bind, updateTitle, active: () => active };
})();
