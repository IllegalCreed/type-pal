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

// Visits can advance through an intermediate scene without a paint.
// Render IDs advance exactly once per recorded world draw.
export function isSceneDrawBoundary(before, after) {
  return (
    identifiedDraw(before) &&
    identifiedDraw(after) &&
    after.scene !== before.scene &&
    after.sceneVisit > before.sceneVisit &&
    after.previousRenderId === before.renderId &&
    after.renderId === before.renderId + 1
  )
}
