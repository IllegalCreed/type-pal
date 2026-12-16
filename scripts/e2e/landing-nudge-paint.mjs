import assert from 'node:assert/strict'
import { verifyCommandOrigin } from './script-command-origin.mjs'
import { projectAuthoredFrame, spriteDefinition } from './story-pose-contract.mjs'
import { verifyTouchStart } from './touch-trigger.mjs'

/** Bind a visible touch landing to its next native load or party-facing commit. */
export function verifyTouchLandingPaint(trace, command, draw, frameCounts) {
  const sameVisit = (row) => row.scene === command.scene && row.sceneVisit === command.sceneVisit
  const sameFrame = (row) => sameVisit(row) && row.clock?.frameId === command.clock?.frameId
  const { runId, occurrence } = command
  assert(command.phase === 'command' && command.engine === 'reforge')
  const action = occurrence.command.command
  const loading = action.kind === 'loadScene'
  if (loading) assert.equal(action.transition?.kind, 'source')
  else assert(action.kind === 'setPartyFacing' && !action.member)
  assert.equal(occurrence.timing, 'interactive')
  const start = trace.causes.find((row) => row.phase === 'run-started' && row.runId === runId)
  verifyTouchStart(start, command)
  assert(sameFrame(start))
  const landing = trace.events.findLast(
    (row) =>
      row.id === 'party' &&
      row.source === 'commit:player.input' &&
      sameVisit(row) &&
      row.tick === command.tick &&
      row.order < start.order,
  )
  const pose = command.poses?.party?.state
  assert(landing && pose?.walking && Number.isInteger(pose.stepFrame))
  assert.deepEqual(landing.state.position, pose.position)
  assert.notDeepEqual(landing.before.position, pose.position)
  assert.equal(landing.state.facing, pose.facing)
  const gait = trace.events.find((row) => row.order === command.poses.party.commitOrder)
  assert(gait?.id === 'party' && sameVisit(gait) && gait.tick === command.tick)
  assert(landing.order <= gait.order && gait.order < start.order)
  assert.deepEqual(gait.state, pose)
  const after = trace.causes.filter(
    (row) =>
      row.phase === (loading ? 'work-io-start' : 'leaf-completed') &&
      row.runId === runId &&
      row.occurrence?.id === occurrence.id,
  )
  const [settled] = after
  assert(after.length === 1 && sameFrame(settled))
  verifyCommandOrigin(command, settled)
  assert(command.order < draw.order && draw.order < settled.order)
  if (loading) {
    assert.equal(settled.aborted, false)
    assert.deepEqual(settled.poses.party, command.poses.party)
  } else {
    assert.equal(settled.source, 'script-runner-core', 'touch turn completion source')
    const turn = trace.events.find((row) => row.order === settled.poses?.party?.commitOrder)
    assert(turn?.id === 'party' && turn.source === 'commit:refreshRuntimeProjection')
    assert(
      sameVisit(turn) &&
        turn.tick === draw.tick &&
        draw.order < turn.order &&
        turn.order < settled.order,
    )
    assert.deepEqual(turn.before, pose)
    assert.deepEqual(turn.state, { ...pose, facing: action.facing, walking: false })
    assert.deepEqual(settled.poses.party.state, turn.state)
  }
  const paints = trace.worldRenders.filter(
    (row) => landing.order < row.order && row.order < settled.order,
  )
  assert.deepEqual(
    paints.map((row) => row.order),
    [draw.order],
    'touch landing needs one real paint',
  )
  assert(
    sameVisit(draw) &&
      draw.tick === command.tick &&
      draw.causalFrame?.frameId === command.clock.frameId,
  )
  const drawn = trace.events.find(
    (row) =>
      row.kind === 'actor-render' &&
      row.id === 'party' &&
      sameVisit(row) &&
      row.renderId <= draw.renderId &&
      draw.renderId <= row.throughRenderId,
  )?.state
  assert(drawn?.drawStatus === 'drawn' && drawn.frameSource === 'drawn' && drawn.visible)
  assert.deepEqual(
    [drawn.position, drawn.facing, drawn.assetId],
    [pose.position, pose.facing, pose.sprite],
  )
  const sprite = spriteDefinition(pose.sprite)
  assert(
    sprite && drawn.resourceAssetId === sprite.asset && Number.isInteger(drawn.frameResourceId),
  )
  const frame = projectAuthoredFrame(
    sprite.layout,
    pose.facing,
    { gait: pose.stepFrame, fixed: null, explicit: null, action: null },
    frameCounts[sprite.asset],
  )
  assert.equal(drawn.frame, frame, 'touch landing drew the wrong walking foot')
  const submitted = trace.causes.find(
    (row) =>
      row.phase === 'dialogue-presentation' &&
      row.source === 'draw' &&
      sameFrame(row) &&
      row.renderId === draw.renderId &&
      row.order > draw.order &&
      row.order < settled.order,
  )
  assert.deepEqual(submitted?.poses?.party, command.poses.party, 'touch landing was not submitted')
}

/** Bind the first stair displacement to the paints on both sides of its native commit. */
export function verifyLandingNudgePaints(trace, events, command) {
  const visit = (event) => event.scene === command.scene && event.sceneVisit === command.sceneVisit
  const start = events.find(
    (event) => event.phase === 'run-started' && event.runId === command.runId,
  )
  verifyTouchStart(start, command)
  const landing = trace.events.findLast(
    (event) =>
      event.id === 'party' &&
      event.source === 'commit:player.input' &&
      visit(event) &&
      event.order < start.order,
  )
  assert(
    landing && start.clock?.frameId === command.clock?.frameId,
    'nudge paint gate lacks its actual landing input',
  )
  const origin = command.poses?.party?.state?.position
  assert.deepEqual(landing.state.position, origin, 'landing nudge started at the wrong footpoint')
  assert.notDeepEqual(landing.before.position, origin, 'missing walk into the touch zone')
  const lead = command.tick - landing.tick
  assert(lead === 0 || lead === 2, 'touch nudge ran on the wrong world beat')
  const completed = events.filter(
    (event) =>
      event.phase === 'leaf-completed' &&
      event.runId === command.runId &&
      event.occurrence?.id === command.occurrence.id &&
      visit(event) &&
      event.order > command.order,
  )
  assert.equal(completed.length, 1, 'landing nudge lacks its actual completion')
  verifyCommandOrigin(command, completed[0])
  assert.equal(completed[0].source, 'script-runner-core', 'nudge completion source')
  const commits = trace.events.filter(
    (event) =>
      event.id === 'party' &&
      event.source === 'commit:nudgeParty' &&
      visit(event) &&
      event.order > command.order &&
      event.order < completed[0].order,
  )
  assert.equal(commits.length, 1, 'landing nudge lacks its actual position commit')
  const [commit] = commits
  const { dx, dy } = command.occurrence.command.command
  const expected = [origin[0] + dx / 32 + dy / 16, origin[1] - dx / 32 + dy / 16]
  assert.deepEqual(commit.before.position, origin, 'landing nudge moved from another footpoint')
  assert.deepEqual(
    commit.state.position.slice(0, 2),
    expected,
    'landing nudge drew the wrong displacement',
  )
  const draws = trace.worldRenders.filter(
    (event) => visit(event) && event.order > command.order && event.order < completed[0].order,
  )
  // A static zone presents the contact before its trigger runs. Some interactive targets
  // claim the same beat as the step and present the pending contact inside the command.
  const released = lead === 2
  assert.equal(draws.length, released ? 1 : 2, 'landing nudge lost or repeated a paint gate')
  let before = draws[0]
  const after = draws.at(-1)
  if (released) {
    assert.equal(start.tick, command.tick)
    assert(
      !events.some(
        (event) =>
          event.runId === command.runId &&
          event.phase === 'command' &&
          event.order < command.order &&
          event.occurrence?.command?.command?.kind === 'nudgeParty',
      ),
      'touch receipt only applies to the first displacement',
    )
    const source = trace.worldRenders.filter(
      (event) => visit(event) && landing.order < event.order && event.order < start.order,
    )
    assert(
      source.some((event) => event.tick === landing.tick),
      'missing contact on the landing beat',
    )
    before = source.at(-1)
    assert.equal(before?.tick, landing.tick + 1, 'missing the last contact before the trigger')
    assert.equal(before.causalFrame.frameId + 1, command.clock.frameId)
  }
  assert(
    before.order < commit.order && commit.order < after.order,
    'landing nudge paints are out of order',
  )
  assert.equal(before.causalFrame?.frameId, command.clock.frameId - Number(released))
  assert.equal(after.causalFrame?.frameId, command.clock.frameId + Number(!released))
  assert.equal(completed[0].clock?.frameId, after.causalFrame.frameId)
  for (const [draw, position] of [
    [before, origin],
    [after, commit.state.position],
  ]) {
    const observed = events.find(
      (event) =>
        event.phase === 'dialogue-presentation' &&
        event.source === 'draw' &&
        visit(event) &&
        event.renderId === draw.renderId &&
        event.order > draw.order &&
        event.order < (draw === before ? commit.order : completed[0].order) &&
        event.clock?.frameId === draw.causalFrame.frameId,
    )
    assert.deepEqual(
      observed?.poses?.party?.state?.position,
      position,
      'landing nudge paint missed its native footpoint',
    )
    if (released && draw === after)
      assert.equal(
        observed.poses.party.commitOrder,
        commit.order,
        'nudge paint used another commit',
      )
  }
  return draws.map((draw) => draw.order)
}
