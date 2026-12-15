import assert from 'node:assert/strict'
import test from 'node:test'
import { selectMealWine } from './meal-menu.mjs'

test('004 waits for each changed menu and stops on the wine, before the normal use input', async () => {
  for (const engine of ['game', 'reforge']) {
    const game = engine === 'game'
    const node = (ids, cursor) =>
      game
        ? { active: true, kind: ids.includes('5') ? 'in-game' : 'inventory-action', ids, cursor }
        : { active: true, panel: null, levels: [{ ids, cursor }] }
    const root = game ? ['3', '4', '5', '6'] : ['status', 'magic', 'item', 'system']
    const actions = game ? ['22', '23'] : ['equip', 'use']
    const list = game
      ? { active: true, kind: 'inventory', phase: 'list', itemIds: ['272', '61'] }
      : { active: true, panel: 'use', phase: 'pick-item', itemIds: ['61', '272'] }
    const views = [
      { active: false },
      node(root, 0),
      node(root, 1),
      node(root, 2),
      node(actions, 0),
      node(actions, 1),
      { ...list, cursor: game ? 1 : 0 },
      { ...list, cursor: game ? 0 : 1 },
    ]
    let i = 0
    const keys = [],
      recorded = []
    await selectMealWine({
      engine,
      readMenu: async () => views[i],
      press: async (key) => keys.push(key),
      until: async (read, changed) => {
        assert.equal(changed(structuredClone(await read())), false)
        i++
        assert(i < views.length, 'advanced beyond actual selection')
        assert.equal(changed(await read()), true)
      },
      record: (menu) => recorded.push(menu),
    })
    assert.deepEqual(keys, [
      'Escape',
      'ArrowDown',
      'ArrowDown',
      'Enter',
      'ArrowDown',
      'Enter',
      game ? 'ArrowLeft' : 'ArrowRight',
    ])
    assert.deepEqual(recorded, [views.at(-1)])
  }
})

test('004 refuses invalid views without sending a key or recording a selection', async () => {
  const use = { active: true, panel: 'use', phase: 'pick-item', itemIds: ['272'], cursor: 0 }
  for (const [engine, view, reason] of [
    ['reforge', { active: true, panel: 'magic' }, /unexpected meal menu panel/],
    ['reforge', { ...use, itemIds: ['61'] }, /wine absent/],
    ['reforge', { ...use, phase: 'pick-target' }, /target picker/],
    ['reforge', { ...use, cursor: 1 }, /invalid actual item cursor/],
    ['reforge', { active: true, levels: [{ ids: ['x'], cursor: 0 }] }, /cascade node missing/],
    [
      'game',
      { active: true, kind: 'in-game', ids: ['3'], cursor: 0 },
      /actual item\/use node missing/,
    ],
    [
      'game',
      { active: true, kind: 'inventory', phase: 'use-target', itemIds: ['272'], cursor: 0 },
      /target picker/,
    ],
  ]) {
    await assert.rejects(
      selectMealWine({
        engine,
        readMenu: async () => view,
        press: assert.fail,
        record: assert.fail,
        until: assert.fail,
      }),
      reason,
    )
  }
})
