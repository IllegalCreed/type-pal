import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { inspectJinyuanFarewell } from './suzhou-jinyuan-farewell.mjs'
import { inspectJinyuanStreet } from './suzhou-jinyuan-street.mjs'
import { cycle, settle } from './suzhou-party-clock.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'

import {
  activeWorldTicks,
  compact,
  directions,
  escort,
  inspectLayers,
  inspectPoses,
  inspectPresence,
  leader,
  member,
  pixel,
  renderPasses,
  sceneActors,
  windows,
} from './suzhou-world-draws.mjs'

const moving = new Set(['e408', 'e425', 'e509'])
const banquet = 4,
  overnight = 5,
  morning = 6
const acting = new Set([
  'e407',
  'e408',
  'e409',
  'e425',
  'e427',
  'e434',
  'e482',
  'e524',
  'e505',
  'e509',
])
function expectedInRoom(id, stage, departing) {
  if (id === 'e503') return true
  if (id === 'e505') return stage === banquet
  if (id === 'e506') return stage === banquet || stage === overnight
  if (id === 'e507') return stage >= overnight
  if (id === 'e509') return stage === morning && departing
}

const entry = [
  [[448, 1296], [432, 1304], 'up'],
  [[864, 1088], [816, 1112], 'up'],
  [[960, 816], [976, 824], 'left'],
  [[1008, 824], [1024, 832], 'left'],
]
// Live handoffs retain the running phase. A Reforge restore starts at phase 0.
// A free, stationary world beat swaps the leading foot even when no sprite
// changes. In this contact-only route each jump inherits its landing phase.
function startPhase(story, game, move, phase) {
  const ticks = activeWorldTicks(story, game, move.scene)
  assert(ticks.has(move.tick), `missing route activation in ${move.scene}`)
  const idle = [...ticks].filter((tick) => tick < move.tick).length
  for (let i = 0; i < idle; i++) phase = settle(phase)
  return { phase, idle }
}

function inspectTravel(frames, stage, story, game, previous) {
  const [start, behind, face] = entry[stage]
  const first = frames[0]
  const source = game ? 'commit:tickSceneInput' : 'commit:player.input'
  const moves = story.events.filter(
    (e) =>
      e.scene === first.world.scene &&
      e.id === 'party' &&
      e.kind === 'actor' &&
      e.source === source &&
      e.before &&
      !equal(e.state.position, e.before.position),
  )
  assert.deepEqual(
    compact(frames, (r) => leader(r).position),
    [start, ...moves.map((e) => pixel(e.state.position, game))],
    `camera path in ${first.world.scene}`,
  )
  const { phase, idle } = startPhase(story, game, moves[0], previous)
  const firstLift = cycle[(phase + 1) % 4] || cycle[(phase + 2) % 4]
  const raw = []
  let step = 0
  const crew = frames.map((row, i) => {
    const hero = leader(row),
      second = row.cast.find((a) => a.id === escort)
    assert(second && hero.frame % 3 === second.frame % 3, `companion gait at ${row.id}`)
    if (i && !equal(hero.position, leader(frames[i - 1]).position)) {
      const move = moves[step]
      assert.equal(move.tick, moves[0].tick + step, `skipped movement beat at ${row.id}`)
      const [x, y] = pixel(move.before.position, game)
      const direction = directions.findIndex(
        (_, d) =>
          x + (d < 2 ? -16 : 16) === hero.position[0] &&
          y + (d === 0 || d === 3 ? 8 : -8) === hero.position[1],
      )
      assert(
        direction >= 0 && directions[direction] === hero.facing,
        `wrong travel direction at ${row.id}`,
      )
      step++
      raw.push(hero.frame)
    }
    const expected = step ? cycle[(phase + step) % 4] : 0
    assert.equal(hero.frame % 3, expected, `wrong party phase at ${row.id}`)
    // Keep the physical frames in gait. Only swap left and right in the
    // cross-engine projection if the independent clock proves a phase offset.
    const swap = firstLift === 2
    const frame = (n) => (!swap || !expected ? n : n + 3 - 2 * expected)
    return [
      hero.position,
      second.position,
      hero.facing,
      second.facing,
      frame(hero.frame),
      frame(second.frame),
    ]
  })
  assert.deepEqual(
    crew[0],
    [start, behind, face, face, directions.indexOf(face) * 3, directions.indexOf(face) * 3],
    `first party picture in ${first.world.scene}`,
  )
  return { motion: compact(crew, (c) => c), gait: { idle, phase, raw }, next: (phase + step) % 4 }
}

export function inspectJinyuanApproach(frames, story, game) {
  const { stepFrame: phase } = suzhouEntry(story, game)
  return inspectTravel(frames, 0, story, game, phase)
}

function inspectJinyuanReload(frames, source, commands, game, fresh, hashes) {
  for (const row of frames) {
    assert(row.lit && !row.slots.length && !row.marks.length)
    assert.deepEqual(
      [row.world.scene, row.world.ambience, row.cast.map((a) => a.id)],
      ['s026', 'day', ['e503', 'party']],
    )
    inspectLayers(row, source, game, hashes)
    inspectPoses(row, source, commands, acting, moving)
  }
  assert.deepEqual(
    compact(frames, (row) => [leader(row).position, leader(row).facing]),
    [
      [[640, 464], 'down'],
      [[624, 456], 'left'],
    ],
  )
  // Readback ends on the first input commit. A later paint can already
  // contain a stationary beat. Require that beat in the native trace, and
  // derive the actual leading foot from the load and idle cadence.
  const sourceName = game ? 'commit:tickSceneInput' : 'commit:player.input'
  const moves = fresh.events.filter(
    (e) =>
      e.scene === 's026' &&
      e.kind === 'actor' &&
      e.id === 'party' &&
      e.source === sourceName &&
      e.before &&
      !equal(e.before.position, e.state.position),
  )
  assert.equal(moves.length, 1, 'restored movement count')
  const [move] = moves
  const phase = game ? fresh.gameRestores[0].payload.gs.walkingFrame.stepFrame : 0
  const state = startPhase(fresh, game, move, phase)
  const lift = 3 + cycle[(state.phase + 1) % 4]
  const ticks = activeWorldTicks(fresh, game, 's026')
  const draws = fresh.events.filter(
    (e) => e.scene === 's026' && e.kind === 'actor-render' && e.id === 'party',
  )
  const expected = [0, lift]
  const stop = [...ticks].find((tick) => tick > move.tick)
  if (stop !== undefined && fresh.worldRenders.some((r) => r.scene === 's026' && r.tick >= stop))
    expected.push(3)
  for (const draw of draws) {
    const atStart = draw.order < move.order
    const standing = stop !== undefined && draw.tick >= stop
    assert.deepEqual(
      [pixel(draw.state.position, game), draw.state.facing, draw.state.frame],
      atStart ? [[640, 464], 'down', 0] : [[624, 456], 'left', standing ? 3 : lift],
      'restored actor submission',
    )
  }
  const poses = compact(frames, (row) => leader(row).frame)
  assert.deepEqual(
    compact(draws, (e) => e.state.frame),
    expected,
    'restored submitted stride',
  )
  assert.deepEqual(poses, expected, 'restored visible stride')
  return poses
}

export function inspectJinyuanCast(
  rows,
  reloaded,
  pages,
  commands,
  engine,
  story,
  scenes,
  fresh,
  hashes,
  gate,
) {
  const game = engine === 'game'
  const parts = windows(rows, [
    ['s022', 'day'],
    ['s023', 'day'],
    ['s025', 'day'],
    ['s028', 'day'],
    ['s026', 'day'],
    ['s026', 'night'],
    ['s026', 'day'],
  ])
  const passAt = renderPasses(story)
  const original = sceneActors(scenes)
  let phase
  const gait = []
  const motion = []
  for (const [stage, frames] of parts.slice(0, banquet).entries()) {
    const leg =
      stage === 0
        ? inspectJinyuanApproach(frames, story, game)
        : inspectTravel(frames, stage, story, game, phase)
    phase = leg.next
    gait.push(leg.gait)
    motion.push(leg.motion)
  }
  const farewell = inspectJinyuanFarewell(parts, pages, commands, game ? story : null)
  const actors = []
  const scenery = []
  const witnesses = []
  for (const [stage, frames] of parts.entries()) {
    const first = frames[0]
    const source = original.get(first.world.scene)
    witnesses.push({ id: `arrival-${stage}`, frame: first.id })
    const seen = new Set()
    for (const row of frames) {
      inspectPresence(row, passAt(row), source, game, (id) =>
        expectedInRoom(id, stage, row.id < farewell.gone),
      )
      inspectLayers(row, source, game, hashes)
      inspectPoses(row, source, commands, acting, moving, stage === banquet || stage === overnight)
      for (const a of row.cast) seen.add(a.id)
    }
    actors.push([...seen].sort())
    scenery.push(
      compact(frames, (row) =>
        row.cast
          .filter((a) => !member(a.id) && !acting.has(a.id))
          .map((a) => [a.id, a.asset, ...a.position, a.facing, a.frame]),
      ),
    )
  }
  const restoredGait = gate
    ? undefined
    : inspectJinyuanReload(reloaded, original.get('s026'), commands, game, fresh, hashes)
  const street = inspectJinyuanStreet(parts, commands, story, game, gate)
  return {
    shared: { actors, motion, scenery, gestures: farewell.gestures },
    actors,
    street,
    gait,
    restoredGait,
    timing: farewell.timing,
    witnesses: [...witnesses, ...farewell.witnesses],
  }
}
