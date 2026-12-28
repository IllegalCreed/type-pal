import assert from 'node:assert/strict'

// Game displays even zero-count slots. The Reforge use panel presents only
// eligible inventory entries. Equipped items that can be used follow the grid.
function inventoryGrid(start, source, original) {
  const list = (start.gs ?? start.world).inventory
  if (start.gs) {
    const { partyMembers, PlayerRolesRuntime: roles } = start.gs
    const worn = partyMembers.flatMap((i) =>
      roles.rgwEquipment
        .slice(0, 6)
        .map((v) => v[i])
        .filter((id) => original.find((t) => t.id === id)?.flags.usable),
    )
    return [...list.map((q) => q.itemId), ...worn].map(String)
  }
  const allowed = (id) => {
    const effect = source.items.find((t) => t.id === id)?.use
    return effect && !effect.battleOnly && effect.effects.length > 0
  }
  const available = list
    .filter((q) => q.count > 0)
    .map((q) => q.itemId)
    .filter(allowed)
  const worn = start.world.party.flatMap((p) => Object.values(p.equipment)).filter(allowed)
  return [...new Set([...available, ...worn])]
}

export function verifyItemGrid(ctx, source, original, start, delivery, menu, item, use) {
  const navigation = `navigate to ${item} in the native use panel`
  const { r, rows } = ctx
  const game = r.engine === 'game'
  const { inputs, selected, marker, closed } = delivery
  const keys = menu.map(([action]) => action.key)
  const list = inventoryGrid(start, source, original)
  const cursor = list.indexOf(item)
  assert(cursor >= 0)
  const [last, confirm] = menu.at(-1)
  assert.deepEqual([last.key, last.reason, inputs.length], ['Enter', use, menu.length - 1])
  assert.equal(inputs[0].before.active, false)
  for (const [i, x] of inputs.entries()) {
    const [key, down] = menu[i]
    assert.deepEqual(
      [key.reason, key.phase, x.panel, x.item, x.key],
      [navigation, last.phase, 'use', item, key.key],
    )
    assert(x.dispatchedAtMs <= down.atMs && down.atMs < menu[i + 1][1].atMs)
    if (i) assert.deepEqual(x.before, inputs[i - 1].after)
    assert(x.after.active)
    if (x.after.panel === 'use') assert.deepEqual([x.after.items, x.after.phase], [list, 'list'])
    if (i === 0) {
      assert.equal(x.key, 'Escape')
      continue
    }
    if (x.before.panel === 'use') {
      const distance = cursor - x.before.cursor
      assert.notEqual(distance, 0)
      const shift = Math.sign(distance) * (Math.abs(distance) >= 3 ? 3 : 1)
      const code =
        shift === 3
          ? 'ArrowDown'
          : shift === -3
            ? 'ArrowUp'
            : shift === 1
              ? 'ArrowRight'
              : 'ArrowLeft'
      assert.deepEqual([x.key, x.after.cursor], [code, x.before.cursor + shift])
      continue
    }
    const levels = x.before.levels
    assert(levels.length === 1 || levels.length === 2)
    const { ids, cursor: position } = levels.at(-1)
    const category = levels.length === 1
    const main = game ? ['3', '4', '5', '6'] : ['status', 'magic', 'item', 'system']
    const sub = game ? ['22', '23'] : ['equip', 'use']
    assert.deepEqual(ids, category ? main : sub)
    const selected = category ? 2 : 1
    if (position === selected) {
      assert.equal(x.key, 'Enter')
      if (category) assert.equal(x.after.levels.length, 2)
      else assert.equal(x.after.panel, 'use')
    } else
      assert.deepEqual(
        [x.key, x.after.levels.at(-1).cursor],
        ['ArrowDown', (position + 1) % ids.length],
      )
  }
  assert.deepEqual(selected, inputs.at(-1).after)
  assert.deepEqual([selected.cursor, selected.items[cursor], closed.active], [cursor, item, false])
  const line = Math.floor(cursor / 3)
  const draw = [40 + 100 * (cursor % 3), 22 + 18 * (game ? Math.min(4, line) : line)]
  const { atMs, ...visible } = marker
  assert.deepEqual(visible, {
    source: game ? 'Game:drawInventoryMenu' : 'Reforge:drawItemGridList',
    panel: 'use',
    phase: 'list',
    marker: draw,
    cursor,
    item,
  })
  assert(atMs >= menu.at(-2)[1].atMs && atMs <= confirm.atMs)
  if (r.profile === 'capture') assert(confirm.atMs - atMs >= 400)
  const frame = rows.find((t) => t.atMs >= atMs)
  assert(frame && frame.atMs <= confirm.atMs && !frame.black)
  return { keys, draw, cursor, frame: frame.id, confirm, open: menu[0][1] }
}
