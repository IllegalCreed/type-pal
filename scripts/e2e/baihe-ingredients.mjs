import assert from 'node:assert/strict'
import {
  INGREDIENTS_BEATS,
  INGREDIENTS_END,
  INGREDIENTS_ROUTE,
  INGREDIENTS_STEP,
  readIngredientsStart,
} from './baihe-ingredients-route.mjs'
import { PRESCRIPTION_END } from './baihe-prescription-route.mjs'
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

const scenes = ['s052', 's049', 's051', 's048']
export function ingredientsObservation(engine) {
  const watched = [
    [789, 842],
    [870, 902],
  ].flatMap(([from, to]) => Array.from({ length: to - from + 1 }, (_, i) => `e${from + i}`))
  const contacts = [
    ['s052', 884, 886, 887, 897],
    ['s049', 800, 802, 803, 830],
    ['s051', 870, 876],
    ['s048', 789, 796, 797],
  ].flatMap(([scene, ...ids]) => ids.map((id) => ({ scene, owner: `e${id}` })))
  const observer = observeSuzhouBattle(engine, scenes, 'e897', watched, contacts, 's052', {
    longDialogue: true,
  })
  return `${observeRouteAudio(observer)};(${installTravelDrawWitness})()`
}
async function useSceneItem({ page, engine, press, report, capture }, item) {
  const inputs = []
  const until = async (read, ready, label, ms) => {
    const end = Date.now() + ms
    do {
      const value = await read()
      if (ready(value)) return value
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(done)))
    } while (Date.now() < end)
    throw new Error(label)
  }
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
  await press('Enter', item === '284' ? 'cast the fishing rod' : 'set the trap on the deer trail')
  await page.waitForFunction(
    (game) => (game ? !window.__tpgs.menuStack.length : !window.__observeTravelMenu().active),
    engine === 'game',
    { timeout: 5000 },
  )
  record.after = await readTravelMenu(page, engine)
}
export async function runBaiheIngredients(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    args,
    live,
    fragment: '039',
    name: 'baihe-ingredients',
    start: PRESCRIPTION_END,
    end: () => INGREDIENTS_END,
    fresh: INGREDIENTS_STEP,
    freshFacing: 'right',
    startEvent: 'courtyard-solo-control',
    endEvent: 'six-spirit-pill-control',
    scenes,
    extraSources: ['projects/pal/content/scenes/s053.json'],
    maps: [45, 46, 47, 48],
    observation: ingredientsObservation,
    beats: INGREDIENTS_BEATS,
    traceConfig: 'scripts/e2e/baihe-ingredients.config.mts',
    readStart: readIngredientsStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    async story(ctx) {
      const { engine, page, report, walk, control, advance, press } = ctx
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
      report.supplies = {}
      const log = async (id) => {
        report.supplies[id] = await readTravelKit(page, engine)
      }
      const note = async () => {
        const at = await page.evaluate(() => performance.now())
        await page.waitForFunction(
          (time) => {
            const { frames, dialogues } = window.__palacePresentation.read()
            const f = frames.at(-1)
            return f?.atMs >= time && dialogues[f.dialogue]?.some((s) => s.slot === 'narration')
          },
          at,
          { timeout: 22000 },
        )
        await page.waitForFunction(
          () => {
            const { frames, dialogues } = window.__palacePresentation.read()
            return !dialogues[frames.at(-1).dialogue]?.some((s) => s.slot === 'narration')
          },
          undefined,
          { timeout: 3500 },
        )
      }
      const interact = async (id, pages, end) => {
        await press(engine === 'game' ? 'Space' : 'Enter', id)
        if (pages) await advance(id, pages)
        if (!pages || id === 'free-deer') await note()
        await control(end)
        await log(id)
      }
      await log('start')
      const idle = async (beats) => {
        const started = await page.evaluate(() => performance.now())
        await page.waitForFunction(
          (until) => window.__palacePresentation.read().frames.at(-1).atMs >= until,
          started + 100 * beats,
        )
      }
      for (const leg of INGREDIENTS_ROUTE) {
        console.log(leg.id)
        await walk(leg)
        const { id, completion } = leg
        if (id === 'pick-ginkgo') await interact(id, 0, completion)
        if (id === 'borrow-rod') await interact(id, 4, completion)
        if (id === 'fish') {
          await interact('inspect-river', 0, completion)
          await useSceneItem(ctx, '284')
          await note()
          await control({ scene: 's049', position: [96, 79] })
          await log('carp')
        }
        if (id === 'lift-trap') {
          await page.waitForFunction(
            () => {
              const { frames, worlds } = window.__palacePresentation.read()
              const deer = worlds[frames.at(-1).world]?.cast.find((a) => a.id === 'e796')
              return deer && deer.position[0] === 624
            },
            undefined,
            { timeout: 2500 },
          )
          // Let the last ten steps and the turn finish. Opening the
          // notice earlier freezes Game partway through the deer's run.
          await idle(12)
          await control(completion)
        }
        if (id === 'return-rod' || id === 'lift-trap')
          await interact(id, id === 'return-rod' ? 1 : 0, completion)
        // The next stretch takes the player fewer steps than the deer. Give
        // it the missing world beats, without pressing a key or changing its AI.
        const pause = { 'follow-deer': 12, 'reach-bend': 16 }[id]
        if (pause) await idle(pause)
        if (id === 'drive-deer')
          await page.waitForFunction(
            () => {
              const { frames, worlds } = window.__palacePresentation.read()
              const cast = worlds[frames.at(-1).world]?.cast
              return (
                cast?.some((a) => a.id === 'e796' && a.frame === 16) &&
                !cast.some((a) => a.id === 'e797')
              )
            },
            undefined,
            { timeout: 4000 },
          )
        if (id === 'set-trap') {
          await useSceneItem(ctx, '285')
          await control(completion)
          await log(id)
        }
        if (id === 'free-deer') await interact(id, 1, completion)
        if (id === 'meet-yueru') {
          await advance(id, 1)
          await control(completion)
        }
        if (id === 'ask-yueru') {
          await interact('obtain-family-herbs', 1, completion)
          // Give the idle script a full turn before the second manual search.
          // Two immediate searches can share a Game draw but span several
          // Reforge draws, even though both scripts face the gate in between.
          await idle(5)
          await interact('check-remaining-herbs', 1, completion)
        }
        if (id === 'deliver-herbs') await interact(id, 3, completion)
      }
    },
  })
}
if (directStoryCommand(import.meta.url)) await runBaiheIngredients()
