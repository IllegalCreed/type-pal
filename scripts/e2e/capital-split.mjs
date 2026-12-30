import assert from 'node:assert/strict'
import { capitalStories } from './capital-routes.mjs'
import { publishStoryBattleSplit } from './story-battle-split.mjs'
import { chapterSplitOptions } from './story-chapter-split.mjs'
import { directStoryCommand } from './story-journey.mjs'

export function capitalSplitOptions(spec) {
  assert(capitalStories.includes(spec))
  return chapterSplitOptions(spec)
}
if (directStoryCommand(import.meta.url)) {
  const [fragment, ...paths] = process.argv.slice(2)
  const spec = capitalStories.find((q) => q.fragment === fragment)
  assert(spec)
  await publishStoryBattleSplit(capitalSplitOptions(spec), paths)
}
