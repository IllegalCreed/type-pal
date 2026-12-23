import assert from 'node:assert/strict'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { caveEntities } from './suzhou-cave-entities.mjs'
import { caveHunters } from './suzhou-cave-hunt.mjs'
import {
  caveBeats,
  clocks as cavePartyClock,
  roomParty as caveRoomParty,
} from './suzhou-cave-party.mjs'
import { CAVE_ROUTE } from './suzhou-cave-route.mjs'
import { caveStage, exposure, witness } from './suzhou-cave-stage.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { script } from './suzhou-tournament-stage.mjs'
import { changeRows, compact, escort, leader, sceneActors, windows } from './suzhou-world-draws.mjs'

const scene = 's041'
const id = 'e671'
const target = { scene, entity: id }

// The three ordinary encounters in s041 ended during the cave crossing.
// The guardian, unlike those encounters, has a second trigger stage.
const active = (key) => !['e676', 'e678', 'e680'].includes(key)

// The contact step is held through the first paint after victory. On
// readback only the leader turns. The same foot lifts on both sprites.
function strides(views, gait, reverse) {
  assert.equal(gait.length, 1, 'guardian single step')
  const pose = ({ row }) => [leader(row).frame, row.cast.find((a) => a.id === escort).frame]
  const changes = changeRows(views, pose)
  const [step] = gait
  assert.deepEqual(
    changes.map(pose),
    [
      [3, 3],
      [step, 3 + (step % 3)],
      [reverse ? 9 : 3, 3],
    ],
    'guardian settled gait',
  )
  return changes.map((v) => ({ frame: v.row.id, tick: v.pass.tick, poses: pose(v) }))
}

function field(config, trace, rows, trail, turn) {
  const { game } = config
  for (const row of rows) {
    assert(
      row.lit && !row.black && !row.backdropBlack && !row.fading && !row.effects.victoryReturn,
      `guardian world at ${row.id}`,
    )
    exposure(row, game)
  }
  const sources = sceneActors(config.scenes)
  const parts = windows(rows, [[scene, 'night']])
  const { rooms, visible, overlays } = caveStage(config, trace, parts, sources, active)
  const { x, y, spriteNum, nSpriteFrames, direction, currentFrameNum } = sources.get(scene).get(id)
  assert.deepEqual(
    [x, y, spriteNum, nSpriteFrames, direction, currentFrameNum],
    [816, 776, 251, 0, 0, 0],
  )
  assert.deepEqual(visible, { e671: rows.length, e682: rows.length })
  const views = rooms[0]
  const poses = []
  for (const view of views) {
    const frame = view.pass.order > turn ? 1 : 0
    assert(checkPose(view, game, id, [x, y], 0, frame))
    poses.push(frame)
  }
  // Only e671 changes its absolute pose through the interactive script.
  // Keep every other entity on the same clocks as the preceding corridor.
  sources.get(scene).delete(id)
  const beats = caveBeats(trace, game, [])
  const context = { ...config, trace, fights: [], beats }
  const animated = caveEntities(context, rooms, sources, active)
  const pursuit = caveHunters(context, rooms, sources, active)
  assert(
    Object.values(pursuit.actors).every((path) => !path.length),
    'unexpected pursuit during guardian encounter',
  )
  const clock = cavePartyClock(trace, game, beats)
  const motion = caveRoomParty(context, clock, views, trail)
  return {
    views,
    motion,
    cast: {
      visible,
      overlays,
      animated,
      poses: compact(poses, (n) => n),
      stride: strides(views, clock.gait, trace === config.fresh),
      worldBeats: pursuit.clocks,
    },
  }
}

// L_9489 writes a single absolute pose. Game dispatches the opcode once
// while waiting for the last confirmation, then commits on the next pass.
// Reforge exposes two leaves. Its frameRendered still names the previous
// submission until the first world paint after the encounter.
function battlePose({ game, story, commands }, before, entry) {
  const op = script(commands)
  const [frame] = op(9489, 0x14)
  const [team] = op(9492, 7)
  const calls = story.causes.filter(
    (c) =>
      c.phase === 'command' &&
      (game
        ? c.channel === 'trigger' && c.actor === 671 && c.ip >= 9489 && c.ip <= 9492
        : c.occurrence?.self?.entity === id &&
          c.occurrence.timing === 'interactive' &&
          c.occurrence.path[0] === 'initial' &&
          c.occurrence.path[1] >= 8),
  )
  const start = calls.at(-1)
  assert(start && frame === 1 && team === 45, 'missing guardian battle trigger')
  if (game) {
    assert.deepEqual(
      calls.map((c) => c.ip),
      [9489, 9489, 9490, 9491, 9492],
      'guardian launch',
    )
    assert(calls[0].dialogue && calls[1].dialogue === null, 'guardian confirmation')
    for (const c of calls) assert.deepEqual(c.command, commands[c.ip], `L_${c.ip}`)
  } else {
    assert.deepEqual(
      calls.map((c) => c.occurrence.path),
      [
        ['initial', 8],
        ['initial', 9],
        ['initial', 10],
      ],
      'guardian launch',
    )
    assert.deepEqual(
      calls.slice(0, 2).map((c) => c.occurrence.command.command),
      [
        { kind: 'setEntityFacing', facing: 'down', target },
        { kind: 'setEntityFrame', frame, target },
      ],
    )
    const launch = start.occurrence.command
    assert.deepEqual([launch.kind, launch.request.enemyTeamId], ['startBattle', `team-${team}`])
  }
  const update = calls[1]
  const changes = story.events.filter(
    (e) => e.kind === 'actor' && e.id === id && e.order > update.order && e.order < start.order,
  )
  assert.equal(changes.length, 1, 'missing guardian pose commit')
  const [change] = changes
  const pose = (s) => [s.facing, game ? s.frame : s.frameDebug.override, s.visible]
  assert.deepEqual(
    [pose(change.before), pose(change.state)],
    [
      ['down', game ? 0 : null, true],
      ['down', frame, true],
    ],
    'guardian gesture',
  )
  assert(
    update.tick === start.tick &&
      change.tick === start.tick &&
      update.runId === start.runId &&
      before.atMs <= update.atMs &&
      start.atMs <= entry.atMs,
    'guardian command outside battle boundary',
  )
  return { change, start }
}

function handoff(ctx, config) {
  const { rows, recording } = ctx
  const { game, story } = config
  const entry = rows.findIndex((r) => r.effects.battle)
  const exit = rows.findIndex((r, i) => i > entry && !r.effects.battle)
  assert(entry > 0 && exit > entry, 'missing guardian battle')
  assert(!rows.slice(exit).some((r) => r.effects.battle), 'repeated guardian battle')
  const before = rows[entry - 1],
    back = rows[exit]
  const { change, start } = battlePose(config, before, rows[entry])
  const controls = story.events.filter(
    (e) => e.kind === 'control' && e.atMs >= rows[0].atMs && e.atMs <= rows.at(-1).atMs,
  )
  assert.deepEqual(
    controls.map((e) => [e.scene, e.state]),
    [
      [scene, false],
      [scene, true],
    ],
    'guardian control',
  )
  const [locked, returned] = controls
  const encounter = recording.events.filter((e) => ['prepared', 'battle-finished'].includes(e.kind))
  assert.deepEqual(
    encounter.map((e) => e.kind),
    ['prepared', 'battle-finished'],
    'guardian battle boundaries',
  )
  const [ready, won] = encounter
  assert.equal(won.result, game ? 'won' : 'victory', 'guardian victory')
  assert(
    locked.order < change.order &&
      start.atMs <= ready.atMs &&
      ready.atMs < won.atMs &&
      won.atMs <= returned.atMs,
    'guardian battle ownership',
  )
  assert(
    before.lit && before.slots.length && rows[exit - 1].atMs <= won.atMs && won.atMs <= back.atMs,
    'guardian battle field',
  )
  return { entry, exit, before, back, change, locked, returned }
}

export function auditGuardianDraws(ctx, source) {
  const { r: report, rows, reloaded, story, fresh } = ctx
  const { start, end, freshStart, freshStep } = report.markers
  const game = report.engine === 'game'
  const config = { ...source, game, report, story, fresh }
  assert(
    rows.every((row, i) => row.id === start.frameId + i) && rows.at(-1).id === end.frameId,
    'missing guardian frame',
  )
  if (fresh)
    assert(
      reloaded.every((row, i) => row.id === i) && reloaded[freshStep.frameId],
      'missing guardian readback',
    )
  const { entry, exit, before, back, change, locked, returned } = handoff(ctx, config)
  // L_9493 and the advancing end return directly to the world. There
  // is no enemy-hide or palette command on the winning branch.
  const prior = rows[exit - 1]
  assert(
    !prior.painted && !prior.world && !rows[entry].painted && !rows[entry].world,
    'guardian battle handoff',
  )
  const outside = [...rows.slice(0, entry), ...rows.slice(exit)]
  for (const row of [...rows.slice(exit), ...reloaded])
    assert(!row.slots.length && !row.marks.length, `guardian return ink at ${row.id}`)
  // Both saves retain the trail from the last approach. Turning back
  // changes Xiaoyao's heading while Yueru still follows the old track.
  const trail = fixedRoutePlan('game', CAVE_ROUTE.at(-1))
    .steps.slice(-4)
    .map(({ to: pos }) => ({ pos, dir: 1 }))
  const live = field(config, story, outside, trail, change.order)
  const restored = fresh && field(config, fresh, reloaded, trail, -1)
  assert.deepEqual(live.cast.poses, [0, 1])
  if (fresh) assert.deepEqual(restored.cast.poses, [1])
  assert.deepEqual(
    [start.position, end.position, ...(fresh ? [freshStart.position, freshStep.position] : [])],
    [
      [880, 808],
      [864, 800],
      ...(fresh
        ? [
            [864, 800],
            [880, 808],
          ]
        : []),
    ],
    'guardian route positions',
  )
  assert.deepEqual(
    [start.facing, end.facing, ...(fresh ? [freshStart.facing, freshStep.facing] : [])],
    ['left', 'left', ...(fresh ? ['left', 'right'] : [])],
    'guardian route headings',
  )
  const landing = live.views.find(({ row }) => leader(row).position[0] === 864)
  const first = live.views[entry]
  const last = live.views[entry - 1]
  assert(
    landing &&
      landing.pass.order < change.order &&
      locked.order < last.pass.order &&
      last.pass.order < change.order &&
      returned.order < first.pass.order,
    'guardian reveal order',
  )
  const [, step, settled] = live.cast.stride
  assert(
    step.frame === landing.row.id &&
      step.frame < before.id &&
      back.id < settled.frame &&
      settled.frame <= end.frameId,
    'guardian contact stride',
  )
  if (fresh) {
    const [, reverse, idle] = restored.cast.stride
    assert(
      freshStart.frameId < reverse.frame && idle.frame <= freshStep.frameId,
      'guardian readback stride',
    )
  }
  const signatures = ({ motion, cast, views }) => ({
    motion,
    poses: cast.poses,
    cameras: compact(views, ({ row }) => row.world.camera),
  })
  if (fresh) witness(reloaded[freshStart.frameId], freshStart, 'guardian readback start')
  if (fresh) witness(reloaded[freshStep.frameId], freshStep, 'guardian readback end')
  return {
    shared: {
      guardian: signatures(live),
      ...(fresh && { guardianReadback: signatures(restored) }),
    },
    witnesses: [
      witness(rows[0], start, 'serpent-approach-control'),
      { id: 'guardian-contact', frame: landing.row.id },
      { id: 'guardian-before-battle', frame: before.id },
      { id: 'guardian-return', frame: back.id },
      witness(rows.at(-1), end, 'guardian-defeated-control'),
    ],
    ...live.cast,
    restored: restored?.cast,
    battle: {
      lastField: before.id,
      entry: rows[entry].id,
      lastBattle: prior.id,
      firstLight: back.id,
      change: change.order,
      lock: locked.order,
      release: returned.order,
    },
  }
}
