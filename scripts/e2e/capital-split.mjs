import assert from 'node:assert/strict'
import { capitalStories } from './capital-routes.mjs'
import { publishStoryBattleSplit } from './story-battle-split.mjs'
import { storyComparators } from './story-comparison-registry.mjs'
import { directStoryCommand } from './story-journey.mjs'

export function capitalSplitOptions(spec) {
  const { fragment } = spec
  assert(capitalStories.includes(spec))
  const compare = storyComparators.get(fragment)
  assert.equal(typeof compare, 'function')
  const worldPages = spec.pages ?? spec.visits.reduce((sum, v) => sum + v.pages, 0)
  return {
    compare,
    fragment,
    start: spec.start,
    end: spec.end,
    scenes: Object.keys(spec.maps),
    firstEvent: spec.startEvent,
    lastEvent: spec.endEvent,
    battlePages: spec.battlePages ?? 0,
    worldPages,
    messageWitnesses(witnesses, { openingAtMs }) {
      assert.equal(witnesses[0].id, spec.startEvent)
      assert.equal(witnesses.at(-1).id, spec.endEvent)
      const extra = witnesses.filter((q) => q.id.startsWith('prompt-'))
      if (worldPages || extra.length) return extra
      return [{ id: spec.startEvent, atMs: Math.max(openingAtMs, witnesses[0].atMs) }]
    },
  }
}
if (directStoryCommand(import.meta.url)) {
  const [fragment, ...paths] = process.argv.slice(2)
  const spec = capitalStories.find((q) => q.fragment === fragment)
  assert(spec)
  await publishStoryBattleSplit(capitalSplitOptions(spec), paths)
}
