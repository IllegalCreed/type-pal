import { isDeepStrictEqual as equal } from 'node:util'

// One actor-render can cover several world paints. Keep the original range;
// expanding it would let a bad throughRenderId allocate unbounded entries.
export function matchStoryCast(trace) {
  const byActor = new Map()
  for (const event of trace.events) {
    if (event.kind !== 'actor-render') continue
    const rows = byActor.get(event.id) ?? []
    rows.push(event)
    byActor.set(event.id, rows)
  }
  let index = -1
  return (atMs, scene, actor) => {
    while (trace.worldRenders[index + 1]?.atMs <= atMs) index++
    const render = trace.worldRenders[index]
    if (!render || render.scene !== scene) return false
    const draw = byActor
      .get(actor.id)
      ?.findLast(
        (tap) =>
          tap.sceneVisit === render.sceneVisit &&
          tap.scene === render.scene &&
          tap.renderId <= render.renderId &&
          render.renderId <= tap.throughRenderId,
      )
    const state = draw?.state
    return (
      state?.drawStatus === 'drawn' &&
      state.frameResourceId === actor.frameResourceId &&
      state.frame === actor.frame &&
      state.facing === actor.facing &&
      state.drawOrder === actor.drawOrder &&
      equal(state.geometry?.worldRect, actor.rect)
    )
  }
}
