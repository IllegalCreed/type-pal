import assert from 'node:assert/strict'
import test from 'node:test'
import dump from '../../data/extracted/data/event-objects.json' with { type: 'json' }
import author from '../../projects/pal/content/scenes/s003.json' with { type: 'json' }
import { verifyAutomaticSourceDraws } from './automatic-language-receipts.mjs'
import { hallPoseFixture } from './hall-pose-test-fixture.mjs'
import {
  verifyInnGamePresentation,
  verifyInnPresentation,
  verifyInnReadyContinuations,
} from './inn-presentation-intent.mjs'

const ids = ['e54', 'e55', 'e56', 'e59', 'e60', 'e61', 'e73', 'e74']
const command = (order, value, entity = 'e56') => ({
  order,
  scene: 's003',
  phase: 'command',
  runId: 1,
  occurrence: { self: { scene: 's003', entity }, command: { kind: 'leaf', command: value } },
})
// Isolate the pose rule from map geometry. The pre-draw observation is independent
// of all three draw packets, including when a test corrupts the first one.
const sprites = {
  e54: 54,
  e55: 53,
  e56: 'li-daniang',
  e59: 207,
  e60: 29,
  e61: 30,
  e73: 54,
  e74: 53,
}
const assets = {
  e54: '054',
  e55: '053',
  e56: '021',
  e59: '207',
  e60: '029',
  e61: '030',
  e73: '054',
  e74: '053',
}
function fixture() {
  const trace = {
    causes: [],
    events: ids.map((id, index) => ({
      kind: 'actor',
      id,
      scene: 's003',
      sceneVisit: 1,
      order: index + 1,
      state: {
        sprite: sprites[id],
        position: [0, 0, 0],
        facing: 'down',
        visible: true,
        frameDebug: {
          override: null,
          gait: null,
          explicit: null,
          action: null,
          authority: 'world',
        },
      },
    })),
    renderScope: { afterOrder: 0, throughOrder: 40 },
    worldRenders: [1, 2, 3].map((renderId) => ({
      order: renderId * 10,
      renderId,
      sceneVisit: 1,
      scene: 's003',
      view: { transform: [1, 0, 0, 1, 0, 0], camera: [0, 0], canvasSize: [320, 200] },
    })),
  }
  const poses = Object.fromEntries(
    ids.map((id) => [
      id,
      trace.worldRenders.map((draw) => ({
        ...draw,
        resourceAssetId: `sprite.pal.${assets[id]}`,
        position: [0, 0],
        facing: 'down',
        frame: 0,
        visible: true,
        frameSource: 'drawn',
        drawStatus: 'drawn',
        geometry: { worldRect: [-10, -33, 20, 40] },
      })),
    ]),
  )
  return { trace, poses, renders: (_trace, id) => poses[id] }
}
const reception = author.entities.find((entity) => entity.id === 'e56').behaviors.trigger.default
  .flow.stages[0].body

test('explicit turn is presented on the first draw and remains correct throughout the wait', () => {
  const { trace, poses, renders } = fixture()
  trace.causes = [
    command(
      14,
      reception.find((value) => value.kind === 'setEntityFacing' && value.facing === 'up'),
    ),
    command(
      15,
      reception.find((value) => value.kind === 'setEntityFrame'),
    ),
  ]
  for (const pose of poses.e56.slice(1)) Object.assign(pose, { facing: 'up', frame: 6 })
  assert.equal(verifyInnPresentation(trace, renders, () => [], []).actors.length, 8)
  for (const index of [1, 2]) {
    poses.e56[index].frame = 7
    assert.throws(
      () => verifyInnPresentation(trace, renders, () => [], []),
      /unexplained actual pose/u,
    )
    poses.e56[index].frame = 6
  }
})

test('event viewport can reject the expected pre-draw pose at the native edge only', () => {
  const { trace, poses, renders } = fixture()
  const initial = author.entities.find((entity) => entity.id === 'e56')
  const seed = trace.events.find((event) => event.id === 'e56')
  const position = [initial.pos.col, initial.pos.row, initial.pos.height]
  Object.assign(seed.state, {
    position,
    facing: initial.facing,
    visible: true,
    sprite: 'li-daniang',
  })
  const geometry = { worldRect: [1255, 1312, 19, 47] }
  for (const [index, clock] of trace.worldRenders.entries()) {
    Object.assign(clock, {
      tick: index,
      atMs: 100 + index * 16,
      view: {
        camera: { x: 1120, y: 1115 },
        canvasSize: [1280, 800],
        transform: [4, 0, 0, 4, 0, 0],
        pixelRounding: 'round-after-camera',
      },
    })
    Object.assign(poses.e56[index], clock, {
      position: position.slice(0, 2),
      facing: 'left',
      frame: null,
      frameSource: 'none',
      drawStatus: 'not-drawn',
      geometry,
      viewportCull: {
        reason: 'event-viewport',
        position,
        facing: 'left',
        frame: 3,
        assetId: 'sprite-21',
        resourceAssetId: 'sprite.pal.021',
        spriteSource: 'sprite-21',
        geometry,
        eventViewport: [320, 200],
        selectedFrameResourceId: 1,
      },
    })
  }
  assert.equal(verifyInnPresentation(trace, renders, () => [], []).actors.length, 8)
  poses.e56[0].viewportCull.frame = 4
  assert.throws(
    () => verifyInnPresentation(trace, renders, () => [], []),
    /invalid event viewport rejection/u,
  )
  poses.e56[0].viewportCull.frame = 3
  trace.worldRenders[1].view.camera.y += 8
  assert.throws(
    () => verifyInnPresentation(trace, renders, () => [], []),
    /invalid event viewport rejection/u,
  )
})

test('hidden actor cannot reappear in the stationary tail after its hide command', () => {
  const { trace, poses, renders } = fixture()
  const hide = author.entities
    .find((entity) => entity.id === 'e59')
    .behaviors.auto['legacy-003'].flow.stages[0].body.find(
      (value) => value.kind === 'setEntityState' && value.state === 0,
    )
  trace.causes = [command(15, hide, 'e59')]
  for (const pose of poses.e59.slice(1))
    Object.assign(pose, {
      visible: false,
      frame: null,
      frameSource: 'none',
      drawStatus: 'not-drawn',
    })
  verifyInnPresentation(trace, renders, () => [], [])
  Object.assign(poses.e59[2], {
    visible: true,
    frame: 0,
    frameSource: 'drawn',
    drawStatus: 'drawn',
  })
  assert.throws(
    () => verifyInnPresentation(trace, renders, () => [], []),
    /unexplained drawn visibility/u,
  )
})

for (const id of ['e73', 'e74']) {
  test(`${id} opens on its authored page selection, neither before it nor for a single draw`, () => {
    const { trace, poses, renders } = fixture()
    const open = author.entities
      .find((entity) => entity.id === 'e60')
      .behaviors.auto['legacy-003'].flow.stages[0].body.find(
        (value) => value.kind === 'selectEntityPage' && value.target.entity === id,
      )
    assert(open)
    trace.causes = [command(15, open, 'e60')]
    for (const pose of poses[id].slice(1)) pose.frame = 1
    const verify = () => verifyInnPresentation(trace, renders, () => [], [])
    verify()
    poses[id][2].frame = 0
    assert.throws(verify, /unexplained actual pose/u)
    poses[id][2].frame = 1
    poses[id][0].frame = 1
    assert.throws(verify, /unexplained actual pose/u)
  })
}

test('002 first draw must use the sprite in the same-visit actor observation', () => {
  const { trace, poses, renders } = fixture()
  const verify = () => verifyInnPresentation(trace, renders, () => [], [])
  verify()
  poses.e73[0].resourceAssetId = poses.e74[0].resourceAssetId
  assert.throws(verify, /e73: wrong initial sprite/u)
})

test('reference standing holds require every actual draw and its committed local-frame mapping', () => {
  const { trace, poses, renders } = fixture()
  const states = (_trace, id) => [
    {
      order: 1,
      sceneVisit: 1,
      state: {
        position: [0, 0],
        facing: 'down',
        frame: 0,
        visible: true,
        sprite: dump.eventObjects.find((e) => `e${e.id}` === id).spriteNum,
      },
    },
  ]
  for (const pose of poses.e56) pose.order--
  const proof = verifyInnGamePresentation(trace, renders, states, (value) => value)
  assert.equal(proof.length, 8)
  assert.equal(verifyAutomaticSourceDraws(trace, { scene: 's003', entity: 'e56' }, proof).length, 3)
  for (const pose of poses.e56) pose.sceneVisit = 2
  assert.throws(
    () =>
      verifyInnGamePresentation(
        trace,
        renders,
        (t, id) => states(t, id).map((commit) => ({ ...commit, sceneVisit: id === 'e56' ? 2 : 1 })),
        (value) => value,
      ),
    /draw visit differs/,
  )
  for (const pose of poses.e56) pose.sceneVisit = 1
  for (const corrupt of [
    (p) => {
      p.drawBindings[1].order++
    },
    (p) => {
      p.drawBindings[1].renderId++
    },
    (p) => {
      p.drawBindings[1].sceneVisit++
    },
    (p) => {
      p.drawBindings.splice(1, 1)
    },
    (p) => {
      p.scene = 's004'
    },
  ]) {
    const changed = structuredClone(proof)
    corrupt(changed.find((p) => p.id === 'e56'))
    assert.throws(
      () => verifyAutomaticSourceDraws(trace, { scene: 's003', entity: 'e56' }, changed),
      /source actual draw proof/,
    )
  }
  poses.e56[1].frame = 1
  assert.throws(
    () => verifyInnGamePresentation(trace, renders, states, (value) => value),
    /unexplained actual frame/u,
  )
  poses.e56[1].frame = 0
  poses.e56.splice(1, 1)
  assert.throws(
    () => verifyInnGamePresentation(trace, renders, states, (value) => value),
    /coverage incomplete/u,
  )
})

test('instant command continuation must finish before the first available draw', () => {
  const { trace } = fixture()
  trace.causes = [
    command(
      11,
      reception.find((value) => value.kind === 'setEntityFacing'),
    ),
    command(
      12,
      reception.find((value) => value.kind === 'setEntityFrame'),
    ),
  ]
  assert.equal(verifyInnReadyContinuations(trace, () => []).length, 1)
  trace.causes[1].order = 21
  assert.throws(() => verifyInnReadyContinuations(trace, () => []), /missed first draw/u)
})

test('take after a movement commit but before its first draw presents standing, not a stale stride', () => {
  const { trace, poses, renders } = fixture()
  const take = reception.find(
    (value) => value.kind === 'takeEntity' && value.target.entity === 'e59',
  )
  const release = reception.find(
    (value) => value.kind === 'releaseEntity' && value.target.entity === 'e59',
  )
  trace.causes = [command(15, take), command(22, release)]
  const moves = (_trace, id) =>
    id === 'e59'
      ? [
          { order: 12, from: [0, 0], to: [0, 0.25] },
          { order: 25, from: [0, 0.25], to: [0, 0.5] },
        ]
      : []
  const motion = [{ actor: 'e59', command: 11, continuation: 26, to: [0, 0.5] }]
  Object.assign(poses.e59[1], { position: [0, 0.25], geometry: { worldRect: [-14, -31, 20, 40] } })
  Object.assign(poses.e59[2], { position: [0, 0.5], geometry: { worldRect: [-18, -29, 20, 40] } })
  assert.deepEqual(
    verifyInnPresentation(trace, renders, moves, motion).standingOverlays.map((entry) => [
      entry.frame,
      entry.suspendedFrame,
    ]),
    [[0, 1]],
  )
  poses.e59[1].frame = 1
  assert.throws(
    () => verifyInnPresentation(trace, renders, moves, motion),
    /unexplained actual pose/u,
  )
})

const target59 = { scene: 's003', entity: 'e59' }
const take59 = command(15, { kind: 'takeEntity', target: target59 })
const release59 = command(26, { kind: 'releaseEntity', target: target59 })
test('002 explicit pose changes during script control persist after release', async (t) => {
  const { presentation, motion, selectedFrame } = await hallPoseFixture(t, 'e59')
  const { trace, poses, renders } = fixture()
  trace.events.find((event) => event.id === 'e59').state.frameDebug.override = 0
  trace.causes = [
    command(12, { kind: 'setEntityFrame', target: target59, frame: 1 }),
    take59,
    command(25, { kind: 'setEntityFrame', target: target59, frame: 2 }),
    release59,
  ]
  for (let index = 0; index < 3; index++) {
    presentation.setEntityFrame('e59', index)
    if (index === 1) motion.coordinator.setAuthority('e59', { kind: 'script' })
    if (index === 2) motion.coordinator.releaseAuthority('e59')
    poses.e59[index].frame = selectedFrame()
  }
  assert.deepEqual(
    poses.e59.map((p) => p.frame),
    [0, 1, 2],
  )
  const verifyInn = () => verifyInnPresentation(trace, renders, () => [], [])
  assert.equal(verifyInn().actors.length, 8)
  for (const [index, stale] of [
    [1, 0],
    [2, 1],
  ]) {
    poses.e59[index].frame = stale
    assert.throws(verifyInn, /unexplained actual pose/)
    poses.e59[index].frame = index
  }
})
test('002 automatic gait freezes only while script owns the actor and needs its actual seed', async (t) => {
  const { presentation, motion, selectedFrame } = await hallPoseFixture(t, 'e59')
  const { trace, poses, renders } = fixture()
  const verifyInn = () => verifyInnPresentation(trace, renders, () => [], [])
  motion.markGait('e59', 'auto', 1)
  trace.causes = [take59, release59]
  const seed = trace.events.find((event) => event.id === 'e59')
  seed.state.frameDebug = {
    override: presentation.entityFrame('e59') ?? null,
    gait: motion.gaitPhase('e59') ?? null,
    gaitOwner: motion.gaitOwner('e59') ?? null,
    explicit: motion.explicitAnimation('e59') ?? null,
    action: null,
    authority: motion.coordinator.authority.get('e59')?.kind ?? 'world',
  }
  for (let index = 0; index < 3; index++) {
    if (index === 1) motion.coordinator.setAuthority('e59', { kind: 'script' })
    if (index === 2) motion.coordinator.releaseAuthority('e59')
    poses.e59[index].frame = selectedFrame()
  }
  assert.deepEqual(
    poses.e59.map((pose) => pose.frame),
    [1, 0, 1],
  )
  assert.equal(verifyInn().actors.length, 8)
  poses.e59[1].frame = 1
  assert.throws(verifyInn, /unexplained actual pose/)
  poses.e59[1].frame = 0
  for (const corrupt of [
    (event) => {
      delete event.state.frameDebug
    },
    (event) => {
      event.sceneVisit++
    },
    (event) => {
      event.id = 'e60'
    },
    (event) => {
      event.order = 11
    },
  ]) {
    const original = structuredClone(seed)
    corrupt(seed)
    assert.throws(verifyInn, /initial frame-selection inputs missing/)
    Object.assign(seed, original)
  }
})
