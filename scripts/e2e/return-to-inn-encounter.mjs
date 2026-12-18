import assert from 'node:assert/strict'
import { continuousGrid, continuousScene } from './continuous-route.mjs'
import { observeBattleWorld } from './island-encounter.mjs'

const settledExp = { e206: 2, e207: 1, e208: 4, e209: 5 }

// Only the island gate can interrupt this route. A win request alone does not
// prove the native settlement ran or that the defeated entity left the field.
export async function settleReturnEncounter(
  { entityId, teamId, allowed },
  { page, engine, until, encounters, snapshot, waitAt, press },
) {
  const game = engine === 'game'
  const readBattle = () => page.evaluate(() => window.__islandBattle?.read() ?? null)
  assert(allowed && Object.hasOwn(settledExp, entityId), 'unexpected return encounter')
  assert(!encounters.some((entry) => entry.entityId === entityId), 'encounter repeated')
  const encounter = { entityId, teamId, screens: [], status: 'entered' }
  encounters.push(encounter)
  const launch = await snapshot()
  assert.equal(continuousScene(launch, engine), 's015')
  encounter.position = continuousGrid(launch.position, engine)
  encounter.before = await page.evaluate(observeBattleWorld, { game, entityId })
  assert.deepEqual(encounter.before.party, game ? [0] : ['li-xiaoyao'])
  assert.equal(encounter.before.hidden, false)
  const sameEncounter = (battle) => {
    assert(battle?.allowed && battle.entityId === entityId && battle.teamId === teamId)
    return battle
  }
  await until(readBattle, (battle) => sameEncounter(battle).ready, 'actual first command')
  assert.deepEqual(
    await page.evaluate(() => [window.__islandBattle.request(), window.__islandBattle.request()]),
    [true, false],
    'exactly one admitted win request',
  )
  for (;;) {
    const next = await until(
      readBattle,
      (battle) =>
        !battle ||
        (sameEncounter(battle).settlement != null &&
          !encounter.screens.includes(battle.settlement)),
      'actual victory settlement or field return',
    )
    if (!next) break
    assert(next.requested)
    encounter.screens.push(next.settlement)
    await press('Enter', 'confirm native victory settlement', 's015')
  }
  assert(encounter.screens.length > 0)
  await waitAt({ scene: 's015', position: encounter.position }, 'original return-route footpoint')
  encounter.after = await page.evaluate(observeBattleWorld, { game, entityId })
  assert.deepEqual(encounter.after, {
    ...encounter.before,
    exp: encounter.before.exp + settledExp[entityId],
    hidden: true,
  })
  assert.equal(await page.evaluate(() => window.__islandBattle.request()), false)
  encounter.status = 'passed'
  console.log(`[012/${engine}] ${entityId} settled at ${encounter.position}`)
}
