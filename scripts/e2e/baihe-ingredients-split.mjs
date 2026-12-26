import { compareBaiheIngredients } from './baihe-ingredients-compare.mjs'
import { INGREDIENTS_END } from './baihe-ingredients-route.mjs'
import { PRESCRIPTION_END } from './baihe-prescription-route.mjs'
import { publishStoryBattleSplit } from './story-battle-split.mjs'

await publishStoryBattleSplit({
  compare: compareBaiheIngredients,
  fragment: '039',
  start: PRESCRIPTION_END,
  end: INGREDIENTS_END,
  scenes: ['s049', 's052', 's051', 's048'],
  firstEvent: 'courtyard-solo-control',
  lastEvent: 'six-spirit-pill-control',
  openingMotion: 'courtyard-first-step',
  battlePages: 0,
  worldPages: 12,
  messageWitnesses(witnesses) {
    return witnesses
      .filter(({ id }) => id.startsWith('notice-'))
      .map(({ id, atMs }) => ({ id, atMs: atMs + 300 }))
  },
})
