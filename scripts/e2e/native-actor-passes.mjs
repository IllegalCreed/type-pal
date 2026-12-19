import assert from 'node:assert/strict'

// Both renderers admit the NPC at foot +11 and blit at foot +7.
// Touching the left or top edge still queues a draw, even with no visible ink.
export function admitsEventSprite([left, top, width, height], camera) {
  const x = left - camera.x
  const y = top - camera.y + 4
  return x < 320 && x >= -width && y < 200 && y >= -height
}

// The tap run-length encodes unchanged draws. Keep all native renders,
// including those that never reached a composite submission.
export function* actorRenderPasses(trace) {
  const recorded = new Set(trace.worldRenders.map((stamp) => stamp.renderId))
  assert.equal(recorded.size, trace.worldRenders.length, 'duplicate native render id')
  for (const event of trace.events) {
    if (event.kind !== 'actor-render') continue
    const { id, renderId, throughRenderId = renderId } = event
    const missing = `incomplete render span: ${id} at ${renderId}–${throughRenderId}`
    assert(
      Number.isSafeInteger(renderId) &&
        Number.isSafeInteger(throughRenderId) &&
        throughRenderId >= renderId &&
        throughRenderId - renderId < recorded.size,
      missing,
    )
    for (let i = renderId; i <= throughRenderId; i++) {
      assert(recorded.has(i), missing)
      yield [i, event]
    }
  }
}
