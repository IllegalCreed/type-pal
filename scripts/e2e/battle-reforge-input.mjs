import assert from 'node:assert/strict'
import { canSelectCommand, plannedTarget } from './battle-command-plan.mjs'

function selectInventoryItem(menu, itemId, label) {
  assert(menu, `Reforge ${label} menu was not observed`)
  const { cursor, items } = menu
  const index = items.findIndex((item) => item.itemId === itemId)
  assert(index >= 0, `Reforge ${itemId} is absent from the real ${label} menu`)
  if (cursor === index) return 'Enter'
  return cursor < index ? 'ArrowRight' : 'ArrowLeft'
}

function selectTarget(readout, command) {
  const view = readout.selection
  if (command.kind === 'attack' && command.targetSide === 'enemy' && command.targetId === null)
    // Native attack-all normally submits from the menu. If a target prompt appears,
    // keep the extra confirmation in the input ledger for diagnosis.
    return 'Enter'
  // BattleCommandSelection indexes only living enemies, but every ally is addressable.
  const targets =
    view.targetSide === 'ally'
      ? readout.snapshot.players
      : readout.snapshot.enemies.filter((enemy) => enemy?.alive)
  const { targetId, cancel } = plannedTarget(command, readout.targetCancels)
  const index = targets.findIndex((target) => target.id === targetId)
  assert(index >= 0, `requested battle target ${targetId} is absent`)
  return view.targetIndex === index ? (cancel ? 'Escape' : 'Enter') : 'ArrowRight'
}

/** Translate an intended command into one real key; the game still owns selection and submission. */
export function nextReforgeBattleKey(readout, command) {
  if (readout.canConfirmDialogue || readout.canConfirmSettlement) return 'Enter'
  if (!canSelectCommand(readout, command)) return null
  const view = readout.selection
  assert(view, 'ready battle has no command-selection view')
  if (view.phase === 'menu') {
    if (command.kind === 'defend') return 'KeyD'
    if (command.kind === 'throw') return 'KeyW'
    if (command.kind === 'cast') return view.menuIndex === 1 ? 'Enter' : 'ArrowLeft'
    if (command.kind === 'coop') return view.menuIndex === 2 ? 'Enter' : 'ArrowRight'
    const wanted = command.kind === 'attack' ? 0 : 3
    return view.menuIndex === wanted ? 'Enter' : wanted === 0 ? 'ArrowUp' : 'ArrowDown'
  }
  if (view.phase === 'skill' && command.kind === 'cast') {
    const index = readout.skillMenu.items.findIndex(({ skillId }) => skillId === command.skillId)
    assert(index >= 0, `Reforge skill ${command.skillId} is absent from the real menu`)
    assert(!readout.skillMenu.items[index].disabled, `Reforge skill ${command.skillId} is disabled`)
    return view.skillIndex === index
      ? 'Enter'
      : view.skillIndex < index
        ? 'ArrowRight'
        : 'ArrowLeft'
  }
  if (command.kind === 'item') {
    if (view.phase === 'misc') return view.miscIndex === 1 ? 'Enter' : 'ArrowDown'
    if (view.phase === 'miscSub') return view.miscSubIndex === 0 ? 'Enter' : 'ArrowUp'
    if (view.phase === 'item') return selectInventoryItem(readout.itemMenu, command.itemId, 'item')
  }
  if (view.phase === 'throwItem' && command.kind === 'throw')
    return selectInventoryItem(readout.throwMenu, command.itemId, 'throw')
  if (view.phase === 'target') return selectTarget(readout, command)
  throw new Error(`unexpected foundation selection phase ${view.phase}`)
}
