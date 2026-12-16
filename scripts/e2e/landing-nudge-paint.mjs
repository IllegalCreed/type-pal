import assert from 'node:assert/strict'
import { canonicalScenes } from './entity-action-contract.mjs'
import { verifyNativeTouchCadence } from './native-touch-cadence.mjs'
import { verifyCommandOrigin } from './script-command-origin.mjs'
import { expectedScriptCommands } from './script-execution-contract.mjs'
import { projectAuthoredFrame, spriteDefinition } from './story-pose-contract.mjs'

// A trigger claim has no command occurrence yet. Bind it to the runner and
// actor first, then match the leaf completion to the full command receipt.
function verifyTouchStart(start, command) {
  assert(
    start?.phase === 'run-started' &&
      start.author?.kind === 'entity-behavior' &&
      start.author.channel === 'trigger' &&
      start.author.scene === start.scene &&
      start.timing === 'interactive' &&
      start.order < command.order,
    'missing native touch trigger',
  )
  assert.deepEqual(
    start.self,
    { scene: start.scene, entity: start.author.entity },
    'touch run changed entity',
  )
  assert.deepEqual(command.occurrence.self, start.self, 'touch command changed entity')
  assert.equal(command.occurrence.timing, start.timing)
  for (const field of ['runId', 'runnerId', 'activityId', 'scene', 'sceneVisit']) {
    assert.equal(command[field], start[field], `touch command changed ${field}`)
  }
}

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

// The first displacement may be preceded by a turn. Check the whole
// authored prefix even on frames when no ambient timer happens to expire.
export function verifyStairEntry(claim, events, actorEvents) {
  const { scene, entity, behavior } = claim.author
  const actor = canonicalScenes[scene]?.entities.find((row) => row.id === entity)
  const flow = actor?.behaviors.trigger?.[behavior]?.flow
  assert(flow && claim.stage === flow.initial, 'stair entry lacks the original trigger stage')
  const expected = expectedScriptCommands({ flow, name: entity })
  const index = expected.findIndex(({ command }) => command.command?.kind === 'nudgeParty')
  assert(index >= 0, 'stair trigger lacks an authored displacement')
  const run = events.filter((row) => row.runId === claim.runId && row.order > claim.order)
  const prefix = run.filter((row) => row.phase === 'command').slice(0, index + 1)
  assert.equal(prefix.length, index + 1, 'missing command before first stair displacement')
  verifyTouchStart(claim, prefix[0])
  for (const [i, row] of prefix.entries()) {
    const { occurrence } = row
    assert(
      row.activityId === claim.activityId &&
        row.runnerId === claim.runnerId &&
        row.scene === scene &&
        row.sceneVisit === claim.sceneVisit &&
        row.clock?.frameId === claim.clock.frameId &&
        occurrence.timing === 'interactive' &&
        row.order > (prefix[i - 1] ?? claim).order,
      'stair entry changed owner, frame or order',
    )
    assert.deepEqual(occurrence.self, { scene, entity })
    assert.deepEqual(
      { path: occurrence.path, command: occurrence.command },
      expected[i],
      'stair entry differs from the authored command order',
    )
    if (i === index || occurrence.command.kind === 'repeat') continue
    const action = occurrence.command.command
    assert(action?.kind === 'setPartyFacing' && !action.member, 'unverified stair preparation')
    const completions = run.filter(
      (event) => event.phase === 'leaf-completed' && event.occurrence?.id === occurrence.id,
    )
    assert.equal(completions.length, 1, 'stair turn lacks unique completion')
    const [done] = completions
    verifyCommandOrigin(row, done)
    assert.equal(done.source, 'script-runner-core', 'stair turn completion source')
    assert(
      done.order > row.order &&
        done.order < prefix[i + 1].order &&
        done.clock.frameId === claim.clock.frameId,
      'stair turn did not complete before the next command',
    )
    // The compact collector records the commit once in the actor stream.
    const changes = actorEvents.filter(
      (event) =>
        event.scene === scene &&
        event.sceneVisit === claim.sceneVisit &&
        event.id === 'party' &&
        event.kind === 'actor' &&
        event.order > row.order &&
        event.order < prefix[index].order,
    )
    const written = changes.findLast(
      (event) => event.order < done.order && event.source === 'commit:refreshRuntimeProjection',
    )
    assert(written?.before, 'stair turn lacks a native pose commit')
    for (const change of changes) {
      assert.deepEqual(change.before.position, written.before.position)
      assert.deepEqual(change.state.position, written.before.position, 'stair turn moved the party')
      if (change.order >= written.order)
        assert.equal(change.state.facing, action.facing, 'stair turn lost its actual facing')
    }
    for (const event of [done, prefix[index]]) {
      if (!event.poses) continue
      assert.equal(event.poses.party?.state.facing, action.facing)
      assert.deepEqual(event.poses.party.state.position, written.state.position)
    }
  }
  return prefix[index]
}

/** Attribute an elapsed automatic wait to a foreground staircase contact on its native beat. */
export function verifySettledTouchNudge({ gate, ready, events, worldRenders, actorEvents }) {
  const sameVisit = (row) => row.scene === gate.scene && row.sceneVisit === gate.sceneVisit
  const inHold = (row) => row.order >= gate.order && row.order <= ready.order
  const owner = gate.occurrence.self.entity
  // A foreground trigger can hold several different automatic runners at once.
  // Their activation epochs are independent of the optional authority epochs.
  const ownerActivation = (row) =>
    row.lifecycle?.activations.find((entry) => entry.activityId === gate.activityId)
  const active = ownerActivation(gate)
  assert(active?.entity === owner && !active.aborted, 'touch wake lacks its live automatic owner')
  const authorityEpoch = ({ epochs }) => (Object.hasOwn(epochs, owner) ? epochs[owner] : undefined)
  const window = events.filter(inHold)
  for (const row of window) {
    const activation = ownerActivation(row)
    assert(
      sameVisit(row) &&
        row.lifecycle?.sceneSession === active.sceneSession &&
        !Object.hasOwn(row.lifecycle.authority, owner) &&
        authorityEpoch(row.lifecycle) === authorityEpoch(gate.lifecycle) &&
        activation?.entity === owner &&
        activation.sceneSession === active.sceneSession &&
        activation.epoch === active.epoch &&
        activation.aborted === false,
      'touch wake changed automatic owner, authority or scene visit',
    )
  }
  const claims = window.filter(
    (row) =>
      row.phase === 'run-started' &&
      row.author?.kind === 'entity-behavior' &&
      row.author.channel === 'trigger' &&
      row.parentRunId === null,
  )
  assert.equal(claims.length, 1, 'touch wake lacks a unique foreground claim')
  const [claim] = claims
  const { entity, behavior, scene } = claim.author
  const zone = canonicalScenes[scene]?.entities.find((row) => row.id === entity)
  const activation = zone?.pages.find(
    (page) => page.trigger === behavior && page.triggerActivation?.on === 'touch',
  )?.triggerActivation
  assert(
    zone?.zone &&
      activation &&
      scene === gate.scene &&
      entity !== owner &&
      claim.author.sceneSession === active.sceneSession,
    'touch wake was not reserved by a static scene trigger',
  )
  const nudge = verifyStairEntry(claim, window, actorEvents)
  assert(
    claim.order > gate.order &&
      nudge.order < ready.order &&
      claim.clock?.frameId === ready.clock.frameId &&
      nudge.tick === claim.tick,
    'touch wake did not follow its first actual staircase effect',
  )
  const landing = actorEvents.findLast(
    (row) =>
      row.kind === 'actor' &&
      row.id === 'party' &&
      row.source === 'commit:player.input' &&
      sameVisit(row) &&
      row.order < gate.order &&
      row.before?.position,
  )
  const distance = ([col, row]) =>
    Math.max(Math.abs(col - zone.pos.col), Math.abs(row - zone.pos.row))
  assert(
    landing?.state.walking &&
      landing.state.visible &&
      distance(landing.before.position) > activation.range &&
      distance(landing.state.position) <= activation.range &&
      landing.tick <= gate.tick &&
      gate.tick < claim.tick,
    'touch wake lacks the walked entry into its actual zone',
  )
  const sourceDraws = worldRenders.filter(
    (row) => row.order > landing.order && row.order < claim.order,
  )
  verifyNativeTouchCadence({
    landing,
    delay: 2,
    dispatch: claim,
    effects: [nudge],
    sourceDraws,
    label: 'staircase wake',
  })
  const firstFrame = gate.clock.frameId
  const lastFrame = ready.clock.frameId
  const held = sourceDraws.filter((row) => row.order > gate.order)
  const cadence = window.filter((row) => row.phase === 'cadence')
  assert.equal(held.length, lastFrame - firstFrame, 'touch wake lost a held world paint')
  assert.equal(cadence.length, held.length, 'touch wake lost its actual world cadence')
  const partyPaints = actorEvents.filter(
    (row) => row.kind === 'actor-render' && row.id === 'party' && sameVisit(row),
  )
  const contact = (draw) => {
    const rows = partyPaints.filter(
      (row) => row.renderId <= draw.renderId && draw.renderId <= row.throughRenderId,
    )
    assert.equal(rows.length, 1, 'touch wake is missing its actual party paint')
    const pose = rows[0].state
    assert(
      pose.drawStatus === 'drawn' &&
        pose.frameSource === 'drawn' &&
        pose.visible &&
        Number.isSafeInteger(pose.frameResourceId),
      'touch wake did not draw the landed party',
    )
    assert.deepEqual([pose.position, pose.facing], [landing.state.position, landing.state.facing])
    return [pose.assetId, pose.frame, pose.frameResourceId]
  }
  const firstPaint = contact(sourceDraws[0])
  let tick = gate.tick
  for (const [index, draw] of held.entries()) {
    assert.equal(draw.causalFrame?.frameId, firstFrame + index, 'touch wake skipped a paint frame')
    assert.equal(draw.tick, tick, 'touch wake paint missed its native world beat')
    assert.deepEqual(contact(draw), firstPaint, 'touch wake changed the reserved party pose')
    const next = cadence[index]
    assert.equal(next.clock?.frameId, draw.causalFrame.frameId + 1)
    assert.equal(next.frozen, false, 'touch wake waited through a frozen frame')
    assert.equal(next.before?.tick, tick, 'touch wake lost native cadence continuity')
    assert([tick, tick + 1].includes(next.after?.tick), 'touch wake skipped a native world beat')
    tick = next.after.tick
    if (index < held.length - 1) assert(tick < claim.tick, 'touch wake missed its reserved beat')
  }
  assert.equal(tick, claim.tick, 'touch wake did not resume on the reserved beat')
  const paints = verifyLandingNudgePaints({ events: actorEvents, worldRenders }, events, nudge)
  return { landing, claim, nudge, held: held.map(({ order }) => order), paints }
}
