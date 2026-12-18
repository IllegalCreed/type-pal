import { publishStoryBattleSplit } from './story-battle-split.mjs'
import { compareSuzhouJinyuan } from './suzhou-jinyuan-compare.mjs'
import { JINYUAN_END, JINYUAN_SCENES } from './suzhou-jinyuan-route.mjs'
import { CITY } from './suzhou-rescue-route.mjs'

await publishStoryBattleSplit({
  compare: compareSuzhouJinyuan,
  fragment: '027',
  start: CITY,
  end: JINYUAN_END,
  scenes: JINYUAN_SCENES,
  firstEvent: 'suzhou-gate-control',
  lastEvent: 'jinyuan-farewell-control',
  battlePages: 0,
  worldPages: 12,
})
