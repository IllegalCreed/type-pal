import assert from 'node:assert/strict'

/** Verify both real paints that bracket the first nudge after a touch landing. */
export function verifyLandingNudgePaints(trace, events, command) {
  const visit = (event) => event.scene === command.scene && event.sceneVisit === command.sceneVisit
  const nativeTick = (event) => visit(event) && event.tick === command.tick
  const start = events.find(
    (event) => event.phase === 'run-started' && event.runId === command.runId,
  )
  const landing = trace.events.findLast(
    (event) =>
      event.id === 'party' &&
      event.source === 'commit:player.input' &&
      nativeTick(event) &&
      event.order < start?.order,
  )
  assert(
    landing && start.clock?.frameId === command.clock?.frameId,
    'nudge paint gate lacks its actual landing input',
  )
  const origin = command.poses?.party?.state?.position
  assert.deepEqual(landing.state.position, origin, 'landing nudge started at the wrong footpoint')
  const completed = events.filter(
    (event) =>
      event.phase === 'leaf-completed' &&
      event.runId === command.runId &&
      event.occurrence?.id === command.occurrence.id &&
      visit(event) &&
      event.order > command.order,
  )
  assert.equal(completed.length, 1, 'landing nudge lacks its actual completion')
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
  assert.equal(draws.length, 2, 'landing nudge lost or repeated a paint gate')
  const [before, after] = draws
  assert(
    before.order < commit.order && commit.order < after.order,
    'landing nudge paints are out of order',
  )
  assert.equal(before.causalFrame?.frameId, command.clock.frameId)
  assert.equal(after.causalFrame?.frameId, command.clock.frameId + 1)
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
        event.order > draw.order &&
        event.order < (draw === before ? commit.order : completed[0].order) &&
        event.clock?.frameId === draw.causalFrame.frameId,
    )
    assert.deepEqual(
      observed?.poses?.party?.state?.position,
      position,
      'landing nudge paint missed its native footpoint',
    )
  }
  return draws.map((draw) => draw.order)
}
