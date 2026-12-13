/** Builds a complete renderer packet for tests exercising a recorder at its adapter boundary. */
export function completedWorldDraw({
  engine = 'reforge',
  atMs = performance.now(),
  actors = {},
  ...fields
} = {}) {
  return {
    engine,
    atMs,
    actors,
    view: {
      camera: { x: 0, y: 0 },
      canvasSize: [320, 200],
      transform: [1, 0, 0, 1, 0, 0],
      pixelRounding: engine === 'game' ? 'unrounded' : 'round-after-camera',
    },
    ...fields,
  }
}
