import { publishStoryBattleSplit } from './story-battle-split.mjs'
import { SERPENT_END } from './suzhou-serpent-route.mjs'
import { compareSuzhouXiaohui } from './suzhou-xiaohui-compare.mjs'
import { XIAOHUI_END, XIAOHUI_SCENES } from './suzhou-xiaohui-route.mjs'

await publishStoryBattleSplit({
  compare: compareSuzhouXiaohui,
  fragment: '032',
  start: SERPENT_END,
  end: XIAOHUI_END,
  scenes: XIAOHUI_SCENES,
  firstEvent: 'hillside-partners-control',
  lastEvent: 'cave-entrance-control',
  battlePages: 0,
  worldPages: 16,
})
