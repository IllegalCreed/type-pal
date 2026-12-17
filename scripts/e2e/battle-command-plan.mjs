import assert from 'node:assert/strict'

/** Dialogue and reward keys are independent of the next planned command. */
export function canSelectCommand(readout, command) {
  if (!command || readout.busy || readout.phase !== 'selectAction') return false
  assert(
    ['attack', 'item', 'cast', 'coop', 'throw', 'defend'].includes(command.kind),
    `unsupported ${readout.engine === 'game' ? 'Game' : 'Reforge'} command`,
  )
  if (command.turn !== undefined && readout.turn !== undefined && readout.turn !== command.turn)
    return false
  // Selection can outlive the last actor while turn audio is prepared.
  return readout.selectingPlayerId != null && readout.selectingPlayerId === command.actorId
}

/** The scenario requests at most one withdrawal, acknowledged by the native selection observer. */
export function plannedTarget(command, targetCancels) {
  if (command.cancelTargetId && targetCancels === 0)
    return { targetId: command.cancelTargetId, cancel: true }
  return { targetId: command.targetId, cancel: false }
}
