import assert from 'node:assert/strict'
import { RETURN_SCENES } from './return-to-inn-route.mjs'

// The movement clock commits every 100 ms. Sustained longer submission gaps
// can conceal complete movement beats, even if the published container is CFR.
const worldStepMs = 100

export function returnCaptureCadence({ frames, worlds, media }, scenes = RETURN_SCENES) {
  const intervals = new Map(scenes.map((scene) => [scene, []]))
  let previousScene
  for (const [index, sample] of media.entries()) {
    const { native, captureFrame, atMs } = sample
    assert(Number.isSafeInteger(captureFrame) && captureFrame >= 0, 'invalid capture frame')
    assert(Number.isFinite(atMs) && atMs >= 0, 'invalid capture submission time')
    const frame = frames[native]
    assert(
      Number.isSafeInteger(native) && native >= 0 && frame?.id === native,
      'missing native paint',
    )
    // Fades and battles can have no field paint. An index, however, binds an actual world.
    const scene = frame.world == null ? null : worlds[frame.world]?.scene
    if (frame.world != null)
      assert(Number.isSafeInteger(frame.world) && scene, 'unbound world paint')
    if (index > 0) {
      const previous = media[index - 1]
      assert.equal(captureFrame, previous.captureFrame + 1, 'nonconsecutive capture frames')
      assert(native >= previous.native, 'reversed native paint')
      const elapsed = atMs - previous.atMs
      assert(elapsed > 0, 'invalid capture submission interval')
      if (scene && scene === previousScene) intervals.get(scene)?.push(elapsed)
    }
    previousScene = scene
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

// Call after returnCaptureCadence has established native and submission order.
// A gap is acceptable only if every intervening paint matches an endpoint.
export function inspectCaptureHolds({ frames, media }) {
  const holds = []
  for (let index = 1; index < media.length; index++) {
    const before = media[index - 1]
    const current = media[index]
    const gapMs = current.atMs - before.atMs
    const missed = frames
      .slice(before.native + 1, current.native)
      .find(({ pixels }) => pixels !== before.pixels && pixels !== current.pixels)
    assert(!missed, `capture lost native frame ${missed?.id} within a ${gapMs} ms interval`)
    if (gapMs >= 150)
      holds.push({ atMs: current.atMs, gapMs, from: before.native, to: current.native })
  }
  return holds
}
