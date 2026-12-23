import assert from 'node:assert/strict'
import { publishStoryBattleSplit } from './story-battle-split.mjs'
import { compareSuzhouFox } from './suzhou-fox-compare.mjs'
import { FOX_END } from './suzhou-fox-route.mjs'
import { GUARDIAN_END } from './suzhou-guardian-route.mjs'

await publishStoryBattleSplit({
  compare: compareSuzhouFox,
  fragment: '035',
  start: GUARDIAN_END,
  end: FOX_END,
  scenes: ['s041', 's047'],
  firstEvent: 'guardian-defeated-control',
  lastEvent: 'fox-defeated-control',
  battlePages: 0,
  worldPages: 20,
  messageWitnesses(points) {
    const rewards = points.filter((p) => p.id.startsWith('fox-reward-'))
    assert.equal(rewards.length, 4)
    const key = points.filter((p) => p.id === 'stone-key')
    assert.equal(key.length, 1)
    const feedback = points.filter((p) => p.id.startsWith('fox-feedback-'))
    assert.equal(feedback.length, 2)
    return [...feedback, ...rewards, ...key]
  },
})
