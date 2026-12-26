import { compareBaiheArrival } from './baihe-arrival-compare.mjs'
import { BAIHE_END } from './baihe-arrival-route.mjs'
import { publishStoryBattleSplit } from './story-battle-split.mjs'
import { GATE_END } from './suzhou-gate-route.mjs'

await publishStoryBattleSplit({
  compare: compareBaiheArrival,
  fragment: '037',
  start: GATE_END,
  end: BAIHE_END,
  scenes: ['s048', 's049'],
  firstEvent: 'forest-farewell-control',
  lastEvent: 'baihe-village-control',
  openingMotion: 'forest-first-step',
  battlePages: 0,
  worldPages: 0,
  // This walk has no dialogue. Inspect the lit scenery at both actors,
  // before the blackout and after the village has started to brighten.
  messageWitnesses(witnesses) {
    return witnesses.slice(1).map(({ id, atMs }) => {
      if (id === 'village-reveal') return { id: 'village-ramp', atMs: atMs + 250 }
      if (id === 'forest-portal' || id === 'baihe-village-control') return { id, atMs: atMs - 210 }
      return { id, atMs }
    })
  },
})
