import assert from 'node:assert/strict'
import { INGREDIENTS_END } from './baihe-ingredients-route.mjs'
import {
  RECOVERY_BEATS,
  RECOVERY_ROUTE,
  RECOVERY_STEP,
  readRecoveryStart,
  recoveryEnd,
} from './baihe-recovery-route.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import {
  installTravelDrawWitness,
  readTravelKit,
  readTravelMenu,
  selectTravelItem,
} from './suzhou-arrival-menu.mjs'
import { observeSuzhouBattle, runSuzhouStory } from './suzhou-story.mjs'

const scenes = ['s052', 's053', 's049']
export function recoveryObservation(engine) {
  const watched = [
    [800, 842],
    [884, 922],
  ].flatMap(([from, to]) => Array.from({ length: to - from + 1 }, (_, i) => `e${from + i}`))
  const contacts = [
    ['s052', 885],
    ['s053', 904, 905, 908],
  ].flatMap(([scene, ...ids]) => ids.map((id) => ({ scene, owner: `e${id}` })))
  const observer = observeSuzhouBattle(engine, scenes, 'e904', watched, contacts, 's053', {
    longDialogue: true,
  })
  return `${observeRouteAudio(observer)};(${installTravelDrawWitness})()`
}
async function givePill({ page, engine, press, report, capture, until }) {
  const item = '286'
  const inputs = []
  const selected = await selectTravelItem({
    page,
    engine,
    press,
    until,
    item,
    panel: 'use',
    record: (e) => inputs.push(e),
  })
  await page.waitForFunction((id) => window.__readTravelDraw()?.item === id, item, {
    timeout: 3000,
  })
  const marker = await page.evaluate(() => window.__readTravelDraw())
  assert.equal(marker.cursor, selected.cursor)
  if (capture) await page.waitForFunction((t) => performance.now() >= t + 400, marker.atMs)
  const record = { inputs, selected, marker }
  report.menus[item] = record
  await press('Enter', 'give the six-spirit pill to Ling’er')
  await page.waitForFunction(
    (game) => (game ? !window.__tpgs.menuStack.length : !window.__observeTravelMenu().active),
    engine === 'game',
    { timeout: 5000 },
  )
  record.after = await readTravelMenu(page, engine)
}
export async function runBaiheRecovery(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    args,
    live,
    fragment: '040',
    name: 'baihe-recovery',
    start: INGREDIENTS_END,
    end: recoveryEnd,
    fresh: RECOVERY_STEP,
    freshFacing: 'down',
    startEvent: 'six-spirit-pill-control',
    endEvent: 'han-family-trio-control',
    scenes,
    maps: [46, 47, 49],
    observation: recoveryObservation,
    beats: RECOVERY_BEATS,
    traceConfig: 'scripts/e2e/baihe-recovery.config.mts',
    readStart: readRecoveryStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    async story(ctx) {
      const { engine, page, report, walk, control, advance } = ctx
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
      report.menus = {}
      report.supplies = { start: await readTravelKit(page, engine) }
      for (const leg of RECOVERY_ROUTE) await walk(leg)
      await control({ ...RECOVERY_ROUTE[1].completion, facing: 'up' })
      await givePill(ctx)
      // Only after the scroll has closed can the first portrait accept input.
      await page.waitForFunction(
        () => {
          const { frames, dialogues } = window.__palacePresentation.read()
          return dialogues[frames.at(-1).dialogue]?.some((s) => s.slot === 'top')
        },
        undefined,
        { timeout: 10000 },
      )
      await advance('recovery', 28)
      await control(recoveryEnd(engine))
      report.supplies.end = await readTravelKit(page, engine)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runBaiheRecovery()
