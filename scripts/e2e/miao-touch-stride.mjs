import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { cycle, freeClock, settle } from './suzhou-party-clock.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { directions, escort, leader, pixel } from './suzhou-world-draws.mjs'

// One touch step holds under the opening dialogue. Consecutive walks may
// settle and advance again before the next paint. Account for both writes.
export function touchStride(story, game, room, segments) {
  const first = room[0].pass
  const { free } = freeClock(story, game)(first.scene, first.sceneVisit)
  const initial = suzhouEntry(story, game)
  const moves = story.events.filter(
    (e) =>
      e.id === 'party' &&
      e.kind === 'actor' &&
      e.before &&
      e.order > initial.order &&
      e.sceneVisit === first.sceneVisit &&
      !equal(e.before.position, e.state.position),
  )
  const ends = [false, ...segments.flatMap((n) => Array.from({ length: n }, (_, i) => i === n - 1))]
  // A reload probe takes just one step and may repaint it until capture stops.
  if (!segments.length) assert.equal(moves.length, 1)
  const steps = moves.slice(0, ends.length)
  assert.equal(steps.length, ends.length)
  assert.equal(steps[0].source, game ? 'commit:tickSceneInput' : 'commit:player.input')
  assert(free.has(steps[0].tick))
  let phase = initial.stepFrame
  for (const t of free) if (t < steps[0].tick) phase = settle(phase)
  const mapped = new Map(),
    landings = []
  let index = 0
  for (const { row, pass } of room) {
    if (pass.order > moves[steps.length]?.order) break
    while (index < steps.length && steps[index].order < pass.order) {
      const move = steps[index]
      if (index) assert.equal(move.source, game ? 'commit:partyWalkTo' : 'commit:player.pos')
      assert.equal(move.tick, pass.tick)
      phase = (phase + 1) % 4
      if (ends[index]) phase = settle(phase)
      const corner = steps[index + 1]?.order < pass.order
      if (corner) assert(ends[index])
      else assert.deepEqual(leader(row).position, pixel(move.state.position, game))
      landings.push({ tick: move.tick, frame: corner ? null : row.id, foot: cycle[phase] })
      index++
    }
    const foot = index ? cycle[phase] : 0
    for (const id of ['party', escort]) {
      const actor = row.cast.find((a) => a.id === id)
      const dir = directions.indexOf(actor.facing)
      assert(dir >= 0)
      assert.equal(actor.frame, dir * 3 + foot, `touch stride ${id} at ${row.id} tick ${pass.tick}`)
    }
    mapped.set(row, foot)
    if (segments.length && index === steps.length) break
  }
  assert.equal(index, steps.length)
  return { mapped, landings }
}
