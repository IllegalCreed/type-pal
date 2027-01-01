import assert from 'node:assert/strict'

// The two bosses carry combat AI. Neither has in-combat dialogue or a death
// script. Their ordinary opening menus occur after the scene dialogue clears.
const party = ['li-xiaoyao', 'zhao-linger', 'lin-yueru']
export function bossContract(team) {
  const table = {
    26: {
      scene: 's065',
      owner: 'e1302',
      position: [34, 3],
      ip: 12143,
      start: 12162,
      field: 21,
      music: 45,
      id: 472,
      hp: 5000,
      cash: 1253,
      exp: 660,
      hook: 'turnStart',
      entry: 42476,
    },
    27: {
      scene: 's059',
      owner: 'e1048',
      position: [34, -18],
      ip: 12356,
      start: 12407,
      field: 22,
      music: 44,
      id: 473,
      hp: 5500,
      cash: 1750,
      exp: 950,
      hook: 'ready',
      entry: 42509,
    },
  }
  assert(Object.hasOwn(table, team))
  return { ...table[team], team, party }
}

export function bossVictoryObserver(engine, team) {
  return observeScriptedBoss(engine, bossContract(team))
}

// Keep the same first-menu, resume and one-shot checks for other
// single-enemy encounters without battle dialogue or a death script.
export function observeScriptedBoss(engine, spec) {
  assert(
    Number.isSafeInteger(spec.entry) && (spec.hook === null ? spec.entry === 0 : spec.entry > 0),
  )
  assert([null, 'turnStart', 'ready'].includes(spec.hook))
  return `(${installBoss})(${JSON.stringify({ ...spec, game: engine === 'game' })})`
}
function installBoss(spec) {
  const { game, team, field, id, owner, scene, entry, hook } = spec
  const observer = globalThis.__defeat
  const current = () => (game ? globalThis.__tpgs.battleState : globalThis.__rfBattle?.state)
  const targets = (s) => s.enemies.filter((e) => (game ? e?.objectId : e?.def))
  const health = (e) => (game ? e.e.health : e.hp)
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
    const status = observer.read()
    if (status.ended || Object.hasOwn(status, 'encounter') || status.state?.scene !== scene)
      return false
    const events = observer.trace().events
    const single = (kind) => {
      const all = events.filter((e) => e.kind === kind)
      return all.length === 1 ? all[0] : undefined
    }
    const prep = single('prepared'),
      contact = single('trigger')
    if (
      contact?.scene !== scene ||
      contact.owner !== owner ||
      contact.position.slice(0, 2).join(',') !== spec.position.join(',') ||
      prep?.auto !== false ||
      prep.boss !== true ||
      prep.players.map((p) => p.id ?? p.roleId).join(',') !== spec.party.join(',') ||
      single('command-menu-drawn')?.turn !== 1 ||
      events.some((e) =>
        ['command', 'action', 'battle-finished', 'defeated-script-start'].includes(e.kind),
      )
    )
      return false
    const enemies = targets(state)
    if (enemies.length !== 1 || health(enemies[0]) !== spec.hp) return false
    const foe = enemies[0]
    if (game) {
      const gs = globalThis.__tpgs,
        caller = single('battle-caller')
      return (
        contact.ip === spec.ip &&
        caller?.enemyTeamId === team &&
        caller.battleFieldId === field &&
        caller.isBoss === true &&
        gs.postBattleResume?.wonIp === spec.start + 1 &&
        gs.wNumScene === Number(scene.slice(1)) + 1 &&
        gs.mode === 'battle' &&
        state.selectionStartedForTurn === state.turn &&
        state.selectingPlayerIdx === 0 &&
        !gs.dialogBox &&
        !gs.paletteFadeState &&
        !state.battleAnim &&
        !state.battleFade &&
        !state.battleDialogQueue?.length &&
        foe.objectId === id &&
        !foe.defeated &&
        foe.scriptOnBattleEnd === 0 &&
        foe.scriptOnTurnStart === (hook === 'turnStart' ? entry + 2 : 0) &&
        foe.scriptOnReady === (hook === 'ready' ? entry : 0)
      )
    }
    const def = foe.scriptOwnerDef,
      hooks = def.ai?.hooks ?? {}
    return (
      prep.team === `team-${team}` &&
      single('field')?.fieldId === field &&
      globalThis.__tpObserve.readRuntime().battleActive &&
      globalThis.__rfBattle.selectionStartedForTurn === state.turn &&
      !globalThis.__rfBattle.opts.encounterChoreo?.length &&
      !state.lastAction &&
      !state.enemyFled &&
      foe.def.id === `enemy-${id}` &&
      def.id === foe.def.id &&
      !foe.rewardCounted &&
      !def.onDefeated?.length &&
      (hook === null
        ? Object.keys(hooks).length === 0
        : Object.keys(hooks).join(',') === hook &&
          (foe.hookCursors[hook] ?? hooks[hook].initial) ===
            (hook === 'turnStart' ? `state-L_${entry + 2}` : 'initial'))
    )
  }
  globalThis.__innVictory = Object.freeze({
    request() {
      const state = current()
      if (request || !eligible(state)) return false
      const requestedAtMs = performance.now()
      request = { state, requestedAtMs }
      observer.event('story-victory-requested', { requestedAtMs, turn: 1, team })
      return true
    },
    apply(state, resolve) {
      if (!request || request.state !== state || request.receipt || !eligible(state)) return false
      const active = targets(state),
        beforeHp = active.map(health)
      if (game) {
        active[0].e.health = 0
        state.uiState = 'hidden'
        state.selectingPlayerIdx = undefined
      } else active[0].hp = 0
      resolve()
      request.receipt = {
        requestedAtMs: request.requestedAtMs,
        appliedAtMs: performance.now(),
        turn: 1,
        team,
        beforeHp,
        afterHp: active.map(health),
      }
      observer.event('story-victory-applied', request.receipt)
      return true
    },
    receipt: () => request?.receipt ?? null,
  })
}
function readBoss(game) {
  const observed = globalThis.__defeat.read()
  const battle = game ? globalThis.__tpgs.battleState : globalThis.__rfBattle
  const s = game ? battle : battle?.state
  const pages = game ? s?.settlement : battle?.settlementPresentation
  const screen = game ? pages?.screens[pages.index] : pages?.currentScreen
  const canConfirm =
    screen && (game ? pages.shownMs >= 240 : pages.pageDrawn && pages.elapsedMs >= 240)
  return {
    single:
      !Object.hasOwn(observed, 'encounter') &&
      globalThis.__defeat.trace().events.filter((e) => e.kind === 'prepared').length === 1,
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
export const winGeneral = (ctx) => winBoss(ctx, bossContract(26))
export const winRedKing = (ctx) => winBoss(ctx, bossContract(27))
export async function winBoss({ page, engine, press, until, health }, spec) {
  const game = engine === 'game'
  const read = () => page.evaluate(readBoss, game)
  const first = await until(read, (v) => v.opened, 'scripted boss first native menu', 30000)
  assert(first.single)
  const requests = await page.evaluate(() => [
    globalThis.__innVictory.request(),
    globalThis.__innVictory.request(),
  ])
  assert.deepEqual(requests, [true, false], 'only scripted boss may fast-win, exactly once')
  const settlement = []
  await until(
    async () => {
      health()
      const v = await read()
      assert.equal(v.overflow, false)
      assert(v.single)
      if (v.settlement && v.settlement.index === settlement.length) {
        settlement.push(v.settlement)
        await press(game ? 'Space' : 'Enter', 'confirm drawn boss settlement')
      }
      return v
    },
    (v) => v.ended && v.result === (game ? 'won' : 'victory'),
    'native scripted boss reward and resume',
    30000,
  )
  assert(settlement.some((q) => q.kind === 'exp-cash'))
  const receipt = await page.evaluate(() => globalThis.__innVictory.receipt())
  assert(receipt && receipt.appliedAtMs >= receipt.requestedAtMs)
  assert.deepEqual(receipt.beforeHp, [spec.hp])
  assert.deepEqual(receipt.afterHp, [0])
  return {
    team: `team-${spec.team}`,
    field: spec.field,
    victory: { mode: 'quick-victory', requests, ...receipt },
    result: 'victory',
    settlement,
  }
}
