import { publishStoryBattleSplit } from './story-battle-split.mjs'
import { compareSuzhouArena } from './suzhou-arena-compare.mjs'
import { ARENA_END, ARENA_SCENES } from './suzhou-arena-route.mjs'
import { JINYUAN_END } from './suzhou-jinyuan-route.mjs'

await publishStoryBattleSplit({
  compare: compareSuzhouArena,
  fragment: '028',
  start: JINYUAN_END,
  end: ARENA_END,
  scenes: ARENA_SCENES,
  firstEvent: 'jinyuan-farewell-control',
  lastEvent: 'before-arena-greeting',
  battlePages: 0,
  worldPages: 19,
})
