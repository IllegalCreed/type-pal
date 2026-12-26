import assert from 'node:assert/strict'
import { CRYPT_END } from './baihe-crypt-route.mjs'
import { compareGeneral } from './baihe-general-compare.mjs'
import { GENERAL_END, GENERAL_SCENES } from './baihe-general-route.mjs'
import { publishStoryBattleSplit } from './story-battle-split.mjs'

await publishStoryBattleSplit({
  compare: compareGeneral,
  fragment: '048',
  start: CRYPT_END,
  end: GENERAL_END,
  scenes: GENERAL_SCENES,
  firstEvent: 'general-approach-control',
  lastEvent: 'pool-arrival-control',
  battlePages: 0,
  worldPages: 7,
  messageWitnesses(witnesses) {
    const items = witnesses.filter((w) => w.id.startsWith('general-reward-'))
    assert.deepEqual(
      items.map((w) => w.id),
      Array.from({ length: 7 }, (_, i) => `general-reward-${i}`),
    )
    return items
  },
})
