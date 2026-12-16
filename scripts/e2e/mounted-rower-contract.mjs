import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import source from '../../data/extracted/events/all.json' with { type: 'json' }
import {
  assertBoatRouteTerminal,
  sourceBoatFrames,
  sourceRowerWord,
} from './boat-terminal-contract.mjs'
import { commandCompletion } from './script-command-origin.mjs'

const rower = { scene: 's005', entity: 'e117' }
const leaf = (event) => event.occurrence?.command?.command

/** A resource-legal frame substitution still fails against the actual pose writer. */
export function verifyMountedRowerDraws(reforge, renders) {
  const draws = renders(reforge, 'e117', 's005')
  const actors = reforge.events.filter(
    (event) => event.kind === 'actor' && event.id === rower.entity && event.scene === rower.scene,
  )
  for (const draw of draws) {
    if (draw.frame === null) continue
    const actor = actors.findLast(
      (event) => event.sceneVisit === draw.sceneVisit && event.order <= draw.order,
    )
    assert(
      actor && draw.frame === actor.state.frame,
      'mounted rower actual draw differs from latest same-visit actor frame',
    )
  }
  return draws.length
}

function verifySourceStrokes(game, receipt, selection, proof) {
  const word = sourceRowerWord()
  const calls = proof.gameCycles.filter(
    (call) =>
      call.actor === 'e117' &&
      call.sceneVisit === selection.sceneVisit &&
      call.from > selection.order,
  )
  assert.equal(calls.length, receipt.steps.length - 1, 'mounted rower lost a primary stroke')
  for (const [index, call] of calls.entries()) {
    const sourceIndex = index % word.length
    const ip = 36147 + sourceIndex
    const commands = index && sourceIndex === 0 ? [36163, ip] : [ip]
    assert.deepEqual(
      call.commands,
      commands,
      'mounted rower primary stroke was changed or reordered',
    )
    assert(
      game.causes.some(
        (event) =>
          event.order === call.from &&
          event.phase === 'auto-before' &&
          event.actor === 117 &&
          event.sceneVisit === selection.sceneVisit,
      ),
      'mounted rower stroke lacks an actual primary invocation',
    )
    const expect = receipt.steps[index + 1]
    assert(
      call.from > receipt.steps[index].draw.order && call.to < expect.order,
      'mounted rower stroke missed its paired carrier update',
    )
  }
}

function verifyRowerBeats(trace, terminal, renders) {
  const poses = renders(trace, 'e117', 's005').filter(
    (draw) => draw.sceneVisit === terminal.sceneVisit,
  )
  const frames = sourceBoatFrames()
  const byRender = new Map(poses.map((pose) => [pose.renderId, pose]))
  const beats = []
  for (const [index, step] of terminal.steps.slice(0, -1).entries()) {
    const through = terminal.steps[index + 1].order
    const paints = trace.worldRenders.filter(
      (draw) =>
        draw.scene === 's005' &&
        draw.sceneVisit === terminal.sceneVisit &&
        draw.order >= step.draw.order &&
        draw.order < through,
    )
    assert(paints.length, 'mounted rower missed the carrier step draw')
    for (const draw of paints) {
      const pose = byRender.get(draw.renderId)
      assert(
        pose?.visible && pose.drawStatus === 'drawn',
        'mounted rower sprite was absent from its carrier step',
      )
      assert(
        Number.isSafeInteger(pose.frameResourceId),
        'mounted rower sprite lacks drawn frame resource',
      )
      assert.deepEqual(
        pose.position,
        [step.position[0] - 2, step.position[1] + 2.25],
        'mounted rower left its actual carrier offset',
      )
      assert.equal(pose.facing, 'down', 'mounted rower turned during the voyage')
      assert.equal(pose.frame, frames[index], 'mounted rower painted the wrong primary stroke')
    }
    beats.push({
      carrier: step.order,
      firstDraw: paints[0].order,
      lastDraw: paints.at(-1).order,
      frame: frames[index],
    })
  }
  return beats
}

export function verifyMountedRower(game, reforge, receipts, { renders, moves }) {
  const installed = game.causes.filter(
    (event) =>
      event.phase === 'auto-selection-committed' &&
      event.entity === 117 &&
      event.label === 'L_36147',
  )
  if (!installed.length) return null
  assert.equal(installed.length, 1, 'mounted rower mixes source installations')
  const [selection] = installed
  const primarySetter = game.causes.find(
    (event) =>
      event.phase === 'command' &&
      event.ip === 1515 &&
      event.order < selection.order &&
      event.sceneVisit === selection.sceneVisit,
  )
  assert(
    primarySetter &&
      same(primarySetter.command, source.segments[0].commands[1515]) &&
      selection.entry === 36147 &&
      selection.operand === 118 &&
      same(selection.cursor, { ip: 36147 }),
    'mounted rower lost actual primary selector/cursor',
  )
  const gameBoat = assertBoatRouteTerminal(game, 'game', {
    startOrder: primarySetter.order,
    endOrder: game.renderScope.throughOrder,
  })
  const boarding = reforge.causes.filter(
    (event) =>
      event.phase === 'run-started' &&
      event.author?.scene === 's005' &&
      event.author.entity === 'e116' &&
      event.author.behavior === 'legacy-001' &&
      event.author.channel === 'trigger',
  )
  assert.equal(boarding.length, 1, 'mounted rower lacks its actual authored boarding invocation')
  const terminal = assertBoatRouteTerminal(reforge, 'reforge', {
    startOrder: boarding[0].order,
    endOrder: reforge.renderScope.throughOrder,
  })
  assert.equal(
    terminal.sceneVisit,
    boarding[0].sceneVisit,
    'mounted rower borrowed another terminal visit',
  )
  assert.equal(terminal.runId, boarding[0].runId, 'mounted rower borrowed another boarding run')
  const ownRide = reforge.causes.filter(
    (event) =>
      event.runId === terminal.runId &&
      event.sceneVisit === terminal.sceneVisit &&
      event.scene === 's005',
  )
  const mounts = ownRide.filter(
    (event) =>
      event.phase === 'command' &&
      leaf(event)?.kind === 'mountParty' &&
      leaf(event).riders?.some((rider) => same(rider.target, rower)),
  )
  assert.equal(mounts.length, 1, 'mounted rower lacks unique actual attachment')
  const [mount] = mounts
  const setters = ownRide.filter(
    (event) =>
      event.phase === 'command' &&
      leaf(event)?.kind === 'setEntityFrame' &&
      same(leaf(event).target, rower) &&
      event.order > mount.order,
  )
  const frames = sourceBoatFrames()
  const changes = terminal.steps
    .slice(1, -1)
    .filter((_, index) => frames[index + 1] !== frames[index])
  assert.equal(setters.length, changes.length, 'mounted rower lost or added a primary stroke write')
  for (const [index, setter] of setters.entries()) {
    const step = changes[index]
    assert(
      step.order < setter.order && setter.order < step.draw.order,
      'mounted rower stroke missed its first actual draw',
    )
    const completed = commandCompletion(ownRide, setter, 'stroke completion')
    assert(
      setter.order < completed.order && completed.order < step.draw.order,
      'mounted rower frame write was late',
    )
    assert.deepEqual(
      completed.lifecycle?.authority?.e117,
      { kind: 'mount', parent: 'e116', dx: -2, dy: 2.25 },
      'mounted rower frame write lacks actual carrier authority',
    )
  }
  verifySourceStrokes(game, gameBoat, selection, receipts)
  const gameBeats = verifyRowerBeats(game, gameBoat, renders)
  const reforgeBeats = verifyRowerBeats(reforge, terminal, renders)
  const movementOrders = (trace, selector, visit) => {
    const movements = moves(trace, 'e117', 's005')
    assert.equal(
      movements.length,
      terminal.steps.length - 1,
      'mounted rower lost or added actual carrier movement',
    )
    for (const movement of movements)
      assert(
        movement.order > selector &&
          movement.sceneVisit === visit &&
          same(movement.delta, [0, -0.25]) &&
          movement.from[0] === 124 &&
          movement.to[0] === 124,
        'mounted rower movement escaped exact installed carrier stride',
      )
    return movements.map((movement) => movement.order)
  }
  return {
    status: 'proved',
    entity: 'e117',
    scene: 's005',
    primarySetter: primarySetter.order,
    authoredSetter: mount.order,
    terminal,
    beats: { game: gameBeats, reforge: reforgeBeats },
    movements: {
      game: movementOrders(game, selection.order, selection.sceneVisit),
      reforge: movementOrders(reforge, mount.order, terminal.sceneVisit),
    },
    gameDraws: renders(game, 'e117', 's005').length,
    reforgeDraws: verifyMountedRowerDraws(reforge, renders),
  }
}
