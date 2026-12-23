import assert from 'node:assert/strict'
import { fieldBoundary, interactiveRuns, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'
import { GATE_ROUTE, GATE_STEP } from './suzhou-gate-route.mjs'

function checkKeyMenu({ keyMenu, profile }, game, menu) {
  const { inputs, selected, marker, after } = keyMenu
  const order = game
    ? '108 67 68 69 70 71 99 61 179 101 105 238 253 166 131 115 289'
    : '108 99 61 105 131 289'
  const items = order.split(' ')
  const cursor = items.length - 1
  assert.equal(inputs.length, menu.length - 1)
  assert.equal(inputs[0].before.active, false)
  for (const [i, op] of inputs.entries()) {
    assert.deepEqual(
      [op.item, op.panel, op.key, op.after.active],
      ['289', 'use', menu[i].key, true],
    )
    if (i) assert.deepEqual(op.before, inputs[i - 1].after)
    assert(op.dispatchedAtMs <= menu[i].atMs && menu[i].atMs < menu[i + 1].atMs)
    if (op.after.panel === 'use') assert.deepEqual(op.after.items, items)
  }
  assert.deepEqual(
    inputs.filter((o) => o.after.panel === 'use').map((o) => o.after.cursor),
    game ? [0, 3, 6, 9, 12, 15, 16] : [0, 3, 4, 5],
  )
  assert.deepEqual(selected, inputs.at(-1).after)
  assert.deepEqual(
    [selected.cursor, selected.phase, selected.items[cursor], after.active],
    [cursor, 'list', '289', false],
  )
  const { atMs, ...draw } = marker
  assert.deepEqual(draw, {
    source: game ? 'Game:drawInventoryMenu' : 'Reforge:drawItemGridList',
    panel: 'use',
    phase: 'list',
    cursor,
    item: '289',
    marker: game ? [140, 94] : [240, 40],
  })
  assert(atMs >= menu.at(-2).atMs && atMs <= menu.at(-1).atMs)
  if (profile === 'capture') assert(menu.at(-1).atMs - atMs >= 400)
}
export function verifyGateWalk(r, story, fresh) {
  const game = r.engine === 'game'
  const { walks, delivered } = verifySuzhouWalk(
    r,
    story,
    fresh,
    GATE_ROUTE,
    GATE_STEP,
    fieldBoundary(GATE_STEP, 'down'),
  )
  const keys = [...delivered.keys()]
  const key = game ? 'Space' : 'Enter'
  const phase = 'check-stone-gate'
  const nav = game ? 'EVDVDDDDDRV' : 'EDDVDVDRRV'
  const itemKeys = [...nav].map(
    (c) => ({ E: 'Escape', V: 'Enter', D: 'ArrowDown', R: 'ArrowRight' })[c],
  )
  assert.deepEqual(
    keys.map((k) => [k.phase, k.key]),
    [
      ...Array(3).fill(['meet-xiaohui', key]),
      ...Array(3).fill(['meet-xiaoyu', key]),
      ...[key, key, ...itemKeys, key].map((k) => [phase, k]),
      ...Array(6).fill(['forest-farewell', key]),
      ...(game && fresh ? [['terminal-save', 'F5']] : []),
    ],
  )
  const last = 8 + itemKeys.length
  assert.equal(keys[last].reason, 'inspect open stone gate')
  const menu = keys.slice(8, last).map((k) => delivered.get(k))
  checkKeyMenu(r, game, menu)
  const starts = interactiveRuns(story, game)
  assert.deepEqual(
    starts.map((e) =>
      game
        ? [e.scene, e.actor, e.ip]
        : [e.scene, e.author.entity ?? null, e.author.behavior ?? e.author.hook],
    ),
    game
      ? [
          ['s047', 769, 9461],
          ['s047', 768, 9452],
          ['s047', 757, 9659],
          ['s047', null, 39749],
          ['s047', 757, 9662],
          ['s047', 758, 9406],
          ['s048', null, 10708],
        ]
      : [
          ['s047', 'e769', 'default'],
          ['s047', 'e768', 'default'],
          ['s047', 'e757', 'default'],
          ['s047', 'e757', 'c8-602d89c238c1'],
          ['s047', 'e758', 'default'],
          ['s048', null, 'default'],
        ],
  )
  const edge = (i) => delivered.get(keys[i]).order
  const seq = [
    walks[0].at(-1).order,
    edge(0),
    starts[0].order,
    edge(2),
    walks[1][0].order,
    walks[1].at(-1).order,
    edge(3),
    starts[1].order,
    edge(5),
    walks[2][0].order,
    walks[2].at(-1).order,
    edge(6),
    starts[2].order,
    edge(7),
    menu[0].order,
    menu.at(-1).order,
    ...starts.slice(3, -2).map((x) => x.order),
    edge(last),
    walks[3][0].order,
    walks[3].at(-1).order,
    starts.at(-2).order,
    starts.at(-1).order,
    edge(last + 1),
  ]
  for (let i = 1; i < seq.length; i++) assert(seq[i] > seq[i - 1], `gate input order ${i}: ${seq}`)
  if (fresh) assert.deepEqual(interactiveRuns(fresh, game), [])
  return { steps: walks.flat(), walks, delivered, menu }
}
