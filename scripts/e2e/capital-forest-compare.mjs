import assert from 'node:assert/strict'
import { forest } from './capital-forest.mjs'
import { forestCast } from './capital-forest-cast.mjs'
import { gardenCast } from './capital-garden.mjs'
import { gardenBoundary } from './capital-garden-boundary.mjs'
import { spider } from './capital-spider.mjs'
import { hikeSource, inspectHikeEvidence, readHikeRecording } from './guiyin-hike-compare.mjs'
import { objectState } from './mountain-dialogue.mjs'
import { cycle, settle } from './suzhou-party-clock.mjs'
import { compareSuzhouPair } from './suzhou-recording.mjs'
import { checkPose } from './suzhou-street-poses.mjs'

// The web over the gate changes to the torn web prop with a separate
// entity and frame. The two servants remain asleep on both visits.
const changes = new Map([
  [1998, 0],
  [1999, 0],
  [2007, 2],
  [2008, 2],
  [2156, 0],
  [2157, 0],
  [2158, 0],
  [2159, 1],
])
function cast(ctx, source, stage) {
  const { rooms, sources, config } = stage
  const prior = JSON.parse(ctx.original)
  for (const s of ['s108', 's117']) {
    for (const e of source.scenes[s].eventObjects) {
      const expected = changes.get(e.id) ?? e.sState
      for (const save of [prior, ctx.save])
        assert.equal(objectState(save, s, e.id, e.sState), expected, `e${e.id}`)
    }
  }
  for (const v of rooms[0]) {
    checkPose(v, config.game, 'e2007', [704, 1248], 0, 3)
    checkPose(v, config.game, 'e2008', [768, 1296], 0, 1)
  }
  for (const v of rooms[1]) checkPose(v, config.game, 'e2159', [528, 1688], 0, 1)
  return { garden: gardenCast(ctx, source, [stage], sources), hunt: forestCast(ctx, source, stage) }
}
// The pursuit ends with half-cell scripted strides. At the restored
// forest bend the actual final three full strides are still in the trail.
function formation(i, again, origin) {
  if (i !== 0 && !again) return
  const [x, y] = origin
  const [dx, dy, dir] = again ? [16, 8, 1] : [-8, 4, 2]
  const behind = (n) => [x + n * dx, y + n * dy]
  return {
    trail: [2, 1, 0].map((n) => ({ dir, pos: behind(n) })),
    initial: [origin, behind(again ? 3 : 4)],
  }
}
function presence(id) {
  const n = Number(id.slice(1))
  if (changes.has(n)) return changes.get(n) > 0
}
// The forest encounter is replayed from the actual entrance by forestCast.
// No pursuer reaches the last render. Require an exact handoff on both
// edges, including the independently audited moving garden sprites.
function boundary(head, report, story, source, _pool, tail) {
  assert(
    tail.every(
      (q) =>
        q.world.scene === 's139' &&
        q.cast.every((p) => p.id === 'party' || p.id === 'party-member-1'),
    ),
  )
  return gardenBoundary(head, report, story, source)
}
const crossing = {
  gates: [
    [1995, 15587],
    [2151, 21651],
  ],
  entries: [[18736, false], 21647],
  tracks: [32, 32, 36],
  lengths: [49, 25, 185],
  contacts: [[], [], [[2352, 128]]],
  cast,
  formation,
  presence,
  successor: spider.walks[0],
  projectEntryFrames: boundary,
}
export const forestSource = () => hikeSource(forest, crossing)

// A released walk has two samples: the last moving pose already checked
// by trackFormation, and the stationary pose parked for the next driver.
// Their raw frames need not be the same, even within a single engine.
export function forestStop({ r, story, rows }, stride, landing) {
  const [scene, positions, front, rear, pose, park] = landing
  const step = stride.steps.at(-1)
  const idle = stride.idle.filter((turn) => turn.order > step.order)
  assert(idle.length, 'missing stop after the last forest step')
  const release = story.inputs.at(-1)
  const stop = story.events.findLast((v) => v.kind === 'actor' && v.id === 'party')
  assert.deepEqual(
    [release.type, release.key],
    ['keyup', r.route.legs.at(-1).replay.steps.at(-1).key],
  )
  assert(step.order < release.order && release.order < stop.order)
  assert.deepEqual([stop.scene, stop.tick, stop.before.walking], [scene, step.tick + 1, true])
  assert.deepEqual(stop.state, { ...stop.before, walking: false })
  assert.deepEqual(stop.state, story.final.actors.party)
  assert.deepEqual(park.frames, step.raw)
  assert.deepEqual(pose.frames, step.frames)
  let phase = step.phase
  let common = (phase + cycle.length - step.offset) % cycle.length
  for (const [i, turn] of idle.entries()) {
    assert.deepEqual([turn.tick, turn.before, turn.after], [stop.tick + i, phase, settle(phase)])
    phase = settle(phase)
    common = settle(common)
  }
  assert.deepEqual([story.final.tick, park.walking, park.phase], [idle.at(-1).tick, false, phase])
  const standing = [front * 3, rear * 3]
  const last = rows.at(-1)
  assert(last.lit && last.id > step.frame && last.id === r.markers.end.frameId)
  for (const [i, id] of ['party', 'party-member-1'].entries()) {
    const actor = last.cast.find((a) => a.id === id)
    assert.deepEqual([actor.position, actor.frame], [positions[i], standing[i]], id)
  }
  return { walking: false, phase: common, frames: standing }
}

async function inspectForest(path, engine, source, findings) {
  const ctx = await readHikeRecording(path, engine, source, findings)
  const result = inspectHikeEvidence(ctx, source)
  if (ctx.r.mode === 'continuous' && !ctx.story.final.actors.party.walking) {
    const landing = result.shared.formation.at(-1)
    const stop = forestStop(ctx, result.side.cast.strides.at(-1), landing)
    result.side.cast.stop = { phase: landing[5].phase, frames: stop.frames }
    landing[5] = stop
  }
  return result
}

export const compareForest = async (g, r) =>
  compareSuzhouPair(forest.fragment, g, r, await forestSource(), inspectForest)
