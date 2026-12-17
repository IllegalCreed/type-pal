import assert from 'node:assert/strict'
import test from 'node:test'
import { makeSpec, poisonCases } from './battle-poison-scenarios.mjs'
import { battleStatusCases } from './battle-status-scenarios.mjs'

test('changing one group attack cannot edit its lethal variant or a fresh trial', () => {
  const [normal, lethal] = battleStatusCases('equipped-dual-all,equipped-dual-all-lethal')
  normal.party[0].attack = 1
  normal.party[1].skills.push('315')
  assert.equal(lethal.party[0].attack, 1200)
  assert.deepEqual(lethal.party[1].skills, [])
  assert.equal(battleStatusCases('equipped-dual-all')[0].party[0].attack, 1200)
})

test('the round-two finish is owned by each poison plan', () => {
  const [solo, mixed] = poisonCases('dragon-ally-only,dragon-mixed-levels')
  solo.commands[3].kind = 'defend'
  assert.equal(mixed.commands[3].kind, 'attack')
  assert.equal(poisonCases('dragon-ally-only')[0].commands[3].kind, 'attack')
})

test('trial level changes only primary XP and preserves the template growth pools', () => {
  const [plan] = poisonCases('use-duplicate-poison')
  const { game, reforge } = makeSpec(plan, { teams: [{ id: 69, objects: [504], hp: [330] }] })
  // Game's player level override also resets all seven hidden levels. Reforge uses the
  // actor template for those levels, independently of the trial's combat level.
  const fixture = game.fixture
  assert.deepEqual(fixture.expOverrides[0], { wLevel: 6, wExp: 0 })
  assert.equal(reforge.config.party.members[0].stats.level, 6)
  for (const role of [0, 1, 4])
    assert.equal(Object.hasOwn(fixture.playerOverrides[role], 'level'), false)
})
