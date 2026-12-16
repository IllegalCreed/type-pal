import assert from 'node:assert/strict'

/** Require the first native contact effects and every held source world beat. */
export function verifyNativeTouchCadence({
  landing,
  delay,
  dispatch,
  effects,
  sourceDraws,
  label,
}) {
  assert(Number.isSafeInteger(landing?.tick), `${label}: missing native contact tick`)
  assert(Number.isSafeInteger(delay) && delay > 0, `${label}: invalid contact delay`)
  const due = landing.tick + delay
  const sameVisit = (row) => row.scene === landing.scene && row.sceneVisit === landing.sceneVisit
  assert(
    dispatch &&
      sameVisit(dispatch) &&
      dispatch.order > landing.order &&
      dispatch.tick === due &&
      // The first effect bounds the source paints. Other receipts can precede it
      // and a transfer may already be in the next scene.
      effects.length > 0 &&
      effects.every((row) => row && row.order >= dispatch.order && row.tick === due),
    `${label}: touch must lead its native effect by ${delay} world beats`,
  )
  const missingBeat = `${label}: missing a source touch pose world beat`
  assert.equal(sourceDraws[0]?.tick, landing.tick, missingBeat)
  let previous = landing
  for (const draw of sourceDraws) {
    assert(
      sameVisit(draw) &&
        draw.order > previous.order &&
        draw.order < effects[0].order &&
        draw.tick <= due &&
        (draw.tick === previous.tick || draw.tick === previous.tick + 1),
      missingBeat,
    )
    previous = draw
  }
  assert(previous.tick >= due - 1, missingBeat)
}

/** Older collectors may only have the rendered stride sequence. */
export function recordedTouchGait(land, label) {
  assert(land.state.walking === true, `${label}: ordinary touchdown is already standing`)
  const recorded = land.before.stepFrame
  if (Number.isInteger(recorded)) {
    assert(recorded >= 0 && recorded < 4, `${label}: invalid recorded directional gait`)
    return (recorded + 1) % 4
  }
}
