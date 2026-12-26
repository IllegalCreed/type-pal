import { BAIHE_END } from './baihe-arrival-route.mjs'
import {
  PRESCRIPTION_BEATS,
  PRESCRIPTION_END,
  PRESCRIPTION_ROUTE,
  PRESCRIPTION_STEP,
  readPrescriptionStart,
} from './baihe-prescription-route.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import { observeSuzhouBattle, runSuzhouStory } from './suzhou-story.mjs'

const scenes = ['s049', 's052', 's053']
export function prescriptionObservation(engine) {
  const watched = [
    ...Array.from({ length: 43 }, (_, i) => `e${800 + i}`),
    ...Array.from({ length: 39 }, (_, i) => `e${884 + i}`),
  ]
  const triggers = [
    ['s049', 'e802'],
    ['s052', 'e885'],
    ['s053', 'e905'],
    ['s053', 'e903'],
    ['s052', 'e897'],
  ]
  return observeRouteAudio(
    observeSuzhouBattle(
      engine,
      scenes,
      'e905',
      watched,
      triggers.map(([scene, owner]) => ({ scene, owner })),
      's053',
      { longDialogue: true },
    ),
  )
}
export async function runBaihePrescription(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    args,
    live,
    fragment: '038',
    name: 'baihe-prescription',
    start: BAIHE_END,
    end: () => PRESCRIPTION_END,
    fresh: PRESCRIPTION_STEP,
    freshFacing: 'right',
    startEvent: 'baihe-village-control',
    endEvent: 'courtyard-solo-control',
    scenes,
    maps: [46, 47, 49],
    observation: prescriptionObservation,
    beats: PRESCRIPTION_BEATS,
    traceConfig: 'scripts/e2e/baihe-prescription.config.mts',
    readStart: readPrescriptionStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    async story({ engine, page, report, walk, advance, control, press }) {
      if (engine === 'reforge' && report.mode !== 'continuous') {
        await page.mouse.click(1, 1)
        await page.waitForFunction(
          () =>
            window.__defeat
              .trace()
              .events.some(
                (e) => e.kind === 'music-start' && e.track === 12 && e.context === 'running',
              ),
          undefined,
          { timeout: 4000 },
        )
      }
      const [village, door, bed, exit, child] = PRESCRIPTION_ROUTE
      await walk(village)
      await walk(door)
      await walk(bed)
      await advance('ask-han', 12)
      await control(bed.completion)
      await walk(exit)
      await walk(child)
      await press(engine === 'game' ? 'Space' : 'Enter', 'give-abao-the-prescription')
      await advance('divide-ingredients', 6)
      await advance('private-conversation', 7, 's053')
    },
  })
}
if (directStoryCommand(import.meta.url)) await runBaihePrescription()
