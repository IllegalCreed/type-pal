import assert from 'node:assert/strict'
import { comparePassage } from './baihe-passage-compare.mjs'
import { PASSAGE_END, PASSAGE_SCENES } from './baihe-passage-route.mjs'
import { ABBOT_END } from './jade-abbot-route.mjs'
import { publishStoryBattleSplit } from './story-battle-split.mjs'

await publishStoryBattleSplit({
  compare: comparePassage,
  fragment: '044',
  start: ABBOT_END,
  end: PASSAGE_END,
  scenes: PASSAGE_SCENES,
  firstEvent: 'vanished-temple-control',
  lastEvent: 'cemetery-entrance-control',
  battlePages: 0,
  worldPages: 0,
  messageWitnesses(witnesses) {
    const rewards = witnesses.filter((w) => w.id.startsWith('cave-reward-'))
    assert.deepEqual(
      rewards.map((w) => w.id),
      [
        'cave-reward-e1182-0',
        'cave-reward-e1213-0',
        'cave-reward-e1217-0',
        'cave-reward-e1217-1',
        'cave-reward-e1217-2',
      ],
    )
    return rewards
  },
})
