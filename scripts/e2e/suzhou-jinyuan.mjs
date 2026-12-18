import { gamblingVictoryObserver, winGamblingBattle } from './inn-rescue-battle.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { directStoryCommand } from './story-journey.mjs'
import {
  JINYUAN_BEATS,
  JINYUAN_END,
  JINYUAN_ROUTE,
  JINYUAN_SCENES,
  JINYUAN_STEP,
  readJinyuanStart,
  VICTORY_BEATS,
} from './suzhou-jinyuan-route.mjs'
import { CITY } from './suzhou-rescue-route.mjs'
import { observeSuzhouBattle, runSuzhouStory } from './suzhou-story.mjs'

export function jinyuanObservation(engine) {
  const contacts = ['e414', 'e453', 'e493', 'e524'].map((owner, i) => ({
    owner,
    scene: JINYUAN_SCENES[i],
  }))
  return [
    observeSuzhouBattle(
      engine,
      JINYUAN_SCENES,
      'e524',
      ['e503', 'e505', 'e506', 'e507', 'e509'],
      contacts,
      's028',
    ),
    gamblingVictoryObserver(engine),
  ].join(';')
}
export async function runSuzhouJinyuan(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    args,
    live,
    fragment: '027',
    name: 'suzhou-jinyuan',
    start: CITY,
    end: () => JINYUAN_END,
    fresh: JINYUAN_STEP,
    freshFacing: 'left',
    startEvent: 'suzhou-gate-control',
    endEvent: 'jinyuan-farewell-control',
    scenes: JINYUAN_SCENES,
    maps: [23, 26, 27, 36],
    observation: jinyuanObservation,
    beats: JINYUAN_BEATS,
    traceConfig: 'scripts/e2e/suzhou-jinyuan.config.mts',
    readStart: readJinyuanStart,
    verifyStart: (engine, trace, bytes) => verifyTempleRestore(engine, trace, JSON.parse(bytes)),
    exitActor: 'e509',
    async beforeConfirm({ page, engine, id, index }) {
      if (engine !== 'game' || id !== 'farewell' || index !== 1) return
      // L_6942 advances on odd ticks. Confirm “后会有期” just after an odd
      // submission so L_6846 enables the walk on the next, even tick.
      await page.waitForFunction(
        () => {
          const frame = window.__palacePresentation.read().frames.at(-1)
          return window.__tpgs.frameNum % 2 === 1 && performance.now() - frame.atMs < 50
        },
        undefined,
        { timeout: 1000 },
      )
    },
    async quickVictory(context) {
      if (!context.capture) return winGamblingBattle(context)
      const { page, start, engine, press } = context
      const hold = (beat) =>
        page.waitForFunction((at) => performance.now() >= at, start + beat * 100)
      await hold(VICTORY_BEATS[engine])
      return winGamblingBattle({
        ...context,
        press: async (key, reason) => {
          await hold(VICTORY_BEATS.reward)
          return press(key, reason)
        },
      })
    },
    async story({ walk, advance, battle }) {
      for (const leg of JINYUAN_ROUTE) await walk(leg)
      await advance('intervene', 2)
      await battle()
      await advance('rescue', 1)
      await advance('banquet', 5, 's026')
      await advance('overnight', 1)
      await advance('farewell', 3)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runSuzhouJinyuan()
