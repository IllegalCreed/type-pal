import assert from 'node:assert/strict'
import { guiyinMain } from './guiyin-chapter.mjs'
import { guiyinComparators } from './guiyin-chapter-checks.mjs'
import { doors } from './guiyin-doors.mjs'
import { guide } from './guiyin-guide.mjs'
import { maidens } from './guiyin-maidens.mjs'
import { plea } from './guiyin-plea.mjs'
import { publishStoryBattleSplit } from './story-battle-split.mjs'

const [fragment, ...paths] = process.argv.slice(2)
const spec = [...guiyinMain.map(([route]) => route), maidens, plea, doors, guide].find(
  (s) => s.fragment === fragment,
)
assert(spec, 'expected a Guiyin fragment and six recording/output paths')
const pages = {
  '053': 7,
  '053-maidens': 4,
  '053-plea': 2,
  '055': 5,
  '061-doors': 2,
  '062': 38,
  '065-guide': 5,
}
const settlements = {
  '056': [1383, 1381],
  '058': [1408, 1409],
  '060': [1431, 1433, 1435, 1436, 1437],
  '064': [1513, 1513, 1512, 1511, 1510, 1509, 1507],
}

await publishStoryBattleSplit(
  {
    compare: guiyinComparators.get(fragment),
    fragment,
    start: spec.start,
    end: spec.end,
    scenes: Object.keys(spec.maps),
    firstEvent: spec.startEvent,
    lastEvent: spec.endEvent,
    battlePages: fragment === '062' ? 8 : 0,
    worldPages: pages[fragment] ?? 0,
    messageWitnesses(witnesses, { openingAtMs }) {
      assert.equal(witnesses[0].id, spec.startEvent)
      const notices = witnesses.filter(({ id }) => id.startsWith('cave-reward-'))
      const ids = settlements[fragment] ?? []
      assert.deepEqual(
        notices.map(({ id }) => id),
        ids.map((actor, i) => `cave-reward-e${actor}-${i - ids.indexOf(actor)}`),
      )
      if (notices.length || pages[fragment]) return notices
      // A quiet leg still needs visible field pixels between its two
      // handoffs. Check each fade after it has revealed the destination.
      return witnesses.slice(0, -1).map(({ id, atMs }, i) => {
        if (!i) return { id, atMs: Math.max(atMs, openingAtMs) }
        assert.equal(id, `reveal-${i}`)
        return { id, atMs: atMs + 250 }
      })
    },
  },
  paths,
)
