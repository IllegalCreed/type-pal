import assert from 'node:assert/strict'
import { readPresentedPage, storyPageKey } from './story-battle-playback.mjs'

export const thiefCases = {
  inn: {
    scene: 's093',
    owner: 'e1759',
    trigger: 13777,
    call: 13782,
    loss: 13783,
    field: 24,
    music: 38,
    point: [59, 8, 0],
    party: ['li-xiaoyao'],
    spells: ['343'],
    outcome: 'enemyFled',
    native: 'terminated',
    returnTo: [55, 8, 0],
    theme: 36,
  },
  roof: {
    scene: 's086',
    owner: 'e1629',
    trigger: 13834,
    call: 13838,
    loss: 41075,
    field: 31,
    music: 48,
    point: [55, -23, 0],
    party: ['lin-yueru', 'li-xiaoyao'],
    spells: ['381', null, '343'],
    outcome: 'victory',
    native: 'won',
    returnTo: [58, -12, 0],
    theme: 54,
  },
}

// Extend the native compositor tap. The base observer records the first menu
// only. Gating each command here prevents a key from skipping a scripted page.
function installThief(game, spec) {
  const observer = globalThis.__defeat
  const once = observer.eventOnce
  const menus = new Set()
  const current = () => (game ? globalThis.__tpgs.battleState : globalThis.__rfBattle?.state)
  observer.eventOnce = (kind, value) => {
    once(kind, value)
    if (kind !== 'command-menu-drawn') return
    const s = current()
    if (!s || s.phase !== 'selectAction') return
    const slot = game ? s.selectingPlayerIdx : globalThis.__rfBattle.nextSelecting()
    if (!s.players[slot]) return
    const key = `${value.turn}/${slot}`
    if (menus.has(key)) return
    menus.add(key)
    observer.event('thief-menu', { turn: value.turn, slot })
  }
  if (spec.outcome !== 'victory') return
  let pending
  const living = (s) => s.enemies.filter((e) => (game ? e?.objectId : e?.def))
  const hp = (e) => (game ? e.e.health : e.hp)
  const allowed = (s) => {
    if (
      !s ||
      current() !== s ||
      s.phase !== 'selectAction' ||
      s.turn !== (game ? 3 : 4) ||
      s.pendingActions.size
    )
      return false
    const observed = observer.read()
    if (
      observed.overflow ||
      observed.encounter !== undefined ||
      observed.ended ||
      observed.state?.scene !== spec.scene ||
      observed.state?.box
    )
      return false
    const of = (kind) => observer.trace().events.filter((q) => q.kind === kind)
    const only = (kind) => (of(kind).length === 1 ? of(kind)[0] : undefined)
    const contact = only('trigger'),
      prep = only('prepared')
    if (
      contact?.scene !== spec.scene ||
      contact.owner !== spec.owner ||
      contact.position.join() !== spec.point.join() ||
      prep?.auto !== false ||
      prep.boss !== true ||
      prep.players.map((p) => p.id ?? p.roleId).join() !== spec.party.join() ||
      !menus.has('4/0') ||
      of('battle-finished').length ||
      of('settlement').length
    )
      return false
    const guards = of('command')
    if (
      guards.length !== 6 ||
      guards.some(
        ({ turn, slot, action }, i) =>
          turn !== 1 + Math.floor(i / 2) ||
          slot !== i % 2 ||
          (game ? action.type : action.kind) !== 'defend',
      )
    )
      return false
    const actions = of('action')
    const spells = actions.filter((q) => (game ? q.actor.isEnemy : q.action.side === 'enemy'))
    if (
      actions.length !== 9 ||
      spells.length !== 3 ||
      spells.some(({ turn, actor, action }, i) => {
        const kind = game ? action.type : action.kind
        const expected = spec.spells[i]
        if (turn !== i + 1 || (game ? actor.idx : action.idx) !== 0) return true
        if (expected === null) return kind !== 'pass'
        return (
          kind !== (game ? 'magic' : 'cast') ||
          String(game ? action.actionId : action.skillId) !== expected
        )
      })
    )
      return false
    const [enemy, extra] = living(s)
    if (!enemy || extra || hp(enemy) !== 1250 || s.players.length !== 2) return false
    if (game) {
      const gs = globalThis.__tpgs,
        caller = only('battle-caller')
      return (
        contact.ip === spec.trigger &&
        caller?.enemyTeamId === 29 &&
        caller.battleFieldId === spec.field &&
        gs.mode === 'battle' &&
        gs.wNumScene === 87 &&
        gs.postBattleResume?.wonIp === spec.call + 1 &&
        gs.postBattleResume.lostIp === spec.loss &&
        s.selectionStartedForTurn === s.turn &&
        s.selectingPlayerIdx === 0 &&
        !gs.dialogBox &&
        !gs.paletteFadeState &&
        !s.battleFade &&
        !s.battleAnim &&
        !s.battleDialogQueue?.length &&
        enemy.objectId === 478 &&
        !enemy.defeated
      )
    }
    const host = globalThis.__rfBattle
    return (
      prep.team === 'team-29' &&
      only('field')?.fieldId === spec.field &&
      globalThis.__tpObserve.readRuntime().battleActive &&
      host.selectionStartedForTurn === s.turn &&
      host.nextSelecting() === 0 &&
      host.selection.view.phase === 'menu' &&
      !s.lastAction &&
      !s.enemyFled &&
      !enemy.rewardCounted &&
      enemy.def.id === 'enemy-478'
    )
  }
  globalThis.__innVictory = Object.freeze({
    request() {
      const s = current()
      if (pending || !allowed(s)) return false
      const requestedAtMs = performance.now()
      pending = { s, requestedAtMs }
      observer.event('story-victory-requested', { turn: 4, requestedAtMs })
      return true
    },
    apply(s, resolve) {
      if (!pending || pending.s !== s || pending.receipt || !allowed(s)) return false
      const enemies = living(s),
        beforeHp = enemies.map(hp)
      if (game) {
        enemies[0].e.health = 0
        s.uiState = 'hidden'
        s.selectingPlayerIdx = undefined
      } else enemies[0].hp = 0
      resolve()
      pending.receipt = {
        turn: 4,
        requestedAtMs: pending.requestedAtMs,
        appliedAtMs: performance.now(),
        beforeHp,
        afterHp: enemies.map(hp),
      }
      observer.event('story-victory-applied', pending.receipt)
      return true
    },
    receipt: () => pending?.receipt ?? null,
  })
}

export function thiefBattleObserver(engine, lane) {
  assert(Object.hasOwn(thiefCases, lane))
  return (
    '(' +
    installThief +
    ')(' +
    JSON.stringify(engine === 'game') +
    ',' +
    JSON.stringify(thiefCases[lane]) +
    ')'
  )
}

function readThief(game) {
  const observer = globalThis.__defeat
  const { ended, overflow, outcome, state } = observer.read()
  const gs = globalThis.__tpgs,
    host = game ? gs.battleState : globalThis.__rfBattle
  const s = game ? host : host?.state
  const live = { ended, overflow, outcome, box: state?.box }
  if (!s || ended) return live
  const pages = game ? s.settlement : host.settlementPresentation
  const screen = game ? pages?.screens[pages.index] : pages?.currentScreen
  if (screen && (game ? pages.shownMs >= 240 : pages.pageDrawn && pages.elapsedMs >= 240)) {
    live.settlement = { index: game ? pages.index : pages.screenIndex, kind: screen.kind }
    live.screen = screen
  }
  if (s.phase !== 'selectAction' || state?.box) return live
  const slot = game ? s.selectingPlayerIdx : host.nextSelecting()
  const turn = s.turn + (game ? 1 : 0)
  const menu = observer.trace().events.findLast((q) => q.kind === 'thief-menu')
  const ready = game
    ? s.selectionStartedForTurn === s.turn && !s.introFade && !s.battleAnim && !gs.dialogBox
    : globalThis.__tpObserve.readRuntime().battleActive &&
      host.selectionStartedForTurn === s.turn &&
      host.selection.view.phase === 'menu'
  if (ready && menu?.turn === turn && menu.slot === slot && !s.pendingActions.has(slot)) {
    const id = s.players[slot].roleId
    live.command = {
      turn,
      slot,
      actorId: game ? ['li-xiaoyao', 'zhao-linger', 'lin-yueru'][id] : id,
    }
  }
  return live
}

export async function playThiefBattle(
  { page, engine, health, press, capture, report },
  lane,
  requiredOutcome = 'victory',
) {
  const spec = thiefCases[lane]
  assert.equal(requiredOutcome, spec.outcome)
  const game = engine === 'game',
    confirm = game ? 'Space' : 'Enter'
  const read = () => page.evaluate(readThief, game)
  const deadline = Date.now() + 160_000
  let previousPage,
    previousMenu,
    requested = false
  for (;;) {
    health()
    const v = await read()
    assert.equal(v.overflow, false)
    assert(Date.now() < deadline, `native thief battle timeout ${JSON.stringify(v)}`)
    if (v.ended) {
      assert.equal(v.outcome, game ? spec.native : spec.outcome)
      assert.equal(requested, lane === 'roof')
      assert.equal(report.battlePlan.length, spec.spells.length * spec.party.length)
      if (requested) {
        const receipt = await page.evaluate(() => globalThis.__innVictory.receipt())
        assert(receipt && receipt.appliedAtMs >= receipt.requestedAtMs)
        report.thiefVictory = receipt
      }
      return v.outcome
    }
    const key = storyPageKey(v.box)
    if (key && key !== previousPage) {
      if (capture.enabled)
        assert(
          await capture.readable(v.box.text, key, async () => storyPageKey((await read()).box)),
        )
      report.battlePages.push(await readPresentedPage(page, key, false))
      await press(confirm, 'confirm a fully presented battle page')
      previousPage = key
    } else if (v.settlement && v.settlement.index >= report.settlement.length) {
      assert(requested)
      assert.equal(v.settlement.index, report.settlement.length)
      report.settlement.push(v.settlement)
      report.settlementScreens ??= []
      report.settlementScreens.push(v.screen)
      await press(confirm, 'confirm an actually drawn settlement page')
    } else if (v.command && !requested) {
      const { turn, slot, actorId } = v.command
      const index = (turn - 1) * spec.party.length + slot
      if (previousMenu !== index) {
        assert.equal(actorId, spec.party[slot])
        assert.equal(index, report.battlePlan.length)
        if (turn <= spec.spells.length) {
          report.battlePlan.push({ turn, actorId, kind: 'defend', targetId: null })
          await press('KeyD', 'select the planned action through the native menu')
        } else {
          assert.equal(lane, 'roof', 'inn must flee by L41419 without a second command')
          assert.equal(turn, 4)
          assert.equal(report.battlePages.length, 1)
          const requests = await page.evaluate(() => [
            globalThis.__innVictory.request(),
            globalThis.__innVictory.request(),
          ])
          assert.deepEqual(
            requests,
            [true, false],
            'one victory only at the fourth menu after L41429',
          )
          requested = true
        }
        previousMenu = index
      }
    }
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    )
  }
}
