import assert from 'node:assert/strict'
import { caveBeats } from './suzhou-cave-party.mjs'
import { pixel } from './suzhou-world-draws.mjs'
import { battles } from './tower-fights.mjs'

// A moving battle trigger acquires control in advanceMoves, before
// advanceLifecycle. A subsequent input on the same tick is too late to
// cancel it. Bind the reservation to that very cadence's frame.
function returnClock(story, visit) {
  const ordinary = caveBeats(story, false, []).get(visit) ?? []
  const stops = story.events.filter(
    (q) => q.sceneVisit === visit && q.kind === 'control' && !q.state,
  )
  const markers = story.causes.filter(
    (q) =>
      q.sceneVisit === visit &&
      (q.phase === 'cadence' ||
        q.phase === 'wait-pause' ||
        (q.phase === 'run-started' && q.timing === 'interactive')),
  )
  const starts = new Map(markers.filter((q) => q.phase === 'cadence').map((q) => [q.order, q]))
  return ordinary.filter((beat) => {
    const stop = stops.find((e) => e.tick === beat.tick && e.order > beat.order)
    if (!stop) return true
    const frame = starts.get(beat.order).clock.frameId
    const same = markers.filter((q) => q.order > beat.order && q.clock?.frameId === frame)
    if (stop.source === 'commit:hostile-ownership') {
      return !same.some((q) => q.phase === 'wait-pause' && q.order > stop.order)
    }
    const run = same.find((q) => q.phase === 'run-started' && q.order < stop.order)
    return !run || !battles[Number(run.author?.entity?.slice(1))]
  })
}

// The defeat can precede this route by several saves. Neither an actor
// on screen nor its visibility event alone proves an expired countdown.
// Check the first eligible world beat, outside the original 320x320 box.
export function towerReturns({ story, rows }, before, changes) {
  const game = Boolean(before.gs)
  const start = rows[0].world.scene
  let clocks
  const flipped = story.events.filter(
    (q) =>
      q.scene === start && q.kind === 'actor' && q.before && q.before.visible !== q.state.visible,
  )
  const seen = []
  for (const q of flipped) {
    const id = Number(q.id.slice(1))
    if (!battles[id] || !q.state.visible) continue
    const remaining = game
      ? before.gs.allEventObjects[id].sVanishTime
      : before.world.entityLifecycles[start]?.[q.id]?.remainingTicks
    assert(Number.isSafeInteger(remaining) && remaining > 0, `unexpected return ${q.id}`)
    clocks ??= game
      ? story.causes.filter(
          (t) => t.sceneVisit === q.sceneVisit && t.phase === 'auto-explore-triggered',
        )
      : returnClock(story, q.sceneVisit)
    const prior = clocks.filter((t) => t.order < q.order)
    assert.equal(prior.length, remaining + Number(!game), `return beat ${q.id}`)
    assert.equal(q.tick, prior.at(-1).tick + Number(game))
    assert.deepEqual([q.state.state, q.state.frame], [2, 0])
    assert.deepEqual([q.state.position, q.state.facing], [q.before.position, q.before.facing])
    const [x, y] = pixel(q.state.position, game)
    const previous = rows.findLast((row) => row.atMs < q.atMs)
    const next = rows.find((row) => row.atMs >= q.atMs)
    for (const row of [previous, next]) {
      const [cx, cy] = row.world.camera
      assert(x < cx || x > cx + 320 || y < cy || y > cy + 320, `premature return ${q.id}`)
    }
    assert(!seen.includes(id))
    seen.push(id)
    const seq = flipped.filter((event) => event.id === q.id && event.order >= q.order)
    assert(seq.length === 1 || (seq.length === 2 && changes.has(id)))
    changes.set(id, seq)
  }
  return seen
}
