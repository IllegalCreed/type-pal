import { publishStoryBattleSplit } from './story-battle-split.mjs'
import { encounterEnd } from './suzhou-encounter-route.mjs'
import { compareSuzhouRescue } from './suzhou-rescue-compare.mjs'
import { CITY, RESCUE_SCENES } from './suzhou-rescue-route.mjs'

await publishStoryBattleSplit({
  compare: compareSuzhouRescue,
  fragment: '026',
  start: encounterEnd('game'),
  end: CITY,
  scenes: RESCUE_SCENES,
  firstEvent: 'bound-yueru-control',
  lastEvent: 'suzhou-gate-control',
  battlePages: 4,
  worldPages: 44,
})
