import assert from 'node:assert/strict'
import { RED_KING_END } from './baihe-red-king-route.mjs'
import {
  EARTH_ORB,
  ORB_USES,
  RETURN_END,
  RETURN_PATH,
  RETURN_SCENES,
  RETURN_STEP,
  readReturnStart,
} from './baihe-return-route.mjs'
import { pressRecordedKey } from './input-ledger.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { observeRouteAudio } from './story-route-audio.mjs'
import {
  installTravelDrawWitness,
  readTravelKit,
  readTravelMenu,
  selectTravelItem,
} from './suzhou-arrival-menu.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { observeSuzhouBattle, runSuzhouStory } from './suzhou-story.mjs'

export function returnObservation(engine) {
  const ranges = [
    [983, 1116],
    [1218, 1236],
    [1174, 1189],
    [923, 930],
    [800, 842],
  ]
  const contacts = ranges.flatMap(([lo, hi], i) =>
    Array.from({ length: hi - lo + 1 }, (_, k) => ({
      scene: RETURN_SCENES[i],
      owner: `e${lo + k}`,
    })),
  )
  const source = observeSuzhouBattle(
    engine,
    RETURN_SCENES,
    'e1174',
    contacts.map((t) => t.owner),
    contacts,
    's061',
    { longDialogue: true },
  )
  return [observeRouteAudio(source), `(${installTravelDrawWitness})()`].join(';')
}
async function useOrb(
  { page, engine, control, until, capture, report },
  { origin, destination, id },
) {
  const phase = `use-orb-${id}`
  const press = (key, reason) =>
    pressRecordedKey({
      keyboard: page.keyboard,
      action: { phase, scene: origin.scene, key, reason },
      record: (action) => report.actions.push(action),
    })
  await control(origin)
  const before = await readTravelKit(page, engine)
  assert.equal(before.inventory[EARTH_ORB], 1)
  assert.equal((await readTravelMenu(page, engine)).active, false)
  const inputs = []
  const selected = await selectTravelItem({
    page,
    engine,
    press,
    until,
    panel: 'use',
    item: EARTH_ORB,
    record: (u) => inputs.push(u),
  })
  const draw = await until(
    () => page.evaluate(() => window.__readTravelDraw()),
    (t) =>
      t?.panel === 'use' &&
      t.phase === 'list' &&
      t.item === EARTH_ORB &&
      t.cursor === selected.cursor &&
      t.atMs >= inputs.at(-1).dispatchedAtMs,
    'earth orb drawn in the native item list',
  )
  if (capture) await page.waitForFunction((t) => performance.now() >= t + 350, draw.atMs)
  const confirmedAtMs = await page.evaluate(() => performance.now())
  await press('Enter', 'use the displayed earth orb')
  const receipt = { id, before, inputs, selected, draw, confirmedAtMs }
  report.orbUses.push(receipt)
  await control(destination)
  const after = await readTravelKit(page, engine)
  assert.deepEqual(after, before)
  assert.equal((await readTravelMenu(page, engine)).active, false)
  Object.assign(receipt, { after, returnedAtMs: await page.evaluate(() => performance.now()) })
}
export async function runReturn(args = process.argv.slice(2), live) {
  return runSuzhouStory({
    args,
    live,
    fragment: '052',
    name: 'baihe-return',
    start: RED_KING_END,
    end: () => RETURN_END,
    fresh: RETURN_STEP,
    freshFacing: 'right',
    startEvent: 'earth-orb-control',
    endEvent: 'back-in-baihe-control',
    scenes: RETURN_SCENES,
    maps: [76, 54, 52, 59, 46],
    observation: returnObservation,
    beats: [],
    traceConfig: 'scripts/e2e/baihe-return.config.mts',
    readStart: readReturnStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    async story(ctx) {
      ctx.report.orbUses = []
      if (ctx.report.mode !== 'continuous') await unlockCaveAudio(ctx.page, ctx.engine, 30)
      await useOrb(ctx, ORB_USES[0])
      await useOrb(ctx, ORB_USES[1])
      await ctx.walk(RETURN_PATH)
      await useOrb(ctx, ORB_USES[2])
    },
  })
}
if (directStoryCommand(import.meta.url)) await runReturn()
