import assert from 'node:assert/strict'
import test from 'node:test'
import { canonicalScenes } from './entity-action-contract.mjs'
import { verifyStairEntry } from './landing-nudge-paint.mjs'
import { executable } from './script-execution-contract.mjs'

// Independently enumerate the actual entry variants. A turn can be inside
// the first repeat, before it, or part of the first displacement.
test('every inn stair entry reaches the authored first movement in its dispatch frame', () => {
  for (const [scene, entity, sign, order] of [
    ['s003', 'e46', -1, ['repeat', 'setPartyFacing', 'nudgeParty']],
    ['s003', 'e47', 1, ['repeat', 'nudgeParty']],
    ['s001', 'e1', 1, ['setPartyFacing', 'repeat', 'nudgeParty']],
    ['s001', 'e2', -1, ['repeat', 'nudgeParty']],
  ]) {
    const actor = canonicalScenes[scene].entities.find((row) => row.id === entity)
    const flow = actor.behaviors.trigger.default.flow
    const facing = sign < 0 ? 'left' : 'right'
    const state = { position: [actor.pos.col, actor.pos.row, 0], facing }
    const owner = {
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
      author: { scene, entity, channel: 'trigger', behavior: 'default' },
    }
    const events = []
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
        command: executable(action),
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
          before: state,
          state,
        })
        events.push({ ...owner, order: ++seq, phase: 'leaf-completed', occurrence })
      }
    }
    const first = verifyStairEntry(claim, events, commits)
    const { dx, dy } = first.occurrence.command.command
    assert.deepEqual([dx, dy], [10 * sign, 10 * sign])
    for (const omitted of events)
      assert.throws(() =>
        verifyStairEntry(
          claim,
          events.filter((e) => e !== omitted),
          commits,
        ),
      )
    const late = structuredClone(events)
    late.at(-1).clock = { frameId: 6268 }
    assert.throws(() => verifyStairEntry(claim, late, commits))
    if (commits.length) {
      assert.throws(() => verifyStairEntry(claim, events, []))
      commits[0].state = { ...state, facing: 'down' }
      assert.throws(() => verifyStairEntry(claim, events, commits))
    }
  }
})
