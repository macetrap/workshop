'use strict';
// Run the normal single-player simulator on a private proposal. Each turn yields
// so asynchronous node chains finish before the next simulated tick.
async function previewTests(plan, signal) {
  const run = new Preview(plan.m, true),
    results = [],
    logs = [],
    start = performance.now();
  let ticks = 0,
    failed = 0,
    assertions = 0;
  const channel = new MessageChannel();
  const flush = () =>
    new Promise((resolve) => {
      channel.port1.onmessage = () => resolve();
      channel.port2.postMessage(0);
    });
  const guard = () => {
    if (signal?.aborted) throw Error('Test cancelled.');
    if (run.paused || performance.now() - start > 4000 || run.totalSteps > 12000)
      throw Error('Test stopped at the preview limit.');
  };
  const requireValue = (test, msg) => {
    if (!test) throw Error(msg);
  };
  function read(value, t, label) {
    requireValue(value !== undefined, 'Unknown ' + label);
    if (t.equals !== undefined) {
      assertions++;
      if (!same(value, t.equals)) {
        failed++;
        results.push(
          'FAIL · ' +
            label +
            ' expected ' +
            short(JSON.stringify(t.equals), 80) +
            ' and got ' +
            short(JSON.stringify(value), 80),
        );
        return;
      }
    }
    results.push(
      (t.equals !== undefined ? 'PASS · ' : '') + label + ' = ' + short(JSON.stringify(value), 100),
    );
  }
  function field(obj, t, label) {
    requireValue(
      obj && typeof t.field === 'string' && Object.hasOwn(obj, t.field),
      'Missing field on ' + label,
    );
    read(obj[t.field], t, label + '.' + t.field);
  }
  run.log = (text) => {
    if (logs.length === 35) logs.shift();
    logs.push(short(text, 105));
  };
  try {
    run.begin();
    await flush();
    for (const t of plan.tests) {
      guard();
      switch (t.action) {
        case 'start':
          break; // ON PLAY already fired once at startup.
        case 'key':
          requireValue(
            typeof t.key === 'string' && ['press', 'release', 'tap', undefined].includes(t.phase),
            'Check key and phase.',
          );
          run.press(t.key, t.phase !== 'release');
          if (!t.phase || t.phase === 'tap') {
            await flush();
            run.press(t.key, false);
          }
          break;
        case 'trigger': {
          const ev = run.events.find((e) => e.index === t.graph && e.n.id === t.id);
          requireValue(ev, 'Event not found.');
          run.fire(ev);
          break;
        }
        case 'touch':
          run.emit('ev.touch', (c) => c.target?.k === 'block' && c.target.id === t.id, { hit: t.id });
          for (const e of run.events)
            if (
              e.n.t === 'ev.touch' &&
              e.n.c.target?.k === 'this' &&
              run.m.logic[e.index].owner.k === 'block' &&
              run.m.logic[e.index].owner.id === t.id
            )
              run.fire(e, { hit: t.id });
          break;
        case 'click':
        case 'element': {
          const screen = run.m.hud?.screens?.find((s) => s.id === t.target.s),
            el = screen?.els.find((e) => e.id === t.target.e);
          requireValue(el, 'Element not found.');
          if (t.action === 'element') field(el, t, el.name);
          else {
            requireValue(screen.start && el.shown !== false && el.shown !== 0, 'Button is hidden.');
            run.emit('ev.click', (c) => c.target?.s === screen.id && c.target?.e === el.id);
          }
          break;
        }
        case 'screen':
          read(
            run.m.hud?.screens?.find((s) => s.id === t.screen)?.start,
            t,
            'Screen #' + t.screen + ' visible',
          );
          break;
        case 'variable':
          requireValue(Object.hasOwn(run.vars, t.name), 'Unknown variable.');
          read(run.vars[t.name], t, t.name);
          break;
        case 'player':
          field(run.player, t, 'Player');
          break;
        case 'part':
          field(run.blocks.get(t.id), t, 'Part #' + t.id);
          break;
        case 'answer': {
          const q = run.questions.shift();
          requireValue(q && typeof t.value === 'string', 'No pending question or answer.');
          q.resolve(t.value);
          break;
        }
        case 'wait': {
          requireValue(
            Number.isFinite(t.seconds) && t.seconds >= 0 && t.seconds <= 30,
            'Use a wait between 0 and 30 seconds.',
          );
          const count = Math.ceil(t.seconds * 40);
          requireValue((ticks += count) <= 1200, 'Tests allow 30 simulated seconds.');
          for (let n = 0; n < count; n++) {
            guard();
            run.tick();
            await flush();
          }
          break;
        }
        default:
          throw Error('Unknown preview action.');
      }
      await flush();
      guard();
    }
    if (run.questions.length) run.warn('Waiting for a prompt answer.');
    if (run.timers.length) run.warn('There are pending timers.');
  } catch (e) {
    failed++;
    results.push('Stopped · ' + e.message);
  } finally {
    run.stop();
    channel.port1.close();
    channel.port2.close();
  }
  return { failed, assertions, results, warnings: [...run.warnings].slice(0, 12), trace: logs };
}
function previewSummary(report) {
  const title = report.failed
    ? 'Preview · ' + report.failed + ' failed or stopped'
    : report.assertions
      ? 'Preview · ' + report.assertions + ' checks passed'
      : 'Preview · simulated';
  return [
    title,
    ...report.results,
    ...report.warnings.map((w) => 'Warning · ' + w),
    ...(report.trace.length ? ['Recent events · ' + report.trace.slice(-6).join(' → ')] : []),
  ]
    .join('\n')
    .slice(0, 3500);
}
