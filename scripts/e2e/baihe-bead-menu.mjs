import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { readTravelKit, readTravelMenu, selectTravelItem } from './suzhou-arrival-menu.mjs'

const worn = (page) => page.evaluate(() => globalThis.__beadWearers())
export function installBeadDraw(game) {
  const read = () =>
    game
      ? window.__tpgs.partyMembers.map((id) =>
          String(window.__tpgs.PlayerRolesRuntime.rgwEquipment[5][id]),
        )
      : window.__rfWorld.party.map((a) => a.equipment.accessory ?? null)
  const deliver = globalThis.__recordTravelDraw
  globalThis.__beadWearers = read
  globalThis.__recordTravelDraw = (e) => deliver({ ...e, accessories: read() })
}
export async function equipBead({ page, engine, press, until, report, capture }) {
  const item = '274',
    bag = '248',
    game = engine === 'game'
  const beforeGear = ['249', bag, '253'],
    afterGear = ['249', item, '253']
  const menu = () => readTravelMenu(page, engine)
  const before = await readTravelKit(page, engine)
  assert.deepEqual(before.party, ['li-xiaoyao', 'zhao-linger', 'lin-yueru'])
  assert.deepEqual(await worn(page), beforeGear)
  assert.equal(before.inventory[item], 1)
  const inputs = []
  const selected = await selectTravelItem({
    page,
    engine,
    press,
    until,
    panel: 'equip',
    item,
    record: (x) => inputs.push(x),
  })
  const mark = async (expected) => {
    const q = await until(
      () => page.evaluate(() => window.__readTravelDraw()),
      (v) => v && v.panel === 'equip' && Object.entries(expected).every(([k, x]) => same(v[k], x)),
      `painted bead panel ${JSON.stringify(expected)}`,
      4500,
    )
    if (capture) await page.waitForFunction((t) => performance.now() >= t, q.atMs + 550)
    return q
  }
  const grid = await mark({ phase: 'list', item, cursor: selected.cursor, accessories: beforeGear })
  await press('Enter', 'open jade bead wearer preview')
  const lead = await until(
    menu,
    (m) => m.phase === 'pick-role' && m.selected === item,
    'select accessory wearer',
  )
  assert.equal(lead.wearer, game ? 0 : 'li-xiaoyao')
  const leader = await mark({
    phase: 'pick-role',
    item,
    wearer: lead.wearer,
    accessories: beforeGear,
  })
  assert.deepEqual(await readTravelKit(page, engine), before)
  await press('ArrowDown', 'select Zhao Linger for the jade bead')
  const preview = await until(
    menu,
    (m) =>
      m.phase === 'pick-role' && m.selected === item && m.wearer === (game ? 1 : 'zhao-linger'),
    'Zhao accessory preview',
  )
  const focus = await mark({
    phase: 'pick-role',
    item,
    wearer: preview.wearer,
    accessories: beforeGear,
  })
  assert.deepEqual(await readTravelKit(page, engine), before)
  const confirmedAtMs = await page.evaluate(() => performance.now())
  await press('Enter', 'replace the sachet with the jade bead on Zhao Linger')
  const swapped = await mark({
    phase: 'pick-role',
    item: bag,
    wearer: preview.wearer,
    accessories: afterGear,
  })
  assert.deepEqual(await worn(page), afterGear)
  const after = await readTravelKit(page, engine)
  const inventory = { ...before.inventory, [bag]: (before.inventory[bag] ?? 0) + 1 }
  delete inventory[item]
  assert.deepEqual(after, { ...before, inventory })
  for (let m = await menu(); m.active; m = await menu()) {
    await press('Escape', 'close the equipment panel')
    await until(menu, (n) => !same(m, n), 'equipment panel closed')
  }
  report.jadeBead = {
    inputs,
    before,
    after,
    selected,
    lead,
    preview,
    confirmedAtMs,
    grid,
    leader,
    focus,
    swapped,
  }
}
