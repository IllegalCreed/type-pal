import { hike } from './guiyin-hike.mjs'
import { mountainFights, mountainHike, runHike } from './mountain-hike.mjs'
import { playFieldStory } from './mountain-story.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { pearl } from './yangzhou-pearl.mjs'

export const descent = {
  ...mountainHike(pearl, {
    n: 104,
    fragment: '092',
    name: 'yangzhou-descent',
    endEvent: 'forest-track',
  }),
  // Both pursuers can reach [129,32] on the same tick and displace
  // the party between battles. Start at the joint cycle boundary.
  patrol: [1929, 1934, 0],
  track: 82,
  visits: [],
}
export function runDescent(args = process.argv.slice(2), live) {
  return playFieldStory(descent, args, live)
}

export const innTrack = {
  ...hike(descent, {
    fragment: '093',
    name: 'yangzhou-inn-track',
    music: 12,
    endEvent: 'outside-forest-inn',
    ranges: [['s106', 1968, 1989, 'map-101']],
    legs: [['inn-approach', 'D18 R6 D12 R9 D29 L6', 's106', [94, 39]]],
    step: ['left', 'U1', [94, 38], 'up'],
    fights: { ...mountainFights(104), encounters: [], triggerOwners: [] },
  }),
  visits: [],
}
export function runInnTrack(args = process.argv.slice(2), live) {
  return runHike(innTrack, args, live)
}
if (directStoryCommand(import.meta.url)) await runDescent()
