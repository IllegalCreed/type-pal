import assert from 'node:assert/strict'
import test from 'node:test'
import { movementFrameEvidence } from './npc-transition-contract.mjs'

// Keep the move and scene change from Game 006. A scene can be visited
// without ever drawing, so visits 11 and 13 have consecutive render IDs.
function crossing() {
  const from = { scene: 's005', sceneVisit: 11 }
  const to = { scene: 's014', sceneVisit: 13 }
  return {
    errors: [],
    overflow: false,
    worldRenders: [
      { ...from, order: 53226, renderId: 1079 },
      { ...to, order: 53449, renderId: 1080, previousRenderId: 1079 },
    ],
    events: [
      {
        ...from,
        kind: 'actor',
        id: 'e117',
        source: 'commit:applyRawOpcode',
        order: 53246,
        before: { position: [1400, 1284] },
        state: { position: [1404, 1282], visible: true },
      },
      {
        ...to,
        kind: 'scene-lifecycle',
        phase: 'materialized',
        source: 'commit:scene-materialized',
        order: 53435,
      },
      {
        ...to,
        kind: 'scene-lifecycle',
        phase: 'ready',
        source: 'commit:scene-ready',
        order: 53437,
      },
    ],
  }
}

function changeDestination({ worldRenders, events }, destination) {
  for (const row of [worldRenders[1], ...events.slice(1)]) Object.assign(row, destination)
}

function frame(trace) {
  const rows = movementFrameEvidence(trace, 'e117', 's005')
  assert.equal(rows.length, 1)
  return rows[0]
}

test('a successful change before the next world draw keeps the committed move without claiming a frame', () => {
  assert.deepEqual(frame(crossing()), {
    order: 53246,
    position: [124, 36.25],
    renderOrder: null,
    frame: null,
    draw: null,
    opportunity: {
      kind: 'scene-exit-before-draw',
      commit: 53246,
      before: 53226,
      after: 53449,
      from: { scene: 's005', visit: 11 },
      to: { scene: 's014', visit: 13 },
      materialized: 53435,
      ready: 53437,
    },
  })
})

test('an incomplete or contradictory crossing cannot excuse an absent movement frame', async (t) => {
  for (const [label, corrupt] of [
    ['same scene', (trace) => changeDestination(trace, { scene: 's005' })],
    ['same visit', (trace) => changeDestination(trace, { sceneVisit: 11 })],
    ['previous visit', (trace) => changeDestination(trace, { sceneVisit: 10 })],
    ['visit missing', (trace) => changeDestination(trace, { sceneVisit: null })],
    ['destination missing', (trace) => changeDestination(trace, { scene: null })],
    [
      'null render counted as zero',
      ({ worldRenders }) => {
        worldRenders[0].renderId = null
        worldRenders[1].previousRenderId = null
        worldRenders[1].renderId = 1
      },
    ],
    [
      'previous render detached',
      ({ worldRenders }) => {
        worldRenders[1].previousRenderId--
      },
    ],
    [
      'skipped render',
      ({ worldRenders }) => {
        worldRenders[1].renderId++
      },
    ],
    ['missing readiness', ({ events }) => events.pop()],
    [
      'ready belongs to another visit',
      ({ events }) => {
        events[2].sceneVisit++
      },
    ],
    [
      'ready before materialization',
      ({ events }) => {
        events[2].order = 53434
      },
    ],
    [
      'failed projection',
      ({ events }) =>
        events.splice(2, 0, {
          ...events[1],
          order: 53436,
          phase: 'failed',
          source: 'failed:scene-projection',
        }),
    ],
    [
      'overflow',
      (trace) => {
        trace.overflow = true
      },
    ],
  ])
    await t.test(label, () => {
      const trace = crossing()
      corrupt(trace)
      assert.equal(frame(trace).opportunity, null)
    })
})
