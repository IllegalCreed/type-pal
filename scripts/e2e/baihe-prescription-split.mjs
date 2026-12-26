import { BAIHE_END } from './baihe-arrival-route.mjs'
import { compareBaihePrescription } from './baihe-prescription-compare.mjs'
import { PRESCRIPTION_END } from './baihe-prescription-route.mjs'
import { publishStoryBattleSplit } from './story-battle-split.mjs'

await publishStoryBattleSplit({
  compare: compareBaihePrescription,
  fragment: '038',
  start: BAIHE_END,
  end: PRESCRIPTION_END,
  scenes: ['s049', 's052', 's053'],
  firstEvent: 'baihe-village-control',
  lastEvent: 'courtyard-solo-control',
  openingMotion: 'village-first-step',
  battlePages: 0,
  worldPages: 25,
})
