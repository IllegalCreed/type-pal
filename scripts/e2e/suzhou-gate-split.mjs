import { publishStoryBattleSplit } from './story-battle-split.mjs'
import { FOX_END } from './suzhou-fox-route.mjs'
import { compareSuzhouGate } from './suzhou-gate-compare.mjs'
import { GATE_END } from './suzhou-gate-route.mjs'

await publishStoryBattleSplit({
  compare: compareSuzhouGate,
  fragment: '036',
  start: FOX_END,
  end: GATE_END,
  scenes: ['s047', 's048'],
  firstEvent: 'fox-defeated-control',
  lastEvent: 'forest-farewell-control',
  battlePages: 0,
  worldPages: 11,
})
