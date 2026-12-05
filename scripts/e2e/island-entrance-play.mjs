import assert from 'node:assert/strict'
import { committedRouteReceipt } from './committed-route.mjs'
import { continuousScene } from './continuous-route.mjs'
import { readErrandGame, readErrandReforge } from './errand-observer.mjs'
import { executeFixedRoute, fixedRoutePlan } from './fixed-route-plan.mjs'
import { canonicalInput, pressRecordedKey, withRecordedKey } from './input-ledger.mjs'
import { kitchenReady } from './kitchen-contract.mjs'

const teams = new Map([
  ['e206', { teamId: 'team-16', exp: 2 }],
  ['e207', { teamId: 'team-15', exp: 1 }],
  ['e208', { teamId: 'team-40', exp: 4 }],
  ['e209', { teamId: 'team-17', exp: 5 }],
])
const dockPlan = (engine) =>
  fixedRoutePlan(engine, {
    id: 'dock-to-island-entrance',
    scene: 's014',
    start: [74, 27],
    holds: [['ArrowUp', 44]],
    completion: { scene: 's015', position: [117, 91], mode: 'ready' },
  })
const islandPlan = (engine) =>
  fixedRoutePlan(engine, {
    id: 'island-entrance-to-maze',
    scene: 's015',
    start: [117, 91],
    holds: [['ArrowUp', 88]],
    completion: { scene: 's017', position: [90, 54], mode: 'ready' },
  })
// The route waiter validates every actual movement commit. A real battle can
// interrupt it before the next commit, at which point the held key is released.
async function waitForRouteOrEncounter() {
  let timer
  const encounter = new Promise((resolve) => {
    const observe = () => {
      const battle = window.__islandBattle?.read()
      if (battle) resolve({ battle })
      else timer = setTimeout(observe, 12)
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

/** Run the 007 player-facing route against an already initialized, controllable island entry. */
export async function playIslandEntrance({ engine, page, report, until, health, mark = () => {} }) {
  assert(['game', 'reforge'].includes(engine), 'unknown island route engine')
  const game = engine === 'game'
  const snapshot = () => page.evaluate(game ? readErrandGame : readErrandReforge)
  const evidence = () => page.evaluate(() => window.__readErrandRouteEvidence())
  const readBattle = () => page.evaluate(() => window.__islandBattle?.read() ?? null)
  const ready = (state, scene) =>
    kitchenReady(state, engine) && (scene === undefined || continuousScene(state, engine) === scene)
  const waitReady = (scene) =>
    until(snapshot, (state) => ready(state, scene), `control returned in ${scene}`)
  let phase = 'walk-dock'
  const press = (key, reason) =>
    pressRecordedKey({
      keyboard: page.keyboard,
      action: canonicalInput({ phase, key, reason }),
      record: (action) => report.actions.push(action),
    })
  report.route = { status: 'running', legs: [], inputs: [] }
  report.encounters = []
  const dock = dockPlan(engine)
  const island = islandPlan(engine)
  const previous = await waitReady('s014')
  assert.deepEqual(previous.position, dock.steps[0].from, '007 live island dock start differs')
  const settleEncounter = async (initial) => {
    const { entityId, teamId } = initial
    const expected = teams.get(entityId)
    assert(
      initial.allowed && expected?.teamId === teamId,
      `unknown 007 encounter ${entityId}/${teamId}`,
    )
    assert(!report.encounters.some((entry) => entry.entityId === entityId), 'encounter repeated')
    const encounter = { entityId, teamId, status: 'entered', screens: [] }
    report.encounters.push(encounter)
    mark(`encounter-${entityId}`)
    const launch = await snapshot()
    assert.equal(continuousScene(launch, engine), 's015')
    const before = await page.evaluate(observeBattleWorld, { game, entityId })
    assert.deepEqual(before.party, game ? [0] : ['li-xiaoyao'])
    assert.equal(before.hidden, false)
    encounter.position = launch.position
    encounter.before = before
    const active = (battle) => {
      assert(battle?.allowed && battle.entityId === entityId && battle.teamId === teamId)
      return battle
    }
    await until(readBattle, (battle) => active(battle).ready, 'ordinary encounter ready')
    const requests = await page.evaluate(() => [
      window.__islandBattle.request(),
      window.__islandBattle.request(),
    ])
    assert.deepEqual(requests, [true, false], 'only the first valid speed-win request may succeed')
    encounter.status = 'requested'
    for (;;) {
      const screen = await until(
        readBattle,
        (battle) =>
          !battle ||
          (active(battle).settlement != null && !encounter.screens.includes(battle.settlement)),
        'victory settlement screen or map return',
      )
      if (!screen) break
      assert(screen.requested)
      encounter.screens.push(screen.settlement)
      mark(`settlement-${entityId}-${encounter.screens.length}`)
      await press('Enter', 'confirm the actual victory settlement')
    }
    assert(encounter.screens.length > 0, 'victory returned without a formal settlement screen')
    const returned = await waitReady('s015')
    assert.deepEqual(returned.position, launch.position, 'battle changed the route position')
    const after = await page.evaluate(observeBattleWorld, { game, entityId })
    assert.deepEqual(after, { ...before, exp: before.exp + expected.exp, hidden: true })
    assert.equal(await page.evaluate(() => window.__islandBattle.request()), false)
    Object.assign(encounter, { status: 'passed', after })
    console.log(`[${engine}-007] ${entityId} victory settled +${expected.exp} EXP`)
  }

  const traverseEntrance = async () => {
    phase = 'walk-island-entrance'
    const scene = 's015'
    const order = (trace) => trace.events.at(-1)?.order ?? -1
    const startOrder = order(await evidence())
    const startInput = report.route.inputs.length
    let index = 0
    let end
    for (;;) {
      health()
      const remaining = island.steps.slice(index)
      assert(remaining.length, 'route committed without reaching the maze')
      await page.evaluate((steps) => window.__routeArm({ kind: 'moves', steps }), remaining)
      let result
      try {
        await withRecordedKey({
          keyboard: page.keyboard,
          key: 'ArrowUp',
          onInput: (input) => {
            const action = canonicalInput({ phase, scene, ...input })
            report.route.inputs.push(action)
            report.actions.push(action)
          },
          body: async () => {
            result = await page.evaluate(waitForRouteOrEncounter)
            assert(!result.error, result.error)
          },
        })
        if (!result.battle) {
          const finalized = await page.evaluate(() => window.__routeFinalize())
          assert(!finalized.error, finalized.error)
        }
      } finally {
        await page.evaluate(() => window.__routeCancel())
      }
      if (result.battle) {
        await settleEncounter(result.battle)
        end = await waitReady(scene)
      } else end = await waitReady('s017')
      const trace = await evidence()
      const replay = committedRouteReceipt({
        id: 1,
        engine,
        trace,
        startOrder,
        endOrder: order(trace),
        scene,
        end,
        ready: ready(end),
        inputCount: report.route.inputs.length - startInput,
      })
      index = replay.steps.length
      assert.deepEqual(
        replay.steps.map(({ order: _order, ...step }) => step),
        island.steps.slice(0, index),
        'movement diverged from the authored island route',
      )
      if (!result.battle) {
        assert.equal(index, island.steps.length)
        assert.deepEqual(replay.completion, island.completion)
        report.route.legs.push({
          phase,
          scene,
          startOrder,
          endOrder: order(trace),
          replay,
          inputPlan: islandPlan,
        })
        return end
      }
      const next = island.steps[index]
      assert(next && ready(end, scene))
      assert.deepEqual(end.position, next.from, 'wrong resumption grid after encounter')
    }
  }

  mark('start-ready')
  phase = 'walk-dock'
  await executeFixedRoute({
    page,
    engine,
    plan: dock,
    scene: 's014',
    id: 0,
    phase,
    report,
    snapshot,
    evidence,
    ready,
    finished: (s) => ready(s, 's015'),
    health,
  })
  const end = await traverseEntrance()
  mark('end-ready')
  assert(report.encounters.length > 0, '007 route did not encounter an enemy')
  assert(report.encounters.every((entry) => entry.status === 'passed'))
  report.route.status = 'passed'
  report.endWorld = {
    scene: 's017',
    position: end.position,
    facing: end.facing,
    controlReturned: true,
  }
  return end
}
