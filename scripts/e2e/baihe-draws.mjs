import assert from 'node:assert/strict'
import { inspectForest } from './baihe-farmer.mjs'
import { assertStationaryReveal } from './stationary-reveal.mjs'
import { asset } from './story-world-frames.mjs'
import { caveBeats, clocks, roomParty } from './suzhou-cave-party.mjs'
import { caveStage, caveTransfers, witness } from './suzhou-cave-stage.mjs'
import { compact, escort, leader, sceneActors, windows } from './suzhou-world-draws.mjs'
import { checkPartyPair } from './suzhou-xiaohui-party.mjs'

const visits = [
  ['s048', 'day'],
  ['s049', 'day'],
]
const cameras = (rooms) => rooms.map((room) => compact(room, (v) => v.row.world.camera))
const stance = (row) => [leader(row).frame, row.cast.find((a) => a.id === escort).frame]
const clockFor = (trace, game) => clocks(trace, game, caveBeats(trace, game, []))

function stage(config, trace, rows, masked) {
  const { game, scenes, fresh } = config
  const expected = trace === fresh ? visits.slice(1) : visits
  windows(rows, expected)
  const groups = new Map()
  let last
  for (const row of rows) {
    const fx = row.effects,
      key = `Baihe presentation at ${row.id}`
    assert(
      !fx.battle && !fx.victoryReturn && !row.cinematic && !fx.dither && !fx.shake && !fx.wave,
      key,
    )
    assert(!row.slots.length && !row.marks.length, key)
    assert.equal(asset(fx.music), 12, key)
    if (!masked.has(row)) assert(row.lit && !row.black && !row.backdropBlack && !row.fading, key)
    if (!row.black) {
      if (game) assert.deepEqual([fx.paletteNumber, fx.nightPalette], [0, false], key)
      else assert.deepEqual(fx.tint, [255, 255, 255], key)
    }
    if (fx.held) {
      assert(masked.has(row) && !row.painted && row.world.scene === 's048', key)
      assert.deepEqual(row.cast, last.cast, key)
    } else {
      assert(row.painted && row.world, key)
      const { scene } = row.world
      if (!groups.has(scene)) groups.set(scene, [])
      groups.get(scene).push(row)
    }
    last = row
  }
  assert.deepEqual(
    [...groups.keys()],
    expected.map((v) => v[0]),
  )
  // The five women left the forest during the farewell in 036.
  const active = (id) => (['e790', 'e791', 'e792', 'e793', 'e794'].includes(id) ? false : undefined)
  return caveStage(config, trace, [...groups.values()], sceneActors(scenes), active)
}

// L10710 turns Xiaoyao alone. Validate that inherited pose separately
// until the first step starts consuming the leftward trail from L10709.
function forestParty(config, clock, views) {
  const first = clock.actions(views[0].pass).find((a) => a.move)
  const at = views.findIndex((v) => v.pass.order >= first.order)
  assert(at > 0, 'missing departure pose')
  const opening = views
    .slice(0, at)
    .map((v) => checkPartyPair(v.row, true, [464, 1672], 0, [[480, 1680], 1], 0))
  const walking = roomParty(config, clock, views.slice(at), [{ pos: [464, 1672], dir: 1 }])
  return [opening[0], ...walking]
}

export function baiheDraws(ctx, source) {
  const { r: report, story, fresh, rows, reloaded, recording } = ctx
  const { start, end, freshStart, freshStep } = report.markers
  const game = report.engine === 'game'
  const config = { ...source, game, report, story, fresh }
  assert(!story.overflow && !fresh?.overflow)
  assert(rows.every((row, i) => row.id === start.frameId + i) && rows.at(-1).id === end.frameId)
  const audio = recording.events
    .filter((e) => /music|sfx/u.test(e.kind))
    .map((e) => [e.kind, e.track, e.context])
  const startup = game
    ? [
        ['music-start', 4, 'running'],
        ['music-stop', 4, 'running'],
      ]
    : []
  assert.deepEqual(audio, [...startup, ['music-start', 12, 'running']])
  const { masked, fades } = caveTransfers(config, rows, ['s048', 's049'], [[9777, [1792, 1504]]])
  const { rooms, visible, overlays } = stage(config, story, rows, masked)
  assert.deepEqual(Object.keys(visible).sort(), ['e795', 'e796'])
  assertStationaryReveal(
    rooms[1].map((v) => v.row),
    game,
  )
  const farmer = inspectForest(config, rooms[0])
  const clock = clockFor(story, game)
  const arrival = [{ pos: [576, 1632], dir: 2 }]
  const motion = [forestParty(config, clock, rooms[0]), roomParty(config, clock, rooms[1], arrival)]
  assert.equal(clock.gait.length, 231)
  assert.deepEqual(
    [stance(rows[0]), stance(rows.at(-1))],
    [
      [0, 3],
      [6, 6],
    ],
  )
  const shared = { motion, cameras: cameras(rooms), cadence: farmer.durations }
  if (fresh) {
    assert(reloaded.every((r, i) => r.id === i) && reloaded[freshStep.frameId])
    const replay = stage(config, fresh, reloaded, new Set())
    const probe = clockFor(fresh, game)
    const views = replay.rooms[0]
    shared.readback = {
      motion: roomParty(config, probe, views, arrival),
      cameras: cameras(replay.rooms),
    }
    assert.equal(probe.gait.length, 1)
    // freshStep is sampled after key release, sometimes on the next idle
    // tick. Bind the stride to its first paint. roomParty checks every
    // subsequent pose, including the one at the marker, on its own tick.
    const step = probe.actions(views[0].pass).find((a) => a.move)
    const landing = views.find((v) => v.pass.order >= step.order)
    assert(freshStart.frameId < landing.row.id && landing.row.id <= freshStep.frameId)
    assert.deepEqual(stance(landing.row), [probe.gait[0], probe.gait[0]])
    assert.deepEqual(stance(reloaded[freshStart.frameId]), [6, 6])
    for (const marker of [freshStart, freshStep])
      witness(reloaded[marker.frameId], marker, 'Baihe readback')
  }
  const point = (id, row) => ({ id, frame: row.id })
  const witnesses = [
    witness(rows[0], start, 'forest-farewell-control'),
    point(
      'forest-first-step',
      rows.find((row) => leader(row).position[0] !== start.position[0]),
    ),
    ...['e795', 'e796'].map((id) =>
      point(
        id,
        rows.find((row) => row.cast.some((a) => a.id === id)),
      ),
    ),
    point(
      'forest-portal',
      rows.find((row) => row.id === fades[0].from - 1),
    ),
    point(
      'village-reveal',
      rows.find((row) => row.id === fades[0].firstLight),
    ),
    witness(rows.at(-1), end, 'baihe-village-control'),
  ]
  return { shared, visible, overlays, farmer, gait: clock.gait, fades, audio, witnesses }
}
