import { isDeepStrictEqual as equal } from 'node:util'

const leaf = (row) => row.occurrence?.command?.command

// Original instruction, canonical Reforge body address, and position before the effect.
// The position index counts quarter-tile steps east from the original map position.
const entryPatrolEffects = [
  [36311, '0/body/0', 0],
  [36312, '0/body/2', 0],
  [36315, '0/body/7', 0],
  [36318, '3', 0],
  [36320, '6', 0],
  [36321, '9', 0],
  [36323, '12', 0],
  [36325, '15', 0],
  [36326, '18', 0],
  [36328, '20/body/0', 0],
  [36330, '21', 0],
  [36331, '22', 1],
  [36332, '24/body/0', 2],
  [36335, '26', 2],
  [36337, '28', 3],
  [36339, '30/body/0', 4],
  [36342, '30/body/4/branch/2', 4],
  [36345, '31', 4],
  [36346, '33', 3],
  [36347, '35', 3],
  [36349, '37', 3],
  [36350, '38', 2],
  [36352, '40/body/1', 1],
  [36354, '40/body/6', 1],
  [36357, '42', 1],
  [36359, '44', 1],
  [36360, '46', 1],
  [36362, '48', 1],
]

export function patrolEffects(trace, cause, commands, throughOrder, game) {
  const effects = []
  const commits = new Map()
  let turn
  for (const row of trace.causes) {
    if (
      row.order < cause.order ||
      row.order > throughOrder ||
      row.runId !== cause.runId ||
      row.sceneVisit !== cause.sceneVisit ||
      row.scene !== 's004'
    )
      continue
    let proof
    if (game) {
      if (row.phase !== 'command' || row.actor !== 93 || row.channel !== 'auto') continue
      if (row.ip < 36311 || row.ip > 36363 || !equal(row.command, commands[row.ip])) return null
      if (![12, 14, 20, 135].includes(row.command.opcode)) continue
      proof = entryPatrolEffects.find(([ip]) => ip === row.ip)
    } else {
      const command = leaf(row)
      if (!command || command.kind === 'wait') continue
      if (row.phase === 'motion-slot-committed') commits.set(row.slotId, row)
      const step = command.kind === 'stepEntity'
      if (row.phase !== (step ? 'motion-slot-settled' : 'leaf-completed')) continue
      const { path } = row.occurrence
      if (!equal(path.slice(0, 3), ['patrol', 0, 'body']) || !equal(command.target, cause.self))
        return null
      const address = path.slice(3).join('/')
      if (command.kind === 'setEntityFacing') {
        if (command.facing !== 'down' || turn) return null
        turn = { order: row.order, path }
        continue
      }
      proof = entryPatrolEffects.find(([, bound]) => bound === address)
      if (!proof) return null
      const { opcode, operands } = commands[proof[0]]
      if (step) {
        const commit = commits.get(row.slotId)
        if (
          ![12, 14].includes(opcode) ||
          command.dir !== (opcode === 14 ? 'right' : 'left') ||
          row.slot?.source !== 'auto' ||
          row.entity !== 'e93' ||
          row.outcome !== 'attempted' ||
          commit?.occurrence?.id !== row.occurrence.id ||
          commit.order >= row.order
        )
          return null
      } else if (command.kind === 'setEntityFrame') {
        const facingPath = [...path.slice(0, -1), path.at(-1) - 1]
        if (opcode !== 20 || command.frame !== operands[0] || !equal(turn?.path, facingPath))
          return null
      } else if (command.kind !== 'animEntity' || opcode !== 135) return null
      if (turn && command.kind !== 'setEntityFrame') return null
    }
    if (!proof) return null
    const [ip, , from] = proof
    effects.push({
      ip,
      from,
      order: row.order,
      opcode: commands[ip].opcode,
      ...(turn && { facingOrder: turn.order }),
    })
    turn = undefined
  }
  return effects
}

export function patrolFoot(original, index) {
  return [original.x + 4 * index, original.y + 2 * index]
}
