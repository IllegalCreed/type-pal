import assert from 'node:assert/strict'
import { RED_KING_END } from './baihe-red-king-route.mjs'
import { compareReturn } from './baihe-return-compare.mjs'
import { RETURN_END, RETURN_SCENES } from './baihe-return-route.mjs'
import { publishStoryBattleSplit } from './story-battle-split.mjs'

await publishStoryBattleSplit({
  compare: compareReturn,
  fragment: '052',
  start: RED_KING_END,
  end: RETURN_END,
  scenes: RETURN_SCENES,
  firstEvent: 'earth-orb-control',
  lastEvent: 'back-in-baihe-control',
  battlePages: 0,
  worldPages: 0,
  messageWitnesses(witnesses) {
    const landings = witnesses.filter((q) => q.id.startsWith('return-'))
    assert.deepEqual(
      landings.map((q) => q.id),
      RETURN_SCENES.slice(1).map((s) => `return-${s}`),
    )
    return landings
  },
})
