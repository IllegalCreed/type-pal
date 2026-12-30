import assert from 'node:assert/strict'
import { storyComparators } from './story-comparison-registry.mjs'

export function chapterSplitOptions(
  spec,
  {
    worldPages = spec.pages ?? spec.visits.reduce((sum, v) => sum + v.pages, 0),
    battlePages = spec.battlePages ?? 0,
    message = (id) => id.startsWith('prompt-'),
  } = {},
) {
  const { fragment } = spec
  const compare = storyComparators.get(fragment)
  assert.equal(typeof compare, 'function')
  return {
    compare,
    fragment,
    start: spec.start,
    end: spec.end,
    scenes: Object.keys(spec.maps),
    firstEvent: spec.startEvent,
    lastEvent: spec.endEvent,
    battlePages,
    worldPages,
    messageWitnesses(witnesses, { openingAtMs }) {
      assert.equal(witnesses[0].id, spec.startEvent)
      assert.equal(witnesses.at(-1).id, spec.endEvent)
      const extra = witnesses.filter((q) => message(q.id))
      if (worldPages || extra.length) return extra
      return [{ id: spec.startEvent, atMs: Math.max(openingAtMs, witnesses[0].atMs) }]
    },
  }
}
