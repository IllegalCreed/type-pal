import assert from 'node:assert/strict'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import {
  installTravelDrawWitness,
  readTravelMenu,
  selectTravelItem,
} from './suzhou-arrival-menu.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { FOX_END } from './suzhou-fox-route.mjs'
import { GATE_BEATS, GATE_END, GATE_ROUTE, GATE_STEP, readGateStart } from './suzhou-gate-route.mjs'
import { observeSuzhouBattle, runSuzhouStory } from './suzhou-story.mjs'

const scenes = ['s047', 's048']
export function gateObservation(engine) {
  const watched = Array.from({ length: 43 }, (_, i) => `e${757 + i}`)
  const contact = ['e769', 'e768', 'e757', 'e758']
  const observation = observeSuzhouBattle(engine, scenes, 'e757', watched, contact, 's047', {
    longDialogue: true,
  })
  return `${observeRouteAudio(observation)};(${installTravelDrawWitness})()`
}

async function useKey({ page, engine, press, report, capture, control }, gate) {
  const inputs = []
  const until = async (read, ready, label, timeout) => {
    const end = Date.now() + timeout
    do {
      const current = await read()
      if (ready(current)) return current
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(done)))
    } while (Date.now() < end)
    throw new Error(label)
  }
  const selected = await selectTravelItem({
    page,
    engine,
    press,
    until,
    item: '289',
    panel: 'use',
    record: (step) => inputs.push(step),
  })
  await page.waitForFunction(() => window.__readTravelDraw()?.item === '289', null, {
    timeout: 3000,
  })
  const marker = await page.evaluate(() => window.__readTravelDraw())
  assert.equal(marker.cursor, selected.cursor)
  if (capture) await page.waitForFunction((t) => performance.now() >= t + 400, marker.atMs)
  report.keyMenu = { inputs, selected, marker }
  await press('Enter', 'use stone key on the locked gate')
  await page.waitForFunction(
    (game) => (game ? !window.__tpgs.menuStack.length : !window.__observeTravelMenu().active),
    engine === 'game',
    { timeout: 5000 },
  )
  // Game briefly hands control back before the door's touch script begins.
  await page.waitForFunction(
    () => {
      const { frames, worlds } = window.__palacePresentation.read()
      const frame = frames.at(-1)
      return (
        frame?.painted && worlds[frame.world].cast.some((c) => c.id === 'e757' && c.frame === 3)
      )
    },
    null,
    { timeout: 5000 },
  )
  await control(gate.completion)
  report.keyMenu.after = await readTravelMenu(page, engine)
  // The open page used to restore the locked prompt on the next interaction.
  await press(engine === 'game' ? 'Space' : 'Enter', 'inspect open stone gate')
  const inspected = await page.evaluate(() => performance.now())
  await page.waitForFunction((at) => {
    const frame = window.__palacePresentation.read().frames.at(-1)
    return frame?.painted && frame.atMs >= at + 200
  }, inspected)
  await control(gate.completion)
}

export async function runSuzhouGate(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    args,
    live,
    fragment: '036',
    name: 'suzhou-gate',
    start: FOX_END,
    end: () => GATE_END,
    fresh: GATE_STEP,
    freshFacing: 'down',
    startEvent: 'fox-defeated-control',
    endEvent: 'forest-farewell-control',
    terminalFrames: GATE_STEP.poses,
    scenes,
    maps: [43, 45],
    observation: gateObservation,
    beats: GATE_BEATS,
    traceConfig: 'scripts/e2e/suzhou-gate.config.mts',
    readStart: readGateStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    async story(ctx) {
      const { walk, advance, press, control, engine, page } = ctx
      if (ctx.report.mode !== 'continuous') await unlockCaveAudio(page, engine)
      const [hui, yu, gate, exit] = GATE_ROUTE
      for (const [leg, count] of [
        [hui, 2],
        [yu, 2],
        [gate, 1],
      ]) {
        await walk(leg)
        await press(engine === 'game' ? 'Space' : 'Enter', leg.id)
        await advance(leg.id, count)
        await control(leg.completion)
      }
      await useKey(ctx, gate)
      await walk(exit)
      await advance('forest-farewell', 6)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runSuzhouGate()
