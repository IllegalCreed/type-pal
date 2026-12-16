import assert from 'node:assert/strict'
import test from 'node:test'
import { verifyRuntimeHandoffs } from './runtime-handoff-contract.mjs'

// While s003 is active, main can set a pose on a different scene before its
// first visit. Only authored targets have a cached pose to restore there.
function remoteFacing(entity) {
  const target = { scene: 's004', entity }
  const writer = {
    engine: 'reforge',
    scene: 's003',
    sceneVisit: 1,
    runId: 11,
    runnerId: 3,
    occurrence: {
      id: 9,
      timing: 'interactive',
      command: { kind: 'leaf', command: { kind: 'setEntityFacing', target, facing: 'left' } },
    },
  }
  const visit = { engine: 'reforge', scene: target.scene, sceneVisit: 2, snapshotId: 5 }
  return [
    { ...writer, order: 1, phase: 'command' },
    { ...structuredClone(writer), order: 2, phase: 'leaf-completed' },
    { ...visit, order: 3, phase: 'runtime-projection-start', cursors: {} },
    {
      ...visit,
      order: 4,
      phase: 'runtime-projection-pose',
      entity,
      facing: 'left',
      fixedFrame: null,
      motion: {},
      actualMotion: {},
    },
    {
      ...visit,
      order: 5,
      phase: 'runtime-projection-end',
      entities: ['e62', 'constructor'],
      waits: {},
    },
  ]
}

test('a first visit restores only the addressed pose even with an actor named constructor', () => {
  const causes = remoteFacing('e62')
  const proof = verifyRuntimeHandoffs({ causes })
  assert.deepEqual(proof.projections[0].saved.entities, { e62: { motion: {}, facing: 'left' } })
  assert.deepEqual(proof.projections[0].poses, ['e62'])
  causes[3].entity = 'constructor'
  assert.throws(() => verifyRuntimeHandoffs({ causes }), /pose not present in stored snapshot/)
})

test('an off-scene command can cache a pose for the actor actually named constructor', () => {
  const causes = remoteFacing('constructor')
  const proof = verifyRuntimeHandoffs({ causes })
  assert.deepEqual(proof.projections[0].saved.entities, {
    constructor: { motion: {}, facing: 'left' },
  })
  assert.deepEqual(proof.cachedPoseWrites, [
    { command: 1, completed: 2, target: { scene: 's004', entity: 'constructor' } },
  ])
})

test('pose completion belongs to the original scene and runner', async (t) => {
  const baseline = remoteFacing('e62')
  baseline[4].entities = ['e62']
  assert.deepEqual(verifyRuntimeHandoffs({ causes: baseline }).projections[0].poses, ['e62'])
  for (const [field, other] of [
    ['scene', 's005'],
    ['runnerId', 4],
  ]) {
    await t.test(field, () => {
      const causes = structuredClone(baseline)
      causes[1][field] = other
      assert.throws(() => verifyRuntimeHandoffs({ causes }), /cached pose lacks its actual command/)
    })
  }
})

test('a load replaces every earlier cached scene, including scenes absent from its input', () => {
  const prior = remoteFacing('e62').slice(0, 2)
  const saved = { entities: {}, automatic: {}, actions: [], chaseClaims: [] }
  const load = {
    engine: 'reforge',
    scene: 's005',
    phase: 'runtime-loaded',
    order: 3,
    loadId: 1,
    snapshotId: 4,
    saved,
    input: structuredClone(saved),
  }
  const restoreCommits = [
    { loadId: 1, order: 4, inputPayload: { sceneRuntime: { s005: structuredClone(saved) } } },
  ]
  const fresh = { engine: 'reforge', scene: 's004', sceneVisit: 2, snapshotId: null }
  const causes = [
    ...prior,
    load,
    { ...fresh, order: 5, phase: 'runtime-projection-start', cursors: {} },
    { ...fresh, order: 6, phase: 'runtime-projection-end', entities: ['e62'], waits: {} },
  ]
  assert.deepEqual(verifyRuntimeHandoffs({ causes, restoreCommits }).projections, [])
  const stale = remoteFacing('e62')
    .slice(2)
    .map((e) => ({ ...e, order: e.order + 2 }))
  assert.throws(
    () => verifyRuntimeHandoffs({ causes: [...prior, load, ...stale], restoreCommits }),
    /projected unknown scene state/,
  )
})
