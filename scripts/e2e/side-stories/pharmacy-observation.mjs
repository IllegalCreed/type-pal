import assert from 'node:assert/strict'

// Both readers execute in the browser. Return the observation and its page clock together.
function readParty(game) {
  const roles = ['li-xiaoyao', 'zhao-linger']
  if (game) {
    const gs = window.__tpgs
    const raw = gs.PlayerRolesRuntime
    const state = (i) => ({
      id: roles[i],
      hp: raw.rgwHP[i],
      maxHP: raw.rgwMaxHP[i],
      mp: raw.rgwMP[i],
      maxMP: raw.rgwMaxMP[i],
    })
    const active = gs.partyMembers.map(state)
    const linger = state(1)
    return {
      atMs: performance.now(),
      active,
      lingerOutsideParty: gs.partyMembers.includes(1)
        ? null
        : { id: linger.id, hp: linger.hp, maxHP: linger.maxHP },
      doctorTrigger: gs.allEventObjects.find(({ id }) => id === 191)?.triggerLabel ?? null,
      cash: gs.dwCash,
      items: gs.inventory
        .filter(({ count }) => count > 0)
        .map(({ itemId, count }) => [String(itemId), count])
        .sort(([a], [b]) => a.localeCompare(b)),
    }
  }
  const { party, reserve, script, money, inventory } = window.__rfWorld
  const active = party.map(({ id, hp, maxHP, mp, maxMP }) => ({ id, hp, maxHP, mp, maxMP }))
  const linger = reserve.find(({ id }) => id === 'zhao-linger')
  return {
    atMs: performance.now(),
    active,
    lingerOutsideParty: linger ? { id: linger.id, hp: linger.hp, maxHP: linger.maxHP } : null,
    doctorTrigger: script.behaviors.entities.s010?.e191?.trigger?.selection?.value ?? null,
    cash: money,
    items: inventory
      .filter(({ count }) => count > 0)
      .map(({ itemId, count }) => [String(itemId), count])
      .sort(([a], [b]) => a.localeCompare(b)),
  }
}

async function readEncounter(game) {
  if (game) {
    const gs = window.__tpgs
    const battle = gs.battleState
    const roles =
      battle &&
      (await import('/src/core/battle/battle-runtime-context.ts')).getBattleResources(gs)
        ?.playerRoles.roles
    const enemy = gs.npcs.find(({ id }) => id === 150)
    return {
      atMs: performance.now(),
      ready: window.__routeGameReadiness(gs).routeReady,
      starts: window.__battleStartCount ?? 0,
      team: window.__lastBattleEnemyTeam ?? null,
      owner: gs.postBattleResume?.triggerOwnerId ?? null,
      cooldown: enemy?.sVanishTime ?? null,
      battle: battle && {
        phase: battle.phase,
        round: battle.turn,
        slot: battle.selectingPlayerIdx,
        menu:
          battle.phase === 'selectAction' &&
          battle.uiState === 'selectMove' &&
          battle.menuState === 'main',
        enemies: battle.enemies.map(({ objectId }) => objectId),
        hp: gs.partyMembers.map((id) => [roles[id].hp, roles[id].maxHP]),
      },
    }
  }
  const runtime = window.__tpObserve.readRuntime()
  const session = runtime.battleActive ? window.__rfBattle : null
  const world = window.__rfWorld
  const phase = session?.debugReadiness().phase
  return {
    atMs: performance.now(),
    ready:
      !runtime.battleActive &&
      !window.__tpE2e.dumpMotionState().hostileBusy &&
      !runtime.scriptRunning &&
      !runtime.presentationBusy,
    starts: null,
    team: null,
    owner: null,
    cooldown: world.entityLifecycles?.s006?.e150?.remainingTicks ?? null,
    battle: session && {
      phase,
      round: session.state.turn,
      slot: session.nextSelecting(),
      menu: phase === 'menu',
      enemies: session.enemySlotDefs().map(({ id }) => id),
      hp: session
        .debugPlayers()
        .map(({ roleId, hp }) => [hp, world.party.find(({ id }) => id === roleId)?.maxHP]),
    },
  }
}

// Reforge can still report the menu for one update after both orders were
// submitted. nextSelecting() then has no recipient for another shortcut.
function awaitingOrder(battle) {
  return battle?.menu && (battle.slot === 0 || battle.slot === 1)
}

export function createPharmacyObservation({
  engine,
  page,
  until,
  control,
  press,
  report,
  setPhase,
  getScene,
  at,
}) {
  const game = engine === 'game'
  report.partyHealth = []
  const observeParty = async (label) => {
    await control()
    const view = await page.evaluate(readParty, game)
    report.partyHealth.push({ label, scene: getScene(), ...view })
    return view
  }
  const forbidShop = async () => {
    assert.equal(
      await page.evaluate(() => window.__sideStoryUi.readShop() ?? null),
      null,
      'no shop may draw during treatment',
    )
  }
  const takeAHit = async (position) => {
    setPhase('natural-hillside-encounter-to-produce-injury')
    const read = () => page.evaluate(readEncounter, game)
    const menus = new Set()
    const start = await until(
      read,
      ({ battle }) => awaitingOrder(battle),
      'actual hillside battle menu',
      15_000,
    )
    if (game) assert.deepEqual([start.starts, start.team, start.owner], [1, 1, 150])
    report.injuryBattle = { start, actions: [] }
    for (;;) {
      const state = await until(
        read,
        ({ ready, battle }) =>
          ready || (awaitingOrder(battle) && !menus.has(`${battle.round}:${battle.slot}`)),
        'the next real battle menu or return to the hillside',
        20_000,
      )
      if (state.ready) {
        report.injuryBattle.end = state
        break
      }
      const { battle } = state
      assert(battle.round < 8, 'ordinary retreat did not complete within eight rounds')
      assert(
        battle.hp.every(([hp]) => hp > 0),
        'encounter incapacitated a party member',
      )
      const damaged = battle.hp.some(([hp, maxHP]) => hp < maxHP)
      const key = damaged ? 'KeyQ' : 'KeyD'
      menus.add(`${battle.round}:${battle.slot}`)
      report.injuryBattle.actions.push({ key, ...state })
      await press(
        key,
        damaged ? 'retreat after a documented enemy hit' : 'defend and let the enemy act',
      )
    }
    assert(
      report.injuryBattle.actions.some(({ key }) => key === 'KeyD'),
      'a natural enemy round must provide the injury',
    )
    assert(
      report.injuryBattle.actions.some(({ key }) => key === 'KeyQ'),
      'normal retreat must be requested',
    )
    const returned = await control()
    assert(at(returned, { scene: 's006', position }), 'return to the actual contact tile')
    const end = report.injuryBattle.end
    if (game) assert.equal(end.starts, 1, 'no second encounter was accepted')
    assert(game ? end.cooldown < 0 : end.cooldown > 0, 'retreat marks the actual hostile suspended')
  }
  return { observeParty, forbidShop, takeAHit }
}
