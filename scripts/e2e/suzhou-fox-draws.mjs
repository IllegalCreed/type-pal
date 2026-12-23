import assert from 'node:assert/strict'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { caveEntities } from './suzhou-cave-entities.mjs'
import { caveHunters } from './suzhou-cave-hunt.mjs'
import { caveBeats, clocks, roomParty } from './suzhou-cave-party.mjs'
import { CAVE_ROUTE } from './suzhou-cave-route.mjs'
import { caveStage, caveTransfers, exposure, witness } from './suzhou-cave-stage.mjs'
import { foxBattle, foxContacts, foxInteractions } from './suzhou-fox-contacts.mjs'
import { foxFlights, runners } from './suzhou-fox-flights.mjs'
import { FOX_ROUTE, FOX_STEP } from './suzhou-fox-route.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import {
  changeRows,
  compact,
  escort,
  leader,
  pixel,
  sceneActors,
  windows,
} from './suzhou-world-draws.mjs'

const visits = ['s041', 's047']
const moving = [...runners, 'e761']
const idle = (row) => [leader(row).frame, row.cast.find((a) => a.id === escort).frame]

function stage(config, rows, change) {
  const { game, trace, scenes } = config
  const fresh = trace === config.fresh
  const point = fixedRoutePlan('game', FOX_ROUTE[1]).steps.at(-1).to
  const { masked, fades } = fresh
    ? { masked: new Set(), fades: [] }
    : caveTransfers(config, rows, visits, [[9186, point]])
  for (const row of rows) {
    exposure(row, game)
    if (!masked.has(row))
      assert(
        row.lit && !row.black && !row.backdropBlack && !row.fading && !row.effects.victoryReturn,
        `estate lighting at ${row.id}`,
      )
    if (fresh) assert(!row.slots.length && !row.marks.length, `readback overlays at ${row.id}`)
  }
  const active = (id, _row, pass) =>
    !['e676', 'e678', 'e680'].includes(id) &&
    (id !== 'e760' || (!fresh && pass.order < change.order))
  const source = sceneActors(scenes)
  const parts = windows(
    rows,
    (fresh ? visits.slice(1) : visits).map((s) => [s, 'night']),
  )
  const { rooms, visible, overlays } = caveStage(config, trace, parts, source, active)
  // e671 retained its absolute frame across the checkpoint. The second
  // interaction does not reset it, even while the party walks out of range.
  if (!fresh) {
    const [frame] = config.commands[9489].operands
    assert.equal(frame, 1)
    for (const v of rooms[0]) checkPose(v, game, 'e671', [816, 776], 0, frame)
    source.get('s041').delete('e671')
    const pursuit = caveHunters(config, [rooms[0]], source, active)
    assert(
      Object.values(pursuit.actors).every((path) => !path.length),
      'unexpected pursuit in cleared room',
    )
  }
  // Moving actors have their own per-tick scripts, checked below. They
  // remain part of presence, layering, material and camera checks above.
  for (const id of moving) source.get('s047').delete(id)
  const animated = caveEntities(config, rooms, source, active)
  return { rooms, fades, cast: { visible, overlays, animated } }
}

function freshCast(config, views, flights, plea) {
  const [point, dir] = plea.stages.at(-1)
  for (const v of views) {
    for (const id of runners) checkPose(v, config.game, id, ...flights.shared[id].final)
    checkPose(v, config.game, 'e761', point, dir, dir * 3)
  }
}

// The maids no longer block their original tiles. Prove the follower's
// new footprint is clear of their live positions on each actual step.
function lane(config, views) {
  const { scenes, game } = config
  for (const v of changeRows(views, (v) => leader(v.row).position)) {
    const [x, y] = v.row.cast.find((a) => a.id === escort).position
    for (const id of moving) {
      const [u, w] = pixel(v.pass.actors.get(id).position, game)
      assert(
        Math.abs(u - x) + 2 * Math.abs(w - y) >= 16,
        `occupied follower tile ${id} at ${v.row.id}`,
      )
    }
  }
  const eventObjects = scenes.s047.eventObjects.filter((a) => !moving.includes(`e${a.id}`))
  return { ...config, scenes: { ...scenes, s047: { ...scenes.s047, eventObjects } } }
}

// A directional touch reserves its first wait(100) for the actual
// arrival pose. Tie the release to the same runner and its first field
// heartbeat after that paint. A normal timer cannot stand in for it.
function touchRelease(story, contact) {
  const { id, calls, landing, start } = contact
  const [wait, face] = calls
  const key = `landing beat ${id}`
  const events = story.causes.filter((c) => c.occurrence?.id === wait.occurrence.id)
  assert.deepEqual(
    events.map((c) => c.phase),
    ['command', 'gate-wait', 'gate-ready', 'leaf-completed'],
    key,
  )
  const [, gate, ready, done] = events
  const beat = story.causes.find(
    (c) =>
      c.phase === 'cadence' && c.order > gate.order && !c.frozen && c.after.tick > c.before.tick,
  )
  assert(
    beat &&
      start.order < wait.order &&
      wait.order < landing.pass.order &&
      landing.pass.order < gate.order &&
      gate.order < beat.order &&
      beat.order < ready.order &&
      ready.order < done.order &&
      done.order < face.order,
    key,
  )
  for (const e of [gate, ready]) {
    assert.deepEqual(
      [e.runId, e.signalActivityId, e.gateId],
      [start.runId, start.activityId, gate.gateId],
      key,
    )
  }
  assert.deepEqual([beat.after.tick, done.tick], [start.tick + 1, start.tick + 1], key)
  assert.deepEqual(ready.clock, beat.clock, key)
  assert.deepEqual(done.clock, face.clock, key)
  assert.deepEqual(done.clock, beat.clock, key)
  return done.order
}

function march(config, rooms, again, contacts) {
  const { story, game, fresh } = config
  const clock = clocks(story, game, config.beats)
  const free = clock.actions
  // On touch both feet settle after the landing. Reforge also settles
  // a manual search beside the defeated guardian at the initial claim.
  clock.actions = (pass) => {
    const actions = free(pass)
    for (const c of contacts.values()) {
      if (c.start.sceneVisit !== pass.sceneVisit) continue
      if (c.actor?.nSpriteFrames)
        actions.push({ order: game ? c.start.order : touchRelease(story, c) })
      else if (!game && c.id === 'e671') actions.push({ order: c.start.order })
    }
    return actions
  }
  const approach = fixedRoutePlan('game', CAVE_ROUTE.at(-1))
    .steps.slice(-4)
    .map(({ to: pos }) => ({ pos, dir: 1 }))
  approach.push({ pos: [864, 800], dir: 1 })
  const first = roomParty(config, clock, rooms[0], approach)
  const trail = [{ pos: [1280, 1328], dir: approach.at(-1).dir }]
  const second = roomParty(lane(config, rooms[1]), clock, rooms[1], trail)
  assert.equal(
    clock.gait.length,
    FOX_ROUTE.flatMap((leg) => fixedRoutePlan('game', leg).steps).length,
    'fox party step count',
  )
  assert.deepEqual(trail.at(-1), { pos: [1376, 304], dir: 3 }, 'fox landing')
  if (!fresh) return { motion: [first, second], gait: clock.gait }
  const replay = clocks(fresh, game, caveBeats(fresh, game, []))
  const restored = roomParty(lane(config, again), replay, again, trail)
  assert.equal(replay.gait.length, 1, 'readback movement')
  assert.deepEqual(trail.at(-1), { pos: fixedRoutePlan('game', FOX_STEP).steps[0].to, dir: 1 })
  return { motion: [first, second], restored, gait: clock.gait }
}

const cameras = (rooms) => rooms.map((views) => compact(views, (v) => v.row.world.camera))

export function auditFoxDraws(ctx, source) {
  const { r: report, rows, reloaded, story, fresh, recording } = ctx
  const { start, end, freshStart, freshStep } = report.markers
  const game = report.engine === 'game'
  const config = {
    ...source,
    report,
    game,
    story,
    fresh,
    trace: story,
    fights: [],
    beats: caveBeats(story, game, []),
  }
  assert(!story.overflow && !fresh?.overflow, 'incomplete fox trace')
  assert(
    rows.every((r, i) => r.id === start.frameId + i) && rows.at(-1).id === end.frameId,
    'missing fox frame',
  )
  if (fresh)
    assert(
      reloaded.every((r, i) => r.id === i) && reloaded[freshStep.frameId],
      'missing fox readback',
    )
  const contacts = foxInteractions(config)
  const { entry, exit, before, back, change, release } = foxBattle(
    config,
    rows,
    recording,
    contacts,
  )
  const field = [...rows.slice(0, entry), ...rows.slice(exit)]
  const { rooms, fades, cast } = stage(config, field, change)
  const den = rooms[1]
  const { points, plea } = foxContacts(config, den, contacts)
  const flights = foxFlights(config, den, contacts)
  const replay =
    fresh && stage({ ...config, trace: fresh, beats: caveBeats(fresh, game, []) }, reloaded)
  const again = replay?.rooms[0]
  if (fresh) freshCast(config, again, flights, plea)
  const { motion, restored, gait } = march(config, rooms, again, contacts)
  const landing = contacts.get('e760').landing
  const prior = den.find((v) => v.row === before),
    resume = den.find((v) => v.row === back)
  assert(
    landing.pass.order < prior.pass.order &&
      prior.pass.order < change.order &&
      change.order < resume.pass.order &&
      resume.pass.order < release.order,
    'fox handoff order',
  )
  const returned = den.find((v) => v.pass.order > release.order)
  assert(
    returned && !returned.row.slots.length && !returned.row.marks.length,
    'missing return to control',
  )
  assert.deepEqual(
    [
      idle(rows[0]),
      idle(rows.at(-1)),
      ...(fresh ? [idle(reloaded[freshStart.frameId]), idle(reloaded[freshStep.frameId])] : []),
    ],
    [
      [3, 3],
      [9, 9],
      ...(fresh
        ? [
            [9, 9],
            [3, 9],
          ]
        : []),
    ],
    'settled feet',
  )
  if (fresh) witness(reloaded[freshStart.frameId], freshStart, 'fox readback start')
  if (fresh) witness(reloaded[freshStep.frameId], freshStep, 'fox readback end')
  return {
    shared: {
      fox: { motion, points, plea: plea.stages, flights: flights.shared, cameras: cameras(rooms) },
      ...(fresh && { foxReadback: { motion: restored, cameras: cameras(replay.rooms) } }),
    },
    witnesses: [
      witness(rows[0], start, 'guardian-defeated-control'),
      { id: 'den-reveal', frame: fades[0].firstLight },
      ...flights.witnesses,
      { id: 'maid-turn', frame: plea.first[1] },
      { id: 'maid-move', frame: plea.first[2] },
      { id: 'fox-contact', frame: landing.row.id },
      { id: 'fox-before-battle', frame: before.id },
      { id: 'fox-return', frame: back.id },
      witness(rows.at(-1), end, 'fox-defeated-control'),
    ],
    ...cast,
    fades,
    gait,
    flights: flights.draws,
    plea,
    battle: {
      lastField: before.id,
      entry: rows[entry].id,
      lastBattle: rows[exit - 1].id,
      firstLight: back.id,
      change: change.order,
      release: release.order,
      control: returned.row.id,
    },
    restored: replay?.cast,
  }
}
