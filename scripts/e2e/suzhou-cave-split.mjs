import assert from 'node:assert/strict'
import { publishStoryBattleSplit } from './story-battle-split.mjs'
import { compareSuzhouCave } from './suzhou-cave-compare.mjs'
import { checkCaveDropColors } from './suzhou-cave-drop-color.mjs'
import { CAVE_END, CAVE_SCENES } from './suzhou-cave-route.mjs'
import { XIAOHUI_END } from './suzhou-xiaohui-route.mjs'

await publishStoryBattleSplit({
  compare: compareSuzhouCave,
  fragment: '033',
  start: XIAOHUI_END,
  end: CAVE_END,
  scenes: CAVE_SCENES,
  firstEvent: 'cave-entrance-control',
  lastEvent: 'serpent-approach-control',
  battlePages: 0,
  worldPages: 0,
  checkMessagePixels: checkCaveDropColors,
  messageWitnesses(witnesses) {
    const rewards = witnesses.filter(({ id }) => id.startsWith('cave-reward-'))
    const drops = witnesses.filter(({ id }) => id.startsWith('cave-drop-'))
    assert.equal(rewards.length, 26)
    assert.equal(drops.length, 4)
    const messages = [...rewards, ...drops].sort((a, b) => a.atMs - b.atMs)
    assert.equal(new Set(messages.map(({ id }) => id)).size, messages.length)
    return messages
  },
})
