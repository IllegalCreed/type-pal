import assert from 'node:assert/strict'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { caveBeats, clocks } from './suzhou-cave-party.mjs'
import { caveStage, witness } from './suzhou-cave-stage.mjs'
import { destination } from './suzhou-city-paths.mjs'
import { gateDen } from './suzhou-gate-den.mjs'
import { gateChanges, gateExit } from './suzhou-gate-exit.mjs'
import { GATE_STEP } from './suzhou-gate-route.mjs'
import { cycle, settle } from './suzhou-party-clock.mjs'
import { script } from './suzhou-tournament-stage.mjs'
import { compact, escort, leader, pixel, sceneActors, windows } from './suzhou-world-draws.mjs'
import { checkPartyPair } from './suzhou-xiaohui-party.mjs'

const visits = [
  ['s047', 'night'],
  ['s048', 'day'],
]
const cameras = (rooms) => rooms.map((room) => compact(room, (v) => v.row.world.camera))
const idle = (row) => [leader(row).frame, row.cast.find((a) => a.id === escort).frame]

function stage(config, trace, rows, changes) {
  const { game, scenes, fresh } = config
  const replay = trace === fresh
  const expected = replay ? visits.slice(1) : visits
  windows(rows, expected)
  const groups = new Map()
  let last
  for (const row of rows) {
    const fx = row.effects,
      key = `gate lighting at ${row.id}`
    assert(
      !fx.battle && !fx.victoryReturn && !row.cinematic && !fx.dither && !fx.shake && !fx.wave,
      key,
    )
    if (replay)
      assert(
        row.lit &&
          !row.black &&
          !row.fading &&
          !row.backdropBlack &&
          !row.slots.length &&
          !row.marks.length,
        key,
      )
    if (fx.held) {
      assert(!replay && row.world.scene === 's047' && !row.painted, key)
      assert.deepEqual(row.cast, last.cast, `held gate cast at ${row.id}`)
    } else assert(row.painted && row.world, key)
    last = row
    if (!row.black) {
      const dark = row.world.scene === 's047'
      if (game) assert.deepEqual([fx.paletteNumber, fx.nightPalette], [0, dark], key)
      else assert.deepEqual(fx.tint, dark ? [117, 229, 255] : [255, 255, 255], key)
    }
    // The second blackout keeps painting the departing actors in the
    // world pass. Include those submissions up to the actual state change.
    if (fx.held) continue
    const { scene } = row.world
    if (!groups.has(scene)) groups.set(scene, [])
    groups.get(scene).push(row)
  }
  assert.deepEqual(
    [...groups.keys()],
    expected.map((v) => v[0]),
    'gate world visits',
  )
  const active = (id, _row, pass) => {
    if (changes.has(id)) return !replay && pass.order < changes.get(id).order
    if (id === 'e760') return false
  }
  return caveStage(config, trace, [...groups.values()], sceneActors(scenes), active)
}

// L_9407 and L_10709 seed the companion slot from the leftward approach.
// L_10710 then turns the leader alone. A single restored step keeps the
// inherited slot and its original facing until the next trail update.
function forestParty(config, forest, again) {
  const { game, commands, fresh } = config
  const op = script(commands)
  assert.equal(commands[9406].sceneId, 49)
  const pos = destination(op(9407, 0x46))
  assert.deepEqual(destination(op(10709, 0x46)), pos)
  const [dir] = op(10710, 0x15)
  assert.deepEqual([pos, dir], [[464, 1672], 0])
  op(10711, 0x53)
  const rear = [[pos[0] + 16, pos[1] + 8], 1]
  const stance = forest.map((v) => checkPartyPair(v.row, true, pos, dir, rear, 0))
  if (!fresh) return { stance: stance[0] }
  const clock = clocks(fresh, game, caveBeats(fresh, game, []))
  const actions = clock.actions(again[0].pass)
  const moves = actions.filter((a) => a.move)
  assert.equal(moves.length, 1, 'forest readback step count')
  const [step] = fixedRoutePlan('game', GATE_STEP).steps
  let at = pos,
    foot = 0,
    j = 0
  const motion = []
  for (const { row, pass } of again) {
    while (actions[j]?.order <= pass.order) {
      const { move } = actions[j++]
      if (!move) {
        clock.phase = settle(clock.phase)
        foot = 0
        continue
      }
      assert.deepEqual(
        [
          move.tick,
          pixel(move.before.position, game),
          pixel(move.state.position, game),
          move.state.facing,
        ],
        [pass.tick, pos, step.to, 'down'],
        'forest readback landing',
      )
      clock.phase = (clock.phase + 1) % 4
      foot = cycle[clock.phase]
      clock.gait.push(foot)
      at = step.to
    }
    motion.push(checkPartyPair(row, true, at, dir, rear, foot))
  }
  assert(clock.gait.length === 1 && clock.gait[0] && foot === 0, 'unsettled readback stride')
  return { stance: stance[0], restored: compact(motion, (p) => p), foot: clock.gait[0] }
}

export function auditGateDraws(ctx, source) {
  const { r: report, rows, reloaded, story, fresh } = ctx
  const { start, end, freshStart, freshStep } = report.markers
  const config = { ...source, report, story, fresh, game: report.engine === 'game' }
  assert(!story.overflow && !fresh?.overflow, 'incomplete gate trace')
  assert(
    rows.every((r, i) => r.id === start.frameId + i) && rows.at(-1).id === end.frameId,
    'missing gate frame',
  )
  if (fresh)
    assert(
      reloaded.every((r, i) => r.id === i) && reloaded[freshStep.frameId],
      'missing gate readback',
    )
  const changes = gateChanges(config)
  const { rooms, visible, overlays } = stage(config, story, rows, changes)
  const { rooms: restored, ...replay } = fresh
    ? stage(config, fresh, reloaded, changes)
    : { rooms: [[]] }
  const [estate, forest] = rooms
  const den = gateDen(config, estate)
  const party = forestParty(config, forest, restored[0])
  const exit = gateExit(config, forest, restored[0], changes)
  assert.deepEqual(
    [
      rows[0],
      rows.at(-1),
      ...(fresh ? [reloaded[freshStart.frameId], reloaded[freshStep.frameId]] : []),
    ].map(idle),
    [
      [9, 9],
      [0, 3],
      ...(fresh
        ? [
            [0, 3],
            [0, 3],
          ]
        : []),
    ],
    'gate standing poses',
  )
  if (fresh) witness(reloaded[freshStart.frameId], freshStart, 'gate readback start')
  if (fresh) witness(reloaded[freshStep.frameId], freshStep, 'gate readback end')
  return {
    shared: {
      gate: {
        motion: den.motion,
        stance: party.stance,
        door: den.gate.poses.map((p) => p.value),
        exit: exit.shared,
        cameras: cameras(rooms),
      },
      ...(fresh && { gateReadback: { motion: party.restored, cameras: cameras(restored) } }),
    },
    witnesses: [
      witness(rows[0], start, 'fox-defeated-control'),
      ...den.witnesses,
      ...exit.witnesses,
      witness(rows.at(-1), end, 'forest-farewell-control'),
    ],
    visible,
    overlays,
    gate: den.gate,
    greetings: den.greetings,
    gait: den.gait,
    exit: exit.draws,
    ...(fresh && { restored: { ...replay, foot: party.foot } }),
  }
}
