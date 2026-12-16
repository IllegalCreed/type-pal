export const actor = (order, id, position, before, extra = {}) => ({
  kind: 'actor',
  order,
  atMs: order * 100,
  tick: order,
  sceneVisit: 1,
  scene: 's003',
  source: 'observed:commit',
  id,
  before,
  state: { position, visible: true, state: 2, facing: 'down', ...extra },
})

// Minimal actor samples for comparison, not a complete recording. Commit
// and render own different state objects so a bad draw cannot change a move.
export function drawnSample(move, order = move.order + 1) {
  return {
    ...move,
    order,
    kind: 'actor-render',
    source: 'render:world',
    state: { ...structuredClone(move.state), frameSource: 'drawn', drawStatus: 'drawn' },
  }
}
