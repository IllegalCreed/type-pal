import assert from 'node:assert/strict'
import { RECOVERY_END } from './baihe-recovery-route.mjs'
import { compareJadeGate } from './jade-gate-compare.mjs'
import { JADE_END, TEMPLE_PATH } from './jade-gate-route.mjs'
import { publishStoryBattleSplit } from './story-battle-split.mjs'

await publishStoryBattleSplit({
  compare: compareJadeGate,
  fragment: '041',
  start: RECOVERY_END,
  end: JADE_END,
  scenes: TEMPLE_PATH,
  firstEvent: 'han-family-trio-control',
  lastEvent: 'jade-gate-control',
  battlePages: 0,
  worldPages: 26,
  messageWitnesses(witnesses) {
    const rewards = witnesses.filter(({ id }) => id.startsWith('cave-reward-'))
    assert.equal(rewards.length, 2)
    return rewards
  },
})
