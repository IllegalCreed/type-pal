import assert from 'node:assert/strict'
import { publishStoryBattleSplit } from './story-battle-split.mjs'
import { CAVE_END } from './suzhou-cave-route.mjs'
import { compareSuzhouGuardian } from './suzhou-guardian-compare.mjs'
import { GUARDIAN_END } from './suzhou-guardian-route.mjs'

await publishStoryBattleSplit({
  compare: compareSuzhouGuardian,
  fragment: '034',
  start: CAVE_END,
  end: GUARDIAN_END,
  scenes: ['s041'],
  firstEvent: 'serpent-approach-control',
  lastEvent: 'guardian-defeated-control',
  battlePages: 1,
  worldPages: 4,
  messageWitnesses(points) {
    const rewards = points.filter((p) => p.id.startsWith('guardian-reward-'))
    assert.equal(rewards.length, 7)
    return rewards
  },
})
