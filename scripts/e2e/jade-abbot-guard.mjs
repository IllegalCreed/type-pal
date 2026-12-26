import assert from 'node:assert/strict'
import { ABBOT_PARTY } from './jade-abbot-route.mjs'

const roster = [
  [451, 800],
  [482, 1100],
  [453, 800],
]
// The existing victory plugin supplies the production dispatch and death
// fade. Admit only the first action menu of L11491. The same scene and
// owner lead into L11535, where the original summon and onDefeated run.
export function guardVictoryObserver(engine) {
  return `(${installHallGuard})(${JSON.stringify({ game: engine === 'game', roster, party: ABBOT_PARTY })})`
}
function installHallGuard({ game, roster, party }) {
  let request
  const observer = globalThis.__defeat
  const current = () => (game ? globalThis.__tpgs.battleState : globalThis.__rfBattle?.state)
  const enemies = (s) => s.enemies.filter((e) => (game ? e?.objectId : e?.def))
  const health = (e) => (game ? e.e.health : e.hp)
  function eligible(state) {
    if (
      !state ||
      state !== current() ||
      state.phase !== 'selectAction' ||
      state.turn !== (game ? 0 : 1) ||
      state.pendingActions.size
    )
      return false
    const status = observer.read()
    if (status.ended || status.encounter !== 1 || status.state?.scene !== 's058') return false
    const events = observer.trace().events
    const only = (kind) => {
      const all = events.filter((x) => x.kind === kind)
      return all.length === 1 ? all[0] : undefined
    }
    const contact = only('trigger'),
      prepared = only('prepared')
    if (
      contact?.scene !== 's058' ||
      contact.owner !== 'e958' ||
      contact.position.slice(0, 2).join(',') !== '84,42' ||
      prepared?.auto !== false ||
      prepared.boss !== true ||
      prepared.players.map((p) => p.id ?? p.roleId).join(',') !== party.join(',') ||
      only('command-menu-drawn')?.turn !== 1 ||
      events.some((e) => ['command', 'battle-finished', 'action'].includes(e.kind))
    )
      return false
    const slots = enemies(state)
    if (
      slots.length !== roster.length ||
      slots.some((e, i) => {
        const [id, hp] = roster[i]
        if (health(e) !== hp) return true
        return game
          ? e.objectId !== id ||
              e.defeated ||
              e.scriptOnTurnStart !== 0 ||
              e.scriptOnReady !== 0 ||
              e.scriptOnBattleEnd !== 0
          : e.def.id !== `enemy-${id}` ||
              e.rewardCounted ||
              Object.keys(e.scriptOwnerDef.ai?.hooks ?? {}).length > 0 ||
              e.scriptOwnerDef.onDefeated?.length
      })
    )
      return false
    if (game) {
      const gs = globalThis.__tpgs,
        caller = only('battle-caller')
      return (
        contact.ip === 11399 &&
        caller?.enemyTeamId === 28 &&
        caller.battleFieldId === 56 &&
        gs.postBattleResume?.wonIp === 11492 &&
        gs.mode === 'battle' &&
        gs.wNumScene === 59 &&
        state.selectionStartedForTurn === state.turn &&
        state.selectingPlayerIdx === 0 &&
        !gs.dialogBox &&
        !gs.paletteFadeState &&
        !state.battleFade &&
        !state.battleAnim &&
        !state.battleDialogQueue?.length
      )
    }
    return (
      prepared.team === 'team-28' &&
      only('field')?.fieldId === 56 &&
      globalThis.__tpObserve.readRuntime().battleActive &&
      globalThis.__rfBattle.selectionStartedForTurn === state.turn &&
      !globalThis.__rfBattle.opts.encounterChoreo?.length &&
      !state.lastAction &&
      !state.enemyFled
    )
  }
  globalThis.__innVictory = Object.freeze({
    request() {
      const state = current()
      if (request || !eligible(state)) return false
      const requestedAtMs = performance.now()
      request = { state, requestedAtMs }
      observer.event('story-victory-requested', { requestedAtMs, turn: 1 })
      return true
    },
    apply(state, resolve) {
      if (!request || request.state !== state || request.receipt || !eligible(state)) return false
      const active = enemies(state),
        beforeHp = active.map(health)
      for (const e of active) {
        if (game) e.e.health = 0
        else e.hp = 0
      }
      if (game) {
        state.uiState = 'hidden'
        state.selectingPlayerIdx = undefined
      }
      resolve()
      request.receipt = {
        requestedAtMs: request.requestedAtMs,
        appliedAtMs: performance.now(),
        turn: 1,
        beforeHp,
        afterHp: active.map(health),
      }
      observer.event('story-victory-applied', request.receipt)
      return true
    },
    receipt: () => request?.receipt ?? null,
  })
}
function readGuard(game) {
  const observed = globalThis.__defeat.read()
  const battle = game ? globalThis.__tpgs.battleState : globalThis.__rfBattle
  const s = game ? battle : battle?.state
  const pages = game ? s?.settlement : battle?.settlementPresentation
  const screen = game ? pages?.screens[pages.index] : pages?.currentScreen
  const canConfirm =
    screen && (game ? pages.shownMs >= 240 : pages.pageDrawn && pages.elapsedMs >= 240)
  return {
    encounter: observed.encounter,
    overflow: observed.overflow,
    ended: observed.ended,
    result: observed.outcome,
    opened:
      s?.phase === 'selectAction' &&
      !s.pendingActions.size &&
      globalThis.__defeat.trace().events.some((e) => e.kind === 'command-menu-drawn'),
    settlement: canConfirm
      ? {
          index: game ? pages.index : pages.screenIndex,
          kind: screen.kind,
          atMs: performance.now(),
          screen,
        }
      : null,
  }
}
export async function winHallGuard({ page, engine, press, until, health }) {
  const game = engine === 'game'
  const read = () => page.evaluate(readGuard, game)
  const first = await until(read, (v) => v.opened, 'L11491 first native menu', 30000)
  assert.equal(first.encounter, 1)
  const requests = await page.evaluate(() => [
    globalThis.__innVictory.request(),
    globalThis.__innVictory.request(),
  ])
  assert.deepEqual(requests, [true, false], 'only L11491 may fast-win, exactly once')
  const settlement = []
  await until(
    async () => {
      health()
      const v = await read()
      assert.equal(v.overflow, false)
      assert.equal(v.encounter, 1)
      if (v.settlement && v.settlement.index === settlement.length) {
        settlement.push(v.settlement)
        await press(game ? 'Space' : 'Enter', 'confirm drawn team-28 settlement')
      }
      return v
    },
    (v) => v.ended && v.result === (game ? 'won' : 'victory'),
    'native L11491 reward and resume',
    30000,
  )
  assert(settlement.some((q) => q.kind === 'exp-cash'))
  const receipt = await page.evaluate(() => globalThis.__innVictory.receipt())
  assert(receipt && receipt.appliedAtMs >= receipt.requestedAtMs)
  assert.deepEqual(
    receipt.beforeHp,
    roster.map((r) => r[1]),
  )
  assert.deepEqual(receipt.afterHp, [0, 0, 0])
  return {
    team: 'team-28',
    field: 56,
    victory: { mode: 'quick-victory', requests, ...receipt },
    result: 'victory',
    settlement,
  }
}
