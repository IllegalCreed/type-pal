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
