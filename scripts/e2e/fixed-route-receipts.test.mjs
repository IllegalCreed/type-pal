import assert from 'node:assert/strict'
import test from 'node:test'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { verifyCalibrationInputs } from './fixed-route-receipts.mjs'

// Game, after e411 pushes the party west. The second down can be dispatched
// before the first up is acknowledged. Native edge order decides who moved.
const detour = {
  id: 'walk',
  scene: 's022',
  start: [94, 67],
  holds: [
    ['ArrowUp', 1],
    ['ArrowRight', 1],
  ],
  completion: { scene: 's022', position: [95, 66], mode: 'ready' },
}

function walkReceipt() {
  const inputPlan = fixedRoutePlan('game', detour)
  const { id, steps, completion } = inputPlan
  const orders = [34243, 34328]
  const metadata = { phase: id, scene: detour.scene, context: 'calibration' }
  const leg = {
    ...metadata,
    startOrder: 31716,
    endOrder: 34328,
    inputPlan,
    moveSources: ['commit:tickSceneInput'],
    replay: { id, completion, steps: steps.map((step, i) => ({ ...step, order: orders[i] })) },
  }
  // Dispatch and receipt wall times relative to the same second.
  const edges = [
    ['ArrowUp', 'down', 694, 697, 696, 45764, 34164],
    ['ArrowUp', 'up', 710, 713, 712, 45780, 34251],
    ['ArrowRight', 'down', 712, 713, 713, 45781, 34252],
    ['ArrowRight', 'up', 808, 810, 809, 45877, 34334],
  ]
  const actions = edges.map(([key, kind, atMs, completedAtMs]) => ({
    ...metadata,
    key,
    kind,
    atMs,
    scope: 'story',
    routeId: id,
    execution: { status: 'completed', retry: false, completedAtMs },
  }))
  const inputs = edges.map(([key, kind, , , wallAtMs, atMs, order]) => ({
    key,
    type: `key${kind}`,
    wallAtMs,
    atMs,
    order,
    repeat: false,
    trusted: true,
  }))
  const report = { engine: 'game', actions, route: { legs: [leg], inputs: actions } }
  return { inputs, verify: () => verifyCalibrationInputs(report, detour, inputs) }
}

test('the first step cannot precede its keydown even with the right key sequence', () => {
  const { inputs, verify } = walkReceipt()
  verify()
  inputs[0].order = 34244
  assert.throws(verify, /movement outside native ArrowUp hold/)
})

test('a trusted route keyup must arrive within its own dispatch window', () => {
  const { inputs, verify } = walkReceipt()
  verify()
  inputs[3].wallAtMs = 812
  assert.throws(verify, /native ArrowRight keyup outside dispatch/)
})
