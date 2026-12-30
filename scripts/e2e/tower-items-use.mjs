import assert from 'node:assert/strict'
import { fieldLeg } from './baihe-bridges-route.mjs'
import { encounterFiles } from './capital-encounter.mjs'
import { fromSegment } from './guiyin-hike.mjs'
import { formation, tower, tracks } from './shushan-tower.mjs'
import {
  installTravelDrawWitness,
  readTravelKit,
  readTravelMenu,
  selectTravelItem,
} from './suzhou-arrival-menu.mjs'
import { ranges } from './tower-routes.mjs'
import { waitNotice } from './yangzhou-scholar.mjs'
import { point } from './yangzhou-visits.mjs'

// None of these visits involves taking a world step before using the
// item. The first step belongs to the independent terminal readback.
export function itemVisits(nameOf) {
  const routes = []
  for (const parent of [125, 126, 127, 128, 141]) {
    const previous = tower[parent]
    const start = previous.end
    const book = parent === 141,
      exit = parent <= 127
    const item = book ? '290' : '267'
    const target = exit ? point('s158', 116, 57, start.facing) : start
    const name = nameOf(`${parent}-${book ? 'book' : exit ? 'orb' : 'no-exit'}`)
    const scenes = exit ? [start.scene, target.scene] : [start.scene]
    const areas = scenes.map((s) => ranges.find(([n]) => s === `s${n}`))
    const maps = Object.fromEntries(
      areas.map(([s, , , k]) => [`s${s}`, `map-${String(k).padStart(3, '0')}`]),
    )
    const [key, next, dir] = exit
      ? ['D1', [116, 58], 'down']
      : book
        ? ['L1', [89, 5], 'left']
        : ['U1', [72, -3], 'up']
    routes.push({
      ...name,
      parent: previous.fragment,
      start,
      end: target,
      startEvent: previous.endEvent,
      rows: [],
      walks: [],
      visits: [],
      maps,
      ranges: areas.map((a) => a.slice(0, 3)),
      track: tracks[areas[0][0]],
      traceConfig: previous.traceConfig,
      readStart: fromSegment(previous),
      verifyStart: previous.verifyStart,
      pages: book ? 1 : 0,
      battlePages: 0,
      item,
      exit,
      freshFacing: dir,
      freshStep: fieldLeg(
        `${name.endEvent}-readback`,
        target.position,
        key,
        next,
        'ready',
        target.scene,
      ),
      fights: { roles: formation, gameParty: [0, 2], encounters: [], field: {} },
      extraSources: [...encounterFiles, 'data/extracted/data/items.json'],
    })
  }
  return routes
}
export const itemWitness = `(${installTravelDrawWitness})()`
export async function useFromMenu(ctx, spec) {
  const { report, page, engine, advance, control, capture, until, press } = ctx
  const { item, start, end, fragment } = spec
  await control(start)
  assert.equal(report.before.inventory[item], 1)
  assert.equal((await readTravelMenu(page, engine)).active, false)
  await advance(fragment, 0, start.scene)
  const inputs = []
  const selected = await selectTravelItem({
    page,
    engine,
    press,
    until,
    panel: 'use',
    item,
    record: (q) => inputs.push(q),
  })
  const marker = await until(
    () => page.evaluate(() => window.__readTravelDraw()),
    (t) =>
      t?.item === item &&
      t.panel === 'use' &&
      t.phase === 'list' &&
      t.cursor === selected.cursor &&
      t.atMs >= inputs.at(-1).dispatchedAtMs,
    'the selected field item was not drawn',
    3000,
  )
  if (capture) await page.waitForFunction((t) => performance.now() >= t + 400, marker.atMs)
  const evidence = { inputs, selected, marker }
  report.itemUse = evidence
  await press('Enter', `use displayed field item ${item}`)
  if (item === '290') await advance('book-reply', 1, start.scene)
  else if (!spec.exit) await waitNotice(page, '无任何效果')
  // Apply-to-all closes the panel. In particular, never add Esc to hide a
  // retained book menu. Keep the active menu in the failure record.
  evidence.closed = await until(
    async () => {
      evidence.afterUse = await readTravelMenu(page, engine)
      return evidence.afterUse
    },
    (m) => !m.active,
    'item menu must close after use',
    4000,
  )
  await control(end)
  assert.deepEqual(await readTravelKit(page, engine), report.before)
  assert.equal((await readTravelMenu(page, engine)).active, false)
}
