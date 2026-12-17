import assert from 'node:assert/strict'
import { continuousGrid, continuousScene } from './continuous-route.mjs'

const settledExp = { e206: 2, e207: 1, e208: 4, e209: 5 }

export async function waitForRouteOrEncounter() {
  let timer
  const encounter = new Promise((resolve, reject) => {
    const observe = () => {
      try {
        const battle = window.__islandBattle?.read()
        if (battle) resolve({ battle })
        else timer = setTimeout(observe, 12)
      } catch (error) {
        // A later timer runs outside the promise executor.
        reject(error)
      }
    }
    observe()
  })
  try {
    return await Promise.race([window.__routeWait(), encounter])
  } finally {
    clearTimeout(timer)
  }
}

function observeBattleWorld({ game, entityId }) {
  if (game) {
    const gs = window.__tpgs
    const entity = gs.allEventObjects.find(({ id }) => `e${id}` === entityId)
    return {
      party: gs.partyMembers,
      level: gs.Exp.rgPrimaryExp[0].wLevel,
      exp: gs.Exp.rgPrimaryExp[0].wExp,
      cash: gs.dwCash,
      hidden: entity ? entity.sState < 0 && entity.sVanishTime > 0 : null,
    }
  }
  const world = window.__rfWorld
  const entity = window.__rfScene.entities.find(({ id }) => id === entityId)
  return {
    party: world.party.map(({ id }) => id),
    level: world.party[0].level,
    exp: world.party[0].exp,
    cash: world.money,
    hidden: entity ? !!entity.hidden : null,
  }
}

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
