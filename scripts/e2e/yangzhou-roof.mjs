import { POOL_SOURCES } from './baihe-bridges-route.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'
import { observeThief } from './yangzhou-inn.mjs'
import { patrol } from './yangzhou-patrol.mjs'
import { playThiefBattle } from './yangzhou-thief-driver.mjs'
import { thiefFiles } from './yangzhou-thief-oracle.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const landing = point('s086', 58, -12, 'down')
export const roof = branch(patrol, {
  fragment: '072',
  name: 'yangzhou-roof',
  endEvent: 'thief-escapes-at-dawn',
  track: 36,
  end: landing,
  ranges: [
    [98, 1788, 1793, 91],
    [85, 1618, 1623, 92],
    [86, 1624, 1634, 93],
  ],
  legs: [
    ['northern-stairs', 'D9', [55, -26], 1791, 's085'],
    ['cross-eaves', 'D8 R22 U14 L1 U6', [82, 55], 1621, 's098'],
    ['rooftop-stairs', 'U9', [25, 3], 1793, 's086'],
    ['corner-roof-thief', 'U10 R27 U16 R3', [55, -23], 1629, 's086', 'dialogue', landing],
  ],
  visits: [{ scene: 's086', owner: 1629, leg: 3, pages: 3, first: 13834, last: 13867 }],
  step: ['U1', [58, -13], 'up'],
})

export function runRoof(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    ...roof,
    args,
    live,
    end: () => roof.end,
    fresh: roof.freshStep,
    scenes: Object.keys(roof.maps),
    maps: [91, 92, 93],
    beats: Array(4).fill(0),
    extraSources: [...POOL_SOURCES, ...thiefFiles],
    playBattle: playThiefBattle,
    observation: (engine) => observeThief(engine, roof, 'roof', 's086', 'e1629'),
    async story({ engine, page, report, walk, advance, battle, control }) {
      if (!live) await unlockCaveAudio(page, engine, 36)
      report.before = await readTravelKit(page, engine)
      for (const leg of roof.walks) await walk(leg)
      await advance('cornered-at-night', 1)
      await battle('roof')
      await advance('daybreak', 2)
      await control(roof.end)
      report.after = await readTravelKit(page, engine)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runRoof()
