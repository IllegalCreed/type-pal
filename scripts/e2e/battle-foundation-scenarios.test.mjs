import assert from 'node:assert/strict'
import test from 'node:test'
import { battleFoundationScenario, battleLaunchSpec } from './battle-foundation-scenarios.mjs'

test('public setup carries no oracle and returned scenarios cannot alter later runs', () => {
  const scenario = battleFoundationScenario('herb-settlement')
  const launch = battleLaunchSpec(scenario)
  assert.deepEqual(Reflect.ownKeys(launch).sort(), [
    'enemies',
    'game',
    'id',
    'party',
    'reforge',
    'seed',
  ])
  assert.equal(launch.game.fixture.inventory[0].count, 2)
  assert.deepEqual(launch.reforge.config.bag.items, [{ itemId: '99', quantity: 2 }])
  launch.game.fixture.inventory[0].count = 99
  launch.reforge.config.bag.items[0].quantity = 1
  assert.equal(scenario.game.fixture.inventory[0].count, 2)
  assert.equal(scenario.reforge.config.bag.items[0].quantity, 2)
  scenario.expected.actions[0].after.players[0].hp = 999
  const fresh = battleFoundationScenario('herb-settlement')
  assert.equal(fresh.game.fixture.inventory[0].count, 2)
  assert.equal(fresh.expected.actions[0].after.players[0].hp, 100)
  assert.equal(fresh.expected.terminal.after.players[0].hp, 125)
  assert.throws(() => battleFoundationScenario('missing'), /unknown/)
})
