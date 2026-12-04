import assert from 'node:assert/strict'
import { RETURN_SCENES } from './return-to-inn-route.mjs'

// The movement clock commits every 100 ms. Sustained longer submission gaps
// can conceal complete movement beats, even if the published container is CFR.
const worldStepMs = 100

export function returnCaptureCadence({ frames, worlds, media }, scenes = RETURN_SCENES) {
  const intervals = new Map(scenes.map((scene) => [scene, []]))
  const sceneAt = ({ native }) => {
    const frame = frames[native]
    assert(frame, 'capture frame has no native submission')
    return worlds[frame.world]?.scene
  }
  for (const [index, sample] of media.entries()) {
    if (index === 0) continue
    const previous = media[index - 1]
    const elapsed = sample.atMs - previous.atMs
    assert(Number.isFinite(elapsed) && elapsed > 0, 'invalid capture submission interval')
    const scene = sceneAt(sample)
    if (scene && scene === sceneAt(previous)) intervals.get(scene)?.push(elapsed)
  }
  const visits = Array.from(intervals, ([scene, gaps]) => {
    assert(gaps.length >= 10, `missing capture cadence for ${scene}`)
    const sorted = gaps.toSorted((a, b) => a - b)
    return {
      scene,
      intervals: gaps.length,
      effectiveFps: Number(
        ((1000 * gaps.length) / gaps.reduce((sum, value) => sum + value, 0)).toFixed(2),
      ),
      p90GapMs: sorted[Math.ceil(sorted.length * 0.9) - 1],
      largestGapMs: sorted.at(-1),
    }
  })
  const findings = visits.filter(({ p90GapMs }) => p90GapMs > worldStepMs)
  return { status: findings.length ? 'rejected' : 'passed', visits, findings }
}
