import assert from 'node:assert/strict'
export function checkFieldItem(keyMenu, profile, game, menu, item, path, markerX) {
  const { inputs, selected, marker, after } = keyMenu
  const order = game
    ? '108 67 68 69 70 71 99 61 179 101 105 238 253 166 131 115'
    : '108 99 61 105 131'
  const items = [
    ...order.split(' '),
    ...(game && ['284', '285'].includes(item) ? ['281'] : []),
    ...(game && item === '285' ? ['282'] : []),
    item,
  ]
  const cursor = items.length - 1
  assert.equal(inputs.length, menu.length - 1)
  assert.equal(inputs[0].before.active, false)
  for (const [i, op] of inputs.entries()) {
    assert.deepEqual([op.item, op.panel, op.key, op.after.active], [item, 'use', menu[i].key, true])
    if (i) assert.deepEqual(op.before, inputs[i - 1].after)
    assert(op.dispatchedAtMs <= menu[i].atMs && menu[i].atMs < menu[i + 1].atMs)
    if (op.after.panel === 'use') assert.deepEqual(op.after.items, items)
  }
  assert.deepEqual(
    inputs.filter((o) => o.after.panel === 'use').map((o) => o.after.cursor),
    path,
  )
  assert.deepEqual(selected, inputs.at(-1).after)
  assert.deepEqual(
    [selected.cursor, selected.phase, selected.items[cursor], after.active],
    [cursor, 'list', item, false],
  )
  const { atMs, ...draw } = marker
  assert.deepEqual(draw, {
    source: game ? 'Game:drawInventoryMenu' : 'Reforge:drawItemGridList',
    panel: 'use',
    phase: 'list',
    cursor,
    item,
    marker: game ? [markerX, 94] : [240, 40],
  })
  assert(atMs >= menu.at(-2).atMs && atMs <= menu.at(-1).atMs)
  if (profile === 'capture') assert(menu.at(-1).atMs - atMs >= 400)
}
