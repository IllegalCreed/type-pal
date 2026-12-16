import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import source from '../../data/extracted/events/all.json' with { type: 'json' }

// A repeated position does not identify the observation that supplied it.
export function latestRouteActor(trace, event, id) {
  const actor = trace.events.findLast(
    (value) =>
      value.kind === 'actor' &&
      value.id === id &&
      value.scene === event.scene &&
      value.sceneVisit === event.sceneVisit &&
      value.order < event.order,
  )
  assert(
    actor &&
      event.poses?.[id]?.commitOrder === actor.order &&
      same(event.poses[id].state, actor.state),
    `route lost latest same-visit source actor ${id}`,
  )
  return actor.state
}

// Game records these two foreground 0x24 setters without a cursor. Bind the
// synchronous write to the interval before the next command. Automatic calls
// have their own batch and invocation proof in game-auto-contract.
export function foregroundRouteSelection(game, origin, ip) {
  const commands = game.causes.filter(
    (event) => event.phase === 'command' && event.runId === origin.runId,
  )
  const selectors = commands.filter((event) => event.ip === ip)
  assert.equal(selectors.length, 1, 'route lacks unique foreground selector')
  const [select] = selectors
  const next = commands[commands.indexOf(select) + 1]
  const sameVisit = (event) =>
    event.scene === origin.scene && event.sceneVisit === origin.sceneVisit
  const primary = source.segments[0].commands
  assert(
    Number.isSafeInteger(origin.runId) &&
      origin.runId > 0 &&
      origin.order < select.order &&
      sameVisit(select) &&
      select.command?.opcode === 0x24 &&
      same(select.command, primary[ip]) &&
      next?.ip === ip + 1 &&
      sameVisit(next) &&
      next.tick === select.tick &&
      same(next.command, primary[next.ip]),
    'route selector lacks its foreground command boundary',
  )
  const installs = game.causes.filter(
    (event) =>
      event.phase === 'auto-selection-committed' &&
      event.order > select.order &&
      event.order < next.order,
  )
  const [install] = installs
  const [operand, entry] = select.command.operands
  assert(
    installs.length === 1 &&
      sameVisit(install) &&
      install.tick === select.tick &&
      install.runId === null &&
      install.autoCallId === null &&
      install.batchId === null &&
      install.operand === operand &&
      install.entity === operand - 1 &&
      install.entry === entry &&
      install.label === `L_${entry}` &&
      primary[entry]?.label === install.label &&
      same(install.cursor, { ip: entry }),
    'route lacks actual source selection/cursor',
  )
  return install
}
