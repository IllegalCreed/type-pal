import assert from 'node:assert/strict'

export const gameScene = ({ scene }) => Number(scene.slice(1)) + 1
export const grid = ([col, row, height]) => ({ col, row, height })

export function gridFromDisk([x, y, half]) {
  return [x + y + half, y - x, 0]
}

export function worldPosition([col, row]) {
  return [16 * (col - row), 8 * (col + row)]
}

export function cameraAt([x, y]) {
  return [x - 160, y - 112]
}

// SDLPal play.c uses the original actor position and twice the vertical distance.
// These routes cross the boundary in one step without an authored anchor override.
export function assertTouchEntry(actor, from, to) {
  const range = (actor.triggerMode - 4) * 32 + 16
  const inside = (point) => {
    const [x, y] = worldPosition(point)
    return Math.abs(x - actor.x) + 2 * Math.abs(y - actor.y) < range
  }
  assert(!inside(from) && inside(to), `expected a step into the touch zone of e${actor.id}`)
}
