import assert from 'node:assert/strict'
import { compareCourtyard } from './jade-courtyard-compare.mjs'
import { COURTYARD_SCENES, HALL_END } from './jade-courtyard-route.mjs'
import { JADE_END } from './jade-gate-route.mjs'
import { publishStoryBattleSplit } from './story-battle-split.mjs'

await publishStoryBattleSplit({
  compare: compareCourtyard,
  fragment: '042',
  start: JADE_END,
  end: HALL_END,
  scenes: COURTYARD_SCENES,
  firstEvent: 'jade-gate-control',
  lastEvent: 'outside-abbot-control',
  battlePages: 0,
  worldPages: 25,
  messageWitnesses(witnesses) {
    const prompts = witnesses.filter((w) => w.id === 'shout')
    assert.equal(prompts.length, 1)
    return prompts
  },
})
