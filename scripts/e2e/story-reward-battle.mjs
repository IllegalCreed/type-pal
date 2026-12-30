import assert from 'node:assert/strict'

// Verify the actual reward owner and the first command menu before
// requesting victory. The native defeat hook still awards the item.
function installReward(
  game,
  { party, roster, contact: touch, entry, team, field, music, won, hooks, rewardItem = '152' },
) {
  const observation = globalThis.__defeat
  const current = () => (game ? globalThis.__tpgs.battleState : globalThis.__rfBattle?.state)
  const slots = (s) => s.enemies.filter((e) => (game ? e?.objectId : e?.def))
  const hp = (e) => (game ? e.e.health : e.hp)
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  let request
  function eligible(state) {
    if (
      !state ||
      state !== current() ||
      state.phase !== 'selectAction' ||
      state.turn !== (game ? 0 : 1) ||
      state.pendingActions.size
    )
      return false
    const events = observation.trace().events
    const one = (kind) => {
      const all = events.filter((e) => e.kind === kind)
      return all.length === 1 ? all[0] : null
    }
    const contact = one('trigger'),
      prepared = one('prepared')
    if (
      !contact ||
      !prepared ||
      one('command-menu-drawn')?.turn !== 1 ||
      prepared.boss !== true ||
      prepared.auto !== false
    )
      return false
    if (!same([contact.scene, contact.owner, contact.position], touch)) return false
    if (
      !same(
        prepared.players.map((p) => p.id ?? p.roleId),
        party,
      )
    )
      return false
    if (
      events.some((e) =>
        ['command', 'action', 'battle-finished', 'defeated-script-start'].includes(e.kind),
      )
    )
      return false
    const foes = slots(state)
    if (
      !same(
        foes.map((e) => [game ? e.objectId : Number(e.def.id.slice(6)), hp(e)]),
        roster,
      )
    )
      return false
    if (game) {
      const gs = globalThis.__tpgs,
        caller = one('battle-caller')
      return (
        contact.ip === entry &&
        caller?.enemyTeamId === team &&
        caller.battleFieldId === field &&
        caller.isBoss === true &&
        prepared.music === music &&
        gs.wNumScene === Number(touch[0].slice(1)) + 1 &&
        gs.mode === 'battle' &&
        gs.postBattleResume?.wonIp === won &&
        state.selectionStartedForTurn === 0 &&
        state.selectingPlayerIdx === 0 &&
        !gs.dialogBox &&
        !gs.paletteFadeState &&
        !state.battleAnim &&
        !state.battleFade &&
        !state.battleDialogQueue?.length &&
        same(
          foes.map((e) => [e.scriptOnReady, e.scriptOnTurnStart, e.scriptOnBattleEnd]),
          hooks,
        )
      )
    }
    const host = globalThis.__rfBattle
    return (
      one('field')?.fieldId === field &&
      prepared.team === `team-${team}` &&
      prepared.music === `music.pal.${String(music).padStart(3, '0')}` &&
      host.selectionStartedForTurn === 1 &&
      !host.opts.encounterChoreo?.length &&
      !state.lastAction &&
      !state.enemyFled &&
      foes.every((e) => !e.rewardCounted && e.def.id === e.scriptOwnerDef?.id) &&
      foes.slice(0, -1).every((e) => !e.scriptOwnerDef.onDefeated?.length) &&
      foes.at(-1).scriptOwnerDef.onDefeated?.[0].itemId === rewardItem
    )
  }
  globalThis.__innVictory = Object.freeze({
    request() {
      const state = current()
      if (request || !eligible(state)) return false
      request = { state, requestedAtMs: performance.now() }
      observation.event('story-victory-requested', {
        team,
        turn: 1,
        requestedAtMs: request.requestedAtMs,
      })
      return true
    },
    apply(state, resolve) {
      if (!request || request.state !== state || request.receipt || !eligible(state)) return false
      const actors = slots(state),
        beforeHp = actors.map(hp)
      for (const e of actors) {
        if (game) e.e.health = 0
        else e.hp = 0
      }
      if (game) {
        state.uiState = 'hidden'
        state.selectingPlayerIdx = undefined
      }
      resolve()
      request.receipt = {
        team,
        turn: 1,
        requestedAtMs: request.requestedAtMs,
        appliedAtMs: performance.now(),
        beforeHp,
        afterHp: actors.map(hp),
      }
      observation.event('story-victory-applied', request.receipt)
      return true
    },
    receipt: () => request?.receipt ?? null,
  })
}
export const rewardObserver = (engine, spec) =>
  `(${installReward})(${engine === 'game'},${JSON.stringify(spec)})`
function progress(game) {
  const { ended, outcome, overflow } = globalThis.__defeat.read()
  const events = globalThis.__defeat.trace().events
  const host = game ? globalThis.__tpgs.battleState : globalThis.__rfBattle
  const s = game ? host : host?.state
  const settlement = game ? s?.settlement : host?.settlementPresentation
  const screen = game ? settlement?.screens[settlement.index] : settlement?.currentScreen
  const visible =
    screen &&
    (game ? settlement.shownMs >= 240 : settlement.pageDrawn && settlement.elapsedMs >= 240)
  return {
    ended,
    outcome,
    overflow,
    prepared: events.filter((e) => e.kind === 'prepared').length,
    menu: s?.phase === 'selectAction' && events.some((e) => e.kind === 'command-menu-drawn'),
    note: events.some((e) => e.kind === 'defeated-note-drawn'),
    released: events.some((e) => e.kind === 'defeated-script-end'),
    settlement: visible
      ? {
          index: game ? settlement.index : settlement.screenIndex,
          screen,
          kind: screen.kind,
          atMs: performance.now(),
        }
      : null,
  }
}
export async function winRewardBattle(
  { page, engine, press, until, health },
  { team, field, roster },
) {
  const game = engine === 'game'
  const read = async () => {
    health()
    const sample = await page.evaluate(progress, game)
    assert.deepEqual([sample.overflow, sample.prepared], [false, 1])
    return sample
  }
  await until(read, (q) => q.menu, `team-${team} first command menu`, 30000)
  const requests = await page.evaluate(() => [
    window.__innVictory.request(),
    window.__innVictory.request(),
  ])
  assert.deepEqual(requests, [true, false])
  const settlement = []
  await until(
    async () => {
      const sample = await read()
      const displayed = sample.settlement
      if (displayed?.index === settlement.length) {
        settlement.push(displayed)
        await press(game ? 'Space' : 'Enter', 'confirm drawn boss settlement')
      }
      return sample
    },
    (v) => v.ended && v.outcome === (game ? 'won' : 'victory') && v.note && v.released,
    `team-${team} native victory and defeat reward`,
    35000,
  )
  const receipt = await page.evaluate(() => window.__innVictory.receipt())
  assert.deepEqual(
    [receipt.beforeHp, receipt.afterHp],
    [roster.map(([, hp]) => hp), roster.map(() => 0)],
  )
  assert.equal(settlement[0]?.kind, 'exp-cash')
  return {
    team: `team-${team}`,
    field,
    victory: { mode: 'quick-victory', requests, ...receipt },
    result: 'victory',
    settlement,
  }
}
