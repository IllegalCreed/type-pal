export function identifiedDraw(draw) {
  return (
    typeof draw?.scene === 'string' &&
    draw.scene.length > 0 &&
    Number.isSafeInteger(draw.sceneVisit) &&
    draw.sceneVisit > 0 &&
    Number.isSafeInteger(draw.renderId) &&
    draw.renderId > 0
  )
}

// Each recorded world draw increments the ID, even while the world is frozen.
export function isNextWorldDraw(before, after) {
  return (
    identifiedDraw(before) &&
    identifiedDraw(after) &&
    after.previousRenderId === before.renderId &&
    after.renderId === before.renderId + 1
  )
}

// A visit can advance through an intermediate scene without a paint.
export function isSceneDrawBoundary(before, after) {
  return (
    isNextWorldDraw(before, after) &&
    after.scene !== before.scene &&
    after.sceneVisit > before.sceneVisit
  )
}
