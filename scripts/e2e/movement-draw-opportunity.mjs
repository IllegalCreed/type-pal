function identifiedDraw(draw) {
  return (
    typeof draw?.scene === 'string' &&
    draw.scene.length > 0 &&
    Number.isSafeInteger(draw.sceneVisit) &&
    draw.sceneVisit > 0 &&
    Number.isSafeInteger(draw.renderId) &&
    draw.renderId > 0
  )
}

/** A move can commit just before a new scene replaces it. Only the obligation
 * to draw that position is discharged; the caller still checks the movement.
 */
export function movementDrawOpportunity(trace, move) {
  if (trace.overflow !== false || !Array.isArray(trace.errors) || trace.errors.length) return null
  const draws = trace.worldRenders ?? []
  const before = draws.findLast((draw) => draw.order < move.order)
  const after = draws.find((draw) => draw.order > move.order)
  // The recorder advances visits on scene changes even when no render occurs.
  // Only render IDs must be consecutive across the move.
  if (
    !identifiedDraw(before) ||
    !identifiedDraw(after) ||
    before.scene !== move.scene ||
    before.sceneVisit !== move.sceneVisit ||
    after.sceneVisit <= move.sceneVisit ||
    after.scene === move.scene ||
    after.previousRenderId !== before.renderId ||
    after.renderId !== before.renderId + 1
  )
    return null
  const boundaries = (trace.events ?? []).filter(
    (event) =>
      event.kind === 'scene-lifecycle' &&
      event.order > move.order &&
      event.order < after.order &&
      event.scene === after.scene &&
      event.sceneVisit === after.sceneVisit,
  )
  if (boundaries.some((event) => event.phase === 'failed')) return null
  const materialized = boundaries.filter((event) => event.phase === 'materialized')
  const ready = boundaries.filter((event) => event.phase === 'ready')
  if (materialized.length !== 1 || ready.length !== 1 || materialized[0].order >= ready[0].order)
    return null
  return {
    kind: 'scene-exit-before-draw',
    commit: move.order,
    before: before.order,
    after: after.order,
    from: { scene: move.scene, visit: move.sceneVisit },
    to: { scene: after.scene, visit: after.sceneVisit },
    materialized: materialized[0].order,
    ready: ready[0].order,
  }
}
