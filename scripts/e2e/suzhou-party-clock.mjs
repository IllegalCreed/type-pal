import assert from 'node:assert/strict'
import { activeWorldTicks } from './suzhou-world-draws.mjs'

export const cycle = [0, 1, 0, 2]
export const settle = (phase) => (phase & 2) ^ 2

export function freeClock(story, game) {
  const releases = story.events.filter((e) => e.kind === 'control')
  const periods = []
  if (!game) {
    for (const c of story.causes) {
      if (c.phase !== 'run-started' || c.timing !== 'interactive' || c.scope !== 'flow') continue
      const end = story.causes.find((x) => x.runId === c.runId && x.phase === 'run-ended')
      assert(end, 'unfinished interactive city run')
      periods.push([c.order, end.order])
    }
  }
  return (scene, visit) => {
    const ticks = activeWorldTicks(story, game, scene)
    const result = new Set()
    const clock = story.causes.filter(
      (c) =>
        c.scene === scene &&
        c.sceneVisit === visit &&
        (game
          ? c.phase === 'auto-batch-start'
          : c.phase === 'cadence' && c.after.tick > c.before.tick),
    )
    for (const c of clock) {
      if (!game && periods.some(([start, end]) => start < c.order && c.order < end)) continue
      if (game && !releases.findLast((e) => e.order < c.order)?.state) continue
      result.add(game ? c.tick : c.after.tick)
    }
    return { ticks, free: result }
  }
}

// A free stationary update changes which foot leads the next step.
// Neither the image nor the reported step frame is an oracle for that foot.
export function restoredStride(fresh, game, movement) {
  const { free: turns } = freeClock(fresh, game)(movement.scene, movement.sceneVisit)
  assert(turns.has(movement.tick), 'missing restored control clock')
  const save = game ? fresh.gameRestores[0].payload.gs : fresh.restoreCommits[0].payload
  let phase = game ? save.walkingFrame.stepFrame : 0
  for (const tick of turns) if (tick < movement.tick) phase = settle(phase)
  const lift = cycle[(phase + 1) % 4]
  return { lift, save, turns }
}
