import assert from 'node:assert/strict'
import test from 'node:test'
import { canonicalScenes } from './entity-action-contract.mjs'
import { verifyStairEntry } from './landing-nudge-paint.mjs'

// All four stair repeats contain only native leaves. Keep the producer's
// observed shape independent of the verifier's author-flow expansion.
function entry(scene, entity, sign, order) {
  const actor = canonicalScenes[scene].entities.find((row) => row.id === entity)
  const flow = actor.behaviors.trigger.default.flow
  const facing = sign < 0 ? 'left' : 'right'
  const state = { position: [actor.pos.col, actor.pos.row, 0], facing }
  const owner = {
    engine: 'reforge',
    scene,
    sceneVisit: 1,
    clock: { frameId: 6267 },
    runId: 89,
    runnerId: 91,
    activityId: 90,
  }
  const claim = {
    ...owner,
    order: 1,
    phase: 'run-started',
    stage: flow.initial,
    self: { scene, entity },
    timing: 'interactive',
    author: { kind: 'entity-behavior', scene, entity, channel: 'trigger', behavior: 'default' },
  }
  const events = []
  const leaf = (command) => ({ kind: 'leaf', command: structuredClone(command) })
  const commits = []
  let body = flow.stages.find((row) => row.id === flow.initial).body
  let path = [flow.initial],
    index = 0,
    seq = claim.order
  for (const kind of order) {
    const action = body[index]
    assert.equal(action.kind, kind)
    const at = [...path, index++]
    const occurrence = {
      id: ++seq,
      timing: 'interactive',
      self: { scene, entity },
      path: at,
      command:
        kind === 'repeat'
          ? { kind, count: action.count, body: action.body.map(leaf) }
          : leaf(action),
    }
    events.push({ ...owner, order: seq, phase: 'command', occurrence })
    if (kind === 'repeat') {
      body = action.body
      path = [...at, 'body']
      index = 0
    }
    if (kind === 'setPartyFacing') {
      commits.push({
        scene,
        sceneVisit: 1,
        order: ++seq,
        kind: 'actor',
        id: 'party',
        source: 'commit:refreshRuntimeProjection',
        before: { ...state, facing: 'up' },
        state,
      })
      events.push({
        ...owner,
        order: ++seq,
        phase: 'leaf-completed',
        source: 'script-runner-core',
        occurrence: structuredClone(occurrence),
      })
    }
  }
  return { claim, events, commits }
}

const upstairs = () => entry('s003', 'e46', -1, ['repeat', 'setPartyFacing', 'nudgeParty'])

test('each inn staircase turns before, within or as part of its first displacement', () => {
  for (const [sign, { claim, events, commits }] of [
    [-1, upstairs()],
    [1, entry('s003', 'e47', 1, ['repeat', 'nudgeParty'])],
    [1, entry('s001', 'e1', 1, ['setPartyFacing', 'repeat', 'nudgeParty'])],
    [-1, entry('s001', 'e2', -1, ['repeat', 'nudgeParty'])],
  ]) {
    const first = verifyStairEntry(claim, events, commits)
    const { dx, dy } = first.occurrence.command.command
    assert.deepEqual([dx, dy], [10 * sign, 10 * sign])
    for (const omitted of events)
      assert.throws(
        () =>
          verifyStairEntry(
            claim,
            events.filter((e) => e !== omitted),
            commits,
          ),
        omitted.phase === 'leaf-completed'
          ? /stair turn lacks unique completion/
          : /missing command before first stair displacement/,
      )
    const late = structuredClone(events)
    late.at(-1).clock = { frameId: 6268 }
    assert.throws(
      () => verifyStairEntry(claim, late, commits),
      /stair entry changed owner, frame or order/,
    )
    if (commits.length) {
      assert.throws(
        () => verifyStairEntry(claim, events, []),
        /stair turn lacks a native pose commit/,
      )
      commits[0].state.facing = 'down'
      assert.throws(
        () => verifyStairEntry(claim, events, commits),
        /stair turn lost its actual facing/,
      )
    }
  }
})

test('an upstairs route cannot be claimed by the downstairs trigger', () => {
  const { claim, events, commits } = upstairs()
  claim.self.entity = 'e47'
  assert.throws(() => verifyStairEntry(claim, events, commits), /touch run changed entity/)
})

test('the stair turn must complete on the script runner', () => {
  const { claim, events, commits } = upstairs()
  events.find((row) => row.phase === 'leaf-completed').source = 'draw'
  assert.throws(() => verifyStairEntry(claim, events, commits), /stair turn completion source/)
})
