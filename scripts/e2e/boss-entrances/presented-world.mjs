import { isDeepStrictEqual } from 'node:util'

/**
 * The foreground observer keeps only changes to the submitted world. A render
 * can repeat that view, but cannot reach back past a newer draw. A scene hook
 * can arrive after the first submission, so bind before slicing visits.
 */
export function bindPresentedWorld(events) {
  const bindings = new Map()
  let current
  for (const event of events) {
    if (event.kind === 'world-drawn') current = event
    if (
      event.kind === 'world-render' &&
      current &&
      current.scene === event.scene &&
      current.order < event.order &&
      event.view === current.order
    )
      bindings.set(event, current)
  }
  return bindings
}

// For intervals that require an exposed scene throughout. Scripted fades
// and films have separate visibility rules.
export function exposedWorld(bindings, render) {
  const view = bindings.get(render)
  const layer = render.backdrop
  return view?.visible && layer?.textured && !layer.dark ? view : undefined
}

// A sprite can overlap the final four rows and still fail the event viewport
// test. Its selected pose proves a movement step, never a submitted sprite.
export function isBottomEdgeCull(actor, camera, game) {
  const { position, rect, cullVy } = actor
  if (
    !game &&
    (actor.reason !== 'event-viewport' ||
      !isDeepStrictEqual(actor.eventViewport, [320, 200]) ||
      actor.height !== 0)
  )
    return false
  if (
    !Array.isArray(rect) ||
    rect.length !== 4 ||
    !rect.every(Number.isSafeInteger) ||
    rect[2] <= 0 ||
    rect[3] <= 0
  )
    return false
  const [left, top, width, height] = rect
  const screenY = top - camera[1]
  return (
    left < camera[0] + 320 &&
    left + width > camera[0] &&
    screenY < 200 &&
    cullVy === screenY + 4 &&
    cullVy >= 200 &&
    isDeepStrictEqual(position, [left + Math.floor(width / 2), top + height - 7])
  )
}
