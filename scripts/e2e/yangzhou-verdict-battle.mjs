import assert from 'node:assert/strict'

// The four pairs are native hostiles. The final battle is an authored
// encounter with different eligibility, formation, music and continuation.
export const wellFights = {
  field: 57,
  fightTrack: 48,
  gameParty: [0],
  roles: ['li-xiaoyao'],
  encounters: [1710, 1708, 1707, 1709].map((id) => [
    92,
    id,
    41225,
    31,
    [
      [526, 290],
      [526, 290],
    ],
    198,
    100,
  ]),
}
export const lastThieves = {
  scene: 's092',
  owner: 'e1692',
  trigger: 14669,
  battle: 14691,
  position: [39, 1, 0],
  team: 30,
  field: 57,
  music: 40,
  roster: [
    [526, 290],
    [479, 1250],
    [526, 290],
  ],
  cash: 3548,
  exp: 1200,
}

function install(game, spec, count) {
  const cave = globalThis.__innVictory
  const obs = globalThis.__defeat
  const current = () => (game ? globalThis.__tpgs?.battleState : globalThis.__rfBattle?.state)
  const slots = (s) => s.enemies.filter((e) => (game ? e?.objectId : e?.def))
  const hp = (e) => (game ? e.e.health : e.hp)
  let request
  function eligible(s) {
    if (
      !s ||
      current() !== s ||
      s.phase !== 'selectAction' ||
      s.pendingActions.size ||
      s.turn !== (game ? 0 : 1)
    )
      return false
    const status = obs.read()
    if (
      status.ended ||
      status.overflow ||
      status.encounter !== count ||
      status.state?.scene !== spec.scene ||
      status.state?.box
    )
      return false
    const all = obs.trace().events
    const start = all.findLastIndex((e) => e.kind === 'trigger')
    if (start < 0 || all.filter((e) => e.kind === 'prepared').length !== count) return false
    const events = all.slice(start)
    const only = (kind) => {
      const found = events.filter((e) => e.kind === kind)
      return found.length === 1 ? found[0] : undefined
    }
    const contact = events[0],
      prep = only('prepared')
    if (
      contact.scene !== spec.scene ||
      contact.owner !== spec.owner ||
      contact.position.join() !== spec.position.join() ||
      prep?.boss !== true ||
      prep.auto !== false ||
      prep.players.map((p) => p.id ?? p.roleId).join() !== 'li-xiaoyao' ||
      only('command-menu-drawn')?.turn !== 1 ||
      events.some((e) => ['command', 'action', 'battle-finished', 'settlement'].includes(e.kind))
    )
      return false
    const active = slots(s)
    if (
      active.length !== spec.roster.length ||
      active.some((e, i) => {
        const [id, health] = spec.roster[i]
        if (hp(e) !== health) return true
        return game
          ? e.objectId !== id ||
              e.defeated ||
              e.scriptOnTurnStart !== 0 ||
              e.scriptOnReady !== 0 ||
              e.scriptOnBattleEnd !== 0
          : e.def.id !== `enemy-${id}` ||
              e.rewardCounted ||
              Object.keys(e.scriptOwnerDef.ai?.hooks ?? {}).length ||
              e.scriptOwnerDef.onDefeated?.length
      })
    )
      return false
    if (game) {
      const gs = globalThis.__tpgs,
        caller = only('battle-caller'),
        r = gs.postBattleResume
      return (
        contact.ip === spec.trigger &&
        caller?.enemyTeamId === spec.team &&
        caller.battleFieldId === spec.field &&
        caller.isBoss === true &&
        gs.mode === 'battle' &&
        gs.wNumScene === 93 &&
        gs.wNumBattleMusic === spec.music &&
        r?.wonIp === spec.battle + 1 &&
        r.lostIp === 41075 &&
        r.triggerOwnerId === 1692 &&
        s.selectionStartedForTurn === 0 &&
        s.selectingPlayerIdx === 0 &&
        !gs.dialogBox &&
        !gs.paletteFadeState &&
        !s.battleFade &&
        !s.battleAnim &&
        !s.battleDialogQueue?.length
      )
    }
    return (
      prep.team === `team-${spec.team}` &&
      only('field')?.fieldId === spec.field &&
      globalThis.__tpObserve.readRuntime().battleActive &&
      globalThis.__rfBattle.selectionStartedForTurn === 1 &&
      !globalThis.__rfBattle.opts.encounterChoreo?.length &&
      !s.lastAction &&
      !s.enemyFled
    )
  }
  globalThis.__innVictory = Object.freeze({
    ...cave,
    readyForJi: () => !request && eligible(current()),
    requestJi() {
      const state = current()
      if (request || !eligible(state)) return false
      request = { state, requestedAtMs: performance.now() }
      obs.event('story-victory-requested', {
        team: spec.team,
        turn: 1,
        requestedAtMs: request.requestedAtMs,
      })
      return true
    },
    apply(s, resolve) {
      if (!request) return cave.apply(s, resolve)
      if (request.state !== s || request.receipt || !eligible(s)) return false
      const active = slots(s),
        beforeHp = active.map(hp)
      for (const e of active) {
        if (game) e.e.health = 0
        else e.hp = 0
      }
      if (game) {
        s.uiState = 'hidden'
        s.selectingPlayerIdx = undefined
      }
      resolve()
      request.receipt = {
        requestedAtMs: request.requestedAtMs,
        appliedAtMs: performance.now(),
        turn: 1,
        beforeHp,
        afterHp: active.map(hp),
      }
      obs.event('story-victory-applied', request.receipt)
      return true
    },
    receipt: () => request?.receipt ?? null,
  })
}
export function lastThiefObserver(engine) {
  return (
    '(' +
    install +
    ')(' +
    (engine === 'game') +
    ',' +
    JSON.stringify(lastThieves) +
    ',' +
    (wellFights.encounters.length + 1) +
    ')'
  )
}
function readSettlement(game) {
  const v = globalThis.__defeat.read()
  const s = game
    ? globalThis.__tpgs.battleState?.settlement
    : globalThis.__rfBattle?.settlementPresentation
  const screen = game ? s?.screens[s.index] : s?.currentScreen
  const ready = screen && (game ? s.shownMs >= 240 : s.pageDrawn && s.elapsedMs >= 240)
  return {
    encounter: v.encounter,
    overflow: v.overflow,
    ended: v.ended,
    outcome: v.outcome,
    reward: ready
      ? {
          index: game ? s.index : s.screenIndex,
          kind: screen.kind,
          screen,
          atMs: performance.now(),
        }
      : null,
  }
}
export async function winLastThieves({ page, engine, press, until, health, capture }) {
  const game = engine === 'game'
  await until(
    () => page.evaluate(() => globalThis.__innVictory.readyForJi()),
    Boolean,
    'L14691 first native menu',
    30000,
  )
  const requests = await page.evaluate(() => [
    globalThis.__innVictory.requestJi(),
    globalThis.__innVictory.requestJi(),
  ])
  assert.deepEqual(requests, [true, false])
  const settlement = []
  await until(
    async () => {
      health()
      const v = await page.evaluate(readSettlement, game)
      assert.equal(v.overflow, false)
      assert.equal(v.encounter, wellFights.encounters.length + 1)
      if (v.reward && v.reward.index === settlement.length) {
        settlement.push(v.reward)
        // The settlement sample precedes the next canvas submission.
        // Use the same verification window as ordinary encounters.
        await page.waitForFunction(({ start, ms }) => performance.now() >= start + ms, {
          start: v.reward.atMs,
          ms: capture ? 500 : 160,
        })
        await press(game ? 'Space' : 'Enter', 'confirm drawn team-30 settlement')
      }
      return v
    },
    (v) => v.ended && v.outcome === (game ? 'won' : 'victory'),
    'L14691 victory and return to court',
    30000,
  )
  assert(settlement.some((v) => v.kind === 'exp-cash'))
  const receipt = await page.evaluate(() => globalThis.__innVictory.receipt())
  assert(receipt && receipt.appliedAtMs >= receipt.requestedAtMs)
  assert.deepEqual(
    receipt.beforeHp,
    lastThieves.roster.map((q) => q[1]),
  )
  assert.deepEqual(receipt.afterHp, [0, 0, 0])
  return {
    team: 'team-30',
    field: 57,
    victory: { mode: 'quick-victory', requests, ...receipt },
    result: 'victory',
    settlement,
  }
}
