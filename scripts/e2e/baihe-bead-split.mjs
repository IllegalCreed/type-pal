import assert from 'node:assert/strict'
import { compareBead } from './baihe-bead-compare.mjs'
import { BEAD_END, BEAD_SCENES, CEMETERY_END } from './baihe-bead-route.mjs'
import { publishStoryBattleSplit } from './story-battle-split.mjs'

await publishStoryBattleSplit({
  compare: compareBead,
  fragment: '045',
  start: CEMETERY_END,
  end: BEAD_END,
  scenes: BEAD_SCENES,
  firstEvent: 'cemetery-entrance-control',
  lastEvent: 'tomb-entrance-control',
  battlePages: 0,
  worldPages: 1,
  messageWitnesses(witnesses) {
    const items = witnesses.filter(
      (w) => w.id.startsWith('cave-reward-') || w.id.startsWith('bead-'),
    )
    assert.deepEqual(
      items.map((q) => q.id),
      ['cave-reward-e1222-0', 'bead-grid', 'bead-leader', 'bead-focus', 'bead-swapped'],
    )
    return items
  },
})
