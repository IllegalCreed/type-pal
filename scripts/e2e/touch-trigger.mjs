import assert from 'node:assert/strict'
import { canonicalScenes } from './entity-action-contract.mjs'
import { verifyCommandOrigin, verifyRunOrigin } from './script-command-origin.mjs'
import { expectedScriptCommands } from './script-execution-contract.mjs'

// A trigger claim has no command occurrence yet. Bind it to the runner and
// actor first, then match the leaf completion to the full command receipt.
export function verifyTouchStart(start, command) {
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
  verifyRunOrigin(start, command)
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
  for (const [i, row] of prefix.entries()) {
    const { occurrence } = row
    verifyTouchStart(claim, row)
    assert(
      row.clock?.frameId === claim.clock.frameId && row.order > (prefix[i - 1] ?? claim).order,
      'stair entry changed frame or order',
    )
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
