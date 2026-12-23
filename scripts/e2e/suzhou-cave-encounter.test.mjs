import assert from 'node:assert/strict'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import enemies from '../../projects/pal/content/enemies.json' with { type: 'json' }
import teams from '../../projects/pal/content/enemy-teams.json' with { type: 'json' }
import { caveVictoryObserver } from './suzhou-cave-encounter.mjs'

// Use the same injected controller and PAL teams as the first encounter
// and the plot battle immediately beyond the checkpoint.
function probe() {
  const world = {
    __defeat: { event() {}, eventOnce() {}, reforgeContact() {} },
    __rfWorld: { money: 2196 },
    performance,
  }
  runInNewContext(caveVictoryObserver('reforge'), world)
  function enter(scene, owner, team, boss, col, row) {
    const state = {
      phase: 'selectAction',
      turn: 1,
      pendingActions: new Map(),
      players: [{ roleId: 'li-xiaoyao' }, { roleId: 'lin-yueru' }],
      enemies: teams
        .find((t) => t.id === team)
        .slots.map((id) => {
          const def = enemies.find((e) => e.id === id)
          return { def, hp: def.stats.health }
        }),
    }
    world.__rfBattle = { state, selectionStartedForTurn: 1, opts: {} }
    world.__defeat.reforgeContact(scene, owner, { col, row })
    world.__defeat.event('prepared', { team, boss, auto: false })
    world.__defeat.event('field', { fieldId: 27 })
    return state
  }
  return {
    controller: world.__innVictory,
    ordinary: () => enter('s044', 'e702', 'team-49', false, 146, 65),
    plot: () => enter('s041', 'e671', 'team-45', true, 77, 23),
    menu: () => world.__defeat.eventOnce('command-menu-drawn', { turn: 1 }),
  }
}

test('033 accepts exactly one immediate victory per ordinary first menu', () => {
  const { controller, ordinary, menu } = probe()
  const state = ordinary()
  assert.equal(controller.request(), false)
  menu()
  assert.equal(controller.request(), true)
  assert.equal(controller.request(), false)
  const resolved = []
  const settle = () => resolved.push(state.enemies.map((enemy) => enemy.hp))
  assert.equal(controller.apply(state, settle), true)
  assert.equal(controller.apply(state, settle), false)
  assert.deepEqual(resolved, [[0, 0]])
})

test('033 cannot transfer a pending victory to another encounter or skip e671', () => {
  const { controller, ordinary, plot, menu } = probe()
  const first = ordinary()
  menu()
  assert.equal(controller.request(), true)
  const next = ordinary()
  menu()
  assert.equal(controller.apply(next, assert.fail), false)
  assert.equal(controller.apply(first, assert.fail), false)
  const boss = plot()
  menu()
  assert.throws(() => controller.request(), /unplanned cave battle.*41,671/)
  assert.equal(controller.apply(boss, assert.fail), false)
  for (const state of [first, next, boss])
    for (const e of state.enemies) assert.equal(e.hp, e.def.stats.health)
})
