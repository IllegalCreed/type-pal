import assert from 'node:assert/strict'
import { savedBridges } from './baihe-pool-bridges.mjs'
import { RED_KING_END } from './baihe-red-king-route.mjs'
import { compact, foot } from './story-world-frames.mjs'
import { stock } from './suzhou-battle-contract.mjs'

const states = [
  [61, 1179, 1188],
  [63, 1206, 1217],
  [64, 1221, 1227],
  [60, 1147, 1166],
  [65, 1303, 1321],
  [53, 915, 922],
  [52, 888, 897],
  [50, 845, 859],
  [49, 832, 839],
]
const members = [
  [50, 845, 11047],
  [50, 846, 11050],
  [50, 844, 11053],
  [49, 813, 11061],
  [49, 811, 11079],
  [51, 878, 11101],
  [51, 882, 11097],
  [51, 883, 11087],
]
const residence = [
  [905, 0],
  [906, 2],
  [908, 0],
]
const target = (s, n) => ({ scene: `s0${s}`, entity: `e${n}` })
const world = (id) => target(59, id)
export const KING_SCENES = [59, 49, 50, 51, 52, 53, 60, 61, 63, 64, 65].map((n) => `s0${n}`)

// Game faces a searched villager and suspends its idle script during a reply.
// The wandering resident needs that protection on both visits.
function checkGreeting(stages, n, t, commands, ip) {
  const turn = [811, 882, 883].includes(n)
    ? [
        { kind: 'faceEntityToParty', target: t },
        { kind: 'setEntityFrame', target: t, frame: 0 },
        { kind: 'wait', ms: 100 },
      ]
    : []
  const after = []
  const lines = [ip]
  if (n === 811) {
    assert.deepEqual(
      stages.map((s) => [s.id, s.next]),
      [
        ['initial', 'village-at-peace'],
        ['village-at-peace', undefined],
      ],
    )
    turn.unshift({ kind: 'takeEntity', target: t })
    after.push({ kind: 'clearDialog' }, { kind: 'releaseEntity', target: t })
    lines.push(11083)
  }
  for (const [i, pos] of lines.entries()) {
    const greeting = stages[i].body
    assert.deepEqual(greeting.slice(0, turn.length), turn, `response before L${pos}`)
    const line = greeting[turn.length]
    assert.equal(line.kind, 'dialog')
    const talk = line.cue
    assert.deepEqual(
      [talk.identity.speaker, talk.rows[0].text],
      [`spk.${commands[pos].text.slice(0, -1)}`, `dlg.${commands[pos + 1].messageIndex}`],
    )
    if (turn.length) assert.deepEqual(greeting.slice(turn.length + 1), after)
    if (n === 811) assert.equal(talk.rows[1].text, `dlg.${commands[pos + 2].messageIndex}`)
  }
}

// The disk uses a one-based inclusive global range. Its inverted range
// [1051,0] writes no states. In particular, it does not empty the pool.
export function kingPlan({ commands, definitions, scenes }) {
  const raw = scenes.s059.eventObjects
  const find = (n) => raw.find((a) => a.id === n)
  const a = find(1048),
    b = find(1049)
  assert.deepEqual(
    [a.triggerLabel, a.triggerMode, a.x, a.y, a.sState, b.autoLabel, b.x, b.y, b.sState],
    ['L_12356', 8, 752, 104, 1, 'L_12463', 752, 104, 0],
  )
  const unit = definitions.s059.entities.find((q) => q.id === 'e1048')
  const body = unit.behaviors.trigger.default.flow.stages[0].body
  const op = (i, code, ...args) =>
    assert.deepEqual(
      [commands[i].opcode, ...commands[i].operands],
      [code, ...args, ...Array(3 - args.length).fill(0)],
      `L${i}`,
    )
  op(12356, 64, 65535)
  op(12357, 67, 26)
  op(12358, 73, 1050, 1)
  op(12359, 9, 22)
  const rise = body[3].tracks
  assert.deepEqual(
    [rise.length, rise[0].target, body[4]],
    [1, world(1049), { kind: 'wait', ms: 300 }],
  )
  let atMs = 0
  const cues = []
  for (let n = 0; n < 5; n++) {
    const delay = n ? 3 : 2
    op(12463 + n * 2, 9, delay)
    op(12464 + n * 2, 20, n + 1)
    atMs += 100 * (delay + 1)
    cues.push({ atMs, body: [{ kind: 'setEntityFrame', frame: n + 1 }] })
  }
  assert.deepEqual(rise[0].cues, cues)
  assert.deepEqual(body.slice(0, 3), [
    { kind: 'setEntityTriggerActivation', target: world(1048), selection: { kind: 'disabled' } },
    { kind: 'playMusic', asset: 'music.pal.026' },
    { kind: 'setEntityState', target: world(1049), state: 1 },
  ])
  op(12382, 73, 65535)
  op(12383, 109, 60, 0, 11870)
  op(12389, 154, 1051)
  const legacy = { kind: 'use', value: 'legacy-001' }
  const writes = [
    { kind: 'setEntityState', target: world(1048), state: 0 },
    { kind: 'selectSceneHooks', scene: 's059', selection: { onTeleport: legacy } },
  ]
  for (const [i, [s, n, m]] of states.entries()) {
    op(12384 + i + Number(i >= 5), 154, n + 1, m + 1)
    const targets = Array.from({ length: m - n + 1 }, (_, j) => target(s, n + j))
    assert(targets.every((t) => definitions[t.scene].entities.some((e) => e.id === t.entity)))
    writes.push({ kind: 'setMultiEntityState', targets, state: 0 })
  }
  for (const [i, [n, state]] of residence.entries()) {
    op(12394 + i, 73, n + 1, state)
    writes.push({ kind: 'setEntityState', target: target(53, n), state })
  }
  for (const [i, [s, n, ip]] of members.entries()) {
    op(12397 + i, 37, n + 1, ip)
    const t = target(s, n)
    const next = definitions[t.scene].entities.find((q) => q.id === t.entity).behaviors.trigger[
      legacy.value
    ]
    checkGreeting(next.flow.stages, n, t, commands, ip)
    writes.push({ kind: 'selectEntityBehavior', target: t, channel: 'trigger', selection: legacy })
  }
  assert.deepEqual(body.slice(15, 37), writes)
  assert.deepEqual(
    [commands[12408].itemId, commands[12408].count, body[38]],
    [267, 0, { kind: 'giveItem', itemId: '267' }],
  )
  op(12411, 74, 53)
  op(12412, 69, 39)
  op(12413, 67, 30)
  op(12416, 73, 1050)
  op(12417, 53, 72)
  op(12418, 115, 5)
  op(12422, 21, 3)
  assert.deepEqual(body.slice(40, 46), [
    { kind: 'playMusic', asset: 'music.pal.030' },
    { kind: 'clearDialog' },
    { kind: 'wait', ms: 60 },
    { kind: 'setEntityState', target: world(1049), state: 0 },
    { kind: 'shakeScreen', level: 4, frames: 72 },
    { kind: 'ditherScreen', ms: 4320 },
  ])
  assert.deepEqual(body[47], { kind: 'setPartyFacing', facing: 'right' })
  return body
}

// Runtime leaves carry the resolved cue. Only unbound speakers and
// narration occur here. Keep portrait, side, all row options and timing.
function kingLeaf(source) {
  if (source.kind !== 'dialog') return { kind: 'leaf', command: source }
  const { identity, ...cue } = source.cue
  const { kind, ...speaker } = identity
  assert.equal(kind, speaker.portrait || speaker.speaker ? 'unbound' : 'narration')
  return { kind: 'leaf', command: { ...source, cue: { ...cue, ...speaker } } }
}

export function kingCommands(ctx, source) {
  const game = ctx.r.engine === 'game'
  const body = kingPlan(source)
  const raw = ctx.story.causes.filter(
    (c) =>
      c.phase === 'command' &&
      (game
        ? c.channel === 'trigger' && c.actor === 1048
        : c.occurrence?.timing === 'interactive' && c.occurrence?.self?.entity === 'e1048'),
  )
  const commands = game ? raw : raw.filter((c) => c.occurrence.path.length === 2)
  let poses
  if (game) {
    assert.deepEqual(
      compact(commands.map((c) => c.ip)),
      Array.from({ length: 107 }, (_, i) => 12356 + i),
    )
    for (const [i, c] of commands.entries()) {
      assert.deepEqual(c.command, source.commands[c.ip], `altered L${c.ip}`)
      if (c.ip === commands[i - 1]?.ip) assert.equal(source.commands[c.ip - 1].op, 'showDialog')
    }
    const expected = []
    for (let i = 0; i < 5; i++)
      expected.push(...Array(i ? 3 : 2).fill(12463 + 2 * i), 12464 + 2 * i)
    expected.push(12473, 12473, 12473)
    const auto = ctx.story.causes.filter((c) => c.actor === 1049 && c.phase === 'auto-step')
    assert.deepEqual(
      auto.map((c) => c.occurrence.ip),
      expected,
    )
    for (const [i, c] of auto.entries()) {
      assert.deepEqual(c.occurrence.command, source.commands[expected[i]])
      assert.equal(c.tick, auto[0].tick + i)
    }
    poses = auto.filter((c) => c.occurrence.command.opcode === 20)
    assert.deepEqual(
      poses.map((c) => c.after.frame),
      [1, 2, 3, 4, 5],
    )
  } else {
    assert.equal(commands.length, body.length)
    for (const [i, { occurrence: q }] of commands.entries()) {
      assert.deepEqual(q.path, ['initial', i])
      const expected = body[i]
      if (i === 3) assert.equal(q.command.kind, 'sceneTimeline')
      else if (i === 37) {
        const { kind, onLose, ...request } = expected
        assert.deepEqual([q.command.kind, q.command.request], [kind, request])
        assert.deepEqual(q.command.onLose, onLose.map(kingLeaf))
      } else assert.deepEqual(q.command, kingLeaf(expected), `king leaf ${i}`)
    }
    const timeline = commands[3]
    const track = body[3].tracks[0]
    const calls = ctx.story.causes.filter(
      (c) => c.phase === 'command' && c.runId === timeline.runId && c.occurrence.path.length > 2,
    )
    assert.equal(calls.length, track.cues.length)
    poses = track.cues.map((q, i) => {
      const c = calls[i],
        actual = c.occurrence
      const target = { ...q.body[0], target: track.target }
      const wake = ctx.story.causes.find(
        (s) =>
          s.phase === 'clock' && s.order > timeline.order && s.now >= timeline.clock.now + q.atMs,
      )
      assert.deepEqual(
        [actual.path, actual.command.command, c.clock],
        [['initial', 3, 'tracks', track.id, 'cues', i, 'body', 0], target, wake.clock],
      )
      return c
    })
  }
  const at = (ip, n) => (game ? commands.findLast((c) => c.ip === ip) : commands[n])
  return {
    poses,
    rise: at(12358, 2),
    retreat: at(12382, 15),
    gone: at(12416, 43),
    turn: at(12422, 47),
  }
}

export function checkKingState(ctx, source) {
  const { save, original } = ctx
  const start = JSON.parse(original),
    inv = stock(start)
  assert(!inv.some((e) => e.itemId === '267'))
  inv.push({ itemId: '267', count: 1 })
  assert.deepEqual(stock(save), stock({ world: { inventory: inv } }))
  savedBridges(source, start, true)
  savedBridges(source, save, true)
  const { gs, world: w } = save
  const state = (s, n) =>
    gs ? gs.allEventObjects[n].sState : w.script.entityState[`s0${s}`][`e${n}`]
  for (const [s, n, m] of states)
    for (let j = n; j <= m; j++) assert.equal(state(s, j), 0, `unresolved post-battle e${j}`)
  for (const [n, v] of residence) assert.equal(state(53, n), v)
  assert.deepEqual([state(59, 1048), state(59, 1049)], [0, 0])
  for (const [s, n, ip] of members) {
    if (gs)
      assert.deepEqual(
        [gs.allEventObjects[n].triggerLabel, gs.allEventObjects[n].triggerResume],
        [`L_${ip}`, undefined],
      )
    else
      assert.equal(
        w.script.behaviors.entities[`s0${s}`][`e${n}`].trigger.selection.value,
        'legacy-001',
      )
  }
  assert.deepEqual(source.definitions.s059.battleMusicStage, {
    entity: 'e1048',
    behavior: 'default',
    stage: 'initial',
    otherwise: 'music.pal.045',
  })
  const { position, facing } = RED_KING_END
  if (gs) {
    const [x, y] = foot(position)
    assert.deepEqual(
      [
        gs.wNumScene,
        gs.wNumMusic,
        gs.wNumBattleMusic,
        gs.wNumBattleField,
        gs.nightPalette,
        gs.partyMembers,
        gs.sceneLoading,
        gs.wLayer,
        gs.wScreenWave,
        gs.sWaveProgression,
        gs.shakeTime,
      ],
      [60, 30, 39, 53, false, [0, 1, 2], false, 48, 2, 0, 0],
    )
    assert.deepEqual(gs.party, { x, y, facing })
    assert.deepEqual(gs.camera, { x: x - 160, y: y - 112 })
    assert.deepEqual(
      [gs.sceneOnTeleportOverride[60], gs.sceneOnEnterIp[50], gs.allEventObjects[1048].triggerMode],
      [11870, 11110, 0],
    )
  } else {
    assert.deepEqual(save.position, {
      sceneId: 's059',
      pos: { col: 34, row: -18, height: 0 },
      facing,
    })
    const { behaviors, vars } = w.script
    assert.deepEqual(behaviors.entities.s059.e1048.trigger.cursor, {
      behavior: 'default',
      at: { kind: 'stage', stage: 'initial' },
    })
    assert.deepEqual(
      [w.audio.currentMusic, w.ambience, vars['sys:screenWave'], vars['sys:waveProgression']],
      ['music.pal.030', 'day', 2, 0],
    )
    assert.deepEqual(
      [
        behaviors.scenes.s059.onTeleport.selection.value,
        behaviors.scenes.s049.onEnter.selection.value,
        behaviors.entities.s059.e1048.triggerActivation.kind,
      ],
      ['legacy-001', 'c8-9d186873b205', 'disabled'],
    )
  }
  return { states, members, residence, obtained: [267, 1], teleport: 11870 }
}
