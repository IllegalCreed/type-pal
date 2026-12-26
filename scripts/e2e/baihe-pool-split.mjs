import assert from 'node:assert/strict'
import { compareBridges, comparePool, compareSkull } from './baihe-pool-compare.mjs'
import { bridges, passage, skull } from './baihe-pool-march.mjs'
import { POOL_BATTLES } from './baihe-pool-route.mjs'
import { publishStoryBattleSplit } from './story-battle-split.mjs'

const [fragment, ...paths] = process.argv.slice(2)
const spec = [bridges, passage, skull].find((s) => s.fragment === fragment)
assert(spec, 'expected 049, 050 or 050-skull and the six recording/output paths')
await publishStoryBattleSplit(
  {
    compare: spec === bridges ? compareBridges : spec === passage ? comparePool : compareSkull,
    fragment,
    start: spec.start,
    end: spec.end,
    scenes: ['s059'],
    firstEvent: spec.startEvent,
    lastEvent: spec.endEvent,
    battlePages: 0,
    worldPages: 0,
    messageWitnesses(witnesses) {
      const text = witnesses.filter(
        (q) => q.id.startsWith('cave-reward-') || q.id.startsWith('dlg.'),
      )
      const expected =
        spec === skull
          ? ['dlg.4359', 'dlg.4360']
          : spec === passage
            ? POOL_BATTLES.encounters.map(([, n]) => `cave-reward-e${n}-0`)
            : []
      assert.deepEqual(
        text.map((q) => q.id),
        expected,
      )
      if (spec !== bridges) return text
      // Five observable press frames anchor the picture checks on this silent leg.
      const pads = witnesses.filter((q) => q.id.startsWith('press-'))
      assert.deepEqual(
        pads.map((q) => q.id),
        [995, 1028, 1018, 1023, 1031].map((n) => `press-${n}`),
      )
      return pads
    },
  },
  paths,
)
