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

/** Older field collectors expose only the drawn strides, reconstructed by the caller. */
export function verifyTouchStride(land, label, party, firstDraw) {
  const recorded = land.before.stepFrame
  const inputTap = land.source === 'commit:player.input'
  if (recorded === undefined && land.state.stepFrame === undefined) {
    assert(land.state.walking === true, `${label}: ordinary touchdown is already standing`)
    return { commit: land, phase: undefined }
  }
  assert(
    Number.isInteger(recorded) && recorded >= 0 && recorded < 4,
    `${label}: invalid recorded directional gait`,
  )
  const next = (recorded + 1) % 4
  if (!inputTap) {
    assert(land.state.walking === true, `${label}: ordinary touchdown is already standing`)
    return { commit: land, phase: next }
  }

  // Reforge records player.pos before it advances walking and stepFrame. A turn
  // may start at rest. Require the actual stride before the first paint either way.
  const samples = party.filter((row) => row.order > land.order && row.order < firstDraw.order)
  assert.equal(samples.length, 1, `${label}: missing unique contact stride`)
  const [pose] = samples
  const detached = `${label}: detached contact stride`
  assert(
    land.state.stepFrame === recorded &&
      typeof land.before.walking === 'boolean' &&
      land.state.walking === land.before.walking &&
      pose.tick === land.tick &&
      pose.scene === land.scene &&
      pose.sceneVisit === land.sceneVisit &&
      (pose.source === 'before:render' || pose.source === 'commit:refreshRuntimeProjection'),
    detached,
  )
  assert.deepEqual(pose.before, land.state, detached)
  assert.deepEqual(
    pose.state,
    { ...land.state, walking: true, stepFrame: next },
    `${label}: wrong contact stride`,
  )
  return { commit: pose, phase: next }
}
