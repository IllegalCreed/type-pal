import { isDeepStrictEqual as equal } from 'node:util'

const leaf = (row) => row.occurrence?.command?.command

// Original instruction, canonical Reforge body address, and position before the effect.
// The position index counts quarter-tile steps east from the original map position.
const entryPatrolEffects = [
  [36311, [0, 'body', 0], 0],
  [36312, [0, 'body', 2], 0],
  [36315, [0, 'body', 7], 0],
  [36318, [3], 0],
  [36320, [6], 0],
  [36321, [9], 0],
  [36323, [12], 0],
  [36325, [15], 0],
  [36326, [18], 0],
  [36328, [20, 'body', 0], 0],
  [36330, [21], 0],
  [36331, [22], 1],
  [36332, [24, 'body', 0], 2],
  [36335, [26], 2],
  [36337, [28], 3],
  [36339, [30, 'body', 0], 4],
  [36342, [30, 'body', 4, 'branch', 2], 4],
  [36345, [31], 4],
  [36346, [33], 3],
  [36347, [35], 3],
  [36349, [37], 3],
  [36350, [38], 2],
  [36352, [40, 'body', 1], 1],
  [36354, [40, 'body', 6], 1],
  [36357, [42], 1],
  [36359, [44], 1],
  [36360, [46], 1],
  [36362, [48], 1],
]

function patrolStep(commit, row, opcode) {
  const { slot, entity, occurrence } = row
  const dir = opcode === 14 ? 'right' : opcode === 12 ? 'left' : null
  return (
    dir !== null &&
    leaf(row).dir === dir &&
    entity === 'e93' &&
    slot?.kind === 'step' &&
    slot.dir === dir &&
    slot.source === 'auto' &&
    slot.activationOwnerId === entity &&
    row.outcome === 'attempted' &&
    commit?.order < row.order &&
    commit.entity === entity &&
    equal(commit.slot, slot) &&
    equal(commit.occurrence, occurrence) &&
    commit.tick === row.tick &&
    commit.worldTick === row.worldTick &&
    equal(commit.clock, row.clock)
  )
}

function ownedCommand(row, cause) {
  const { path, self, timing } = row.occurrence
  return (
    row.runnerId === cause.runnerId &&
    row.activityId === cause.activityId &&
    timing === 'auto' &&
    equal(self, cause.self) &&
    equal(leaf(row).target, self) &&
    Array.isArray(path) &&
    equal(path.slice(0, 3), ['patrol', 0, 'body'])
  )
}

function sourceEffects(rows, commands) {
  const effects = []
  for (const row of rows) {
    if (row.phase !== 'command' || row.actor !== 93 || row.channel !== 'auto') continue
    const { ip, command, order } = row
    if (!Number.isSafeInteger(ip) || ip < 36311 || ip > 36363 || !equal(command, commands[ip]))
      return null
    if (![12, 14, 20, 135].includes(command.opcode)) continue
    const proof = entryPatrolEffects.find(([source]) => source === ip)
    if (!proof) return null
    effects.push({ ip, from: proof[2], order, opcode: command.opcode })
  }
  return effects
}

// One Game frame instruction expands to a turn followed by the adjacent
// frame command. Addresses contain both indices and control-flow labels.
function authoredEffects(rows, cause, commands) {
  const effects = []
  const commits = new Map()
  let turn
  for (const row of rows) {
    const command = leaf(row)
    if (!command || command.kind === 'wait') continue
    const step = command.kind === 'stepEntity'
    if (row.phase === 'motion-slot-committed') {
      if (!step || !ownedCommand(row, cause) || commits.has(row.slotId)) return null
      commits.set(row.slotId, row)
      continue
    }
    if (row.phase !== (step ? 'motion-slot-settled' : 'leaf-completed')) continue
    if (!ownedCommand(row, cause)) return null
    const { path } = row.occurrence
    if (command.kind === 'setEntityFacing') {
      if (command.facing !== 'down' || turn) return null
      turn = { order: row.order, path }
      continue
    }
    const address = path.slice(3)
    const proof = entryPatrolEffects.find(([, bound]) => equal(bound, address))
    if (!proof || (turn && command.kind !== 'setEntityFrame')) return null
    const [ip, , from] = proof
    const { opcode, operands } = commands[ip]
    if (step) {
      if (!patrolStep(commits.get(row.slotId), row, opcode)) return null
      commits.delete(row.slotId)
    } else if (command.kind === 'setEntityFrame') {
      const facingPath = [...path.slice(0, -1), path.at(-1) - 1]
      if (opcode !== 20 || command.frame !== operands[0] || !equal(turn?.path, facingPath))
        return null
    } else if (command.kind !== 'animEntity' || opcode !== 135) return null
    effects.push({
      ip,
      from,
      order: row.order,
      opcode,
      ...(turn && { facingOrder: turn.order }),
    })
    turn = undefined
  }
  return effects
}

export function patrolEffects(trace, cause, commands, throughOrder, game) {
  const rows = trace.causes.filter(
    (row) =>
      row.order >= cause.order &&
      row.order <= throughOrder &&
      row.runId === cause.runId &&
      row.sceneVisit === cause.sceneVisit &&
      row.scene === 's004',
  )
  return game ? sourceEffects(rows, commands) : authoredEffects(rows, cause, commands)
}

export function patrolFoot(original, index) {
  return [original.x + 4 * index, original.y + 2 * index]
}
