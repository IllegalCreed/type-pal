import { POOL_SOURCES } from './baihe-bridges-route.mjs'
import { toadFiles, toadObserver, toadSource, winToad } from './mountain-toad-battle.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { observeSuzhouBattle, runSuzhouStory } from './suzhou-story.mjs'
import { revisit } from './yangzhou-cave.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const scene = 's103'
const landing = point(scene, 85, 28, 'left')
export const toad = branch(revisit, {
  fragment: '090',
  name: 'yangzhou-toad',
  endEvent: 'golden-toad-defeated',
  end: landing,
  track: 36,
  ranges: [[103, 1904, 1924, 99]],
  legs: [['touch-toad', 'L1', landing.position, 1908, scene, 'dialogue']],
  visits: [
    {
      id: 'toad-threat',
      scene,
      leg: 0,
      owner: 1908,
      first: 21515,
      last: 21548,
      touch: true,
      pages: 7,
    },
  ],
  step: ['L1', [84, 28], 'left'],
})

export function watchToad(engine) {
  const watched = Array.from({ length: 21 }, (_, i) => `e${1904 + i}`)
  const source = observeSuzhouBattle(engine, [scene], 'e1908', watched, watched, scene, {
    longDialogue: true,
  })
  return observeRouteAudio([source, toadObserver(engine)].join(';'))
}

export async function runToad(args = process.argv.slice(2), live) {
  await toadSource(toad)
  return runSuzhouStory({
    ...toad,
    args,
    live,
    end: () => toad.end,
    fresh: toad.freshStep,
    scenes: [scene],
    maps: [99],
    extraSources: [...POOL_SOURCES, ...toadFiles],
    observation: watchToad,
    quickVictory: winToad,
    beats: Array(7).fill(0),
    async story({ report, engine, page, walk, advance, battle, control }) {
      if (!live) await unlockCaveAudio(page, engine, 36)
      report.before = await readTravelKit(page, engine)
      await walk(toad.walks[0])
      await advance('toad-threat', 7)
      await battle()
      await control(toad.end)
      report.after = await readTravelKit(page, engine)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runToad()
