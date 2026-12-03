import assert from 'node:assert/strict'
import { nextGameBattleKey } from './battle-game-input.mjs'
import { nextReforgeBattleKey } from './battle-reforge-input.mjs'
import { bossObserver } from './boss-entrances/observe.mjs'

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
  return script.replace(routeTap, 'globalThis.__innBattleRouteTap?.(source, {')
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
  const selected = game ? state.selectingPlayerIdx : battle.nextSelecting()
  const selection = game ? undefined : battle.selection.view
  const skillMenu = game
    ? state.magicSelect && {
        cursor: state.magicSelect.cursor,
        items: state.magicSelect.items.map(({ id, disabled }) => ({
          skillId: String(id),
          disabled,
        })),
      }
    : selection.phase === 'skill' && state.players[selected]
      ? {
          items: state.players[selected].skills.map((skillId) => ({
            skillId,
            disabled: state.players[selected].mp < state.skills[skillId].cost.mp,
          })),
        }
      : null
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
    engine: game ? 'game' : 'reforge',
    result: null,
    overflow: observed.overflow,
    turn: state.turn + (game ? 1 : 0),
    phase: state.phase,
    busy: game
      ? Boolean(state.introFade || state.battleAnim || globalThis.__tpgs.dialogBox)
      : !globalThis.__tpObserve.readRuntime().battleActive ||
        battle.selectionStartedForTurn !== state.turn,
    selectingPlayerId: players[selected]?.id,
    uiState: state.uiState,
    menuState: state.menuState,
    selectedAction: state.selectedAction,
    uiCursor: state.uiCursor,
    selection,
    skillMenu,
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

/** The story starts this battle. Only ordinary menu keys are dispatched through the driver. */
export async function playInnBattle({ page, engine, press, until, health }) {
  const game = engine === 'game'
  const read = () => page.evaluate(readBattle, game)
  const initial = await until(
    read,
    (view) => view?.phase === 'selectAction' && !view.busy && view.selectingPlayerId,
    'the first native command menu for the sack encounter',
    30_000,
  )
  assert.deepEqual(
    initial.snapshot.players.map(({ id }) => id),
    ['li-xiaoyao', 'zhao-linger'],
  )
  assert.deepEqual(
    initial.snapshot.enemies.map(({ id, hp }) => [id, hp]),
    [
      ['enemy-495', 350],
      ['enemy-495', 350],
    ],
  )
  const settlement = []
  const nextKey = game ? nextGameBattleKey : nextReforgeBattleKey
  let view = initial
  const started = Date.now()
  while (!view?.result) {
    health()
    assert(Date.now() - started < 110_000, `sack battle did not settle: ${JSON.stringify(view)}`)
    assert(!view?.overflow, 'native battle observer overflowed')
    if (view?.settlement && !settlement.some(({ index }) => index === view.settlement.index)) {
      settlement.push(view.settlement)
      await press(game ? 'Space' : 'Enter', 'confirm the drawn victory reward')
    } else if (view?.selectingPlayerId && view.phase === 'selectAction' && !view.busy) {
      const alive = view.snapshot.enemies.filter((enemy) => enemy.alive)
      const actor = view.snapshot.players.find(({ id }) => id === view.selectingPlayerId)
      const sword = actor.id === 'li-xiaoyao' && actor.mp >= 10
      const heal = actor.id === 'zhao-linger' && view.turn === 1 && actor.mp >= 10
      const key = nextKey(
        { ...view, snapshot: { ...view.snapshot, enemies: alive } },
        {
          kind: sword || heal ? 'cast' : 'attack',
          ...(sword || heal ? { skillId: sword ? '345' : '297' } : {}),
          turn: view.turn,
          actorId: view.selectingPlayerId,
          targetId: heal ? actor.id : alive[0]?.id,
          targetSide: heal ? 'player' : 'enemy',
        },
      )
      if (key)
        await press(
          key,
          heal
            ? 'cast the healing spell on the injured ally'
            : sword
              ? 'cast the learned sword spell'
              : 'attack the first surviving guard',
        )
    }
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    )
    view = await read()
  }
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
  assert.equal(contact.owner, 'e27')
  const prepared = one('prepared')
  const caller = game ? one('battle-caller') : prepared
  const field = game ? caller.battleFieldId : one('field').fieldId
  const enemyTeam = game ? `team-${caller.enemyTeamId}` : caller.team
  assert.equal(enemyTeam, 'team-18')
  assert.equal(field, 24)
  const commands = events.filter((event) => event.kind === 'command')
  assert(commands.length >= 2, 'real player orders are required')
  return {
    initial: { enemyTeam, field, ...initial.snapshot },
    result: 'victory',
    rounds: Math.max(...commands.map(({ turn }) => turn)),
    commands,
    settlement,
  }
}
