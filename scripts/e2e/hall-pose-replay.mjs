import assert from 'node:assert/strict'
import { proveReforgeEventCull } from './reforge-viewport-evidence.mjs'

const leaf = (event) => event.occurrence?.command?.command
const base = { down: 0, left: 3, up: 6, right: 9 }
const facingTo = (from, to) => {
  const dx = 16 * (to[0] - from[0] - (to[1] - from[1]))
  const dy = 8 * (to[0] - from[0] + (to[1] - from[1]))
  return dy < 0 ? (dx < 0 ? 'left' : 'up') : dx < 0 ? 'down' : 'right'
}

// Movement is ordered at its verified commit, commands at their episode-specific settlement.
function orderedChanges(id, commands, routes, commits) {
  const changes = [...commands]
  for (const route of routes.filter((event) => event.actor === id)) {
    const steps = commits.filter(
      (event) => event.order > route.command && event.order < route.continuation,
    )
    for (const [index, commit] of steps.entries()) {
      const facing = facingTo(commit.from, route.to)
      changes.push({
        order: commit.order,
        kind: 'move',
        position: commit.to,
        facing,
        frame: base[facing] + (index === steps.length - 1 ? 0 : [1, 0, 2, 0][index % 4]),
      })
    }
  }
  return changes.sort((a, b) => a.order - b.order)
}

function turnToParty(event, id, fallback) {
  const from = event.poses[id].state.position
  const to = event.poses.party.state.position
  const dx = to[0] - from[0] - (to[1] - from[1])
  const dy = to[0] - from[0] + (to[1] - from[1])
  if (dx === 0 && dy === 0) return fallback
  if (dx > 0) return dy > 0 ? 'right' : 'up'
  return dy > 0 ? 'down' : 'left'
}

function applyChange(id, state, event) {
  const { expected } = state
  if (event.kind === 'move') {
    assert.equal(state.heldFrame, null, `${id}: displacement during explicit take`)
    Object.assign(expected, { position: event.position, facing: event.facing, frame: event.frame })
    state.gait = true
    return
  }
  const command = leaf(event)
  switch (command.kind) {
    case 'setEntityFacing':
    case 'faceEntityToParty': {
      const facing =
        command.kind === 'setEntityFacing'
          ? command.facing
          : turnToParty(event, id, expected.facing)
      expected.frame += base[facing] - base[expected.facing]
      expected.facing = facing
      break
    }
    case 'setEntityFrame':
      expected.frame = base[expected.facing] + command.frame
      state.gait = false
      break
    case 'setEntityState':
      expected.visible = command.state > 0
      break
    case 'takeEntity':
      assert.equal(state.heldFrame, null, `${id}: duplicate take`)
      state.heldFrame = expected.frame
      if (state.gait) expected.frame = base[expected.facing]
      break
    case 'releaseEntity':
      assert.notEqual(state.heldFrame, null, `${id}: release without take`)
      if (state.gait) expected.frame = state.heldFrame
      state.heldFrame = null
      break
    case 'selectEntityPage':
      assert(
        ['e73', 'e74'].includes(id) &&
          command.selection.kind === 'use' &&
          command.selection.value === 'open',
        'unclassified page animation',
      )
      expected.frame = 1 // Both 002 door definitions are checked against this single open frame.
      state.gait = false
      break
  }
}

function verifyPose(id, draw, pose, expected) {
  assert.equal(pose.renderId, draw.renderId, `${id}: missing/duplicate actor draw`)
  assert.equal(pose.sceneVisit, draw.sceneVisit, `${id}: draw from another visit`)
  assert.deepEqual(pose.position, expected.position, `${id}: unexplained drawn displacement`)
  assert.equal(pose.facing, expected.facing, `${id}: unexplained drawn facing`)
  assert.equal(pose.visible, expected.visible, `${id}: unexplained drawn visibility`)
  const cull = expected.visible && proveReforgeEventCull(pose, draw, expected.frame)
  const drawn = expected.visible && !cull
  assert(
    !pose.viewportCull || cull,
    `${id}: invalid event viewport rejection at render ${draw.renderId}, expected frame ${expected.frame}, selected ${pose.viewportCull?.frame}`,
  )
  assert.equal(
    pose.frame,
    drawn ? expected.frame : null,
    `${id}: unexplained actual pose at render ${pose.renderId}`,
  )
  assert.equal(pose.frameSource, drawn ? 'drawn' : 'none', `${id}: missing actual draw source`)
  assert.equal(pose.drawStatus, drawn ? 'drawn' : 'not-drawn', `${id}: actual draw status differs`)
  if (expected.visible) {
    const rect = pose.geometry?.worldRect
    assert(
      Array.isArray(rect) &&
        rect.length === 4 &&
        rect.every(Number.isFinite) &&
        rect[2] > 0 &&
        rect[3] > 0,
      `${id}: actual draw lacks valid sprite bounds`,
    )
    const [col, row] = expected.position
    assert.equal(
      rect[0],
      16 * (col - row) - Math.floor(rect[2] / 2),
      `${id}: sprite x detached from actor`,
    )
    assert.equal(rect[1], 8 * (col + row) + 7 - rect[3], `${id}: sprite y detached from actor`)
  }

  return drawn
}

/** Initial state and the moment a touch turn takes effect belong to each story.
 * This replay owns only the pose between changes and the suspended automatic stride.
 */
export function replayHallActor({
  id,
  initial,
  automaticGait,
  commands,
  routes,
  commits,
  draws,
  poses,
}) {
  const changes = orderedChanges(id, commands, routes, commits)
  const state = { expected: { ...initial }, gait: automaticGait, heldFrame: null }
  const standingOverlays = []
  let cursor = 0
  for (const [index, draw] of draws.entries()) {
    while (cursor < changes.length && changes[cursor].order < draw.order)
      applyChange(id, state, changes[cursor++])
    const { expected, gait, heldFrame } = state
    const pose = poses[index]
    const drawn = verifyPose(id, draw, pose, expected)
    if (drawn && heldFrame !== null && gait && heldFrame !== expected.frame)
      standingOverlays.push({
        id,
        order: pose.order,
        renderId: pose.renderId,
        position: pose.position,
        facing: pose.facing,
        frame: pose.frame,
        suspendedFrame: heldFrame,
      })
  }

  assert.equal(state.heldFrame, null, `${id}: authority never released`)
  return standingOverlays
}
