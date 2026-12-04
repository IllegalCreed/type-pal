import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

function readHillsideWorld(game) {
  if (game) {
    const gs = window.__tpgs,
      enemy = gs.npcs.find((n) => n.id === 165),
      role = gs.Exp.rgPrimaryExp[0]
    return {
      cash: gs.dwCash,
      exp: role.wExp,
      level: role.wLevel,
      party: gs.partyMembers,
      hidden: enemy.sState < 0 && enemy.sVanishTime > 0,
      hive: gs.inventory.find((row) => row.itemId === 115)?.count ?? 0,
    }
  }
  const world = window.__rfWorld,
    enemy = window.__rfScene.entities.find((n) => n.id === 'e165'),
    actor = world.party[0]
  return {
    cash: world.money,
    exp: actor.exp,
    level: actor.level,
    party: world.party.map((n) => n.id),
    hidden: !!enemy.hidden,
    hive: world.inventory.find((row) => row.itemId === '115')?.count ?? 0,
  }
}

/** The formal 016 return places this live hostile inside the entrance contact window. */
export async function settleHillsideEncounter({ page, game, until, press, returned }) {
  const clock = () => page.evaluate(() => performance.now())
  const read = () => page.evaluate(() => window.__islandBattle?.read() ?? null)
  const start = await until(read, Boolean, 'the hillside entrance encounter')
  const identity = (b) => b.allowed && b.entityId === 'e165' && b.teamId === 'team-6'
  assert(identity(start), 'unexpected encounter instead of the hillside bees')
  const startedAtMs = await clock(),
    before = await page.evaluate(readHillsideWorld, game)
  const startState = await until(read, (b) => b && identity(b) && b.ready, 'hillside first command')
  const readyAtMs = await clock()
  assert.equal(startState.field, 12)
  assert.deepEqual(
    startState.enemies,
    Array.from({ length: 3 }, () => ({ id: 'enemy-403', hp: 32 })),
  )
  assert.equal(before.hidden, false)
  assert.deepEqual(before.party, game ? [0] : ['li-xiaoyao'])
  const requests = await page.evaluate(() => [
    window.__islandBattle.request(),
    window.__islandBattle.request(),
  ])
  assert.deepEqual(
    requests,
    [true, false],
    'the encounter accepts exactly one verify victory request',
  )
  const screens = [],
    confirmations = []
  while (true) {
    const next = await until(
      read,
      (b) =>
        !b ||
        (identity(b) && b.requested && b.settlement != null && !screens.includes(b.settlement)),
      'hillside reward screen or return',
    )
    if (!next) break
    screens.push(next.settlement)
    confirmations.push({ screen: next.settlement, atMs: await clock() })
    await press('Enter', 'confirm the displayed hillside victory settlement')
  }
  assert(screens.length > 0, 'hillside victory requires its native reward screens')
  const state = await returned()
  const endAtMs = await clock(),
    after = await page.evaluate(readHillsideWorld, game)
  assert.equal(after.hidden, true)
  assert.equal(after.cash - before.cash, 6)
  const costs = JSON.parse(
    await readFile(new URL('../../data/extracted/data/level-up-exp.json', import.meta.url), 'utf8'),
  )
  assert(
    after.level >= before.level && after.level < costs.length && after.exp < costs[after.level],
  )
  const spent = costs.slice(before.level, after.level).reduce((sum, cost) => sum + cost, 0)
  assert.equal(spent + after.exp - before.exp, 6)
  assert.deepEqual(after.party, before.party)
  assert(after.hive >= before.hive && after.hive <= before.hive + 3)
  assert.equal(await page.evaluate(() => window.__islandBattle.request()), false)
  return {
    status: 'passed',
    entityId: start.entityId,
    teamId: start.teamId,
    startedAtMs,
    readyAtMs,
    endAtMs,
    field: startState.field,
    enemies: startState.enemies,
    position: state.position,
    before,
    after,
    requests,
    screens,
    confirmations,
  }
}
