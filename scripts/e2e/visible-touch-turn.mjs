import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import { canonicalPosition } from './coordinate-evidence.mjs'
import { gameNpcRequestedFrame } from './game-pose-semantics.mjs'
import { verifyCommandOrigin } from './script-command-origin.mjs'
import { verifyOpeningWaitReceipt } from './script-wait-receipt.mjs'

const leaf = (row) => row.occurrence?.command?.command
const turnTarget = (command) => {
  const { target } = leaf(command) ?? {}
  return target === 'self' ? command.occurrence.self : target
}
const nativeLanding = (trace, turn, origin) =>
  trace.events.findLast(
    (event) =>
      event.kind === 'actor' &&
      event.id === 'party' &&
      event.scene === turn.scene &&
      event.sceneVisit === turn.sceneVisit &&
      event.order < turn.order &&
      event.source === origin &&
      event.before &&
      !isDeepStrictEqual(event.before.position, event.state.position),
  )

export function touchTurnCompletion(events, command) {
  const matches = events.filter(
    (e) =>
      e.phase === 'leaf-completed' &&
      e.runId === command.runId &&
      e.occurrence?.id === command.occurrence.id,
  )
  assert.equal(matches.length, 1, 'interaction turn lacks unique actual completion')
  const [settled] = matches
  verifyCommandOrigin(command, settled)
  assert.equal(settled.source, 'script-runner-core', 'interaction turn completion source')
  assert(settled.order > command.order, 'interaction turn completed before its command')
  return settled
}

/** Bind a presentation timer to the actual committed stride, old pose and first turned draw. */
export function verifyTouchTurnWait(
  trace,
  command,
  timer,
  renders,
  { terminalCursor, handoffs, waitIndex } = {},
) {
  const { causes: events, worldRenders } = trace
  assert(['faceEntityToParty', 'setEntityFacing'].includes(leaf(command)?.kind))
  assert.equal(command.occurrence.timing, 'interactive', 'touch turn wait is not interactive')
  const target = turnTarget(command)
  assert(target?.entity && target.scene === command.scene, 'interaction turn target changed scene')
  assert.equal(timer.engine, 'reforge')
  verifyCommandOrigin(command, timer)
  assert.equal(timer.ms, 100, 'interaction held for a different source beat')
  const completed = touchTurnCompletion(events, command)
  const paints = worldRenders.filter(
    (draw) =>
      draw.scene === command.scene &&
      draw.sceneVisit === command.sceneVisit &&
      draw.order > command.order &&
      draw.order < completed.order,
  )
  assert(paints.length >= 2, 'interaction did not paint the actual landing and hold')
  const [first] = paints
  assert(first.order < timer.order, 'interaction timer began before its landing paint')
  assert.equal(first.causalFrame?.frameId, command.clock.frameId, 'landing paint lost its clock')
  assert.deepEqual(timer.clock, command.clock, 'interaction timer skipped the landing frame')
  const receipt = verifyOpeningWaitReceipt(timer, events, worldRenders, terminalCursor, handoffs, {
    allowTouchTurnGate: true,
    waitIndex,
  })
  verifyCommandOrigin(command, receipt.end)
  assert(
    receipt.end.order < completed.order && completed.order < receipt.resumed.order,
    'interaction turn was not committed between timer and continuation',
  )
  assert.equal(completed.clock?.frameId, receipt.end.clock.frameId)
  assert.equal(completed.tick, command.tick + 1, 'interaction passed a different gameplay beat')
  assert.equal(receipt.after.causalFrame?.frameId, completed.clock.frameId)

  const landing = nativeLanding(trace, command, 'commit:player.input')
  assert.equal(landing?.tick, command.tick, 'interaction lacks same-tick native input landing')
  assert.deepEqual(command.poses.party.state.position, landing.state.position)
  assert.deepEqual(completed.poses.party.state.position, landing.state.position)
  const previous = command.poses[target.entity].state,
    turned = completed.poses[target.entity].state
  assert.notEqual(previous.facing, turned.facing, 'interaction never turned its target')
  assert.deepEqual(previous.position, turned.position, 'interaction turn displaced its target')
  const byRender = new Map(
    renders(trace, target.entity, target.scene)
      .filter((pose) => pose.sceneVisit === command.sceneVisit)
      .map((pose) => [pose.renderId, pose]),
  )
  const poseOn = (draw, expected) => {
    const pose = byRender.get(draw.renderId)
    assert.equal(pose?.drawStatus, 'drawn', 'interaction paint is not visible')
    assert.deepEqual(
      [pose.position, pose.facing],
      [canonicalPosition(expected.position), expected.facing],
      'interaction draw differs from the native pose',
    )
    return pose
  }
  return {
    completed,
    landing,
    receipt,
    paintOrders: paints.map((draw) => draw.order),
    paints: paints.map((draw) => poseOn(draw, previous)),
    turned: poseOn(receipt.after, turned),
  }
}

/** The source contact must have painted its landing and its next-tick turn. */
export function verifyVisibleTouchTurn(
  game,
  reforge,
  { command, sourceCall, actor, layout, renders, position, requireGate = false },
) {
  const events = reforge.causes
  assert(['faceEntityToParty', 'setEntityFacing'].includes(leaf(command)?.kind))
  assert.equal(command.occurrence.timing, 'interactive')
  assert.deepEqual(turnTarget(command), { scene: command.scene, entity: actor })
  assert.deepEqual([sourceCall.scene, sourceCall.actor], [command.scene, Number(actor.slice(1))])
  const timers = events.filter(
    (row) =>
      row.phase === 'wait-start' &&
      row.runId === command.runId &&
      row.occurrence?.id === command.occurrence.id,
  )
  if (!timers.length) {
    const completed = touchTurnCompletion(events, command)
    assert(!requireGate, 'same-page interaction omitted its native touch-turn gate')
    assert(
      !reforge.worldRenders.some(
        (draw) =>
          draw.scene === command.scene &&
          draw.sceneVisit === command.sceneVisit &&
          draw.order > command.order &&
          draw.order < completed.order,
      ),
      'interaction held without its unique native timer',
    )
    return { command: command.order, settled: completed.order, paints: [] }
  }
  assert.equal(timers.length, 1, 'interaction held without its unique native timer')
  const [timer] = timers
  const {
    completed,
    landing: actualLanding,
    receipt,
    paintOrders,
    paints,
    turned,
  } = verifyTouchTurnWait(reforge, command, timer, renders)
  const sourceTurn = game.events.findLast(
    (e) =>
      e.kind === 'actor' &&
      e.id === actor &&
      e.scene === sourceCall.scene &&
      e.sceneVisit === sourceCall.sceneVisit &&
      e.before?.facing &&
      e.before.facing !== e.state.facing &&
      e.order < sourceCall.order,
  )
  assert(sourceTurn, 'source lacks its actual interaction-facing commit')
  const sourceLanding = nativeLanding(game, sourceTurn, 'commit:tickSceneInput')
  assert(sourceLanding, 'source lacks native interaction landing')
  assert.equal(
    sourceTurn.tick,
    sourceLanding.tick + 1,
    'source turn missed the first beat after landing',
  )
  assert.deepEqual(position(actualLanding.state.position), position(sourceLanding.state.position))

  const verifyPaint = (pose, facing, frame) => {
    assert(pose?.drawStatus === 'drawn', 'interaction paint is not visible')
    assert.deepEqual([pose.facing, pose.frame], [facing, frame], 'interaction used wrong pose')
  }
  const sourcePoses = renders(game, actor, sourceCall.scene).filter(
    (pose) => pose.sceneVisit === sourceCall.sceneVisit,
  )
  const before = sourcePoses.find(
    (e) =>
      e.order > sourceLanding.order && e.order < sourceTurn.order && e.tick === sourceLanding.tick,
  )
  const after = sourcePoses.find((e) => e.order > sourceTurn.order)
  const visual = (state) => [
    state.facing,
    gameNpcRequestedFrame(
      layout,
      state.localFrame ?? state.scriptedFrame ?? state.frame,
      state.facing,
    ),
  ]
  const previous = visual(sourceTurn.before)
  const next = visual(sourceTurn.state)
  verifyPaint(before, ...previous)
  verifyPaint(after, ...next)
  const expectedPosition = position(sourceTurn.state.position)
  assert.deepEqual(position(sourceTurn.before.position), expectedPosition)
  assert.deepEqual(position(command.poses[actor].state.position), expectedPosition)
  assert.deepEqual(position(completed.poses[actor].state.position), expectedPosition)
  assert.equal(after.tick, sourceTurn.tick, 'source turn lacks its first actual paint')
  for (const paint of paints) verifyPaint(paint, ...previous)
  verifyPaint(turned, ...next)
  return {
    command: command.order,
    settled: completed.order,
    timer: [timer.order, receipt.end.order],
    source: [before.order, after.order],
    paints: paintOrders,
  }
}
