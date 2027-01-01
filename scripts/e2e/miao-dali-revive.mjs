import assert from 'node:assert/strict'
import { lifecycleBeat, lifecycleBeats } from './guiyin-hike-admission.mjs'
import { cameraAt } from './story-world-frames.mjs'
import { pixel } from './suzhou-world-draws.mjs'

// Walking back can cross an 800-tick hide deadline. A countdown never
// advances in another map, during a battle, or during a blocking script.
// Game tests the original 320 by 320 reappearance square on the *next*
// eligible tick, not the last countdown tick and not the draw viewport.
export function hiddenTicks(save, scene, n) {
  if (save.gs) {
    const { sState, sVanishTime } = save.gs.allEventObjects[n]
    if (sState === 2) {
      assert.equal(sVanishTime, 0)
      return null
    }
    assert.equal(sState, -2)
    assert(Number.isInteger(sVanishTime) && sVanishTime >= 0 && sVanishTime <= 800)
    return sVanishTime
  }
  const value = save.world.entityLifecycles?.[scene]?.[`e${n}`]
  if (!value) return null
  if (value.phase === 'awaitingExit') return 0
  assert.equal(value.phase, 'despawned')
  assert(
    Number.isInteger(value.remainingTicks) &&
      value.remainingTicks > 0 &&
      value.remainingTicks <= 800,
  )
  return value.remainingTicks
}
function clocks(ctx, trace, game, visit, events) {
  if (game)
    return trace.causes.filter(
      (q) => q.phase === 'auto-explore-triggered' && q.sceneVisit === visit,
    )
  const beats = lifecycleBeats(trace).get(visit) ?? []
  return beats.filter((q) => lifecycleBeat(q, events, trace.causes, visit, ctx.steps?.delivered))
}
export function awakening(steps, left, point, camera) {
  for (const beat of steps.slice(left)) {
    const [u, v] = camera(beat)
    const [x, y] = point
    if (x < u || x > u + 320 || y < v || y > v + 320) return beat
  }
  return null
}
export function hiddenPatrols(ctx, source, trace, prior, changed) {
  const game = ctx.r.engine === 'game'
  const scene = source.spec.start.scene
  if (!['s201', 's212'].includes(scene)) return []
  const visit = trace.worldRenders.find((t) => t.scene === scene).sceneVisit
  const events = trace.events.filter((t) => t.scene === scene && t.sceneVisit === visit)
  const head = trace.worldRenders.find((t) => t.sceneVisit === visit)
  const party = events.filter((q) => q.kind === 'actor' && q.id === 'party')
  const camera = (q) => {
    const prior = party.findLast((e) => e.order < q.order)
    assert(prior)
    // Game checks the viewport before input. Reforge advances hostiles,
    // commits the player's move, then checks the new viewport. A revived
    // enemy can therefore only join Reforge's pursuit on the next beat.
    if (!game) {
      const moves = party.filter(
        (e) => e.tick === q.tick && e.order > q.order && e.source === 'commit:player.input',
      )
      assert(moves.length <= 1, 'multiple movements on a lifecycle beat')
      if (moves.length) return cameraAt(pixel(moves[0].state.position, false))
    }
    return cameraAt(pixel(prior.state.position, game))
  }
  const saved = trace === ctx.story
  const limit = saved ? (game ? trace.saveCaptures?.at(-1)?.order : trace.snapshotOrder) : undefined
  let steps
  const evidence = []
  for (const { id, hostile } of source.definitions[scene].entities) {
    if (!hostile) continue
    const n = Number(id.slice(1))
    const left = hiddenTicks(prior, scene, n)
    if (left === null) continue
    assert.deepEqual(hostile.onVictory, { kind: 'hide', ticks: 800 })
    const sequence = events.filter((q) => q.kind === 'actor' && q.id === id)
    const initial = sequence.findLast((q) => q.order < head.order)
    assert(initial && !initial.state.visible, `${id} hidden at entry`)
    const point = pixel(initial.state.position, game)
    steps ??= clocks(ctx, trace, game, visit, events)
    const wake = awakening(steps, left, point, camera)
    const transitions = sequence.filter(
      (q) => q.order > head.order && q.before && q.before.visible !== q.state.visible,
    )
    assert.deepEqual(
      transitions.map((q) => [q.tick, q.state.visible]),
      wake ? [[wake.tick, true]] : [],
      `${id} reappearance`,
    )
    if (wake) {
      const { before, state } = transitions[0]
      assert.deepEqual(pixel(before.position, game), point)
      if (game) {
        const actor = prior.gs.allEventObjects[n]
        assert.deepEqual(
          [before.state, before.frame, state.state, state.frame, state.position, state.facing],
          [-2, actor.scriptedFrame, 2, 0, point, actor.facing],
          `${id} reset on reappearance`,
        )
      }
    }
    if (saved) {
      // A patrol re-entering combat within this segment needs its new
      // retirement to be checked separately from the incoming hide timer.
      assert(!changed.has(id), `${id} re-engagement needs two clocks`)
      const elapsed = steps.filter((q) => limit === undefined || q.order <= limit).length
      const expected =
        wake && (limit === undefined || wake.order <= limit) ? null : Math.max(0, left - elapsed)
      assert.equal(hiddenTicks(ctx.save, scene, n), expected, `${id} countdown at snapshot`)
    }
    if (!changed.has(id) || transitions.length) changed.set(id, transitions)
    evidence.push({ id, left, beats: steps.length, woke: wake?.tick ?? null })
  }
  return evidence
}
