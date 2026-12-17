import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BATTLE_FOUNDATION_SCENARIOS,
  battleFoundationScenario,
  battleFoundationScenarioGroup,
  battleLaunchSpec,
} from './battle-foundation-scenarios.mjs'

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

test('changing an enemy cast in a group cannot edit another trial or a subsequent selection', () => {
  const group = battleFoundationScenarioGroup('enemy-cast')
  const current = group.find(({ id }) => id === 'enemy-sleep')
  const cleansed = group.find(({ id }) => id === 'sleep-cleanse')
  current.expected.enemyCasts[0].poses[0] = 9
  assert.equal(cleansed.expected.enemyCasts[0].poses[0], 1)
  assert.equal(battleFoundationScenario('enemy-sleep').expected.enemyCasts[0].poses[0], 1)
  const model = BATTLE_FOUNDATION_SCENARIOS.find(({ id }) => id === 'enemy-sleep')
  assert.equal(Object.isFrozen(model.expected.enemyCasts[0].poses), true)
})

test('the weasel trial raises the combat level without resetting hidden growth pools', () => {
  const scenario = battleFoundationScenario('dual-sickle-weasel')
  const setup = battleLaunchSpec(scenario)
  assert.deepEqual(setup.game.fixture.expOverrides[0], { wLevel: 5, wExp: 0 })
  assert.equal(setup.reforge.config.party.members[0].stats.level, 5)
  assert.equal(Object.hasOwn(setup.game.fixture.playerOverrides[0], 'level'), false)
  // 110 XP × 3/6 × 2 crosses the original 15 and 40 thresholds. Seed 64 adds 1+2 HP.
  const player = scenario.expected.terminal.after.players[0]
  assert.deepEqual([player.maxHP, player.hp], [403, 332])
})
