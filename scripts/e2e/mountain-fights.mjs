// Offline candidate. Pinned rows are independent of either browser recording.
// Roster, cash and EXP come from enemy-teams, enemy-objects and enemies.
import assert from 'node:assert/strict'

const hp = {
  406: 310,
  410: 650,
  426: 210,
  491: 650,
  516: 280,
  517: 280,
  518: 290,
  537: 400,
  538: 320,
}
const teams = {
  93: [[537, 537, 537], 30, 135],
  94: [[537, 537], 20, 90],
  97: [[410, 537, 410], 36, 101],
  99: [[537, 491], 62, 100],
  101: [[426, 537, 426], 30, 61],
  115: [[406], 9, 14],
  116: [[406, 406, 406], 27, 42],
  117: [[406, 426, 406], 28, 36],
  118: [[406, 537, 406], 28, 73],
  121: [[538], 10, 50],
  122: [[518, 537, 538], 20, 155],
  125: [[518, 518], 0, 120],
  126: [[538, 538], 20, 100],
  129: [[518, 537], 10, 105],
  130: [[518, 538], 10, 110],
  131: [[516], 18, 28],
  132: [[517], 20, 27],
  133: [[516, 516, 516], 54, 84],
  134: [[516, 516], 36, 56],
  135: [[517, 517, 517], 60, 81],
  136: [[517, 517], 40, 54],
  137: [[517, 516], 38, 55],
}
const encounters = {
  101: [
    1849,
    20,
    41,
    [1851, 1857],
    [126, 115, 133, 134, 137, 125, 136, 118, 135, 130, 94, 117, 126, 129, 94, 116, 130, 94, 125],
  ],
  102: [
    1890,
    9,
    41,
    [1892, 1896],
    [97, 136, 131, 134, 93, 121, 132, 118, 132, 101, 97, 135, 129, 93],
  ],
  104: [
    1929,
    37,
    37,
    [1932, 1941, 1948],
    [
      126, 133, 129, 134, 130, 137, 125, 122, 129, 137, 97, 126, 130, 94, 93, 126, 135, 93, 99, 133,
      129, 130, 137, 94, 122, 125,
    ],
  ],
}

// alreadyDefeated belongs to the preceding verified segment. Do not infer
// retirements from the current recording. Timers are checked at both ends.
export function mountainFights(n, alreadyDefeated = []) {
  assert(Object.hasOwn(encounters, n) && Number.isSafeInteger(n))
  const [first, field, fightTrack, triggerOwners, lineup] = encounters[n]
  assert.equal(new Set(alreadyDefeated).size, alreadyDefeated.length)
  for (const id of alreadyDefeated)
    assert(Number.isSafeInteger(id) && id >= first && id < first + lineup.length)
  return {
    mountain: true,
    field: { [n]: field },
    roles: ['li-xiaoyao', 'lin-yueru'],
    gameParty: [0, 2],
    fightTrack,
    triggerOwners: [...triggerOwners],
    alreadyDefeated: [...alreadyDefeated],
    encounters: lineup.map((team, index) => {
      const [ids, cash, exp] = teams[team]
      // L41651 is team 93. Each entry is one battle and a goto L41127.
      return [
        n,
        first + index,
        41651 + 2 * (team - 93),
        team,
        ids.map((id) => [id, hp[id]]),
        cash,
        exp,
      ]
    }),
  }
}

// Declaring the scene, event, and exact behavior matters here. These
// encounters are touch scripts, not autonomous hostile entities.
export function admitFixed(original, actor, scene, team) {
  const target = { scene, entity: actor.id }
  assert.equal(actor.hostile, undefined, `${actor.id} must use a fixed touch trigger`)
  const page = actor.pages.find((p) => p.id === actor.initialPage)
  assert.deepEqual(
    [
      original.triggerMode,
      original.autoLabel,
      actor.hostile,
      actor.collide,
      page.triggerActivation,
      page.trigger,
      page.auto,
    ],
    [5, 'L_35624', undefined, true, { on: 'touch', range: 1 }, 'default', 'default'],
  )
  const flow = (slot) => {
    const value = actor.behaviors[slot].default.flow
    assert.equal(value.initial, 'initial')
    assert.equal(value.stages.length, 1)
    return value.stages.find((x) => x.id === value.initial).body
  }
  const end = { kind: 'finishStep', next: { kind: 'stay' } }
  const [battle, ...victory] = flow('trigger')
  assert.deepEqual(
    [battle.kind, battle.enemyTeamId, battle.onFlee],
    ['startBattle', `team-${team}`, [{ kind: 'suspendEntity', target, ticks: 15 }, end]],
  )
  assert.deepEqual(
    battle.onLose.map((o) => o.kind),
    ['playMusic', 'fade', 'dialog', 'loadLastSave', 'finishStep'],
  )
  assert.deepEqual(battle.onLose.at(-1), end)
  assert.deepEqual(victory, [
    { kind: 'hideEntity', target, ticks: 800 },
    { kind: 'fade', dir: 'out', ms: 600 },
    { kind: 'fade', dir: 'in', ms: 600 },
  ])
}

export function admitFixedTiming(commands, actor, scene) {
  assert.deepEqual([commands[35624].opcode, commands[35625].resetTo], [135, 35624])
  const target = { scene, entity: actor.id }
  const { flow } = actor.behaviors.auto.default
  assert.equal(flow.stages.length, 1)
  assert.deepEqual(flow.stages.find((s) => s.id === flow.initial).body, [
    {
      kind: 'loop',
      mode: 'forever',
      body: [
        { kind: 'animEntity', target },
        { kind: 'wait', ms: 200 },
      ],
    },
  ])
}

// Nine source beats. OP9 waits four beats, then one reset. OP135 wraps
// frame 3 to 0. No holdOnRest for the first stationary beat.
export function frogPhase(commands, age) {
  assert(Number.isSafeInteger(age) && age >= 0)
  const slot = [0, 1, 2, 3, 4, 4, 4, 4, 5][age % 9]
  const op = commands[42409 + slot]
  if (slot === 5) assert.deepEqual(op, { op: 'end', reset: true, resetTo: 42409, idleFrames: 0 })
  else
    assert.deepEqual(
      [op.opcode, op.operands],
      slot === 4 ? [9, [4, 0, 0]] : slot === 3 ? [135, [0, 0, 0]] : [76, [10, 8, 0]],
    )
  return { slot, kind: slot < 3 ? 'move' : slot === 3 ? 'stand' : 'hold' }
}

export function frogOrigin(cursor) {
  const offset = (cursor?.ip ?? 42409) - 42409
  const idle = cursor?.idleFrameCount ?? 0
  assert(Number.isSafeInteger(offset) && offset >= 0 && offset <= 5)
  assert(Number.isSafeInteger(idle) && idle >= 0 && idle <= (offset === 4 ? 3 : 0))
  return offset === 5 ? 8 : offset + idle
}
