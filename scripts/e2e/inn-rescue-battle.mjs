import assert from 'node:assert/strict'
import { bossObserver } from './boss-entrances/observe.mjs'

const sack = {
  scene: 's001',
  owner: 'e27',
  position: [57, -24],
  ip: 2499,
  wonIp: 2559,
  team: 18,
  enemies: [
    [495, 350],
    [495, 350],
  ],
}
const gamblingHouse = {
  scene: 's028',
  owner: 'e524',
  position: [82, 20],
  ip: 6756,
  wonIp: 6767,
  team: 23,
  enemies: [
    [477, 500],
    [476, 540],
    [481, 500],
  ],
}

// Both callers have no in-battle script. Keep the allowlist closed over these
// exact native encounters, including the unmodified first command menu.
export const gamblingVictoryObserver = (engine) => victoryObserver(engine, gamblingHouse)
export const winGamblingBattle = (context) => winStoryEncounter(context, gamblingHouse)
function victoryObserver(engine, encounter) {
  return `(${installVictory})(${engine === 'game'},${JSON.stringify(encounter)})`
}

export function innBattleObserver(engine) {
  const script = bossObserver({
    engine,
    scene: 's001',
    gameScene: 2,
    owner: 'e27',
    seed: 1824,
  })
  // Fixed walk receipts already have a producer with the real scene visit and world clock.
  const routeTap = 'globalThis.__routeObserve(source, {'
  assert.equal(script.split(routeTap).length, 2, 'native battle route tap changed')
  return [
    script.replace(routeTap, 'globalThis.__innBattleRouteTap?.(source, {'),
    victoryObserver(engine, sack),
  ].join(';')
}

function installVictory(game, encounter) {
  let request
  const stateNow = () => (game ? globalThis.__tpgs?.battleState : globalThis.__rfBattle?.state)
  const opponents = (state) =>
    state.enemies.filter((enemy) => (game ? enemy?.objectId : enemy?.def))
  const hp = (enemy) => (game ? enemy.e.health : enemy.hp)
  const canWin = (state) => {
    if (!state || state !== stateNow() || state.phase !== 'selectAction') return false
    const enemies = opponents(state)
    if (
      state.turn !== (game ? 0 : 1) ||
      state.pendingActions.size ||
      enemies.length !== encounter.enemies.length ||
      enemies.some((enemy, i) =>
        game
          ? enemy.objectId !== encounter.enemies[i][0] ||
            enemy.e.health !== encounter.enemies[i][1] ||
            enemy.defeated ||
            enemy.scriptOnTurnStart !== 0 ||
            enemy.scriptOnReady !== 0 ||
            enemy.scriptOnBattleEnd !== 0
          : enemy.def.id !== `enemy-${encounter.enemies[i][0]}` ||
            enemy.hp !== encounter.enemies[i][1] ||
            enemy.rewardCounted ||
            Object.keys(enemy.scriptOwnerDef.ai?.hooks ?? {}).length > 0,
      )
    )
      return false
    const events = globalThis.__defeat.trace().events
    const contact = events.find((event) => event.kind === 'trigger')
    const prepared = events.find((event) => event.kind === 'prepared')
    if (
      contact?.scene !== encounter.scene ||
      contact.owner !== encounter.owner ||
      contact.position[0] !== encounter.position[0] ||
      contact.position[1] !== encounter.position[1] ||
      prepared?.boss !== true ||
      prepared.auto !== false ||
      prepared.players.map(({ id, roleId }) => id ?? roleId).join(',') !==
        'li-xiaoyao,zhao-linger' ||
      !events.some(({ kind, turn }) => kind === 'command-menu-drawn' && turn === 1) ||
      events.some(({ kind }) => kind === 'command' || kind === 'battle-finished')
    )
      return false
    if (game) {
      const gs = globalThis.__tpgs
      const caller = events.find((event) => event.kind === 'battle-caller')
      return (
        gs.mode === 'battle' &&
        gs.wNumScene === Number(encounter.scene.slice(1)) + 1 &&
        contact.ip === encounter.ip &&
        caller?.enemyTeamId === encounter.team &&
        caller.battleFieldId === 24 &&
        gs.postBattleResume?.wonIp === encounter.wonIp &&
        state.selectionStartedForTurn === state.turn &&
        state.selectingPlayerIdx === 0 &&
        !gs.dialogBox &&
        !gs.paletteFadeState &&
        !state.battleFade &&
        !state.battleAnim &&
        !state.battleDialogQueue?.length
      )
    }
    const runtime = globalThis.__tpObserve.readRuntime()
    return (
      prepared.team === `team-${encounter.team}` &&
      events.some(({ kind, fieldId }) => kind === 'field' && fieldId === 24) &&
      runtime.battleActive &&
      globalThis.__defeat.read().state?.scene === encounter.scene &&
      globalThis.__rfBattle.selectionStartedForTurn === state.turn &&
      !globalThis.__rfBattle.opts.encounterChoreo?.length &&
      !state.lastAction &&
      !state.enemyFled
    )
  }

  globalThis.__innVictory = Object.freeze({
    request() {
      const state = stateNow()
      if (request || !canWin(state)) return false
      const requestedAtMs = performance.now()
      request = { state, requestedAtMs, receipt: null }
      globalThis.__defeat.event('story-victory-requested', { requestedAtMs, turn: 1 })
      return true
    },
    apply(state, resolve) {
      if (!request || request.state !== state || request.receipt || !canWin(state)) return false
      const enemies = opponents(state)
      const beforeHp = enemies.map(hp)
      for (const enemy of enemies) {
        if (game) enemy.e.health = 0
        else enemy.hp = 0
      }
      if (game) {
        // 速胜跳过了正常的行动队列构建，仍须退出选招，避免把指令和血量框带进结算。
        state.uiState = 'hidden'
        state.selectingPlayerIdx = undefined
      }
      resolve()
      const receipt = {
        requestedAtMs: request.requestedAtMs,
        appliedAtMs: performance.now(),
        turn: 1,
        beforeHp,
        afterHp: enemies.map(hp),
      }
      request.receipt = receipt
      globalThis.__defeat.event('story-victory-applied', receipt)
      return true
    },
    receipt: () => request?.receipt ?? null,
  })
}

function readBattle(game) {
  const observed = globalThis.__defeat?.read()
  if (!observed) return null
  const gs = globalThis.__tpgs
  const battle = game ? gs.battleState : globalThis.__rfBattle
  const state = game ? battle : battle?.state
  if (!state || observed.ended)
    return { result: observed.ended ? observed.outcome : null, overflow: observed.overflow }
  const party = ['li-xiaoyao', 'zhao-linger']
  const players = state.players.map(({ roleId, hp, mp }, slot) => ({
    id: game ? party[roleId] : roleId,
    slot,
    hp: game ? gs.PlayerRolesRuntime.rgwHP[roleId] : hp,
    mp: game ? gs.PlayerRolesRuntime.rgwMP[roleId] : mp,
  }))
  const enemies = state.enemies.flatMap((enemy, slot) => {
    if (!enemy || !(game ? enemy.objectId : enemy.def)) return []
    const hp = game ? enemy.e.health : enemy.hp
    return [{ id: game ? `enemy-${enemy.objectId}` : enemy.def.id, slot, hp, alive: hp > 0 }]
  })
  const settlement = game ? state.settlement : battle.settlementPresentation
  const screen = game ? settlement?.screens[settlement.index] : settlement?.currentScreen
  const canConfirm = screen && (game ? settlement.shownMs >= 120 : settlement.pageDrawn)
  const growth =
    screen?.kind === 'hidden-exp-up'
      ? {
          name: screen.data.name,
          stat: ['体力', '真气', '武术', '灵力', '防御', '身法', '吉运'][
            screen.data.statLabelWord - 49
          ],
          delta: screen.data.delta,
        }
      : screen?.kind === 'hidden-up'
        ? { name: screen.name, stat: screen.statLabel, delta: screen.delta }
        : undefined
  return {
    result: null,
    overflow: observed.overflow,
    opened:
      state.phase === 'selectAction' &&
      !state.pendingActions.size &&
      globalThis.__defeat.trace().events.some(({ kind }) => kind === 'command-menu-drawn'),
    snapshot: { players, enemies },
    settlement: canConfirm
      ? {
          index: game ? settlement.index : settlement.screenIndex,
          kind: screen.kind,
          atMs: performance.now(),
          ...(growth && { growth }),
        }
      : null,
  }
}

/** Complete the elite encounter through its native settlement and resume the story. */
export const winInnBattle = (context) => winStoryEncounter(context, sack)
async function winStoryEncounter({ page, engine, press, until, health }, encounter) {
  const game = engine === 'game'
  const read = () => page.evaluate(readBattle, game)
  const initial = await until(
    read,
    (view) => view?.opened,
    'the first native command menu for the story encounter',
    30_000,
  )
  assert.deepEqual(
    initial.snapshot.players.map(({ id }) => id),
    ['li-xiaoyao', 'zhao-linger'],
  )
  assert.deepEqual(
    initial.snapshot.enemies.map(({ id, hp }) => [id, hp]),
    encounter.enemies.map(([id, hp]) => [`enemy-${id}`, hp]),
  )
  const requests = await page.evaluate(() => [
    globalThis.__innVictory.request(),
    globalThis.__innVictory.request(),
  ])
  assert.deepEqual(requests, [true, false], 'accept exactly one victory request')
  const settlement = []
  let view
  const started = Date.now()
  do {
    health()
    assert(Date.now() - started < 25_000, `story battle did not settle: ${JSON.stringify(view)}`)
    view = await read()
    assert(!view?.overflow, 'native battle observer overflowed')
    if (view?.settlement && !settlement.some(({ index }) => index === view.settlement.index)) {
      settlement.push(view.settlement)
      await press('Enter', 'confirm the drawn victory reward')
    }
    if (!view?.result)
      await page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
      )
  } while (!view?.result)
  assert.equal(view.result, game ? 'won' : 'victory')
  assert(
    settlement.some(({ kind }) => kind === 'exp-cash'),
    'actual reward screen missing',
  )
  const trace = await page.evaluate(() => globalThis.__defeat.trace())
  assert.equal(trace.overflow, false)
  assert.deepEqual(trace.errors, [])
  const events = trace.events
  const one = (kind) => {
    const found = events.filter((event) => event.kind === kind)
    assert.equal(found.length, 1, `one native ${kind} event required`)
    return found[0]
  }
  const contact = one('trigger')
  assert.equal(contact.owner, encounter.owner)
  const prepared = one('prepared')
  const caller = game ? one('battle-caller') : prepared
  const field = game ? caller.battleFieldId : one('field').fieldId
  const enemyTeam = game ? `team-${caller.enemyTeamId}` : caller.team
  assert.equal(enemyTeam, `team-${encounter.team}`)
  assert.equal(field, 24)
  const commands = events.filter((event) => event.kind === 'command')
  assert.deepEqual(commands, [], 'the story encounter must finish without selecting combat actions')
  const applied = await page.evaluate(() => globalThis.__innVictory.receipt())
  assert(applied && applied.appliedAtMs >= applied.requestedAtMs)
  return {
    initial: { enemyTeam, field, ...initial.snapshot },
    result: 'victory',
    victory: { mode: 'quick-victory', requests, ...applied },
    rounds: 0,
    commands,
    settlement,
  }
}
