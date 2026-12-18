import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { encounterEnd } from './suzhou-encounter-route.mjs'
import {
  AFTER_CRY,
  AFTER_RESCUE,
  CITY,
  CITY_STEP,
  RESCUE_BEATS,
  RESCUE_ROUTE,
  RESCUE_SCENES,
  readRescueStart,
  rescuePlan,
} from './suzhou-rescue-route.mjs'
import { observeSuzhouBattle, runSuzhouStory } from './suzhou-story.mjs'

export function rescueObservation(engine) {
  return observeSuzhouBattle(
    engine,
    RESCUE_SCENES,
    'e403',
    Array.from({ length: 13 }, (_, i) => `e${i + 394}`),
    ['e404', 'e403', 'e396', 'e394'],
  )
}
const sword = { ...AFTER_RESCUE, position: [92, 36], facing: 'right' }
const swordStep = {
  id: 'approach-sword',
  scene: sword.scene,
  start: AFTER_RESCUE.position,
  holds: [['ArrowRight', 1]],
  completion: { scene: sword.scene, position: sword.position, mode: 'ready' },
}

export async function runSuzhouRescue(args = process.argv.slice(2), live, beforeGate = false) {
  return runSuzhouStory({
    args,
    live,
    fragment: beforeGate ? '026-revival' : '026',
    name: 'suzhou-rescue',
    start: encounterEnd,
    end: () => (beforeGate ? sword : CITY),
    fresh: beforeGate
      ? {
          id: 'sword-readback',
          scene: sword.scene,
          start: sword.position,
          holds: [['ArrowLeft', 1]],
          completion: { ...AFTER_RESCUE, mode: 'ready' },
        }
      : CITY_STEP,
    freshFacing: beforeGate ? 'left' : 'up',
    startEvent: 'bound-yueru-control',
    endEvent: beforeGate ? 'sword-control' : 'suzhou-gate-control',
    scenes: RESCUE_SCENES,
    maps: [18, 23],
    observation: rescueObservation,
    beats: RESCUE_BEATS,
    readStart: readRescueStart,
    verifyStart: (engine, trace, bytes) => verifyTempleRestore(engine, trace, JSON.parse(bytes)),
    async story({ walk, advance, battle, control, press, engine }) {
      const [first, ask, second, rescue, city] = RESCUE_ROUTE
      await walk(first)
      await advance('hear-first-cry', 5)
      await control(AFTER_CRY)
      await walk(ask)
      await control({ ...ask.completion, facing: 'right' })
      await press(engine === 'game' ? 'Space' : 'Enter', 'speak to the bound Lin Yueru')
      await advance('refuse-help', 5)
      await control(ask.completion)
      await walk(second)
      await advance('hear-second-cry', 5)
      await control(AFTER_CRY)
      await walk(rescue)
      await advance('stop-bandits', 1)
      await battle(rescuePlan)
      await advance('wound-and-revival', 25)
      await control(AFTER_RESCUE)
      await walk(beforeGate ? swordStep : city)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runSuzhouRescue()
