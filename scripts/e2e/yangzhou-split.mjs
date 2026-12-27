import assert from 'node:assert/strict'
import { publishStoryBattleSplit } from './story-battle-split.mjs'
import { arrival } from './yangzhou-arrival.mjs'
import { yangzhouComparators } from './yangzhou-chapter-checks.mjs'
import { clues } from './yangzhou-clues.mjs'
import { delivery } from './yangzhou-delivery.mjs'
import { exitGate } from './yangzhou-exit-gate.mjs'
import { friends } from './yangzhou-friends.mjs'
import { gates } from './yangzhou-gates.mjs'
import { guests } from './yangzhou-guests.mjs'
import { inn } from './yangzhou-inn.mjs'
import { ji } from './yangzhou-ji.mjs'
import { keeper } from './yangzhou-keeper.mjs'
import { laments } from './yangzhou-laments.mjs'
import { lodging } from './yangzhou-lodging.mjs'
import { mansion } from './yangzhou-mansion.mjs'
import { night } from './yangzhou-night.mjs'
import { passage } from './yangzhou-passage.mjs'
import { patrol } from './yangzhou-patrol.mjs'
import { pickup } from './yangzhou-pickup.mjs'
import { pursuit } from './yangzhou-pursuit.mjs'
import { roof } from './yangzhou-roof.mjs'
import { shops } from './yangzhou-shops.mjs'
import { thief } from './yangzhou-thief.mjs'
import { trial } from './yangzhou-trial.mjs'
import { verdict } from './yangzhou-verdict.mjs'
import { well } from './yangzhou-well.mjs'
import { rooftopWindow } from './yangzhou-window.mjs'
import { yueru } from './yangzhou-yueru.mjs'

const [fragment, ...paths] = process.argv.slice(2)
const spec = [
  arrival,
  shops,
  lodging,
  night,
  inn,
  rooftopWindow,
  patrol,
  roof,
  gates,
  guests,
  pickup,
  laments,
  delivery,
  keeper,
  clues,
  yueru,
  mansion,
  ji,
  pursuit,
  friends,
  thief,
  verdict,
  exitGate,
  well,
  trial,
  passage,
].find((s) => s.fragment === fragment)
assert(spec, 'expected a Yangzhou fragment and six paths')
await publishStoryBattleSplit(
  {
    compare: yangzhouComparators.get(fragment),
    fragment,
    start: spec.start,
    end: spec.end,
    scenes: Object.keys(spec.maps),
    firstEvent: spec.startEvent,
    lastEvent: spec.endEvent,
    battlePages: ['069', '072'].includes(fragment) ? 1 : 0,
    worldPages: spec.visits.reduce((total, visit) => total + visit.pages, 0),
    messageWitnesses(witnesses, { openingAtMs }) {
      if (fragment === '071') {
        const receipts = witnesses.filter((q) => q.id.startsWith('cave-reward-'))
        assert.deepEqual(
          receipts.map((q) => q.id),
          ['cave-reward-e1638-0', 'cave-reward-e1642-0'],
        )
        return receipts
      }
      if (fragment === '070')
        return witnesses
          .slice(0, -1)
          .map(({ id, atMs }) => ({ id, atMs: Math.max(openingAtMs, atMs) }))
      return []
    },
  },
  paths,
)
