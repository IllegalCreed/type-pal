import { compareInnAmbush } from './inn-ambush-compare.mjs'
import { INN_AMBUSH_END, INN_AMBUSH_SCENES, INN_AMBUSH_START } from './inn-ambush-route.mjs'
import { publishStoryBattleSplit } from './story-battle-split.mjs'

await publishStoryBattleSplit({
  compare: compareInnAmbush,
  fragment: '022',
  start: INN_AMBUSH_START,
  end: INN_AMBUSH_END,
  scenes: INN_AMBUSH_SCENES,
  firstEvent: 'inn-door-control',
  lastEvent: 'upstairs-control',
  battlePages: 20,
  worldPages: 17,
})
