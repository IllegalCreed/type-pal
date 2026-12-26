import assert from 'node:assert/strict'
import { POOL_BATTLES } from './baihe-pool-route.mjs'
import { EARTH_ORB, ORB_USES } from './baihe-return-route.mjs'
import { stock } from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'

function selection({ before, after, key }, game, ids) {
  assert(after.active)
  if (!before.active) {
    assert.equal(key, 'Escape')
    assert.equal(after.panel, null)
    return
  }
  if (before.panel === null) {
    const level = before.levels.at(-1)
    const root = game ? '5' : 'item'
    const op = game ? '23' : 'use'
    const target = level.ids.indexOf(level.ids.includes(root) ? root : op)
    assert(target >= 0)
    if (level.cursor === target) {
      assert.equal(key, 'Enter')
      if (level.ids.includes(op)) assert.equal(after.panel, 'use')
    } else {
      assert.equal(key, 'ArrowDown')
      assert.equal(after.levels.at(-1).cursor, (level.cursor + 1) % level.ids.length)
    }
    return
  }
  for (const m of [before, after])
    assert.deepEqual([m.panel, m.phase, m.items], ['use', 'list', ids])
  const diff = ids.indexOf(EARTH_ORB) - before.cursor
  assert(diff)
  const change = Math.sign(diff) * (Math.abs(diff) >= 3 ? 3 : 1)
  const commands = { 1: 'ArrowRight', 3: 'ArrowDown', '-1': 'ArrowLeft', '-3': 'ArrowUp' }
  assert.deepEqual([key, after.cursor], [commands[change], before.cursor + change])
}
function uses(ctx, kit, ids) {
  const { r, steps } = ctx,
    game = r.engine === 'game'
  for (const [i, u] of r.orbUses.entries()) {
    const origin = ORB_USES[i].origin.scene
    const actions = [...steps.delivered].filter(([a]) => a.phase === `use-orb-${u.id}`)
    assert.deepEqual(u.before, kit)
    assert.deepEqual(u.after, kit)
    assert(u.inputs.length > 1 && u.inputs.length < 80 && !u.inputs[0].before.active)
    assert.equal(actions.length, u.inputs.length + 1)
    for (const [j, item] of u.inputs.entries()) {
      const [a, tap] = actions[j]
      assert.deepEqual(
        [a.scene, a.key, a.reason, item.panel, item.item],
        [origin, item.key, 'navigate to 267 in the native use panel', 'use', EARTH_ORB],
      )
      assert(item.dispatchedAtMs <= tap.atMs)
      if (j) assert.deepEqual(item.before, u.inputs[j - 1].after)
      selection(item, game, ids)
    }
    assert.deepEqual(u.selected, u.inputs.at(-1).after)
    const { cursor, panel, phase, items } = u.selected
    assert.deepEqual([panel, phase, items, items[cursor]], ['use', 'list', ids, EARTH_ORB])
    const { atMs, ...draw } = u.draw
    assert.deepEqual(draw, {
      source: game ? 'Game:drawInventoryMenu' : 'Reforge:drawItemGridList',
      item: EARTH_ORB,
      panel,
      phase,
      cursor,
      marker: [40 + 100 * (cursor % 3), 22 + 18 * Math.min(Math.floor(cursor / 3), 4)],
    })
    const [a, tap] = actions.at(-1)
    assert.deepEqual([a.scene, a.key, a.reason], [origin, 'Enter', 'use the displayed earth orb'])
    assert(
      atMs >= actions.at(-2)[1].atMs &&
        atMs <= u.confirmedAtMs &&
        u.confirmedAtMs <= tap.atMs &&
        tap.atMs < u.returnedAtMs,
    )
    if (i) assert(u.inputs[0].dispatchedAtMs >= r.orbUses[i - 1].returnedAtMs)
  }
}
export function orbMenu(ctx, source) {
  const { r, save, original, story } = ctx
  const start = JSON.parse(original),
    game = r.engine === 'game'
  const { roles, gameParty } = POOL_BATTLES
  const inventory = stock(start)
  const party = heroes(start, roles, gameParty)
  const money = start.gs?.dwCash ?? start.world.money
  const kit = {
    money,
    party: roles,
    inventory: Object.fromEntries(inventory.map((q) => [q.itemId, q.count])),
    skills: party[0].known.toSorted(),
    weapon: party[0].equipment.weapon,
  }
  assert.equal(kit.inventory[EARTH_ORB], 1)
  const item = source.items.find((q) => q.id === EARTH_ORB).use
  assert.deepEqual(
    [item.target, item.consuming, item.menuAfterUse, item.effects.map((q) => q.kind)],
    ['scene', false, 'close', ['itemPrivateScript']],
  )
  // Native Game keeps depleted slots in the grid. The active world-use set for
  // this route consists of five restoratives and the reusable earth orb.
  const slots = (start.gs ?? start.world).inventory
  const options = slots
    .filter((q) => q.count > 0 && source.items.find((a) => a.id === String(q.itemId))?.use)
    .map((q) => String(q.itemId))
  assert.deepEqual(options.toSorted(), ['105', '108', '131', '267', '61', '99'])
  uses(ctx, kit, game ? slots.map((q) => String(q.itemId)) : options)
  assert.deepEqual(heroes(save, roles, gameParty), party)
  assert.deepEqual(stock(save), inventory)
  assert.deepEqual([story.final.money, save.gs?.dwCash ?? save.world.money], [money, money])
  if (game) {
    const g = save.gs
    assert.deepEqual(
      [
        g.wNumScene,
        g.wNumMusic,
        g.wNumBattleMusic,
        g.wNumBattleField,
        g.wLayer,
        g.wScreenWave,
        g.nightPalette,
        g.sceneLoading,
        g.partyMembers,
      ],
      [50, 55, 40, 12, 0, 0, false, false, gameParty],
    )
    assert.deepEqual(g.party, { x: 960, y: 624, facing: 'right' })
    assert.deepEqual(g.camera, { x: 800, y: 512 })
    assert.deepEqual(
      g.trail,
      Array.from({ length: 5 }, () => ({ x: 960, y: 624, dir: 'right' })),
    )
    assert.deepEqual(
      [g.allEventObjects[813].triggerLabel, g.allEventObjects[1048].triggerMode],
      ['L_11061', 0],
    )
  } else {
    assert.deepEqual(save.position, {
      sceneId: 's049',
      pos: { col: 69, row: 9, height: 0 },
      facing: 'right',
    })
    const { audio, ambience, script } = save.world
    assert.deepEqual(
      [
        audio.currentMusic,
        ambience,
        script.vars['sys:screenWave'] ?? 0,
        script.behaviors.entities.s059.e1048.triggerActivation.kind,
      ],
      ['music.pal.055', 'day', 0, 'disabled'],
    )
  }
  return { money, inventory, party: roles, uses: 3 }
}
