import assert from 'node:assert/strict'
import { compareAbbot } from './jade-abbot-compare.mjs'
import { ABBOT_END, ABBOT_SCENES } from './jade-abbot-route.mjs'
import { HALL_END } from './jade-courtyard-route.mjs'
import { publishStoryBattleSplit } from './story-battle-split.mjs'

await publishStoryBattleSplit({
  compare: compareAbbot,
  fragment: '043',
  start: HALL_END,
  end: ABBOT_END,
  scenes: ABBOT_SCENES,
  firstEvent: 'outside-abbot-control',
  lastEvent: 'vanished-temple-control',
  battlePages: 0,
  worldPages: 56,
  messageWitnesses(witnesses) {
    const items = witnesses.filter((w) => w.id === 'robe' || w.id === 'bead')
    assert.deepEqual(
      items.map((w) => w.id),
      ['robe', 'bead'],
    )
    return items
  },
})
