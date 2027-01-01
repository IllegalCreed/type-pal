import assert from 'node:assert/strict'
import { watchCapital } from './capital-quay.mjs'
import { canopyRange } from './miao-treetops.mjs'
import {
  installTravelDrawWitness,
  readTravelKit,
  readTravelMenu,
  selectTravelItem,
} from './suzhou-arrival-menu.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'
import { askKey, branch, point } from './yangzhou-visits.mjs'

// Record the native panel at every transition. Inventory sorting, its cursor
// and the highlighted item are not portable between engines.
export async function offer(ctx, item, reason) {
  const { engine, page, press, report, capture, until } = ctx
  const inputs = []
  const selected = await selectTravelItem({
    page,
    engine,
    press,
    until,
    item,
    panel: 'use',
    record: (step) => inputs.push(step),
  })
  await page.waitForFunction((id) => window.__readTravelDraw()?.item === id, item, {
    timeout: 3000,
  })
  const marker = await page.evaluate(() => window.__readTravelDraw())
  assert.equal(marker.cursor, selected.cursor)
  if (capture) await page.waitForFunction((t) => performance.now() >= t + 400, marker.atMs)
  report.offering = { inputs, selected, marker }
  await press('Enter', reason)
  await page.waitForFunction(
    (game) => (game ? !window.__tpgs.menuStack.length : !window.__observeTravelMenu().active),
    engine === 'game',
    { timeout: 5000 },
  )
  report.offering.after = await readTravelMenu(page, engine)
  assert.equal(report.offering.after.active, false)
}

export function offering(parent, entry, fragment, first) {
  const who = first ? 3300 : 3301
  const [x, y] = first ? [102, 58] : [64, 19]
  const scene = 's192'
  const visits = first
    ? [
        ['borrow-passage', 25987, 26003, 1],
        ['threaten', 26004, 26013, 2],
        ['ignored', 26014, 26016, 1],
        ['share-banana', 26017, 26056, 1],
      ]
    : [
        ['bashful', 26057, 26060, 1],
        ['feed-the-troop', 26062, 26110, 4],
      ]
  assert.deepEqual(parent.end, point(scene, x, y, 'up'))
  return {
    ...branch(parent, {
      fragment,
      name: first ? 'miao-first-gift' : 'miao-second-gift',
      endEvent: first ? 'first-monkey-released' : 'second-monkey-released',
      track: 70,
      ranges: [canopyRange],
      legs: [],
      visits: visits.map(([id, start, last, pages]) => ({
        id,
        scene,
        owner: who,
        first: start,
        last,
        pages,
      })),
      end: point(scene, x, y, 'down'),
      step: ['U1', [x, y - 1], 'up'],
    }),
    extraSources: ['data/extracted/data/items.json'],
    actor: `e${who}`,
    entry,
    first,
    pages: visits.reduce((n, v) => n + v[3], 0),
  }
}
export function shareFruit(spec, args, live) {
  return runSuzhouStory({
    ...spec,
    args,
    live,
    end: () => spec.end,
    fresh: spec.freshStep,
    scenes: Object.keys(spec.maps),
    maps: [151],
    observation: (engine) => `${watchCapital(engine, spec)};(${installTravelDrawWitness})()`,
    beats: Array(spec.pages).fill(0),
    async story(ctx) {
      const { report, page, engine, press, control, advance } = ctx
      if (!live || live.chapterEntry) await unlockCaveAudio(page, engine, spec.track)
      report.before = await readTravelKit(page, engine)
      for (const visit of spec.visits) {
        await advance(visit.id, 0, visit.scene)
        await control(spec.start)
        if (visit === spec.visits.at(-1)) await offer(ctx, '291', `offer banana to ${spec.actor}`)
        else await press(askKey(engine), `ask ${spec.actor}`)
        await advance(visit.id, visit.pages, visit.scene)
      }
      await control(spec.end)
      // The last runner finishes crossing after control returns.
      if (!spec.first)
        await page.waitForFunction(
          () => window.__readErrandStatus().final?.actors?.e3304?.visible === false,
          undefined,
          { timeout: 5000, polling: 60 },
        )
      report.after = await readTravelKit(page, engine)
      const kit = structuredClone(report.before)
      assert.equal(kit.inventory['291'], spec.first ? 2 : 1)
      if (--kit.inventory['291'] === 0) delete kit.inventory['291']
      assert.deepEqual(report.after, kit)
    },
  })
}
