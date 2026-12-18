import { publishStoryBattleSplit } from './story-battle-split.mjs'
import { compareSuzhouEncounter } from './suzhou-encounter-compare.mjs'
import { encounterEnd, SCENES, START } from './suzhou-encounter-route.mjs'

await publishStoryBattleSplit({
  compare: compareSuzhouEncounter,
  fragment: '025',
  start: START,
  end: encounterEnd('game'),
  scenes: SCENES,
  firstEvent: 'suzhou-dock-control',
  lastEvent: 'bound-yueru-control',
  battlePages: 5,
  worldPages: 26,
})
