'use strict';
// Typed patches preserve imported fields that the suggestion didn't mention.
const projectFields = {
  editProject: 'name',
  editGame: 'config',
  editRound: 'config',
  editSystems: 'config',
  editWorld: 'config',
  addTeam: 'ref name color gun melee spawns config',
  editTeam: 'id name color gun melee spawns config',
  deleteTeam: 'id',
  addRole: 'ref name config',
  editRole: 'id name config',
  deleteRole: 'id',
};
function projectTransaction(m, { check, number, name, bind, record, part, obj, variable }) {
  const refs = { team: new Map(), role: new Map() };
  const game = () => (m.game ??= clone(BASE.game));
  const teamDefaults = { name: 'Team', spawns: [], gun: 'any', melee: 'any', color: '17a35a' };
  function member(kind, key) {
    const item = game()[kind + 's']?.find((x) => x.id === (refs[kind].get(key) ?? key));
    check(item, 'Unknown ' + kind + ' ' + key + '. Create it first.');
    return item;
  }
  function patch(dst, defaults, values, where) {
    check(obj(values), 'Supply a config object for ' + where + '.');
    for (let [k, value] of Object.entries(values)) {
      check(
        !['id', 'teams', 'roles', 'role_seq', 'team_seq', 'gun_seq'].includes(k),
        'Use separate operations to edit IDs and lists.',
      );
      const ref = Object.hasOwn(defaults, k) ? defaults[k] : Object.hasOwn(dst, k) ? dst[k] : undefined;
      check(ref !== undefined && value !== null, 'Unknown or missing ' + where + ' field ' + k + '.');
      if (k === 'spawns') {
        check(Array.isArray(value), 'spawns needs a list of spawn part IDs or refs.');
        value = value.map((id) => {
          const r = part(id);
          check(r.t === 'spawn', 'Choose a spawn part.');
          return r.id;
        });
        check(new Set(value).size === value.length, 'Duplicate spawn.');
      } else if (k === 'role' && where.endsWith('goal')) value = member(k, value).id;
      else if (obj(ref)) {
        if (!obj(dst[k])) dst[k] = clone(ref);
        patch(dst[k], ref, value, where + '.' + k);
        continue;
      } else if (Array.isArray(ref)) {
        check(Array.isArray(value) && value.every(obj), k + ' must be a list of records.');
      } else {
        check(typeof ref === typeof value, 'Check the type of ' + where + '.' + k + '.');
        if (typeof value === 'number') {
          number(
            value,
            k,
            [
              'health',
              'gravity',
              'damage',
              'lives',
              'min',
              'lobby',
              'results',
              'length',
              'respawn_time',
            ].includes(k)
              ? 0
              : -1000000,
          );
        }
        if (k === 'name') name(value);
        if (k === 'var') check(!value || variable(value), 'Create variable ' + value + ' first.');
        if (['color', 'fc', 'amb', 'atc', 'oamb'].includes(k)) {
          check(/^#?[\da-f]{6}$/i.test(value), 'Use six hex digits for ' + k + '.');
          value = value.replace('#', '');
        }
        if (k === 'gun' && typeof ref === 'string')
          check(['any', 'off', ...weapons, ref].includes(value), 'Unknown gun.');
        if (k === 'melee' && typeof ref === 'string')
          check(['any', 'off', ...melees, ref].includes(value), 'Unknown melee.');
      }
      dst[k] = value;
    }
  }
  function edit(o) {
    if (o.op === 'editProject') {
      const before = m.name;
      m.name = name(o.name);
      if (before !== m.name) record('Projects', 'Rename project', { before, after: m.name });
      return;
    }
    if (/(Team|Role)$/.test(o.op)) {
      const kind = o.op.endsWith('Team') ? 'team' : 'role';
      const list = (game()[kind + 's'] ??= []),
        seq = kind + '_seq',
        add = o.op.startsWith('add');
      const defaults = kind === 'team' ? teamDefaults : { name: 'Role' };
      const item = add
        ? { ...clone(defaults), id: Math.max(nextId(list, 1), Number(game()[seq] || 0) + 1) }
        : member(kind, o.id);
      const area = kind === 'team' ? 'Teams' : 'Roles';
      check(Number.isSafeInteger(item.id), 'Invalid ' + kind + ' counter.');
      if (o.op.startsWith('delete')) {
        check(
          !m.logic.some((g) => g.nodes.some((n) => n.c?.[kind] === item.id)) &&
            !(kind === 'role' && game().round?.goal?.role === item.id && game().round.goal.kind === 'role'),
          'Remove references before deleting this ' + kind + '.',
        );
        list.splice(list.indexOf(item), 1);
        record(area, 'Remove ' + kind + ' · ' + item.name, item, true);
        return;
      }
      const { op, id, ref, config = {}, ...props } = o,
        before = clone(item);
      check(obj(config), 'Use a config object.');
      if (add) check(props.name || config.name, 'Supply a ' + kind + ' name.');
      patch(item, defaults, { ...config, ...props }, kind);
      check(!list.some((x) => x !== item && x.name === item.name), 'Duplicate ' + kind + ' name.');
      if (add) {
        bind(ref, item.id, refs[kind]);
        game()[seq] = item.id;
        list.push(item);
      }
      if (add || !same(item, before))
        record(
          area,
          (add ? 'Add ' : 'Edit ') + kind + ' · ' + item.name,
          add ? item : { before, after: item },
        );
      return;
    }
    const world = o.op === 'editWorld',
      key = o.op === 'editRound' ? 'round' : o.op === 'editSystems' ? 'sys' : null;
    const initializing = world ? !m.world : !m.game || (key && !m.game[key]);
    const target = world
      ? (m.world ??= clone(BASE.world))
      : key
        ? (game()[key] ??= clone(BASE.game[key]))
        : game();
    const before = clone(target),
      where = world ? 'world' : key || 'game';
    patch(target, world ? BASE.world : key ? BASE.game[key] : BASE.game, o.config, where);
    if (initializing || !same(target, before))
      record('Settings', (initializing ? 'Initialize ' : 'Edit ') + where + ' settings', {
        before: initializing ? null : before,
        after: target,
      });
  }
  return { edit, member };
}
