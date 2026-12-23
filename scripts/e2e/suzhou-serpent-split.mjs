import { publishStoryBattleSplit } from './story-battle-split.mjs'
import { ALARM_END } from './suzhou-alarm-route.mjs'
import { compareSuzhouSerpent } from './suzhou-serpent-compare.mjs'
import { SERPENT_END, SERPENT_SCENES } from './suzhou-serpent-route.mjs'

await publishStoryBattleSplit({
  compare: compareSuzhouSerpent,
  fragment: '031',
  start: ALARM_END,
  end: SERPENT_END,
  scenes: SERPENT_SCENES,
  firstEvent: 'hall-alarm-control',
  lastEvent: 'hillside-partners-control',
  battlePages: 3,
  worldPages: 42,
})
