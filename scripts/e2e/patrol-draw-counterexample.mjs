import assert from 'node:assert/strict'
import { scopeNpcStoryTrace } from './npc-story-scope.mjs'

// Borrow a different, already drawn frame from the same sprite and visit.
// Keep the actual dimensions so that resource validation alone cannot reject it.
function sameSizeFramePair(trace, scope, id) {
  const previous = new Map()
  for (const event of trace.events) {
    if (
      event.kind !== 'actor-render' ||
      event.id !== id ||
      event.scene !== 's004' ||
      event.source !== 'render:world' ||
      event.state.drawStatus !== 'drawn' ||
      event.order <= scope.afterOrder ||
      event.order > scope.throughOrder
    )
      continue
    const { resourceAssetId, geometry, frame, frameResourceId } = event.state
    if (!Number.isSafeInteger(frameResourceId) || !Number.isSafeInteger(frame)) continue
    const key = JSON.stringify([event.sceneVisit, resourceAssetId, geometry.worldRect.slice(2)])
    const earlier = previous.get(key)
    if (
      earlier &&
      earlier.state.frame !== frame &&
      earlier.order < event.order &&
      earlier.state.frameResourceId < event.order
    )
      return { draw: event, replacement: earlier }
    previous.set(key, event)
  }
  assert.fail(`need two differently indexed, equally sized ${id} draws in one visit`)
}

export function substitutePatrolFrame(
  reforge,
  id,
  afterOrder = reforge.trace.renderScope.afterOrder,
) {
  const scope = reforge.trace.renderScope
  const { draw, replacement } = sameSizeFramePair(
    reforge.rawTrace,
    { afterOrder: Math.max(afterOrder, scope.afterOrder), throughOrder: scope.throughOrder },
    id,
  )
  const variant = {
    ...reforge.rawTrace,
    events: reforge.rawTrace.events.map((event) =>
      event === draw
        ? {
            ...event,
            state: {
              ...event.state,
              frame: replacement.state.frame,
              frameResourceId: replacement.state.frameResourceId,
            },
          }
        : event,
    ),
  }
  const scoped = scopeNpcStoryTrace(variant, reforge.report.storyScope)
  return { draw, replacement, rawTrace: variant, trace: scoped }
}
