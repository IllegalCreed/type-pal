import { isDeepStrictEqual as same } from 'node:util'

/** Verify a renderer-cull submission against its own world pass and selected geometry. */
export function proveReforgeEventCull(event, clock, expectedFrame) {
  const pose = event.state ?? event
  const selected = pose.viewportCull
  if (
    selected?.reason !== 'event-viewport' ||
    pose.visible !== true ||
    pose.frame !== null ||
    pose.frameSource !== 'none' ||
    pose.drawStatus !== 'not-drawn' ||
    !clock ||
    !Number.isSafeInteger(event.renderId) ||
    !['renderId', 'sceneVisit', 'scene', 'tick', 'atMs'].every(
      (key) => event[key] === clock[key],
    ) ||
    !Number.isSafeInteger(selected.frame) ||
    selected.frame < 0 ||
    (expectedFrame !== undefined && selected.frame !== expectedFrame) ||
    !Number.isSafeInteger(selected.selectedFrameResourceId) ||
    typeof selected.resourceAssetId !== 'string' ||
    !selected.resourceAssetId ||
    typeof selected.assetId !== 'string' ||
    selected.assetId !== selected.spriteSource ||
    !['down', 'left', 'up', 'right'].includes(selected.facing) ||
    selected.facing !== pose.facing ||
    !Array.isArray(selected.position) ||
    selected.position.length !== 3 ||
    !selected.position.every(Number.isFinite) ||
    !Array.isArray(pose.position) ||
    // Raw poses include height. The normalized draw carries the same two ground axes.
    (pose.position.length !== 2 && pose.position.length !== 3) ||
    !same(selected.position.slice(0, pose.position.length), pose.position)
  )
    return false

  const rect = selected.geometry?.worldRect
  const view = clock.view
  if (
    !Array.isArray(rect) ||
    rect.length !== 4 ||
    !rect.every(Number.isFinite) ||
    !same(pose.geometry?.worldRect, rect) ||
    view?.pixelRounding !== 'round-after-camera'
  )
    return false
  const [x, y, w, h] = rect
  const [col, row, height] = selected.position
  const [scale, ...transform] = view.transform ?? []
  const camera = Array.isArray(view.camera) ? view.camera : [view.camera?.x, view.camera?.y]
  if (
    w <= 0 ||
    h <= 0 ||
    x !== 16 * (col - row) - Math.floor(w / 2) ||
    y !== 8 * (col + row) - 16 * height - h + 7 ||
    camera.length !== 2 ||
    !camera.every(Number.isFinite) ||
    !Number.isFinite(scale) ||
    scale <= 0 ||
    !same(transform, [0, 0, scale, 0, 0]) ||
    !Array.isArray(view.canvasSize) ||
    view.canvasSize.length !== 2
  )
    return false
  const viewport = view.canvasSize.map((length) => length / scale)
  if (
    !viewport.every((length) => Number.isFinite(length) && length > 0) ||
    !same(viewport, selected.eventViewport)
  )
    return false
  const left = Math.round(x - camera[0])
  const top = Math.round(y - camera[1]) + 4
  return left >= viewport[0] || left < -w || top >= viewport[1] || top < -h
}
