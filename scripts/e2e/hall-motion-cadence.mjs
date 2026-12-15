import assert from 'node:assert/strict'
import { proveReforgeEventCull } from './reforge-viewport-evidence.mjs'

const leaf = (event) => event.occurrence?.command?.command
const standingFrames = { down: 0, left: 3, up: 6, right: 9 }

function drawsMovingActor(pose, draw, frame, id) {
  if (proveReforgeEventCull(pose, draw, frame)) return false
  assert(
    pose.frameSource === 'drawn' && pose.drawStatus === 'drawn' && !pose.viewportCull,
    `${id}: actual movement frame missing`,
  )
  return true
}

// World ticks, not render count, decide when a step is owed. A slow move
// rests every other eligible tick, and authority suspends that cycle.
function dueTicks({ id, worldRenders, heldAt }, command, next, cadence, precedingClocks) {
  const frames = cadence.filter((event) => event.order > command.order && event.order < next.order)
  assert(frames.length, `${id}: no actual movement clock`)
  for (const draw of worldRenders.filter(
    (event) => event.order > command.order && event.order < next.order,
  )) {
    if (draw.causalFrame?.frameId === command.clock?.frameId) continue
    assert.equal(
      frames.filter((event) => event.clock.frameId === draw.causalFrame?.frameId).length,
      1,
      `${id}: movement frame lacks its cadence receipt`,
    )
  }
  const due = []
  let rest = false
  for (const [index, event] of frames.entries()) {
    const previousClock = precedingClocks.get(event.clock.frameId)
    assert(
      previousClock && !event.frozen && !event.clock.stepping,
      `${id}: unclassified movement gate`,
    )
    assert.equal(event.clock.now, previousClock.now + event.dt, `${id}: wrong gameplay clock`)
    assert.equal(
      event.dt,
      Math.min(Math.max(0, event.clock.realNow - previousClock.realNow), 100),
      `${id}: wrong frame delta`,
    )
    assert.equal(event.stepMs, 100, `${id}: changed world cadence`)
    if (index)
      assert.deepEqual(event.before, frames[index - 1].after, `${id}: lost cadence receipt`)
    const sum = event.before.accumulator + event.dt,
      step = sum >= 100
    assert.equal(event.after.tick, event.before.tick + Number(step), `${id}: missing world step`)
    assert.equal(
      event.after.accumulator,
      step ? (sum - 100 > 100 ? 0 : sum - 100) : sum,
      `${id}: wrong accumulator`,
    )
    if (!step || heldAt(id, event.order)) continue
    if (rest) {
      rest = false
      continue
    }
    due.push(event)
    rest = leaf(command).speed === 'slow'
  }

  return due
}

function verifyRoute(id, command, due, actual) {
  const from = command.poses[id].state.position,
    to = leaf(command).to
  const noOp = from[0] === to.col && from[1] === to.row
  if (noOp) {
    assert.equal(due.length, 1, `${id}: no-op did not settle at first eligible batch`)
    assert.equal(actual.length, 0, `${id}: no-op displaced the actor`)
  } else {
    assert.deepEqual(
      actual.map((event) => event.tick),
      due.map((event) => event.after.tick),
      `${id}: missed/added eligible movement`,
    )
    assert(actual.length, `${id}: move never committed`)
    assert.deepEqual(actual[0].from, from.slice(0, 2), `${id}: wrong motion origin`)
    assert.deepEqual(actual.at(-1).to, [to.col, to.row], `${id}: wrong exact endpoint`)
  }

  return { from, to }
}

// The arrival pose persists up to the next command that can replace it.
// Draws between steps are evidence too, even if the actor did not move.
function verifyHeldPaints(paints, commit, nextCommit, frame, facing) {
  const { id, poses, commands, worldRenders, heldAt } = paints
  const nextPose =
    nextCommit ??
    commands.find(
      (event) =>
        event.order > commit.order &&
        leaf(event)?.target?.entity === id &&
        ['setEntityFacing', 'setEntityFrame', 'setEntityState', 'moveEntity'].includes(
          leaf(event).kind,
        ),
    )
  const throughOrder = nextPose?.order ?? paints.throughOrder
  for (const clock of worldRenders.filter(
    (event) => event.scene === 's003' && event.order > commit.order && event.order < throughOrder,
  )) {
    const held = heldAt(id, clock.order)
    const painted = poses.find((event) => event.renderId === clock.renderId)
    assert(
      painted?.visible && painted.sceneVisit === clock.sceneVisit,
      `${id}: intermediate actual draw missing`,
    )
    assert.deepEqual(painted.position, commit.to, `${id}: unexplained intermediate displacement`)
    assert.equal(painted.facing, facing, `${id}: unexplained intermediate turn`)
    const expectedFrame = held ? standingFrames[facing] : frame
    if (drawsMovingActor(painted, clock, expectedFrame, id))
      assert.equal(
        painted.frame,
        expectedFrame,
        `${id}: unexplained intermediate pose/stride reset`,
      )
  }
}

function verifyCommits(paints, speedName, actual, due, to) {
  const { id, poses, worldRenders, heldAt } = paints
  for (const [index, commit] of actual.entries()) {
    const draw = worldRenders.find((event) => event.order > commit.order)
    assert(
      draw &&
        commit.order > due[index].order &&
        draw.causalFrame?.frameId === due[index].clock.frameId,
      `${id}: movement missed its first draw`,
    )
    const pose = poses.find((event) => event.order > commit.order)
    assert(
      pose &&
        pose.renderId === draw.renderId &&
        pose.sceneVisit === draw.sceneVisit &&
        pose.visible,
      `${id}: actual movement frame missing`,
    )
    assert.deepEqual(pose.position, commit.to, `${id}: draw bound to wrong movement`)
    const dx = 16 * (to.col - commit.from[0] - (to.row - commit.from[1]))
    const dy = 8 * (to.col - commit.from[0] + (to.row - commit.from[1]))
    const facing = dy < 0 ? (dx < 0 ? 'left' : 'up') : dx < 0 ? 'down' : 'right'
    assert.equal(pose.facing, facing, `${id}: movement facing differs from target direction`)
    const targetStep = index === actual.length - 1
    const frame = standingFrames[facing] + (targetStep ? 0 : [1, 0, 2, 0][index % 4])
    const expectedFrame = heldAt(id, pose.order) ? standingFrames[facing] : frame
    const drawsSprite = drawsMovingActor(pose, draw, expectedFrame, id)
    if (drawsSprite)
      assert.equal(pose.frame, expectedFrame, `${id}: discontinuous actual walking frame`)
    if (index)
      assert.deepEqual(commit.from, actual[index - 1].to, `${id}: position continuity lost`)
    const speed = { slow: 0.25, normal: 0.375 }[speedName]
    assert(speed, `${id}: unclassified movement speed`)
    // Independent projected-distance oracle: exact authored target, bounded uniform ground speed.
    const distance = Math.hypot(dx, dy),
      maxStep = Math.hypot(16, 8) * speed
    const expected =
      distance <= maxStep
        ? [to.col, to.row]
        : [
            commit.from[0] + ((to.col - commit.from[0]) * maxStep) / distance,
            commit.from[1] + ((to.row - commit.from[1]) * maxStep) / distance,
          ]
    assert.deepEqual(commit.to, expected, `${id}: movement deviated from bounded target route`)
    verifyHeldPaints(paints, commit, actual[index + 1], frame, facing)
  }
}

/** Compare owed world steps, including each slow rest and explicit take, not polling intervals. */
export function verifyHallMotionCadence(trace, moves, renders, { actors: active, routes }) {
  const events = trace.causes.filter((event) => event.scene === 's003')
  const commands = events.filter((event) => event.phase === 'command')
  const automatic = commands.filter(
    (event) =>
      event.occurrence?.timing === 'auto' && active.includes(event.occurrence.self?.entity),
  )
  // Frame IDs identify actual clock receipts. Keep the first match as in the
  // linear lookup, including a missing predecessor for the first frame.
  const precedingClocks = new Map()
  let previous
  for (const event of events) {
    if (event.phase !== 'clock') continue
    const { frameId } = event.clock
    if (!precedingClocks.has(frameId)) precedingClocks.set(frameId, previous)
    previous = event.clock
  }
  const cadence = events.filter((event) => event.phase === 'cadence')
  const heldAt = (id, order) => {
    let held = false
    for (const event of commands) {
      if (event.order >= order) break
      const command = leaf(event)
      if (command?.target?.entity === id && ['takeEntity', 'releaseEntity'].includes(command.kind))
        held = command.kind === 'takeEntity'
    }
    return held
  }
  const result = []
  const covered = new Set()
  for (const command of automatic.filter((event) => leaf(event)?.kind === 'moveEntity')) {
    const id = leaf(command).target.entity
    const next = automatic.find(
      (event) => event.runId === command.runId && event.order > command.order,
    )
    assert(next, `${id}: motion continuation missing`)
    const paints = {
      id,
      commands,
      poses: renders(trace, id, 's003'),
      worldRenders: trace.worldRenders,
      heldAt,
      throughOrder: trace.renderScope?.throughOrder ?? Infinity,
    }
    const due = dueTicks(paints, command, next, cadence, precedingClocks)
    const actual = moves(trace, id, 's003').filter(
      (event) => event.order > command.order && event.order < next.order,
    )
    const { from, to } = verifyRoute(id, command, due, actual)
    verifyCommits(paints, leaf(command).speed, actual, due, to)
    for (const commit of actual) covered.add(commit.order)
    result.push({
      actor: id,
      command: command.order,
      continuation: next.order,
      from: from.slice(0, 2),
      to: [to.col, to.row],
      speed: leaf(command).speed,
      steps: actual.length,
      eligibleTicks: due.map((event) => event.after.tick),
    })
  }
  assert.equal(result.length, routes, 'automatic route missing/added')
  assert.equal(
    covered.size,
    active.reduce((sum, id) => sum + moves(trace, id, 's003').length, 0),
    'unclassified reception NPC motion',
  )
  return result
}
