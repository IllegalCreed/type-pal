import assert from 'node:assert/strict'
import { canSelectCommand, plannedTarget } from './battle-command-plan.mjs'

function selectGrid(menu, field, id) {
  const index = menu.items.findIndex((item) => item[field] === id)
  const label = field === 'itemId' ? 'item' : 'skill'
  assert(index >= 0, `Game ${id} is absent from the real ${label} menu`)
  assert(!menu.items[index].disabled, `Game ${id} is disabled`)
  return menu.cursor === index ? 'Space' : menu.cursor < index ? 'ArrowRight' : 'ArrowLeft'
}

function selectMove(readout, command) {
  if (readout.menuState === 'main') {
    if (command.kind === 'item') return 'KeyE'
    if (command.kind === 'throw') return 'KeyW'
    if (command.kind === 'defend') return 'KeyD'
    if (command.kind === 'cast') return readout.selectedAction === 1 ? 'Space' : 'ArrowLeft'
    if (command.kind === 'coop') return readout.selectedAction === 2 ? 'Space' : 'ArrowRight'
    return readout.selectedAction === 0 ? 'Space' : 'ArrowUp'
  }
  if (
    (readout.menuState === 'useItemSelect' && command.kind === 'item') ||
    (readout.menuState === 'throwItemSelect' && command.kind === 'throw')
  )
    return selectGrid(readout.itemMenu, 'itemId', command.itemId)
  if (readout.menuState === 'magicSelect' && command.kind === 'cast')
    return selectGrid(readout.skillMenu, 'skillId', command.skillId)
  return 'Escape'
}

/** Compute one physical key from the actual Game menu. This never edits battle state. */
export function nextGameBattleKey(readout, command) {
  assert.equal(readout.engine, 'game')
  if (readout.canConfirmDialogue || readout.canConfirmSettlement) return 'Space'
  if (!canSelectCommand(readout, command)) return null
  if (readout.uiState === 'selectMove') return selectMove(readout, command)
  if (readout.uiState === 'selectTargetEnemyAll' || readout.uiState === 'selectTargetPlayerAll') {
    const side = readout.uiState === 'selectTargetEnemyAll' ? 'enemy' : 'player'
    const selfTrance =
      side === 'player' &&
      command.kind === 'cast' &&
      command.targetId === command.actorId &&
      readout.tranceSpellIds?.includes(command.skillId)
    assert(
      selfTrance || (command.targetId === null && command.targetSide === side),
      `Game expected a group command for ${side}`,
    )
    // CLASSIC commits target -1 without consuming a target confirmation key.
    return null
  }
  const targetSide =
    readout.uiState === 'selectTargetEnemy'
      ? 'enemies'
      : readout.uiState === 'selectTargetPlayer'
        ? 'players'
        : null
  if (!targetSide) return null
  // Boss routes can pass only living enemies. Their slot numbers still address the original grid.
  const targets = readout.snapshot[targetSide]
  const { targetId, cancel } = plannedTarget(command, readout.targetCancels)
  const target = targets.find((entry) => entry?.id === targetId)
  assert(target, `Game target ${targetId} is absent from ${targetSide}`)
  if (targetSide === 'enemies') assert(target.alive, 'Game command targets a defeated enemy')
  return readout.uiCursor === target.slot ? (cancel ? 'Escape' : 'Space') : 'ArrowRight'
}

// Polling a browser animation frame can observe the same native menu tick
// twice. The next key belongs to a changed selector, never to the old grid.
export function gameStoryMenuDriver() {
  let pending
  return (live, command) => {
    const state = JSON.stringify([
      live.turn,
      live.selectingPlayerId,
      live.uiState,
      live.menuState,
      live.selectedAction,
      live.uiCursor,
      live.itemMenu?.cursor,
      live.skillMenu?.cursor,
    ])
    if (state === pending) return null
    const key = nextGameBattleKey(live, command)
    if (key) pending = state
    return key
  }
}
