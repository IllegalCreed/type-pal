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
  const due = landing.tick + delay
  const sameVisit = (row) => row.scene === landing.scene && row.sceneVisit === landing.sceneVisit
  assert(
    dispatch &&
      sameVisit(dispatch) &&
      dispatch.order > landing.order &&
      dispatch.tick === due &&
      effects.length > 0 &&
      effects.every((row) => row && row.order >= dispatch.order && row.tick === due),
    `${label}: touch must lead its native effect by ${delay} world beats`,
  )
  const sourceTicks = new Set(sourceDraws.map((row) => row.tick))
  assert(
    sourceDraws.every(
      (row) =>
        sameVisit(row) &&
        row.order > landing.order &&
        row.order < effects[0].order &&
        row.tick >= landing.tick &&
        row.tick <= due,
    ) &&
      Array.from({ length: delay }, (_, i) => landing.tick + i).every((tick) =>
        sourceTicks.has(tick),
      ),
    `${label}: missing a source touch pose world beat`,
  )
}
