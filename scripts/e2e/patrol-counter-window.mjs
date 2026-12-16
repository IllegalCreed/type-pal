import assert from 'node:assert/strict'

// An actor-render can span several world clocks. A cut through an open
// motion slot need not coincide with a render, so keep the last real clock.
export function patrolPrefix(trace, through) {
  const clocks = trace.worldRenders.filter((e) => e.order <= through)
  return {
    ...trace,
    renderScope: { ...trace.renderScope, throughOrder: through },
    worldRenders: clocks,
    causes: trace.causes.filter((e) => e.order <= through),
    events: trace.events
      .filter((e) => e.order <= through)
      .map((e) => {
        if (
          e.kind !== 'actor-render' ||
          e.throughRenderId === undefined ||
          e.throughOrder <= through
        )
          return e
        const end = clocks.findLast(
          (c) => c.renderId >= e.renderId && c.renderId <= e.throughRenderId,
        )
        assert(end, 'real span prefix lacks retained clock')
        return {
          ...e,
          throughRenderId: end.renderId,
          throughOrder: end.order,
          throughAtMs: end.atMs,
        }
      }),
  }
}

function firstVisit(trace, binding, draws) {
  const visit = draws[0].sceneVisit,
    last = trace.worldRenders.findLast((e) => e.scene === binding.scene && e.sceneVisit === visit)
  assert(last, 'actual first visit world draw missing')
  return patrolPrefix(trace, last.order)
}

export function patrolBindingThrough(original, game, reforge) {
  const through = reforge.renderScope.throughOrder
  return {
    ...original,
    sourceCalls: original.sourceCalls.filter((c) => c.to <= game.renderScope.throughOrder),
    gameDraws: original.gameDraws.filter((d) => d.order <= game.renderScope.throughOrder),
    draws: original.draws.filter((d) => d.order <= through),
    runs: original.runs
      .filter((run) =>
        reforge.causes.some((e) => e.phase === 'run-started' && e.runId === run.runId),
      )
      .map((run) => ({
        ...run,
        outcome: 'proved-prefix',
        leaves: run.leaves
          .filter((leaf) => leaf.command <= through)
          .map((leaf) => ({
            ...leaf,
            completed: leaf.completed > through ? null : leaf.completed,
          })),
      })),
  }
}

export function firstPatrolVisit(game, reforge, original) {
  const source = firstVisit(game, original, original.gameDraws)
  const authored = firstVisit(reforge, original, original.draws)
  return {
    game: source,
    reforge: authored,
    binding: patrolBindingThrough(original, source, authored),
  }
}
