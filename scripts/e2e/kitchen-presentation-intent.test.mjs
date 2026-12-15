import assert from 'node:assert/strict'
import test from 'node:test'
import { hallPoseFixture } from './hall-pose-test-fixture.mjs'
import { verifyKitchenPresentation } from './kitchen-presentation-intent.mjs'

function pose(draw, position, facing, frame, worldRect) {
  return {
    ...draw,
    position,
    facing,
    frame,
    visible: true,
    frameSource: 'drawn',
    drawStatus: 'drawn',
    geometry: { worldRect },
  }
}

test('003 restored fixed frame survives script authority and is bound to its load', async (t) => {
  const { motion, presentation, selectedFrame } = await hallPoseFixture(t, 'e62')
  const command = (order, kind) => ({
    order,
    phase: 'command',
    scene: 's003',
    occurrence: {
      command: { kind: 'leaf', command: { kind, target: { scene: 's003', entity: 'e62' } } },
    },
  })
  const trace = {
    events: ['e56', 'e62', 'e19'].map((id, index) => ({
      kind: 'actor',
      id,
      scene: id === 'e19' ? 's001' : 's003',
      sceneVisit: 1,
      order: id === 'e19' ? 35 : 2 + index,
      state: {
        ...(id === 'e62' && { frame: 1 }),
        frameDebug: {
          override: id === 'e62' ? 1 : null,
          gait: null,
          explicit: null,
          action: null,
          authority: 'world',
        },
      },
    })),
    initialCauses: [
      {
        order: 0,
        phase: 'runtime-loaded',
        scene: 's003',
        snapshotId: 2,
        loadId: 1,
        saved: { entities: { e62: { fixedFrame: 1 } } },
      },
      {
        order: 1,
        phase: 'runtime-projection-pose',
        scene: 's003',
        sceneVisit: 1,
        snapshotId: 2,
        entity: 'e62',
        fixedFrame: 1,
      },
    ],
    restoreCommits: [
      {
        loadId: 1,
        inputPayload: { sceneRuntime: { s003: { entities: { e62: { fixedFrame: 1 } } } } },
      },
    ],
    causes: [command(15, 'takeEntity'), command(25, 'releaseEntity')],
    renderScope: { afterOrder: 0, throughOrder: 40 },
    worldRenders: [],
  }
  const baseline = { e19: [89, 45, 0], e56: [137, 66, 0], e62: [137, 73, 0] }
  const poses = { e19: [], e56: [], e62: [] }
  presentation.setEntityFrame('e62', 1)
  for (let index = 1; index <= 3; index++) {
    if (index === 2) motion.coordinator.setAuthority('e62', { kind: 'script' })
    if (index === 3) motion.coordinator.releaseAuthority('e62')
    const drawn = selectedFrame()
    assert.equal(drawn, 1, 'fixed frame remains the actual renderer selection')
    const draw = { order: index * 10, renderId: index, sceneVisit: 1, scene: 's003' }
    trace.worldRenders.push(draw)
    poses.e56.push(pose(draw, [137, 66], 'down', 0, [1126, 1591, 20, 40]))
    poses.e62.push(pose(draw, [137, 73], 'down', drawn, [1014, 1647, 20, 40]))
  }
  const kitchen = { order: 40, renderId: 4, sceneVisit: 1, scene: 's001' }
  trace.worldRenders.push(kitchen)
  poses.e19.push(pose(kitchen, [89, 45], 'up', 6, [694, 1039, 20, 40]))
  const verify = () =>
    verifyKitchenPresentation(
      trace,
      (_trace, id) => poses[id],
      () => [],
      (_trace, id) => [{ state: { position: baseline[id] } }],
      [],
    )
  assert.equal(verify().length, 3)
  const projection = trace.initialCauses[1]
  projection.fixedFrame = 0
  assert.throws(verify, /projection changed saved frame/)
  projection.fixedFrame = 1
  poses.e62[1].frame = 0
  assert.throws(verify, /e62: unexplained actual pose at render 2/u)
})
