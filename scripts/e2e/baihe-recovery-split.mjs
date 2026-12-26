import { INGREDIENTS_END } from './baihe-ingredients-route.mjs'
import { compareBaiheRecovery } from './baihe-recovery-compare.mjs'
import { RECOVERY_END } from './baihe-recovery-route.mjs'
import { publishStoryBattleSplit } from './story-battle-split.mjs'

await publishStoryBattleSplit({
  compare: compareBaiheRecovery,
  fragment: '040',
  start: INGREDIENTS_END,
  end: RECOVERY_END,
  scenes: ['s052', 's053'],
  firstEvent: 'six-spirit-pill-control',
  lastEvent: 'han-family-trio-control',
  // Abao is already stirring before the first step. Keep that animation
  // and align by the controllable courtyard entry, as for dialogue.
  battlePages: 0,
  worldPages: 28,
  messageWitnesses(witnesses) {
    return witnesses
      .filter(({ id }) => id.startsWith('notice-'))
      .map(({ id, atMs }) => ({ id, atMs: atMs + 300 }))
  },
})
