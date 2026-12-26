import assert from 'node:assert/strict'
import { POOL_END } from './baihe-pool-route.mjs'
import { compareRedKing } from './baihe-red-king-compare.mjs'
import { RED_KING_END } from './baihe-red-king-route.mjs'
import { publishStoryBattleSplit } from './story-battle-split.mjs'

await publishStoryBattleSplit(
  {
    compare: compareRedKing,
    fragment: '051',
    start: POOL_END,
    end: RED_KING_END,
    scenes: ['s059'],
    firstEvent: 'outside-red-king-control',
    lastEvent: 'earth-orb-control',
    worldPages: 17,
    battlePages: 0,
    messageWitnesses(witnesses) {
      const text = witnesses.filter((q) => q.id === 'orb' || q.id.startsWith('settlement-'))
      assert(text.length > 1 && text.at(-1).id === 'orb')
      return text
    },
  },
  process.argv.slice(2),
)
