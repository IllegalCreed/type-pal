import assert from 'node:assert/strict'
import { nextGameBattleKey } from './battle-game-input.mjs'
import { nextReforgeBattleKey } from './battle-reforge-input.mjs'

export const INN_AMBUSH_WAITING = new Set(['waiting-input', 'waiting-page-key', 'waiting-end-key'])
export const innAmbushPageKey = (box) =>
  box?.text && INN_AMBUSH_WAITING.has(box.phase)
    ? JSON.stringify([box.id, box.page, box.at, box.speaker, box.text])
    : null

// Run inside the page. Keep sampling each refresh while the performers move,
// without sending the entire room over the browser protocol. This only wakes
// the driver. It must still verify the actual page or the native control state.
export async function waitForAftermath({ waiting, destination }) {
  const start = performance.now()
  do {
    await new Promise((resolve) => requestAnimationFrame(resolve))
    const { state, overflow } = window.__defeat.read()
    if (overflow) throw new Error('post-battle observation overflow')
    if (!state) continue
    const { scene, box } = state
    if (box?.text && waiting.includes(box.phase)) return { scene, box }
    if (scene === destination && state.ready) return { scene }
  } while (performance.now() - start < 1000)
  return null
}

// The Game reference receives the confirmation about 6 ms after the page is
// drawn. Reserve half that interval for Playwright to dispatch the physical key.
async function samplePresentedPage(afterNextPaint) {
  const started = performance.now()
  const readyFrame = window.__palacePresentation.read().frames.at(-1)
  if (!readyFrame) throw new Error('missing dialogue presentation')
  // Reforge submits on every refresh. Leave the current callback before
  // sampling so an in-flight render cannot run between two Playwright reads.
  if (afterNextPaint)
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))
  while (performance.now() - started < 1000) {
    const { frames } = window.__palacePresentation.read()
    const frame = frames.at(-1)
    if (afterNextPaint && frame.id === readyFrame.id) {
      await new Promise((resolve) => requestAnimationFrame(resolve))
      continue
    }
    const remaining = Math.max(readyFrame.atMs + 5, frame.atMs + 3) - performance.now()
    if (remaining > 0) {
      await new Promise((resolve) => setTimeout(resolve, Math.ceil(remaining)))
      continue
    }
    const box = window.__defeat.read().state?.box
    return { box, readyFrame: readyFrame.id, sampledFrame: frame.id, atMs: performance.now() }
  }
  throw new Error('dialogue page never stabilized')
}

export async function readPresentedPage(page, key, afterNextPaint) {
  const { box, atMs, readyFrame, sampledFrame } = await page.evaluate(
    samplePresentedPage,
    afterNextPaint,
  )
  assert.equal(innAmbushPageKey(box), key, 'dialogue page changed before confirmation')
  return { ...box, key, atMs, readyFrame, sampledFrame }
}

function readNativeEncounter(game) {
  const observed = window.__defeat.read()
  if (!observed.state || observed.ended) return observed
  const gs = window.__tpgs
  const host = game ? gs.battleState : window.__rfBattle
  const state = game ? host : host?.state
  if (!state) return observed
  const names = ['li-xiaoyao', 'zhao-linger']
  const selected = game ? state.selectingPlayerIdx : host.nextSelecting()
  const player = state.players[selected]
  const selection = game ? null : host.selection.view
  const throwList =
    game && state.itemSelect
      ? {
          cursor: state.itemSelect.cursor,
          items: state.itemSelect.items.map(({ id, disabled }) => ({
            itemId: String(id),
            disabled: Boolean(disabled),
          })),
        }
      : null
  const settlement = game ? state.settlement : host.settlementPresentation
  const screen = game ? settlement?.screens[settlement.index] : settlement?.currentScreen
  const settlementIndex =
    screen &&
    (game
      ? settlement.shownMs >= 240 && settlement.index
      : settlement.pageDrawn && settlement.elapsedMs >= 240 && settlement.screenIndex)
  return {
    ...observed,
    live: {
      engine: game ? 'game' : 'reforge',
      turn: state.turn + (game ? 1 : 0),
      phase: state.phase,
      busy: game
        ? Boolean(state.introFade || state.battleAnim || gs.dialogBox)
        : !window.__tpObserve.readRuntime().battleActive ||
          host.selectionStartedForTurn !== state.turn,
      selectingPlayerId: player && (game ? names[player.roleId] : player.roleId),
      uiState: state.uiState,
      menuState: state.menuState,
      selectedAction: state.selectedAction,
      uiCursor: state.uiCursor,
      selection,
      itemMenu: game
        ? throwList
        : selection.phase === 'item'
          ? { cursor: selection.itemIndex, items: host.usableItems() }
          : null,
      throwMenu:
        selection?.phase === 'throwItem'
          ? { cursor: selection.itemIndex, items: host.throwableItems() }
          : null,
      skillMenu:
        game && state.magicSelect
          ? {
              cursor: state.magicSelect.cursor,
              items: state.magicSelect.items.map(({ id, disabled }) => ({
                skillId: String(id),
                disabled: Boolean(disabled),
              })),
            }
          : selection?.phase === 'skill' && player
            ? {
                items: player.skills.map((skillId) => ({
                  skillId,
                  disabled: player.mp < (state.skills[skillId].cost.mp ?? 0),
                })),
              }
            : null,
      settlement: Number.isInteger(settlementIndex)
        ? { index: settlementIndex, kind: screen.kind }
        : null,
      snapshot: {
        players: state.players.map((p, slot) => ({
          id: game ? names[p.roleId] : p.roleId,
          slot,
          hp: game ? gs.PlayerRolesRuntime.rgwHP[p.roleId] : p.hp,
        })),
        enemies: state.enemies.flatMap((e, slot) => {
          if (!e || !(game ? e.objectId : e.def)) return []
          const species = game ? `enemy-${e.objectId}` : e.def.id
          const hp = game ? e.e.health : e.hp
          return [{ id: `${species}@${slot}`, species, slot, hp, alive: hp > 0 }]
        }),
      },
    },
  }
}

function battlePlan({ turn, selectingPlayerId: actorId, snapshot }) {
  const li = actorId === 'li-xiaoyao'
  const enemies = snapshot.enemies.filter(({ alive }) => alive)
  const leader = enemies.find(({ species }) => species === 'enemy-485')
  const attack = { turn, actorId, kind: 'throw', targetSide: 'enemy' }
  if (turn === 1) return { ...attack, itemId: li ? '70' : '71', targetId: null }
  if (turn === 2) {
    if (li) return { ...attack, itemId: '69', targetId: null }
    if (leader) return { ...attack, itemId: '179', targetId: leader.id }
  }
  if (turn === 3) return { ...attack, itemId: li ? '68' : '67', targetId: null }
  const wounded = snapshot.players
    .filter(({ hp }) => hp > 0 && hp < 70)
    .sort((a, b) => a.hp - b.hp)[0]
  if (wounded)
    return {
      turn,
      actorId,
      kind: 'cast',
      skillId: li ? '296' : '297',
      targetSide: 'player',
      targetId: wounded.id,
    }
  const target = enemies.find(({ species }) => species === 'enemy-495') ?? leader
  assert(target, 'the native battle has no active opponent')
  return {
    turn,
    actorId,
    kind: 'cast',
    skillId: li ? '345' : '327',
    targetSide: 'enemy',
    targetId: target.id,
  }
}

export function playInnAmbush(context) {
  return playStoryBattle(context, battlePlan)
}

export async function playStoryBattle({ page, engine, health, press, capture, report }, plan) {
  const game = engine === 'game'
  const confirm = game ? 'Space' : 'Enter'
  const nextKey = game ? nextGameBattleKey : nextReforgeBattleKey
  const read = () => page.evaluate(readNativeEncounter, game)
  const deadline = Date.now() + 160_000
  let lastPage,
    lastSettlement = -1
  const commands = new Map()
  for (;;) {
    health()
    const observed = await read()
    assert.equal(observed.overflow, false)
    assert(
      Date.now() < deadline,
      `${report.fragment} native battle timeout: ${JSON.stringify(observed)}`,
    )
    if (observed.ended) {
      assert.equal(observed.outcome, game ? 'won' : 'victory', 'the story battle must be won')
      return observed.outcome
    }
    const { state, live } = observed
    const box = state?.box
    const key = innAmbushPageKey(box)
    if (key && key !== lastPage) {
      if (capture.enabled)
        assert(
          await capture.readable(box.text, key, async () =>
            innAmbushPageKey((await read()).state?.box),
          ),
        )
      report.battlePages.push(await readPresentedPage(page, key, false))
      await press(confirm, 'confirm a fully presented battle page')
      lastPage = key
    } else if (live?.settlement && live.settlement.index > lastSettlement) {
      report.settlement.push(live.settlement)
      await press(confirm, 'confirm an actually drawn settlement page')
      lastSettlement = live.settlement.index
    } else if (!box && live?.selectingPlayerId && !live.busy && live.phase === 'selectAction') {
      assert(live.turn <= 10, 'the native battle exceeded ten rounds')
      const slot = `${live.turn}:${live.selectingPlayerId}`
      if (!commands.has(slot)) {
        const command = plan(live)
        commands.set(slot, command)
        report.battlePlan.push(command)
        console.log(
          `[${report.fragment}/${engine}] turn ${live.turn} ${live.selectingPlayerId} ${command.itemId ?? command.skillId}`,
        )
      }
      const button = nextKey(live, commands.get(slot))
      if (button) await press(button, 'select the planned action through the native menu')
    }
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    )
  }
}
