import { fieldLeg } from './baihe-bridges-route.mjs'
import { readBaiheParent } from './baihe-parent.mjs'
import { observe } from './baihe-services.mjs'
import { outskirts } from './guiyin-outskirts.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'

// The two approved, independently restored main saves predate the optional
// directions. Other producers must prove their entire same-engine ancestry.
export function readOutskirts(engine, from) {
  return readBaiheParent(engine, from, {
    id: outskirts.fragment,
    entry: outskirts.entry,
    end: outskirts.end,
    read: outskirts.readStart,
    accepted: {
      game: '14c37f8cff5890b70f03c443cf9bceefc0bb29b0495e3c2f915a212132f8dfeb',
      reforge: '4759b53dd6a41ea2e5ccf34c55846b4980bdfaf34c6e75cc80aa4a906478fa88',
    },
  })
}

export const arrival = {
  name: 'yangzhou-arrival',
  entry: 'yangzhou-arrival',
  fragment: '066',
  start: outskirts.end,
  end: { scene: 's093', position: [82, 31], facing: 'up' },
  startEvent: outskirts.endEvent,
  endEvent: 'yangzhou-lobby',
  ranges: [
    [83, 1570, 1572],
    [79, 1497, 1504],
    [82, 1545, 1569],
    [93, 1723, 1759],
  ],
  maps: { s083: 'map-078', s079: 'map-079', s082: 'map-079', s093: 'map-086' },
  contacts: [
    ['s083', 1571],
    ['s079', 1500],
    ['s082', 1547],
  ],
  visits: [{ leg: 1, owner: 1500, pages: 1, first: 13230, last: 13271 }],
  walks: [
    fieldLeg('south-gate', outskirts.end.position, 'U2', [104, 78], 'ready', 's083', 's079'),
    fieldLeg('inspect-travellers', [104, 78], 'U9 L15 U7', [89, 62], 'dialogue', 's079'),
    fieldLeg('inn-door', [88, 58], 'U34 L31 U15', [82, 31], 'ready', 's082', 's093'),
  ],
  freshStep: fieldLeg('lobby-readback', [82, 31], 'U1', [82, 30], 'ready', 's093'),
  freshFacing: 'up',
  traceConfig: 'scripts/e2e/yangzhou.config.mts',
  readStart: readOutskirts,
  verifyStart: outskirts.verifyStart,
}

export async function runArrival(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    ...arrival,
    args,
    live,
    end: () => arrival.end,
    fresh: arrival.freshStep,
    scenes: Object.keys(arrival.maps),
    maps: [78, 79, 86],
    beats: [0],
    observation: (engine) => observe(engine, arrival),
    async story({ engine, page, walk, control, advance }) {
      if (!live || live.chapterEntry) await unlockCaveAudio(page, engine, 33)
      await walk(arrival.walks[0])
      await walk(arrival.walks[1])
      await advance('warn-travellers', 1)
      // The guards and L13244–13270 carry the party through the gate.
      await control({ scene: 's082', position: [88, 58], facing: 'up' })
      await walk(arrival.walks[2])
    },
  })
}
if (directStoryCommand(import.meta.url)) await runArrival()
