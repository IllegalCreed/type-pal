import assert from 'node:assert/strict'
import { compareCrypt, compareTomb } from './baihe-tomb-compare.mjs'
import { TOMB_SCENES } from './baihe-tomb-route.mjs'
import { crypt, tomb } from './baihe-tomb-walk.mjs'
import { publishStoryBattleSplit } from './story-battle-split.mjs'

const [fragment, ...paths] = process.argv.slice(2)
const spec = [tomb, crypt].find((s) => s.fragment === fragment)
assert(spec, 'expected 046 or 047 and the six recording/output paths')
await publishStoryBattleSplit(
  {
    compare: spec === tomb ? compareTomb : compareCrypt,
    fragment,
    start: spec.start,
    end: spec.terminal,
    scenes: TOMB_SCENES,
    firstEvent: spec.startEvent,
    lastEvent: spec.endEvent,
    battlePages: 0,
    worldPages: 0,
    messageWitnesses(witnesses) {
      const rewards = witnesses.filter((q) => q.id.startsWith('cave-reward-'))
      assert.deepEqual(
        rewards.map((q) => q.id).sort(),
        spec.battle.encounters.map(([, id]) => `cave-reward-e${id}-0`).sort(),
      )
      return rewards
    },
  },
  paths,
)
