const LIB = {
  'ev.start': {
    title: 'ON PLAY',
    label: 'ON PLAY',
    layout: '',
    c: [],
    doc: {
      does: 'Runs once when a play session starts.',
      use: 'Set things up - starting values, music, opening the first door.',
      example: 'ON PLAY -> SET VARIABLE coins 10 -> PLAY MUSIC Ambient',
    },
  },
  'ev.touch': {
    title: 'ON TOUCH',
    label: 'ON TOUCH',
    layout: 'target',
    c: {
      target: {
        k: 'this',
      },
    },
    doc: {
      does: 'Runs when a player touches the block. PLAYER is whoever touched it.',
      use: 'Lava, pickups, pressure plates, finish pads.',
      settings: 'BLOCK (default THIS).',
      example: 'ON TOUCH Lava -> KILL PLAYER',
      tip: 'Add a COOLDOWN after it if it should not fire many times a second.',
    },
  },
  'ev.leave': {
    title: 'ON LEAVE',
    label: 'ON LEAVE',
    layout: 'target',
    c: {
      target: {
        k: 'this',
      },
    },
    doc: {
      does: 'Runs when a player stops touching the block.',
      use: 'Undo something ON TOUCH did, such as a platform that only holds while you stand on it.',
      settings: 'BLOCK (default THIS).',
      example: 'ON LEAVE Plate -> MOVE BACK Door OVER 0.5s',
    },
  },
  'ev.interact': {
    title: 'ON INTERACT',
    label: 'ON USE',
    layout: 'target PROMPT label HOLD hold',
    c: {
      target: {
        k: 'this',
      },
      hold: 0,
      label: 'USE',
    },
    doc: {
      does: "Runs when a player uses the block's interact prompt.",
      use: 'Buttons, levers, doors, NPCs to talk to.',
      settings:
        'BLOCK (default THIS); PROMPT - text, variable names allowed in curly brackets, default "USE"; HOLD - number 0 to 5, default 0 (inferred to be seconds to hold).',
      example: 'ON INTERACT Lever PROMPT "PULL" -> OPEN GROUP Gate FOR 5s',
    },
  },
  'ev.checkpoint': {
    title: 'ON CHECKPOINT',
    label: 'ON CHECKPOINT',
    layout: 'order',
    c: {
      order: 0,
    },
    doc: {
      does: 'Runs when a player reaches a checkpoint. 0 means any checkpoint.',
      use: 'Reward progress or show where they are.',
      settings: 'NUMBER - 0 to 99, default 0.',
      example: 'ON CHECKPOINT 3 -> SHOW MESSAGE "Halfway there!"',
    },
  },
  'ev.finish': {
    title: 'ON FINISH',
    label: 'ON FINISH',
    layout: '',
    c: [],
    doc: {
      does: 'Runs when a player crosses a finish gate.',
      use: 'Celebrate, save best times, send them to the next level.',
      example: 'ON FINISH -> SUBMIT SCORE Fastest {@run_time}',
      'other examples': 'ON FINISH -> END ROUND WINNER PLAYER',
    },
  },
  'ev.every': {
    title: 'EVERY',
    label: 'EVERY',
    layout: 'seconds',
    c: {
      seconds: 1,
    },
    doc: {
      does: 'Runs over and over, every so many seconds, while the game is playing.',
      use: 'Timers, spawning hazards, ticking scores.',
      settings: 'SECONDS - 0.1 to 600, default 1.',
      example: 'EVERY 2s -> DUMMY ATTACK Guard ...; EVERY 1s (while in zone) -> SET HEALTH ADD -10',
    },
  },
  'ev.message': {
    title: 'ON MESSAGE',
    label: 'ON MESSAGE',
    layout: 'name',
    c: {
      name: 'go',
    },
    doc: {
      does: 'Runs when a SEND MESSAGE with the same name fires. The PLAYER carries over.',
      settings: 'NAME - text you type; nodes with the same name are linked. default "go".',
    },
  },
  'ev.func': {
    title: 'FUNCTION',
    label: 'FUNCTION',
    layout: 'name params',
    c: {
      name: 'jump',
      params: [],
    },
    doc: {
      does: 'Defines reusable logic with a name.',
      use: 'Logic you need in many places so you only build it once.',
      settings: 'NAME - text; nodes with the same name are linked. default "jump".',
      example: 'FUNCTION "reward" -> ADD TO VARIABLE coins 10 -> PLAY SOUND Coin',
      notes: 'Use RETURN to send a value back to the CALL FUNCTION that ran it.',
    },
  },
  'ev.click': {
    title: 'ON BUTTON CLICK',
    label: 'WHEN',
    layout: 'target IS_CLICKED',
    c: {
      target: {
        s: 0,
        e: 0,
      },
    },
    doc: {
      does: 'Runs when a player clicks a button on one of your screens.',
      use: 'Menus, shops, buttons in your own UI.',
      settings: 'BUTTON - an element from a screen made in the UI editor.',
      example: 'ON BUTTON CLICK StartButton -> HIDE SCREEN Menu',
    },
  },
  'ev.when': {
    title: 'WHEN SOMETHING BECOMES TRUE',
    label: 'WHEN',
    layout: 'cond* BECOMES_TRUE',
    c: {
      cond: true,
    },
    doc: {
      does: 'Runs the moment the condition turns true. It runs again only after it has gone false and back to true.',
      use: 'React to values changing, like coins reaching 10.',
      settings:
        'CONDITION - on or off, default ON; use the "f" button to drive it from a variable, a player\'s speed or maths.',
      example: 'WHEN coins >= 10 -> OPEN GROUP Vault FOR 0s',
    },
  },
  'ev.var': {
    title: 'WHEN VARIABLE CHANGES',
    label: 'WHEN',
    layout: 'name CHANGES',
    c: {
      name: 'score',
    },
    doc: {
      does: 'Runs whenever the variable changes.',
      use: 'Keep a display or door in sync with a value.',
      settings: 'NAME - a variable from the VARIABLES panel.',
      example: 'WHEN VARIABLE CHANGES keys -> SET TEXT KeysLabel TO "{keys} / 3"',
    },
  },
  'ev.key': {
    title: 'ON KEY',
    label: 'ON KEY',
    layout: 'key phase',
    c: {
      key: 'E',
      phase: 'press',
    },
    doc: {
      does: 'Runs when a player presses or releases a key or mouse button.',
      use: 'Custom abilities, toggles, controls.',
      settings:
        'KEY - options: E, Q, R, F, G, T, Y, U, Z, X, C, V, B, H, J, K, L, N, M, 1-9, 0, CLICK, RIGHT CLICK, SHIFT, CTRL, SPACE; default E. (The OCR of the list was slightly noisy.) WHEN - options: PRESS, RELEASE; default PRESS.',
      example: 'ON KEY F WHEN PRESS -> LAUNCH PLAYER ADD Y 80',
    },
  },
  'ev.hit': {
    title: 'ON PLAYER HIT',
    label: 'ON PLAYER HIT',
    layout: 'BY kind PLAYER_IS as',
    c: {
      as: 'attacker',
      kind: 'any',
    },
    doc: {
      does: 'Runs when one player hits another. Choose whether PLAYER is the attacker or the victim.',
      use: 'Tag games, scoring hits, special damage rules.',
      settings: 'BY - ANY, MELEE, GUN; default ANY. PLAYER IS - ATTACKER, VICTIM; default ATTACKER.',
      example: 'ON PLAYER HIT BY MELEE, PLAYER IS ATTACKER -> ADD TO VARIABLE hits 1',
    },
  },
  'ev.fire': {
    title: 'ON GUN FIRE',
    label: 'ON GUN FIRE',
    layout: 'gun when',
    c: {
      when: 'draw',
      gun: 'any',
    },
    doc: {
      does: 'Runs when a player fires their gun. PLAYER is the shooter. Pick a gun to only react to that one.',
      use: 'Recoil effects, ammo counters, punishing or rewarding shots.',
      settings: 'GUN - ANY, CASTIGATE, REVOLT, PHOENIX, SIEGE, MONARCH, FATEKEEPERS; default ANY.',
      example: 'ON GUN FIRE CASTIGATE -> ADD TO VARIABLE shots 1',
    },
  },
  'ev.kill': {
    title: 'ON KILL',
    label: 'ON KILL',
    layout: 'WITH kind',
    c: {
      kind: 'any',
    },
    doc: {
      does: 'Runs when a player kills another player. PLAYER is the killer and OTHER is who died. Pick MELEE or GUN to only count those kills.',
      use: 'Kill rewards, killstreaks, gun game.',
      settings: 'WITH - ANY, MELEE, GUN; default ANY.',
      example: 'ON KILL WITH ANY -> ADD TO VARIABLE coins 10 (number blurry)',
    },
  },
  'ev.death': {
    title: 'ON DEATH',
    label: 'ON DEATH',
    layout: '',
    c: [],
    doc: {
      does: 'Runs when a player dies.',
      use: 'Count deaths, take lives, drop items.',
      example: 'ON DEATH -> SET LIVES ADD -1',
    },
  },
  'ev.spawn': {
    title: 'ON RESPAWN',
    label: 'ON RESPAWN',
    layout: '',
    c: [],
    doc: {
      does: 'Runs when a player respawns.',
      use: 'Give back starting values or show a hint.',
      example: 'ON RESPAWN -> SET HEALTH SET 100',
    },
  },
  'ev.quit': {
    title: 'ON PLAYER LEAVES',
    label: 'ON PLAYER LEAVES',
    layout: '',
    c: [],
    doc: {
      does: 'Runs when a player leaves the game.',
      use: 'Clean up teams or end a round that needs them.',
      example: 'ON PLAYER LEAVES -> IF PLAYERS ALIVE < 2 -> END ROUND AUTO',
    },
  },
  'ev.round': {
    title: 'ON ROUND',
    label: 'ON ROUND',
    layout: 'phase',
    c: {
      phase: 'start',
    },
    doc: {
      does: 'Runs when a round changes state: waiting, lobby, start or end.',
      use: 'Reset the arena, start music, announce winners.',
      settings: 'WHEN - WAIT, LOBBY, START, END; default START.',
      example: 'ON ROUND WHEN START -> MOVE BACK Arena OVER 0s',
    },
  },
  'ev.out': {
    title: 'ON ELIMINATED',
    label: 'ON ELIMINATED',
    layout: '',
    c: [],
    doc: {
      does: 'Runs when a player is eliminated from the round.',
      use: 'Announce it or move them to a spectator area.',
      example: 'ON ELIMINATED -> TELEPORT TO SpectatorBox',
    },
  },
  'ev.role': {
    title: 'ON ROLE CHANGE',
    label: 'ON ROLE CHANGE',
    layout: '',
    c: [],
    doc: {
      does: "Runs when a player's role changes.",
      use: 'Give each role its own tools or look.',
      example: 'ON ROLE CHANGE -> IF ROLE Hunter -> MARK PLAYER red',
    },
  },
  'ev.loaded': {
    title: 'ON SAVED DATA LOADED',
    label: 'ON SAVED DATA LOADED',
    layout: '',
    c: [],
    doc: {
      does: "Runs when a player's saved data has finished loading.",
      use: 'Read saved values safely before showing them.',
      example: 'ON SAVED DATA LOADED -> SET TEXT Best TO "{best}"',
    },
  },
  'ev.dummy': {
    title: 'ON DUMMY DEFEATED',
    label: 'ON DUMMY DEFEATED',
    layout: 'target any',
    c: {
      target: {
        k: 'this',
      },
      any: false,
    },
    doc: {
      does: 'Runs when a dummy is defeated. Tick ANY DUMMY to react to all of them. HIT BLOCK is the dummy that was defeated, so one graph can handle every dummy.',
      use: 'Gauntlets, counting kills, opening the next room.',
      settings: 'DUMMY - block or group (default THIS); ANY DUMMY - on/off, default OFF.',
      example: 'ON DUMMY DEFEATED ANY -> IF DUMMIES ALIVE = 0 -> OPEN GROUP Exit',
      'other example': 'ON DUMMY DEFEATED ANY -> ADD RUN TIME -5',
    },
  },
  'ev.dummyhit': {
    title: 'ON DUMMY HIT',
    label: 'ON DUMMY HIT',
    layout: 'target any BY kind',
    c: {
      target: {
        k: 'this',
      },
      kind: 'any',
      any: false,
    },
    doc: {
      use: 'Hit counters, making a dummy fight back.',
      settings:
        'DUMMY (default THIS); ANY DUMMY - on/off, default OFF; BY - who hit it, default ANY (partly seen).',
      example: 'ON DUMMY HIT Boss BY ANY -> DUMMY ATTACK Boss FOR 25',
    },
  },
  'ev.dummysee': {
    title: 'ON DUMMY SEE',
    label: 'ON DUMMY SEE',
    layout: 'target any',
    c: {
      target: {
        k: 'this',
      },
      any: false,
    },
    doc: {
      does: 'Starts a chain when the dummy spots a player.',
      notes: 'Inferred from the exported settings.',
    },
  },
  'ev.dummyarrive': {
    title: 'ON DUMMY ARRIVE',
    label: 'ON DUMMY ARRIVE',
    layout: 'target any',
    c: {
      target: {
        k: 'this',
      },
      any: false,
    },
    doc: {
      does: 'Starts a chain when a dummy reaches its destination.',
      notes: 'Inferred from the exported settings.',
    },
  },
  'ev.dummyclash': {
    title: 'ON DUMMY CLASH',
    label: 'ON DUMMY CLASH',
    layout: 'target any',
    c: {
      target: {
        k: 'this',
      },
      any: false,
    },
    doc: {
      does: 'Runs when a player clashes with a dummy (inferred: a weapon clash).',
      use: 'Reward good timing.',
      settings: 'DUMMY; ANY DUMMY (on/off).',
      example: 'ON DUMMY CLASH Trainer -> SHOW MESSAGE "Clash!"',
    },
  },
  'ev.dummyparry': {
    title: 'ON DUMMY PARRY',
    label: 'ON DUMMY PARRY',
    layout: 'target any PARRIES kind',
    c: {
      target: {
        k: 'this',
      },
      kind: 'any',
      any: false,
    },
    doc: {
      use: 'Punish attacks into a parry, or count them.',
      settings:
        'DUMMY (default THIS); ANY DUMMY - on/off, default OFF; PARRIES - ANY, MELEE, GUN; default ANY.',
      example: 'ON DUMMY PARRY Guard -> ADD RUN TIME 2',
    },
  },
  'fl.wait': {
    title: 'WAIT',
    label: 'WAIT',
    layout: 'seconds*',
    c: {
      seconds: 1,
    },
    doc: {
      does: 'Pauses this chain for a number of seconds.',
      use: 'Delays, timed doors, pacing.',
      settings: 'SECONDS - 0 to 600, default 1 (f-capable).',
      example: 'OPEN GROUP Door FOR 0s -> WAIT 3s -> MOVE BACK Door',
    },
  },
  'fl.repeat': {
    title: 'REPEAT',
    label: 'REPEAT',
    layout: 'count* TIMES',
    c: {
      count: 3,
    },
    doc: {
      does: 'Runs the LOOP output a set number of times, then DONE.',
      use: 'Flashing lights, countdowns, bursts.',
      settings: 'TIMES - 1 to 100, default 3 (f-capable).',
      example: 'REPEAT 3 TIMES -> LOOP: SET VISIBLE Light OFF, WAIT 0.2s, SET VISIBLE Light ON',
    },
  },
  'fl.for': {
    title: 'FOR',
    label: 'FOR',
    layout: 'name FROM from* TO to* STEP step*',
    c: {
      step: 1,
      to: 10,
      name: 'score',
      from: 1,
    },
    doc: {
      does: 'Counts from a start number to an end number, running LOOP each time, then DONE. LOOP INDEX also holds the current count.',
      settings:
        'a loop variable name (example uses "i"), FROM, TO (-1000000 to 1000000, default 10), STEP (-1000000 to 1000000, default 1).',
      example: 'FOR i FROM 1 TO 5 -> LOOP: SHOW MESSAGE "{i}"',
    },
  },
  'fl.eachblock': {
    title: 'FOR EACH BLOCK',
    label: 'FOR EACH BLOCK IN',
    layout: 'target',
    c: {
      target: {
        k: 'this',
      },
    },
    doc: {
      does: 'Runs LOOP once for every block in a group. Inside, EACH means the block it is on.',
      use: 'Doing the same thing to many blocks, one by one.',
      settings: 'GROUP/BLOCK - which group (standard block picker).',
      example: 'FOR EACH BLOCK IN Lamps -> LOOP: SET COLOR EACH red, WAIT 0.15',
    },
  },
  'fl.forever': {
    title: 'FOREVER',
    label: 'FOREVER',
    layout: '',
    c: [],
    doc: {
      does: 'Runs LOOP again and again until the game stops.',
      use: 'Patrols, spinning platforms, constant checks.',
      example: 'ON PLAY -> FOREVER -> LOOP: ROTATE Fan BY 0 90 0 OVER 1s',
      warning: 'Always put a WAIT or another waiting node inside, or it stops after a safety limit.',
    },
  },
  'fl.once': {
    title: 'ONCE',
    label: 'ONCE',
    layout: 'FOR per',
    c: {
      per: 'everyone',
    },
    doc: {
      does: 'Only lets the chain through the first time. FOR PLAYER means once per player.',
      use: 'One-time pickups and first-visit messages.',
      settings: 'options EVERYONE or PLAYER; default EVERYONE.',
      example: 'ON TOUCH Chest -> ONCE FOR PLAYER -> ADD TO VARIABLE coins 50',
    },
  },
  'fl.cooldown': {
    title: 'COOLDOWN',
    label: 'COOLDOWN',
    layout: 'seconds* FOR per',
    c: {
      per: 'everyone',
      seconds: 2,
    },
    doc: {
      does: 'Stops touches or keys from firing too often.',
      settings: 'SECONDS - 0.1 to 600, default 2 (f-capable).',
      example: 'ON TOUCH JumpPad -> COOLDOWN 1s -> LAUNCH PLAYER',
    },
  },
  'fl.chance': {
    title: 'CHANCE',
    label: 'CHANCE',
    layout: 'percent*',
    c: {
      percent: 50,
    },
    doc: {
      does: 'Randomly goes YES or NO, with the percent chance of YES.',
      use: 'Random loot, random events.',
      settings: 'PERCENT - 0 to 100, default 50 (f-capable).',
      example: 'CHANCE 25% -> YES: ADD TO VARIABLE gems 1',
    },
  },
  'fl.if': {
    title: 'IF',
    label: 'IF',
    layout: 'a* op b*',
    c: {
      a: 0,
      op: '>=',
      b: 1,
    },
    doc: {
      does: 'Compares two values and goes YES or NO.',
      use: 'Any check: health, distance, time, a variable.',
      settings:
        'VALUE (number, -1000000000 to 1000000000, default 0, f-capable); IS - =, !=, <, >, <=, >= (default >=); VALUE (default 1, f-capable).',
      example: 'IF HEALTH < 30 -> YES: SHOW MESSAGE "Low health!"',
    },
  },
  'fl.ifvar': {
    title: 'IF VARIABLE',
    label: 'IF',
    layout: 'name op value*',
    c: {
      value: 1,
      op: '=',
      name: 'score',
    },
    doc: {
      does: 'Compares a variable to a value, YES/NO.',
      settings: 'variable from the VARIABLES panel; operator =, !=, <, >, <=, >= (default >=); VALUE.',
      example: 'IF VARIABLE coins >= 100 -> YES: SET TEAM Rich',
    },
  },
  'fl.each': {
    title: 'FOR EACH PLAYER',
    label: 'FOR EACH PLAYER',
    layout: 'who team wname wop wvalue*',
    c: {
      wname: 'score',
      who: 'everyone',
      team: 1,
      wvalue: 0,
      wop: '=',
    },
    doc: {
      does: 'Runs LOOP once per matching player (PLAYER becomes that player), then DONE.',
      settings:
        'WHO - EVERYONE, ALIVE, TEAM, WHERE (default EVERYONE); TEAM - a team from the GAME editor (only when WHO is TEAM); WHERE - a variable (only when WHO is WHERE); IS - =, !=, <, >, <=, >= (default =; only when WHO is WHERE); VALUE - number (default 0; only when WHO is WHERE).',
      example: 'FOR EACH PLAYER ALIVE -> LOOP: ADD TO VARIABLE score 1',
    },
  },
  'fl.pick': {
    title: 'PICK A PLAYER',
    label: 'PICK',
    layout: 'how name FROM who team wname wop wvalue* NOT_CURRENT skip*',
    c: {
      skip: false,
      wname: 'score',
      name: 'score',
      who: 'alive',
      team: 1,
      wvalue: 0,
      wop: '=',
      how: 'random',
    },
    doc: {
      does: 'Picks one player; they become PLAYER.',
      settings:
        'PICK - RANDOM, MOST, LEAST (default RANDOM); BY - a variable (only when PICK is MOST or LEAST); FROM - EVERYONE, ALIVE, TEAM, WHERE (default ALIVE); TEAM, WHERE, IS, VALUE - as in FOR EACH PLAYER, shown when FROM is TEAM or WHERE; NOT CURRENT - on/off, default OFF (f-capable).',
      example: 'PICK A PLAYER RANDOM FROM ALIVE -> FOUND: SET ROLE Hunter',
    },
  },
  'fl.swap': {
    title: 'SWAP PLAYER AND OTHER',
    label: 'SWAP PLAYER AND OTHER',
    layout: '',
    c: [],
    doc: {
      does: 'Swaps PLAYER and OTHER.',
      use: 'After a hit or a pick, act on the other person.',
      example: 'ON PLAYER HIT (PLAYER is attacker) -> SWAP PLAYER AND OTHER',
    },
  },
  'fl.ifkey': {
    title: 'IF HOLDING KEY',
    label: 'IF HOLDING KEY',
    layout: 'key',
    c: {
      key: 'E',
    },
    doc: {
      does: 'Checks if PLAYER is holding a key right now.',
      use: 'Modifiers, like sprint only while holding SHIFT.',
      settings: 'a key (same list as ON KEY).',
      example: 'IF HOLDING KEY SHIFT -> YES: LAUNCH PLAYER ADD Z 20',
    },
  },
  'fl.ifteam': {
    title: 'IF ON TEAM',
    label: 'IF ON TEAM',
    layout: 'team',
    c: {
      team: 1,
    },
    doc: {
      does: 'Checks if PLAYER is on a team.',
      use: 'Team-only doors and rewards.',
      settings: 'TEAM - a team set up in the GAME editor.',
      example: 'ON TOUCH RedBase -> IF ON TEAM Blue -> KILL PLAYER',
    },
  },
  'fl.ifrole': {
    title: 'IF ROLE',
    label: 'IF ROLE',
    layout: 'role',
    c: {
      role: 1,
    },
    doc: {
      does: 'Checks if PLAYER has a role.',
      use: 'Role-only abilities and areas.',
      settings: 'ROLE - a role set up in the GAME editor.',
      example: 'IF ROLE Medic -> YES: SET HEALTH ADD 25',
    },
  },
  'fl.ray': {
    title: 'RAYCAST (LASER CHECK)',
    label: 'LASER FROM',
    layout: 'from target LOOK dir to LENGTH dist* HITS hits SHOW show*',
    c: {
      show: false,
      to: {
        k: 'this',
      },
      from: 'block',
      target: {
        k: 'this',
      },
      dir: 'forward',
      dist: 50,
      hits: 'anything',
    },
    doc: {
      does: 'Fires a ray between two things and branches on whether it hit something. Sets LASER DISTANCE and LASER HIT X/Y/Z.',
      settings:
        'FROM (a block, e.g. Dummy); AIMED TO (e.g. PLAYER); HITS - ANYTHING, PLAYERS ONLY, BLOCKS ONLY (default ANYTHING); SHOW LASER - on/off, default OFF.',
      example: 'RAYCAST FROM Dummy AIMED TO PLAYER -> HIT: DUMMY ATTACK Dummy',
      tip: 'Turn on SHOW LASER while setting it up. LASER DISTANCE tells you how far it went.',
    },
  },
  'fl.call': {
    title: 'CALL FUNCTION',
    label: 'CALL',
    layout: 'name wait*',
    c: {
      name: 'jump',
      wait: true,
    },
    doc: {
      does: 'Runs a FUNCTION by name. A function can RETURN a value.',
      use: 'Reusing logic without copying it.',
      settings: 'NAME; WAIT (on/off; whether to wait for the function).',
      example: 'CALL FUNCTION "reward" -> SHOW MESSAGE "Got {LAST RESULT}"',
      reads: 'LAST RESULT afterwards.',
    },
  },
  'fl.return': {
    title: 'RETURN',
    label: 'RETURN',
    layout: 'value*',
    c: {
      value: '0',
    },
    doc: {
      does: 'Ends a function and hands a value back to whatever called it.',
      use: 'Functions that work something out.',
      settings: 'VALUE (text/number, f-capable).',
      example: 'FUNCTION "double" -> RETURN (input * 2)',
    },
  },
  'bk.move': {
    title: 'MOVE',
    label: 'MOVE',
    layout: 'target BY offset OVER seconds* ease wait*',
    c: {
      offset: [0, 8, 0],
      seconds: 1,
      target: {
        k: 'this',
      },
      ease: 'smooth',
      wait: true,
    },
    doc: {
      does: 'Slides a block or group by an offset over time.',
      settings:
        'BLOCK; BY - X, Y, Z amount in studs (default 0, 8, 0); SECONDS - 0 to 60, default 1 (f-capable); EASE - SMOOTH, LINEAR, BACK, BOUNCE (default SMOOTH); WAIT - on/off, default ON (whether the chain waits for the move to finish).',
      example: 'MOVE Door BY 0 12 0 OVER 1s -> WAIT 3s -> MOVE BACK Door',
    },
  },
  'bk.rotate': {
    title: 'ROTATE',
    label: 'ROTATE',
    layout: 'target BY degrees OVER seconds* ease wait*',
    c: {
      seconds: 1,
      target: {
        k: 'this',
      },
      ease: 'smooth',
      wait: true,
      degrees: [0, 90, 0],
    },
    doc: {
      does: 'Turns a block or group by some degrees over time.',
      use: 'Spinners, swinging gates, turning bridges.',
      settings: 'BLOCK; BY - X, Y, Z degrees (default 0, 90, 0); SECONDS, EASE, WAIT as in MOVE.',
      example: 'FOREVER -> ROTATE Fan BY 0 180 0 OVER 1s LINEAR',
    },
  },
  'bk.return': {
    title: 'MOVE BACK',
    label: 'MOVE BACK',
    layout: 'target OVER seconds* ease wait*',
    c: {
      target: {
        k: 'this',
      },
      seconds: 1,
      ease: 'smooth',
      wait: true,
    },
    doc: {
      does: 'Moves a block back to where it started.',
      use: 'Reset doors and platforms after MOVE or ROTATE.',
      settings: 'BLOCK; SECONDS (0-60, default 1); EASE; WAIT (default ON).',
      example: 'ON LEAVE Plate -> MOVE BACK Door OVER 0.5s',
    },
  },
  'bk.visible': {
    title: 'SET VISIBLE',
    label: 'VISIBLE',
    layout: 'target on*',
    c: {
      target: {
        k: 'this',
      },
      on: false,
    },
    doc: {
      use: 'Secret paths, blinking hazards.',
      settings: 'BLOCK; VISIBLE on/off.',
      example: 'SET VISIBLE Bridge OFF -> SET COLLIDE Bridge OFF',
    },
  },
  'bk.collide': {
    title: 'SET COLLIDE',
    label: 'COLLIDE',
    layout: 'target on*',
    c: {
      target: {
        k: 'this',
      },
      on: false,
    },
    doc: {
      use: 'Fake walls, platforms that drop you.',
      settings: 'BLOCK; COLLIDE on/off.',
      example: 'ON TOUCH Trapdoor -> WAIT 0.5 -> SET COLLIDE Trapdoor OFF',
    },
  },
  'bk.color': {
    title: 'SET COLOR',
    label: 'PAINT',
    layout: 'target color',
    c: {
      target: {
        k: 'this',
      },
      color: 'ffd500',
    },
    doc: {
      does: "Changes a block's colour. ORIGINAL puts it back.",
      use: 'Status lights, team colours, feedback.',
      settings: 'BLOCK; COLOR - default #FFD500.',
      example: 'ON TOUCH Pad -> SET COLOR Pad green',
    },
  },
  'bk.set': {
    title: 'SET PROPERTY',
    label: 'SET',
    layout: 'prop OF target TO value* color material on* OVER seconds* ease',
    c: {
      ease: 'smooth',
      seconds: 0,
      color: 'ffd500',
      target: {
        k: 'this',
      },
      value: 10,
      material: 'Neon',
      on: true,
      prop: 'y',
    },
    doc: {
      does: 'Sets or animates any one block property.',
      example: 'SET PROPERTY TRANSPARENCY Ghost TO 1 OVER 2s',
      '     options':
        'ORIG, SMOOTHPLASTIC, PLASTIC, NEON, GLASS, FORCEFIELD, METAL, DIAMONDPLATE, CORRODEDMETAL, FOIL, CONCRETE, BRICK, COBBLESTONE, GRANITE, MARBLE, SLATE, PEBBLE, WOOD, WOODPLANKS, FABRIC, GRASS, SAND, ICE, BASALT, ASPHALT, ROCK. TO (on/off, default ON) - shown when PROPERTY is VISIBLE, COLLIDE or ENABLED. OVER - seconds 0 to 60, default 0 (animated properties only). EASE - SMOOTH, LINEAR, BACK, BOUNCE (default SMOOTH; same properties).',
    },
  },
  'bk.stop': {
    title: 'STOP MOVING',
    label: 'STOP MOVING',
    layout: 'target',
    c: {
      target: {
        k: 'this',
      },
    },
    doc: {
      does: 'Stops a block that is moving or rotating, right where it is.',
      use: 'Emergency stops, freezing a moving platform.',
      example: 'ON INTERACT Brake -> STOP MOVING Train',
    },
  },
  'bk.open': {
    title: 'OPEN GROUP',
    label: 'OPEN',
    layout: 'target FOR seconds*',
    c: {
      target: {
        k: 'this',
      },
      seconds: 3,
    },
    doc: {
      does: 'Opens a group, then closes it again after FOR seconds.',
      use: 'Doors and gates made of many blocks.',
      settings: 'GROUP; FOR - 0 to 600 seconds, default 3 (f-capable).',
      example: 'ON INTERACT Lever -> OPEN GROUP Gate FOR 5s',
    },
  },
  'bk.dattack': {
    title: 'DUMMY ATTACK',
    label: 'DUMMY',
    layout: 'target ATTACKS_FOR damage* RANGE range* WIND-UP windup* FACE face*',
    c: {
      face: true,
      target: {
        k: 'this',
      },
      windup: 0.4,
      range: 8,
      damage: 25,
    },
    doc: {
      does: 'Makes a dummy swing in front of it. It glows red during the wind-up, so players can react.',
      use: 'Training dummies, gauntlets, bosses.',
      settings:
        'DUMMY; DAMAGE - 0 to 500, default 25; RANGE - 2 to 40, default 8; WIND-UP - 0 to 5 seconds, default 0.4; FACE PLAYER - on/off, default ON. All f-capable.',
      example: 'EVERY 2s -> DUMMY ATTACK Guard FOR 25 RANGE 8 WIND-UP 0.4 FACE ON',
    },
  },
  'bk.dface': {
    title: 'DUMMY FACE PLAYER',
    label: 'DUMMY',
    layout: 'target FACES_PLAYER',
    c: {
      target: {
        k: 'this',
      },
    },
    doc: {
      does: 'Turns a dummy to look at PLAYER.',
      use: 'Make dummies track whoever is near.',
      example: 'ON TOUCH Arena -> DUMMY FACE PLAYER Guard',
    },
  },
  'bk.drespawn': {
    title: 'RESPAWN DUMMY',
    label: 'RESPAWN',
    layout: 'target',
    c: {
      target: {
        k: 'this',
      },
    },
    doc: {
      does: 'Brings a defeated dummy back with full health.',
      use: 'Reset a gauntlet, endless training.',
      example: 'ON ROUND WHEN START -> RESPAWN DUMMY EACH (inside FOR EACH BLOCK)',
    },
  },
  'bk.dprotect': {
    title: 'DUMMY PROTECTION',
    label: 'DUMMY',
    layout: 'target PROTECTION kind',
    c: {
      target: {
        k: 'this',
      },
      kind: 'iframes',
    },
    doc: {
      does: 'Changes the dummy’s protection mode.',
      notes: 'Inferred from the exported settings.',
    },
  },
  'bk.dhealth': {
    title: 'SET DUMMY HEALTH',
    label: 'DUMMY',
    layout: 'target HEALTH mode value*',
    c: {
      target: {
        k: 'this',
      },
      mode: 'set',
      value: 100,
    },
    doc: {
      settings: 'DUMMY; MODE - SET or ADD (default SET); VALUE - -5000 to 5000, default 100.',
      example: 'ON DUMMY HIT Boss -> IF DUMMY HEALTH < 50 -> SET DUMMY HEALTH Boss ADD 5',
    },
  },
  'bk.dclash': {
    title: 'SET DUMMY CLASH',
    label: 'DUMMY',
    layout: 'target CLASH on* SPEED speed*',
    c: {
      target: {
        k: 'this',
      },
      on: true,
      speed: 50,
    },
    doc: {
      settings: 'DUMMY; a CLASH on/off toggle (inferred); SPEED - 5 to 200, default 50.',
      example: 'SET DUMMY CLASH Elite ON SPEED 80',
    },
  },
  'bk.dspeed': {
    title: 'SET DUMMY SPEED',
    label: 'DUMMY',
    layout: 'target SPEED value*',
    c: {
      target: {
        k: 'this',
      },
      value: 40,
    },
    doc: {
      does: 'Sets how fast the dummy moves.',
      notes: 'Inferred from the exported settings.',
    },
  },
  'bk.dmove': {
    title: 'DUMMY MOVE',
    label: 'DUMMY',
    layout: 'target mode',
    c: {
      target: {
        k: 'this',
      },
      mode: 'stop',
    },
    doc: {
      does: 'Changes the dummy’s current movement.',
      notes: 'Inferred from the exported settings.',
    },
  },
  'bk.dgoto': {
    title: 'DUMMY GO TO',
    label: 'DUMMY',
    layout: 'target GO_TO to where',
    c: {
      target: {
        k: 'this',
      },
      to: 'player',
      where: {
        k: 'this',
      },
    },
    doc: {
      does: 'Directs the dummy toward a player or block.',
      notes: 'Inferred from the exported settings.',
    },
  },
  'bk.dai': {
    title: 'DUMMY AI',
    label: 'DUMMY',
    layout: 'target AI mode',
    c: {
      target: {
        k: 'this',
      },
      mode: 'chase',
    },
    doc: {
      does: 'Selects the dummy’s AI mode.',
      notes: 'Inferred from the exported settings.',
    },
  },
  'bk.dshoot': {
    title: 'DUMMY SHOOT',
    label: 'DUMMY',
    layout: 'target SHOOTS_AT at where',
    c: {
      at: 'player',
      where: {
        k: 'this',
      },
      target: {
        k: 'this',
      },
    },
    doc: {
      does: 'Makes the dummy shoot at a selected target.',
      notes: 'Inferred from the exported settings.',
    },
  },
  'bk.dweapon': {
    title: 'SET DUMMY WEAPON',
    label: 'SET DUMMY WEAPON',
    layout: 'target slot TO gun melee',
    c: {
      target: {
        k: 'this',
      },
      gun: 'Castigate',
      melee: 'Redliner',
      slot: 'gun',
    },
    doc: {
      does: 'Changes the weapon in the selected dummy slot.',
      notes: 'Inferred from the exported settings.',
    },
  },
  'bk.dstat': {
    title: 'SET DUMMY STAT',
    label: 'SET DUMMY STAT',
    layout: 'target stat mode value*',
    c: {
      target: {
        k: 'this',
      },
      mode: 'set',
      stat: 'max_health',
      value: 100,
    },
    doc: {
      does: 'Changes a stat such as maximum health.',
      notes: 'Inferred from the exported settings.',
    },
  },
  'bk.dtrait': {
    title: 'SET DUMMY BEHAVIOUR',
    label: 'SET DUMMY BEHAVIOUR',
    layout: 'target trait TO value*',
    c: {
      target: {
        k: 'this',
      },
      trait: 'aggression',
      value: 50,
    },
    doc: {
      does: 'Tunes a behavior such as aggression.',
      notes: 'Inferred from the exported settings.',
    },
  },
  'bk.djump': {
    title: 'DUMMY JUMP',
    label: 'DUMMY',
    layout: 'target JUMPS power*',
    c: {
      target: {
        k: 'this',
      },
      power: 43,
    },
    doc: {
      does: 'Makes the dummy jump with the specified power.',
      notes: 'Inferred from the exported settings.',
    },
  },
  'bk.ddash': {
    title: 'DUMMY DASH',
    label: 'DUMMY',
    layout: 'target DASHES way where',
    c: {
      target: {
        k: 'this',
      },
      where: {
        k: 'this',
      },
      way: 'forward',
    },
    doc: {
      does: 'Makes the dummy dash in the chosen direction.',
      notes: 'Inferred from the exported settings.',
    },
  },
  'bk.dslide': {
    title: 'DUMMY SLIDE',
    label: 'DUMMY',
    layout: 'target SLIDES way where',
    c: {
      target: {
        k: 'this',
      },
      where: {
        k: 'this',
      },
      way: 'forward',
    },
    doc: {
      does: 'Makes the dummy slide in the chosen direction.',
      notes: 'Inferred from the exported settings.',
    },
  },
  'bk.dgrapple': {
    title: 'DUMMY GRAPPLE',
    label: 'DUMMY',
    layout: 'target GRAPPLES_TO to where',
    c: {
      target: {
        k: 'this',
      },
      to: 'player',
      where: {
        k: 'this',
      },
    },
    doc: {
      does: 'Makes the dummy grapple to its target.',
      notes: 'Inferred from the exported settings.',
    },
  },
  'bk.dlook': {
    title: 'DUMMY LOOK',
    label: 'DUMMY',
    layout: 'target LOOKS_AT at where FOR seconds*',
    c: {
      at: 'player',
      seconds: 3,
      where: {
        k: 'this',
      },
      target: {
        k: 'this',
      },
    },
    doc: {
      does: 'Points the dummy at a target for a period of time.',
      notes: 'Inferred from the exported settings.',
    },
  },
  'bk.dwalk': {
    title: 'DUMMY WALK',
    label: 'DUMMY',
    layout: 'target WALKS way FOR seconds*',
    c: {
      target: {
        k: 'this',
      },
      seconds: 1,
      way: 'forward',
    },
    doc: {
      does: 'Makes the dummy walk in the chosen direction.',
      notes: 'Inferred from the exported settings.',
    },
  },
  'bk.vfx': {
    title: 'SET VFX',
    label: 'VFX',
    layout: 'target on*',
    c: {
      target: {
        k: 'this',
      },
      on: true,
    },
    doc: {
      use: 'Fire that starts on a trigger, beams that switch on.',
      settings: 'an emitter/effect name and ON/OFF.',
      example: 'ON TOUCH Trap -> SET VFX Flames ON -> WAIT 2s -> SET VFX Flames OFF',
    },
  },
  'bk.burst': {
    title: 'VFX BURST',
    label: 'BURST',
    layout: 'count* PARTICLES_FROM target emitter',
    c: {
      target: {
        k: 'this',
      },
      count: 20,
      emitter: '',
    },
    doc: {
      does: 'Emits a one-off burst of particles.',
      settings: 'EMITTER; PARTICLES - 1 to 500, default 20 (f-capable).',
      example: 'ON TOUCH Coin -> VFX BURST Sparkle 30',
    },
  },
  'bk.vfxplay': {
    title: 'PLAY VFX',
    label: 'PLAY VFX',
    layout: 'target mode',
    c: {
      target: {
        k: 'this',
      },
      mode: 'play',
    },
    doc: {
      use: 'Explosions on a trigger, effects that run once and stop.',
      settings: 'ACTION - PLAY, STOP, PAUSE, RESUME (default PLAY).',
      example: 'ON TOUCH Mine -> PLAY VFX Boom PLAY',
    },
  },
  'bk.vfxset': {
    title: 'SET VFX PROPERTY',
    label: 'SET VFX PROPERTY',
    layout: 'prop OF target TO value* color',
    c: {
      target: {
        k: 'this',
      },
      color: 'ffffff',
      value: 1,
      prop: 'rate',
    },
    doc: {
      settings:
        'PROPERTY - RATE, SIZE, SPEED, LIFETIME, TIME SCALE, COLOR (default RATE); a value - 0 to 20, default 1 (shown for all except COLOR); colour - default #FFFFFF (only for COLOR).',
      example: 'ON TOUCH Pedal -> SET VFX PROPERTY Flames RATE 3',
    },
  },
  'bk.dparry': {
    title: 'DUMMY PARRY',
    label: 'DUMMY',
    layout: 'target PARRIES_FOR seconds*',
    c: {
      target: {
        k: 'this',
      },
      seconds: 0.4,
    },
    doc: {
      does: 'Makes a dummy parry for a duration.',
      use: 'Timing practice - attack after the parry ends.',
      settings: 'DUMMY; FOR - seconds 0.05 to 10, default 0.4 (f-capable).',
      example: 'EVERY 3s -> DUMMY PARRY Trainer FOR 0.6',
    },
  },
  'bk.dautoparry': {
    title: 'SET DUMMY AUTO PARRY',
    label: 'DUMMY',
    layout: 'target AUTO_PARRY percent* OF_HITS',
    c: {
      target: {
        k: 'this',
      },
      percent: 100,
    },
    doc: {
      does: 'Sets the chance a dummy parries any hit by itself.',
      use: 'Difficulty levels, bosses that get harder.',
      settings: 'DUMMY; CHANCE - 0 to 100, default 100.',
      example: 'ON ROUND WHEN START -> SET DUMMY AUTO PARRY Boss 30%',
    },
  },
  'bk.attr': {
    title: 'SET ATTRIBUTE',
    label: 'SET',
    layout: 'name ON target TO value*',
    c: {
      target: {
        k: 'this',
      },
      name: 'penalty',
      value: '0',
    },
    doc: {
      does: 'Stores a value on a block under a name. Read it with the ATTRIBUTE value.',
      use: 'Per-block settings, like how many seconds each dummy adds to your time.',
      settings: 'BLOCK; NAME - text, default "penalty"; TO - text, default "0".',
    },
  },
  'bk.bind': {
    title: 'KEEP BLOCK LINKED',
    label: 'KEEP',
    layout: 'prop OF target AT value*',
    c: {
      target: {
        k: 'this',
      },
      value: 0,
      prop: 'y',
    },
    doc: {
      does: 'Keeps a block property linked to a value at all times while playing. It needs no event.',
      use: 'Bars and gauges in the world, platforms that follow a variable.',
      settings:
        'PROPERTY - X, Y, Z, RX, RY, RZ, SX, SY, SZ, TRANSPARENCY, REFLECTANCE, VISIBLE, COLLIDE (default Y); BLOCK; TO - number (default 0, f-capable).',
      example: 'KEEP BLOCK LINKED SIZE Y Fuel TO fuel / 100 (number blurry)',
    },
  },
  'pl.teleport': {
    title: 'TELEPORT',
    label: 'TELEPORT TO',
    layout: 'target',
    c: {
      target: {
        k: 'this',
      },
    },
    doc: {
      does: 'Moves PLAYER to a block.',
      use: 'Portals, respawn points, sending players to an arena.',
      example: 'ON TOUCH Portal -> TELEPORT TO Exit',
    },
  },
  'pl.kill': {
    title: 'KILL PLAYER',
    label: 'KILL PLAYER',
    layout: '',
    c: [],
    doc: {
      does: 'Kills PLAYER.',
      use: 'Lava, out-of-bounds, traps.',
    },
  },
  'pl.launch': {
    title: 'LAUNCH PLAYER',
    label: 'LAUNCH',
    layout: 'mode X vx* Y vy* Z vz*',
    c: {
      vz: 0,
      mode: 'add',
      vx: 0,
      vy: 80,
    },
    doc: {
      does: 'Pushes PLAYER. ADD adds speed, SET replaces it. Y is up.',
      use: 'Jump pads, knockback, wind.',
      settings: 'MODE - ADD or SET (default ADD); X, Y, Z - -600 to 600 (defaults 0, 80, 0; f-capable).',
      example: 'ON TOUCH Spring -> LAUNCH PLAYER ADD Y 120',
    },
  },
  'pl.stat': {
    title: 'PLAYER STAT',
    label: 'STAT',
    layout: 'stat mode value* FOR who',
    c: {
      value: 1,
      mode: 'set',
      stat: 'bullets',
      who: 'player',
    },
    doc: {
      does: 'Sets or adjusts a player stat.',
      notes: 'Inferred from the exported settings.',
    },
  },
  'pl.health': {
    title: 'SET HEALTH',
    label: 'HEALTH',
    layout: 'mode value*',
    c: {
      value: 100,
      mode: 'set',
    },
    doc: {
      does: "Sets PLAYER's health or adds to it.",
      use: 'Healing pads, damage zones.',
      settings: 'MODE - SET or ADD; VALUE - -1000000 to 1000000, default 100.',
      example: 'EVERY 1s (while in zone) -> SET HEALTH ADD -10',
    },
  },
  'pl.say': {
    title: 'SHOW MESSAGE',
    label: 'SAY',
    layout: 'text* AS style TO who',
    c: {
      text: 'NICE',
      style: 0,
      who: 'player',
    },
    doc: {
      settings:
        'TEXT - default "NICE" (variables in {}); AS - "how the message looks on screen" (options not captured); TO - PLAYER or EVERYONE (default PLAYER).',
      example: 'ON CHECKPOINT 2 -> SHOW MESSAGE "Nice! {coins} coins so far"',
    },
  },
  'pl.time': {
    title: 'ADD RUN TIME',
    label: 'ADD',
    layout: 'value* SECONDS_TO_RUN_TIME',
    c: {
      value: 120,
    },
    doc: {
      does: "Adds seconds to PLAYER's run time (or takes some away with a negative number).",
      use: 'Time penalties and bonuses in time trials.',
      settings: 'SECONDS - -3600 to 3600 (default blurry).',
      example: 'ON DUMMY DEFEATED ANY -> ADD RUN TIME -5',
    },
  },
  'dt.send': {
    title: 'SEND MESSAGE',
    label: 'SEND',
    layout: 'name',
    c: {
      name: 'go',
    },
    doc: {
      does: 'Fires every ON MESSAGE with the same name. The PLAYER carries over.',
      use: 'One button controlling many blocks.',
      settings: 'NAME - default "go".',
      example: 'ON INTERACT Switch -> SEND MESSAGE "lights_off"',
    },
  },
  'dt.set': {
    title: 'SET VARIABLE',
    label: 'SET',
    layout: 'name TO value*',
    c: {
      name: 'score',
      value: 0,
    },
    doc: {
      does: 'Sets a variable to a value.',
      use: 'Resetting scores, storing results.',
      example: 'ON PLAY -> SET VARIABLE score 0',
    },
  },
  'dt.add': {
    title: 'ADD TO VARIABLE',
    label: 'ADD',
    layout: 'value* TO name',
    c: {
      name: 'score',
      value: 1,
    },
    doc: {
      does: 'Adds to a number variable. Use a negative number to subtract.',
      use: 'Counters, coins, timers.',
      example: 'ADD TO VARIABLE coins 1',
    },
  },
  'dt.flip': {
    title: 'FLIP VARIABLE',
    label: 'FLIP',
    layout: 'name',
    c: {
      name: 'ready',
    },
    doc: {
      does: 'Switches a yes/no variable to the other value.',
      use: 'Toggles, like a light switch.',
      example: 'FLIP VARIABLE lights_on',
    },
  },
  'dt.change': {
    title: 'CHANGE VARIABLE',
    label: 'CHANGE',
    layout: 'name op value*',
    c: {
      value: 2,
      op: '*',
      name: 'score',
    },
    doc: {
      does: 'Applies a maths operation to a number variable.',
      use: 'Doubling, halving, wrapping values.',
      settings:
        'NAME - a variable; BY - operation: +, -, *, /, %, MIN, MAX, POW, JOIN (default *); VALUE - -1000000 to 1000000, default 2.',
      example: 'CHANGE VARIABLE multiplier BY * 2',
    },
  },
  'dt.text': {
    title: 'SET TEXT VARIABLE',
    label: 'SET',
    layout: 'name TO text*',
    c: {
      name: 'status',
      text: '{player}',
    },
    doc: {
      does: 'Sets a text variable.',
      use: 'Storing names, statuses, messages.',
      example: 'SET TEXT VARIABLE leader TO "{player}"',
    },
  },
  'dt.random': {
    title: 'RANDOM VARIABLE',
    label: 'RANDOM',
    layout: 'name FROM a* TO b*',
    c: {
      a: 1,
      name: 'score',
      b: 6,
    },
    doc: {
      use: 'Random rooms, dice, loot.',
      settings: 'variable; FROM and TO numbers (-1000000 to 1000000).',
      example: 'RANDOM VARIABLE room FROM 1 TO 4',
    },
  },
  'dt.reset': {
    title: 'RESET VARIABLE',
    label: 'RESET',
    layout: 'name',
    c: {
      name: 'score',
    },
    doc: {
      does: 'Puts a variable back to its start value.',
      use: 'Cleaning up between rounds.',
      example: 'ON ROUND WHEN END -> RESET VARIABLE score',
    },
  },
  'ui.show': {
    title: 'SHOW SCREEN',
    label: 'SHOW SCREEN',
    layout: 'screen FOR who',
    c: {
      screen: 0,
      who: 'player',
    },
    doc: {
      does: 'Shows one of your screens to PLAYER or everyone.',
      use: 'Menus, scoreboards, popups.',
      settings: 'SCREEN; FOR - PLAYER or EVERYONE (default PLAYER).',
      example: 'ON PLAY -> SHOW SCREEN Intro FOR PLAYER',
    },
  },
  'ui.hide': {
    title: 'HIDE SCREEN',
    label: 'HIDE SCREEN',
    layout: 'screen FOR who',
    c: {
      screen: 0,
      who: 'player',
    },
    doc: {
      does: 'Hides a screen.',
      use: 'Closing menus and popups.',
      example: 'ON BUTTON CLICK Close -> HIDE SCREEN Shop',
    },
  },
  'ui.text': {
    title: 'SET TEXT',
    label: 'SET TEXT',
    layout: 'target TO text* FOR who',
    c: {
      target: {
        s: 0,
        e: 0,
      },
      text: 'GO!',
      who: 'player',
    },
    doc: {
      does: 'Sets the text of a UI element.',
      settings: 'TEXT - an element; TO - text, default "GO!" (variables in {}); FOR - PLAYER or EVERYONE.',
      example: 'WHEN VARIABLE CHANGES coins -> SET TEXT CoinLabel TO "{coins}"',
    },
  },
  'ui.bar': {
    title: 'SET BAR',
    label: 'SET BAR',
    layout: 'target TO value* FOR who',
    c: {
      value: 50,
      target: {
        s: 0,
        e: 0,
      },
      who: 'player',
    },
    doc: {
      use: 'Health, progress, cooldown bars.',
      settings: 'BAR - an element; TO - number, default 50 (f-capable); FOR - PLAYER or EVERYONE.',
      example: 'SET BAR HealthBar TO HEALTH / MAX HEALTH',
    },
  },
  'ui.prop': {
    title: 'SET ELEMENT PROPERTY',
    label: 'SET',
    layout: 'prop OF target TO value* FOR who',
    c: {
      target: {
        s: 0,
        e: 0,
      },
      who: 'player',
      value: 0,
      prop: 'rot',
    },
    doc: {
      settings:
        'PROPERTY - X, Y, ROT, W, H, ALPHA (default ROT); ELEMENT; TO - number, default 0; FOR - PLAYER or EVERYONE.',
      example: 'SET ELEMENT PROPERTY ALPHA Flash TO 0.5',
    },
  },
  'ui.visible': {
    title: 'SHOW OR HIDE ELEMENT',
    label: 'ELEMENT',
    layout: 'target on* FOR who',
    c: {
      target: {
        s: 0,
        e: 0,
      },
      on: true,
      who: 'player',
    },
    doc: {
      use: 'Icons and parts of a screen that come and go.',
      settings: 'ELEMENT; SHOWN on/off.',
      example: 'IF keys >= 1 -> SHOW OR HIDE ELEMENT KeyIcon SHOWN',
    },
  },
  'ui.bind': {
    title: 'KEEP ELEMENT LINKED',
    label: 'KEEP',
    layout: 'prop OF target AT value*',
    c: {
      target: {
        s: 0,
        e: 0,
      },
      value: 0,
      prop: 'bar',
    },
    doc: {
      does: 'Keeps an element property linked to a value at all times. It needs no event.',
      use: 'Bars and labels that always match a value.',
      settings: 'PROPERTY - BAR, X, Y, ROT, W, H, ALPHA, SHOWN (default BAR).',
      example: 'KEEP ELEMENT LINKED BAR Stamina TO stamina / 100',
    },
  },
  'sn.play': {
    title: 'PLAY SOUND',
    label: 'PLAY SOUND',
    layout: 'sound FOR who VOLUME volume*',
    c: {
      volume: 100,
      sound: 'b:Misc/BLIP',
      who: 'player',
    },
    doc: {
      use: 'Feedback sounds, alarms.',
      settings: 'SOUND - from the sound picker; VOLUME - 0 to 200, default 100.',
      example: 'PLAY SOUND Pickup',
    },
  },
  'sn.at': {
    title: 'PLAY SOUND AT BLOCK',
    label: 'PLAY SOUND',
    layout: 'sound FROM target VOLUME volume* loop*',
    c: {
      target: {
        k: 'this',
      },
      loop: false,
      sound: 'b:Combat/EXPLOSION',
      volume: 100,
    },
    doc: {
      settings: 'SOUND; BLOCK; VOLUME - 0 to 200, default 100; LOOP on/off.',
      example: 'PLAY SOUND AT BLOCK Generator LOOP ON',
    },
  },
  'sn.stop': {
    title: 'STOP SOUND',
    label: 'STOP SOUND',
    layout: 'sound FOR who',
    c: {
      sound: 'b:Misc/BLIP',
      who: 'everyone',
    },
    doc: {
      does: 'Stops a sound that is playing.',
      use: 'Turn off alarms and loops.',
      settings: 'FOR - PLAYER or EVERYONE (default EVERYONE).',
      example: 'STOP SOUND Alarm',
    },
  },
  'sn.music': {
    title: 'PLAY MUSIC',
    label: 'PLAY MUSIC',
    layout: 'sound FOR who VOLUME volume*',
    c: {
      volume: 60,
      sound: '',
      who: 'everyone',
    },
    doc: {
      use: 'Background tracks, boss music.',
      settings: 'music track; VOLUME - 0 to 200, default 60; FOR.',
      example: 'PLAY MUSIC Battle Theme FOR EVERYONE',
    },
  },
  'sn.music_stop': {
    title: 'STOP MUSIC',
    label: 'STOP MUSIC',
    layout: 'FOR who',
    c: {
      who: 'everyone',
    },
    doc: {
      does: 'Stops the music.',
      use: 'Silence for tense moments or the end screen.',
      example: 'STOP MUSIC FOR PLAYER',
    },
  },
  'gm.system': {
    title: 'SET SYSTEM',
    label: 'SET',
    layout: 'system on* FOR who',
    c: {
      who: 'player',
      on: false,
      system: 'grapple',
    },
    doc: {
      does: 'Turns a movement/combat system on or off.',
      settings:
        'SYSTEM - GRAPPLE, DASH, SLIDE, JUMP, WALLRUN, LURCH, MELEE, GUN, PARRY, KNIFE, EMOTES, INSPECT, MENU, PLAYERLIST (default GRAPPLE); on/off; FOR - PLAYER, OTHER, EVERYONE (default PLAYER).',
      example: 'SET SYSTEM GUN OFF FOR EVERYONE',
    },
  },
  'gm.gravity': {
    title: 'SET GRAVITY',
    label: 'GRAVITY',
    layout: 'value* FOR who',
    c: {
      value: 100,
      who: 'player',
    },
    doc: {
      does: 'Changes gravity as a percent of normal.',
      use: 'Moon zones, heavy areas.',
      settings:
        'PERCENT - 25 to 300, default 100 (f-capable); FOR - PLAYER, OTHER, EVERYONE (default PLAYER).',
      example: 'ON TOUCH MoonZone -> SET GRAVITY 40% FOR PLAYER',
    },
  },
  'gm.weapon': {
    title: 'SET WEAPON',
    label: 'SET',
    layout: 'slot TO gun melee FOR who',
    c: {
      who: 'player',
      gun: 'Castigate',
      melee: 'Redliner',
      slot: 'gun',
    },
    doc: {
      does: "Swaps a player's gun or melee, without needing roles. DEFAULT gives back whatever the map or their role would normally give them.",
      use: 'Weapon pickups, gun game, giving the last player alive a better gun.',
      settings:
        'SLOT - GUN or MELEE (default GUN); GUN - DEFAULT, CASTIGATE, REVOLT, PHOENIX, SIEGE, MONARCH, FATEKEEPERS (default CASTIGATE; only when SLOT is GUN); MELEE - DEFAULT, REDLINER, LIBERATOR, FISTS (default REDLINER; only when SLOT is MELEE); FOR - PLAYER, OTHER, EVERYONE (default PLAYER).',
      example: 'ON TOUCH GunPad -> SET WEAPON GUN TO REVOLT FOR PLAYER',
    },
  },
  'gm.reset': {
    title: 'RESET RULES',
    label: 'RESET RULES',
    layout: 'FOR who',
    c: {
      who: 'player',
    },
    doc: {
      does: "Puts a player's game rules back to the map defaults: systems, gravity and so on.",
      use: 'Leaving a special zone.',
      example: 'ON LEAVE MoonZone -> RESET RULES FOR PLAYER',
    },
  },
  'gm.team': {
    title: 'SET TEAM',
    label: 'SET TEAM',
    layout: 'team FOR who',
    c: {
      team: 1,
      who: 'player',
    },
    doc: {
      does: 'Puts a player on a team.',
      use: 'Team pick pads, balancing teams.',
      settings: 'TEAM - from the GAME editor; FOR - PLAYER or OTHER.',
      example: 'ON TOUCH RedPad -> SET TEAM Red',
    },
  },
  'gm.role': {
    title: 'SET ROLE',
    label: 'SET ROLE',
    layout: 'role FOR who',
    c: {
      who: 'player',
      role: 1,
    },
    doc: {
      does: 'Gives a player a role.',
      use: 'Hunters and runners, special classes.',
      settings: 'ROLE - from the GAME editor; FOR - PLAYER or OTHER.',
      example: 'SET ROLE Hunter -> MARK PLAYER red ON',
    },
  },
  'gm.start': {
    title: 'START ROUND',
    label: 'START ROUND',
    layout: '',
    c: [],
    doc: {
      does: 'Starts a round now instead of waiting.',
      use: 'Start buttons, admin controls.',
      example: 'ON INTERACT StartButton -> START ROUND',
    },
  },
  'gm.finish': {
    title: 'END ROUND',
    label: 'END ROUND',
    layout: 'winner team',
    c: {
      team: 1,
      winner: 'auto',
    },
    doc: {
      does: 'Ends the round and declares a winner. AUTO picks one from your round rules.',
      use: 'Custom win conditions.',
      settings:
        'WINNER - AUTO, PLAYER, OTHER, TEAM, NOBODY (default AUTO); TEAM - from the GAME editor (only when WINNER is TEAM).',
      example: 'ON FINISH -> END ROUND WINNER PLAYER',
    },
  },
  'gm.eliminate': {
    title: 'ELIMINATE PLAYER',
    label: 'ELIMINATE',
    layout: 'who',
    c: {
      who: 'player',
    },
    doc: {
      does: 'Knocks a player out of the round.',
      use: 'Elimination games, out-of-bounds.',
      settings: 'PLAYER or OTHER (default PLAYER).',
      example: 'ON TOUCH Void -> ELIMINATE PLAYER',
    },
  },
  'gm.revive': {
    title: 'BRING BACK PLAYER',
    label: 'BRING BACK',
    layout: 'who',
    c: {
      who: 'player',
    },
    doc: {
      does: 'Brings an eliminated player back into the round.',
      use: 'Revive stations, second chances.',
      example: 'ON INTERACT Altar -> BRING BACK PLAYER OTHER',
    },
  },
  'gm.lives': {
    title: 'SET LIVES',
    label: 'LIVES',
    layout: 'mode value* FOR who',
    c: {
      value: 3,
      mode: 'set',
      who: 'player',
    },
    doc: {
      use: 'Extra-life pickups, hardcore modes.',
      settings:
        'MODE - SET or ADD (default SET); VALUE - -99 to 99, default 3; FOR - PLAYER, OTHER, EVERYONE (default PLAYER).',
      example: 'ON TOUCH Heart -> SET LIVES ADD 1',
    },
  },
  'gm.marker': {
    title: 'MARK PLAYER',
    label: 'MARK',
    layout: 'who color on*',
    c: {
      color: 'ff3b30',
      on: true,
      who: 'player',
    },
    doc: {
      use: 'Showing who is "it", objectives, VIPs.',
      settings: 'COLOR - default #FF3B30; ON/OFF.',
      example: 'SET ROLE Hunter -> MARK PLAYER red ON',
    },
  },
  'gm.freeze': {
    title: 'FREEZE PLAYER',
    label: 'FREEZE',
    layout: 'who on*',
    c: {
      on: true,
      who: 'player',
    },
    doc: {
      use: 'Countdowns before a race, cutscenes.',
      settings: 'FROZEN - on/off, default ON (f-capable); WHO - PLAYER, OTHER, EVERYONE (default PLAYER).',
      example: 'ON ROUND WHEN START -> FREEZE PLAYER ON EVERYONE -> WAIT 3s -> FREEZE PLAYER OFF EVERYONE',
    },
  },
  'st.say': {
    title: 'DIALOGUE',
    label: 'DIALOGUE',
    layout: 'speaker* SAYS text*',
    c: {
      text: 'HELLO',
      speaker: 'GUIDE',
    },
    doc: {
      use: 'NPC conversations, story.',
      settings: 'SPEAKER - text, default "GUIDE"; SAYS - text, default "HELLO".',
      example: 'ON INTERACT OldMan -> DIALOGUE "Old Man" SAYS "The gate is cursed."',
    },
  },
  'st.ask': {
    title: 'ASK',
    label: 'ASK',
    layout: 'speaker* text* A a* B b* C c*',
    c: {
      a: 'YES',
      c: '-',
      speaker: 'GUIDE',
      text: 'READY?',
      b: 'NO',
    },
    doc: {
      does: 'Shows a question with up to three answer buttons and branches on the choice.',
      settings: 'SPEAKER, a question text, and answer texts A, B, C (text, f-capable).',
      example: 'ASK "Guard" "Pay 10 coins?" A: Yes B: No -> A: ADD TO VARIABLE coins -10',
    },
  },
  'st.input': {
    title: 'ASK TEXT',
    label: 'ASK TEXT',
    layout: 'speaker* text* SAVE_TO name CORRECT_IF answer*',
    c: {
      answer: '1234',
      text: 'ENTER THE CODE',
      name: 'score',
      speaker: 'GUIDE',
    },
    doc: {
      does: 'Asks the player to type an answer and stores it in a variable. Goes YES if it matches CORRECT IF.',
      use: 'Passwords, riddles, naming things.',
      settings:
        'SPEAKER - default "GUIDE"; ASKS - default "ENTER THE CODE"; SAVE TO - a variable from the VARIABLES panel; CORRECT IF - text, default "-" (as read) (f-capable).',
    },
  },
  'st.camera': {
    title: 'CAMERA',
    label: 'CAMERA FROM',
    layout: 'from AT at OVER seconds* FREEZE freeze* FOR who',
    c: {
      at: {
        k: 'this',
      },
      seconds: 1,
      from: {
        k: 'this',
      },
      who: 'player',
      freeze: true,
    },
    doc: {
      does: 'Moves the camera to look from one block at another. FREEZE stops the player moving meanwhile.',
      use: 'Cutscenes, showing a door that just opened.',
      settings:
        'FROM - block; LOOK AT - block; OVER - 0 to 30 seconds, default 1; FREEZE - on/off, default ON; FOR - PLAYER or EVERYONE (default PLAYER).',
      example: 'CAMERA FROM CamSpot LOOK AT Gate OVER 1s -> WAIT 3s -> CAMERA BACK',
    },
  },
  'st.camera_back': {
    title: 'CAMERA BACK',
    label: 'CAMERA BACK',
    layout: 'FOR who',
    c: {
      who: 'player',
    },
    doc: {
      does: 'Gives the camera back to the player.',
      use: 'Ending a cutscene.',
      settings: 'FOR.',
    },
  },
  'st.objective': {
    title: 'SET OBJECTIVE',
    label: 'OBJECTIVE',
    layout: 'text* FOR who',
    c: {
      who: 'player',
      text: 'FIND THE KEY',
    },
    doc: {
      does: 'Shows an objective line at the top of the screen. Empty text clears it.',
      use: 'Telling players what to do next.',
      settings: 'TEXT - default "FIND THE KEY"; FOR - PLAYER or EVERYONE.',
      example: 'SET OBJECTIVE "Find 3 keys ({keys}/3)"',
    },
  },
  'st.save': {
    title: 'SAVE PROGRESS',
    label: 'SAVE PROGRESS',
    layout: '',
    c: [],
    doc: {
      does: "Saves PLAYER's per-player variables so they come back next time they play this map.",
      use: 'Story progress, unlocks.',
      example: 'ON CHECKPOINT 5 -> SAVE PROGRESS',
    },
  },
  'st.clear': {
    title: 'CLEAR PROGRESS',
    label: 'CLEAR PROGRESS',
    layout: '',
    c: [],
    doc: {
      does: "Deletes PLAYER's saved progress and resets their per-player variables.",
      use: 'A "start over" button.',
      example: 'ON BUTTON CLICK Restart -> CLEAR PROGRESS',
    },
  },
  'sv.set': {
    title: 'SET SAVED VALUE',
    label: 'SET',
    layout: 'key TO value* FOR who',
    c: {
      value: 0,
      key: {
        s: 0,
        n: '',
      },
      who: 'player',
    },
    doc: {
      use: 'Permanent stats, unlock flags.',
      settings:
        'KEY - a key in a saved data store; VALUE - -1000000000 to 1000000000, default 0 (f-capable).',
      example: 'SET SAVED VALUE beaten TO 1',
    },
  },
  'sv.add': {
    title: 'ADD TO SAVED VALUE',
    label: 'ADD',
    layout: 'value* TO key FOR who',
    c: {
      value: 1,
      key: {
        s: 0,
        n: '',
      },
      who: 'player',
    },
    doc: {
      use: 'Lifetime coins, total wins.',
      settings: 'KEY; VALUE - default 1.',
      example: 'ADD TO SAVED VALUE wins 1',
    },
  },
  'sv.text': {
    title: 'SET SAVED TEXT',
    label: 'SET',
    layout: 'key TO text* FOR who',
    c: {
      text: '{player}',
      key: {
        s: 0,
        n: '',
      },
      who: 'player',
    },
    doc: {
      does: 'Sets text in a saved data store.',
      use: 'Saved names, last-visited level.',
      settings: 'KEY; TO - text, default "{player}"; FOR - PLAYER or OTHER.',
    },
  },
  'sv.reset': {
    title: 'RESET SAVED VALUE',
    label: 'RESET',
    layout: 'key FOR who',
    c: {
      key: {
        s: 0,
        n: '',
      },
      who: 'player',
    },
    doc: {
      does: 'Clears one saved value back to empty.',
      use: 'Resetting a stat.',
      example: 'RESET SAVED VALUE best_time',
    },
  },
  'sv.submit': {
    title: 'SUBMIT SCORE',
    label: 'SUBMIT',
    layout: 'value* TO board FOR who',
    c: {
      value: 0,
      who: 'player',
      board: 0,
    },
    doc: {
      use: 'Fastest times, high scores.',
      settings:
        'BOARD - a leaderboard set up in the GAME editor; SCORE - number, -1000000000 to 1000000000, default 0; FOR - PLAYER or OTHER (default PLAYER).',
      example: 'ON FINISH -> SUBMIT SCORE Fastest {@run_time}',
    },
  },
};
const BASE = {
  logic_vars: [
    {
      per: false,
      start: 0,
      kind: 'number',
      name: 'score',
    },
    {
      start: 0,
      kind: 'flag',
      name: 'ready',
      per: false,
    },
    {
      start: '',
      kind: 'text',
      name: 'status',
      per: false,
    },
  ],
  rows: [
    {
      t: 'part',
      id: 1,
      s: [96, 1, 96],
      p: [0, 400.5, 0],
      c: '333740',
    },
    {
      t: 'spawn',
      id: 2,
      p: [0, 401.5, 32],
      s: [5, 1, 5],
    },
  ],
  groups: [],
  v: 4,
  hud: {
    sounds: [],
    styles: [
      {
        outline: '',
        size: 30,
        bg: 'ffd500',
        color: '111418',
        place: 'top',
        font: 'RobotoCondensed',
        id: 1,
        outline_w: 2,
        enter: 'slide',
        stays: 3,
        name: 'BANNER',
        corner: 0,
        bold: true,
        bg_t: 0,
        sound: 'b:Misc/NOTIF',
        fill: 'band',
      },
      {
        outline: '',
        size: 18,
        bg: '111418',
        color: 'ffffff',
        place: 'bottom',
        font: 'RobotoCondensed',
        id: 2,
        outline_w: 2,
        enter: 'fade',
        stays: 2,
        name: 'TOAST',
        corner: 6,
        bold: true,
        bg_t: 0.15,
        sound: 'b:Misc/BLIP',
        fill: 'box',
      },
      {
        outline: '111418',
        size: 58,
        bg: '111418',
        color: 'ffd500',
        place: 'middle',
        font: 'LuckiestGuy',
        id: 3,
        outline_w: 3,
        enter: 'pop',
        stays: 2,
        name: 'BIG',
        corner: 0,
        bold: false,
        bg_t: 0,
        sound: 'b:Misc/LEVELUP',
        fill: 'none',
      },
    ],
    next: 32,
    images: [],
    game_hud: 'shown',
    screens: [
      {
        id: 16,
        els: [],
        name: 'HUD',
        start: true,
      },
    ],
    v: 2,
  },
  name: 'UNTITLED',
  game: {
    assign: 'auto',
    gravity: 100,
    lives: 0,
    gun_seq: 0,
    role_seq: 0,
    round: {
      on: false,
      respawn: true,
      min: 2,
      reset_vars: false,
      goal: {
        role: 1,
        teams: false,
        var: 'score',
        target: 10,
        kind: 'most',
      },
      banner: true,
      late: 'spectate',
      length: 120,
      lobby: 15,
      results: 8,
    },
    respawn: 'auto',
    sys: {
      gun: true,
      melee: true,
      jump: true,
      wallrun: true,
      slide: true,
      knife: true,
      chase: true,
      inspect: true,
      parry: true,
      menu: true,
      emotes: true,
      dash: true,
      grapple: true,
      playerlist: true,
      lurch: true,
    },
    team_seq: 0,
    guns: [],
    melee: 'any',
    respawn_time: 2,
    stores: [],
    hits: [],
    friendly: false,
    outlines: true,
    gun: 'any',
    save: false,
    health: 0,
    spawns: [],
    roles: [],
    teams: [],
    damage: 100,
    pvp: 'on',
  },
  logic: [
    {
      notes: [],
      wires: [],
      id: 32,
      owner: {
        k: 'world',
      },
      frames: [],
      nodes: [],
    },
  ],
  world: {
    tm: 14.6,
    fl: true,
    gr: true,
    den: 0.28,
    oamb: '696670',
    atc: 'c7c7c7',
    hz: 1,
    amb: '26262e',
    br: 2.4,
    fc: '1c1d21',
  },
};
const OBJECTS = {
  runwall: {
    p: [-20, 406, 97],
    id: 12,
    t: 'runwall',
    s: [24, 12, 2],
  },
  grapple: {
    p: [2, 402, 98],
    s: [4, 4, 4],
    id: 13,
    t: 'grapple',
  },
  pad: {
    p: [37, 401, 97],
    s: [10, 2, 10],
    ang: 45,
    t: 'pad',
    id: 15,
  },
  zipline: {
    p: [-60, 404, 92],
    s: [2, 2, 2],
    e: [-96, 404, 92],
    t: 'zipline',
    id: 16,
  },
  spawn: {
    p: [-61.5, 400.5, 74.5],
    s: [5, 1, 5],
    id: 17,
    t: 'spawn',
  },
  light: {
    p: [-91.5, 400.5, 72.5],
    s: [1, 1, 1],
    id: 18,
    t: 'light',
  },
  boost: {
    p: [-76, 400.25, 56],
    s: [8, 0.4, 24],
    id: 19,
    t: 'boost',
  },
  bounce: {
    p: [-47, 400.3, 45],
    s: [10, 0.6, 10],
    id: 20,
    t: 'bounce',
  },
  start: {
    p: [-24, 406, 44.5],
    s: [16, 12, 1],
    id: 21,
    t: 'start',
  },
  checkpoint: {
    p: [12, 406, 48.5],
    s: [16, 12, 1],
    id: 22,
    t: 'checkpoint',
  },
  finish: {
    p: [32, 406, 56.5],
    s: [16, 12, 1],
    id: 23,
    t: 'finish',
  },
  trigger: {
    p: [-118, 406, 26],
    s: [12, 12, 12],
    id: 24,
    t: 'trigger',
  },
  text: {
    p: [-122, 401.5, 60.13],
    s: [12, 3, 0.2],
    id: 25,
    t: 'text',
  },
  mesh: {
    s: [6, 6, 6],
    id: 26,
    t: 'mesh',
    p: [-129, 403, 79],
  },
  npc: {
    p: [-110, 402.63, 84.75],
    s: [4, 5.2, 1.4],
    id: 27,
    t: 'npc',
  },
  drone: {
    p: [-101.5, 401.5, 78.5],
    s: [5, 3, 5],
    id: 28,
    t: 'drone',
  },
  note: {
    s: [2, 2, 2],
    id: 29,
    t: 'note',
    p: [-79, 401, 89],
  },
  decal: {
    p: [-54.44, 400.05, 101.75],
    s: [6, 6, 0.05],
    r: [90, -16.97, 0],
    id: 30,
    t: 'decal',
  },
  vfx: {
    vk: 'beam',
    s: [1, 1, 16],
    id: 34,
    t: 'vfx',
    p: [-11.5, 400.5, 108],
  },
  prop: {
    p: [18, 404.5, 146],
    pid: 'pillar',
    id: 54,
    t: 'prop',
    s: [4.09, 9, 4.09],
  },
  part: {
    p: [-40, 400.5, 76],
    id: 6,
    t: 'part',
    s: [16, 1, 16],
  },
};
const ELEMENTS = [
  {
    outline: '',
    color: 'ffffff',
    stroke: '',
    shadow_x: 0,
    pad: 8,
    h: 40,
    corner: 10,
    grad: '',
    bg: '1b1f24',
    size: 24,
    p: 0,
    ay: 0.5,
    text: 'NEW TEXT',
    w: 200,
    outline_w: 1.5,
    y: 0.3,
    x: 0.5,
    grad_rot: 90,
    stroke_t: 0,
    shadow: '',
    shadow_t: 0.6,
    bold: true,
    bg_t: 1,
    auto: true,
    id: 32,
    ax: 0.5,
    stroke_w: 2,
    rot: 0,
    font: 'RobotoCondensed',
    text_t: 0,
    wrap: false,
    shown: true,
    align: 'center',
    shadow_y: 4,
    t: 'text',
    name: 'label',
  },
  {
    shadow: '',
    shown: true,
    stroke: '',
    shadow_t: 0.6,
    h: 200,
    corner: 10,
    grad: '',
    bg_t: 0.15,
    bg: '1b1f24',
    p: 0,
    ax: 0.5,
    stroke_t: 0,
    id: 80,
    t: 'panel',
    w: 300,
    shadow_y: 4,
    y: 0.38,
    x: 0.5,
    name: 'panel',
    shadow_x: 0,
    grad_rot: 90,
    stroke_w: 2,
    rot: 0,
    ay: 0.5,
  },
  {
    shadow: '',
    ax: 0.5,
    shown: true,
    stroke: '',
    shadow_t: 0.6,
    stroke_t: 0,
    shadow_y: 4,
    h: 20,
    corner: 6,
    grad: '',
    shadow_x: 0,
    bg_t: 0.4,
    bg: '111418',
    fill: 'ffd500',
    ay: 0.5,
    p: 0,
    grad_rot: 90,
    dir: 'right',
    id: 96,
    t: 'bar',
    w: 240,
    v: '',
    y: 0.46,
    x: 0.5,
    name: 'bar',
    fill_t: 0,
    rot: 0,
    stroke_w: 2,
    max: 100,
    inset: 3,
  },
  {
    outline: '',
    color: '111418',
    stroke: '',
    shadow_x: 0,
    pad: 8,
    h: 48,
    corner: 8,
    grad: '',
    sound: 'b:Misc/BLIP',
    size: 18,
    p: 0,
    ay: 0.5,
    text: 'BUTTON',
    w: 160,
    outline_w: 1.5,
    y: 0.54,
    x: 0.5,
    grad_rot: 90,
    stroke_t: 0,
    shadow: '',
    shadow_t: 0.6,
    bold: true,
    bg_t: 0,
    stroke_w: 2,
    id: 112,
    ax: 0.5,
    rot: 0,
    font: 'RobotoCondensed',
    text_t: 0,
    wrap: false,
    shown: true,
    align: 'center',
    bg: 'ffd500',
    shadow_y: 4,
    t: 'button',
    name: 'button',
  },
  {
    shadow: '',
    tint: 'ffffff',
    shown: true,
    stroke: '',
    shadow_t: 0.6,
    h: 96,
    corner: 0,
    grad: '',
    ax: 0.5,
    bg_t: 1,
    bg: 'ffffff',
    stroke_t: 0,
    shadow_y: 4,
    p: 0,
    shadow_x: 0,
    ay: 0.5,
    id: 128,
    t: 'image',
    w: 96,
    grad_rot: 90,
    y: 0.62,
    fit: 'fit',
    name: 'image',
    x: 0.5,
    rot: 0,
    stroke_w: 2,
    img: '',
    img_t: 0,
  },
  {
    p: 0,
    ay: 1,
    t: 'game',
    w: 424,
    shown: true,
    y: 0.96,
    x: 0.5,
    name: 'health',
    rot: 0,
    h: 16,
    piece: 'health',
    ax: 0.5,
    id: 144,
  },
  {
    p: 0,
    ay: 0.5,
    t: 'game',
    w: 276,
    shown: true,
    y: 0.915,
    x: 0.5,
    name: 'speed',
    rot: 0,
    h: 14,
    piece: 'speed',
    ax: 0.5,
    id: 160,
  },
  {
    p: 0,
    ay: 1,
    t: 'game',
    w: 424,
    shown: true,
    y: 0.775,
    x: 0.5,
    name: 'cues',
    rot: 0,
    h: 81,
    piece: 'cues',
    ax: 0.5,
    id: 176,
  },
  {
    p: 0,
    ay: 0.5,
    t: 'game',
    w: 48,
    shown: true,
    y: 0.85,
    x: 0.5,
    name: 'killstreak',
    rot: 0,
    h: 48,
    piece: 'killstreak',
    ax: 0.5,
    id: 192,
  },
  {
    p: 0,
    ay: 0,
    t: 'game',
    w: 82,
    shown: true,
    y: 0.706,
    x: 0,
    name: 'gun',
    rot: 0,
    h: 159,
    piece: 'gun',
    ax: 0,
    id: 208,
  },
  {
    p: 0,
    ay: 1,
    t: 'game',
    w: 168,
    shown: true,
    y: 0.9410000000000001,
    x: 0.25,
    name: 'augment',
    rot: 0,
    h: 57,
    piece: 'augment',
    ax: 1,
    id: 224,
  },
  {
    p: 0,
    ay: 1,
    t: 'game',
    w: 168,
    shown: true,
    y: 1,
    x: 0.25,
    name: 'stamina',
    rot: 0,
    h: 32,
    piece: 'stamina',
    ax: 1,
    id: 240,
  },
];
