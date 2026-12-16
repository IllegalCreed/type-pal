import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'

// A repeated position does not identify the observation that supplied it.
export function latestRouteActor(trace, event, id) {
  const actor = trace.events.findLast(
    (value) =>
      value.kind === 'actor' &&
      value.id === id &&
      value.scene === event.scene &&
      value.sceneVisit === event.sceneVisit &&
      value.order < event.order,
  )
  assert(
    actor &&
      event.poses?.[id]?.commitOrder === actor.order &&
      same(event.poses[id].state, actor.state),
    `route lost latest same-visit source actor ${id}`,
  )
  return actor.state
}
