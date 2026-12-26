import assert from 'node:assert/strict'
import { BEAD_BATTLES } from './baihe-bead-route.mjs'
import { stock } from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'

function select(item, game, key) {
  const { before: m, after: n } = item
  assert(n.active)
  if (!m.active) return assert.equal(key, 'Escape')
  if (m.panel === null) {
    const level = m.levels.at(-1)
    const category = game ? '5' : 'item'
    const target = level.ids.includes(category) ? category : game ? '22' : 'equip'
    const index = level.ids.indexOf(target)
    assert(index >= 0)
    if (index === level.cursor) return assert.equal(key, 'Enter')
    assert.equal(key, 'ArrowDown')
    assert.equal(n.levels.at(-1).cursor, (level.cursor + 1) % level.ids.length)
    return
  }
  assert.deepEqual(
    [m.panel, m.phase, n.panel, n.phase, n.items],
    ['equip', 'list', 'equip', 'list', m.items],
  )
  const target = m.items.indexOf('274')
  assert(target >= 0 && target !== m.cursor)
  const d = target - m.cursor
  const delta = Math.sign(d) * (Math.abs(d) >= 3 ? 3 : 1)
  const keys = { 3: 'ArrowDown', 1: 'ArrowRight', '-1': 'ArrowLeft', '-3': 'ArrowUp' }
  assert.deepEqual([key, n.cursor], [keys[delta], m.cursor + delta])
}
export const exchange = { role: 'zhao-linger', previous: '248', next: '274' }
export function verifyBeadGear({ r, steps, save, original }, source) {
  const game = r.engine === 'game',
    start = JSON.parse(original),
    jb = r.jadeBead
  const from = heroes(start, BEAD_BATTLES.roles, BEAD_BATTLES.gameParty)
  const post = heroes(save, BEAD_BATTLES.roles, BEAD_BATTLES.gameParty)
  const accessories = (q) => q.map((p) => p.equipment.accessory)
  const before = ['249', '248', '253'],
    after = ['249', '274', '253']
  assert.deepEqual([r.startGears, accessories(from), accessories(post)], [before, before, after])
  const inventory = Object.fromEntries(stock(start).map((x) => [x.itemId, x.count]))
  const kit = {
    money: start.gs?.dwCash ?? start.world.money,
    inventory,
    party: BEAD_BATTLES.roles,
    skills: from[0].known.toSorted(),
    weapon: from[0].equipment.weapon,
  }
  assert.equal(inventory['274'], 1)
  assert(!inventory['248'])
  assert.deepEqual(jb.before, kit)
  const swapped = { ...inventory, 248: 1 }
  delete swapped['274']
  assert.deepEqual(jb.after, { ...kit, inventory: swapped })
  const { menu } = steps
  const n = jb.inputs.length
  assert(n > 1 && n < 80)
  assert.deepEqual(
    menu.map(([a]) => a.key),
    [
      ...jb.inputs.map((i) => i.key),
      'Enter',
      'ArrowDown',
      'Enter',
      // Game closes at list exit. Reforge still owns both hub levels.
      ...Array(game ? 2 : 4).fill('Escape'),
    ],
  )
  assert.deepEqual(
    menu.slice(n).map(([action]) => action.reason),
    [
      'open jade bead wearer preview',
      'select Zhao Linger for the jade bead',
      'replace the sachet with the jade bead on Zhao Linger',
      ...Array(game ? 2 : 4).fill('close the equipment panel'),
    ],
  )
  for (const [index, item] of jb.inputs.entries()) {
    const [action, tap] = menu[index]
    assert.deepEqual(
      [item.panel, item.item, action.reason],
      ['equip', '274', 'navigate to 274 in the native equip panel'],
    )
    assert(item.dispatchedAtMs <= tap.atMs)
    if (index) assert.deepEqual(item.before, jb.inputs[index - 1].after)
    else assert(!item.before.active)
    select(item, game, action.key)
  }
  assert.deepEqual(jb.selected, jb.inputs.at(-1).after)
  const { items, cursor, phase, panel } = jb.selected
  const slots = (start.gs ?? start.world).inventory
  const ids = slots.map((q) => String(q.itemId))
  const catalog = new Map(source.items.map((item) => [item.id, item]))
  const wearable = ids.filter(
    (id, index) =>
      slots[index].count > 0 &&
      catalog.get(id)?.equip?.equipableBy.some((role) => BEAD_BATTLES.roles.includes(role)),
  )
  assert.deepEqual(catalog.get('274').equip.equipableBy, [exchange.role])
  assert.deepEqual(wearable, ['238', '253', '166', '214', '274'])
  // Game retains spent slots. Reforge offers only items that someone in the party can wear.
  assert.deepEqual(items, game ? ids : wearable)
  assert.deepEqual([items[cursor], phase, panel], ['274', 'list', 'equip'])
  const leader = game ? 0 : BEAD_BATTLES.roles[0],
    linger = game ? 1 : exchange.role
  assert.deepEqual(jb.lead, { ...jb.selected, phase: 'pick-role', selected: '274', wearer: leader })
  assert.deepEqual(jb.preview, { ...jb.lead, wearer: linger })
  const panelSource = game ? 'Game:drawEquipPickRole' : 'Reforge:drawEquipPickRole'
  const roles = [jb.leader, jb.focus, jb.swapped]
  assert(jb.focus.atMs <= jb.confirmedAtMs && jb.confirmedAtMs <= menu[n + 2][1].atMs)
  for (const [index, draw] of [jb.grid, ...roles].entries()) {
    const { atMs, ...actual } = draw
    assert(menu[n + index - 1][1].atMs <= atMs && atMs < menu[n + index][1].atMs)
    const role = index === 1 ? 0 : 1
    const expected =
      index === 0
        ? {
            source: game ? 'Game:drawInventoryMenu' : 'Reforge:drawItemGridList',
            phase: 'list',
            cursor,
            marker: [40 + 100 * (cursor % 3), 22 + 18 * Math.min(Math.floor(cursor / 3), 4)],
          }
        : {
            source: panelSource,
            phase: 'pick-role',
            wearer: role ? linger : leader,
            marker: [15, 108 + 18 * role],
            weapon: from[role].equipment.weapon,
          }
    assert.deepEqual(actual, {
      ...expected,
      item: index === 3 ? '248' : '274',
      panel: 'equip',
      accessories: index === 3 ? after : before,
    })
  }
  return {
    accessories: [before, after],
    money: kit.money,
    inventory: swapped,
    items: ['274', '248'],
    wearable,
    role: exchange.role,
  }
}
