import {
  COURTYARD_SCENES,
  HALL_BEATS,
  HALL_END,
  HALL_FRESH,
  HALL_LEGS,
  readCourtyardStart,
} from './jade-courtyard-route.mjs'
import { JADE_END } from './jade-gate-route.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { observeSuzhouBattle, runSuzhouStory } from './suzhou-story.mjs'
export function courtyardObservation(engine) {
  const contacts = COURTYARD_SCENES.flatMap((scene, i) =>
    Array.from({ length: i ? 38 : 8 }, (_, j) => ({ scene, owner: `e${(i ? 945 : 936) + j}` })),
  )
  return observeRouteAudio(
    observeSuzhouBattle(
      engine,
      COURTYARD_SCENES,
      'e941',
      contacts.map((x) => x.owner),
      contacts,
      's058',
      { longDialogue: true },
    ),
  )
}
export async function runCourtyard(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    args,
    live,
    fragment: '042',
    name: 'jade-courtyard',
    start: JADE_END,
    end: () => HALL_END,
    fresh: HALL_FRESH,
    freshFacing: 'down',
    startEvent: 'jade-gate-control',
    endEvent: 'outside-abbot-control',
    scenes: COURTYARD_SCENES,
    maps: [69, 71],
    observation: courtyardObservation,
    beats: HALL_BEATS,
    traceConfig: 'scripts/e2e/jade-courtyard.config.mts',
    readStart: readCourtyardStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    async story({ engine, walk, control, advance, press, page }) {
      const talk = engine === 'game' ? 'Space' : 'Enter'
      const [dispute, argument, gate, hall, disciple, approach, abbot] = HALL_LEGS
      const ask = async (name, n) => {
        await press(talk, `ask-${name}`)
        await advance(name, n)
      }
      await walk(dispute)
      await advance('quarrel', 19)
      await control({ scene: 's056', position: [97, 7], facing: 'left' })
      await walk(argument)
      // Game consumes Search after the next autonomous move. Reforge
      // dispatches Enter immediately. Ask when Zhize is at the same step.
      if (engine === 'reforge')
        await page.waitForFunction(
          () => {
            const { frames, worlds } = window.__palacePresentation.read()
            const monk = worlds[frames.at(-1)?.world]?.cast.find((a) => a.id === 'e942')
            return monk?.position[0] === 1296 && monk.position[1] === 728
          },
          undefined,
          { timeout: 1500 },
        )
      await ask('zhizhang', 1)
      await control(argument.completion)
      await walk(gate)
      await ask('gate-monk', 1)
      await control(gate.completion)
      await walk(hall)
      await walk(disciple)
      await ask('disciple', 1)
      await control(disciple.completion)
      await ask('disciple-again', 2)
      await control(disciple.completion)
      await walk(approach)
      await advance('introduction', 1)
      await control(approach.completion)
      await walk(abbot)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runCourtyard()
