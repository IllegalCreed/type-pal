import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import test from 'node:test'
import { verifyExitStepPaint } from './automatic-step-continuation.mjs'
import { auditAutomaticSteps } from './automatic-step-projection.mjs'
import { replayStepSamples } from './continuous-step-preflight.mjs'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'

test('a step held at the inn exit needs the selected resource and exact edge paint', () => {
  const identity = { scene: 's004', sceneVisit: 1, renderId: 722, tick: 2072, atMs: 307849.5 }
  const draw = {
    ...identity,
    view: {
      camera: { x: 1120, y: 768 },
      canvasSize: [1280, 800],
      transform: [4, 0, 0, 4, 0, 0],
      pixelRounding: 'round-after-camera',
    },
  }
  const move = {
    scene: 's004',
    id: 'e93',
    state: {
      position: [94.75, 25, 0],
      sprite: 47,
      visible: true,
      frameDebug: { explicit: 13, gait: null },
    },
  }
  const pose = {
    ...identity,
    position: [94.75, 25],
    facing: 'left',
    visible: true,
    frame: 2,
    frameSource: 'drawn',
    drawStatus: 'drawn',
    assetId: 'sprite-47',
    resourceAssetId: 'sprite.pal.047',
    frameResourceId: 4316,
    geometry: { worldRect: [1108, 952, 16, 13] },
    screenRect: [-48, 736, 64, 52],
  }
  const actual = (change) =>
    verifyExitStepPaint(draw, { ...pose, ...change }, move, 'left', { 'sprite.pal.047': 18 })
  actual({})
  for (const change of [
    { frame: 3 },
    { drawStatus: 'not-drawn' },
    { renderId: 723 },
    { screenRect: [-64, 736, 64, 52] },
    { geometry: { worldRect: [1107, 952, 16, 13] } },
    { resourceAssetId: 'sprite.pal.046' },
  ])
    assert.throws(() => actual(change))
})

// The step from 017 orders 33536–33558. Input observation can occur
// before the slot commitment. The final refresh releases that same slot.
function patrol(inputFirst, batched) {
  const scene = 's004',
    entity = 'e93',
    sceneVisit = 6,
    tick = 11311
  const self = { scene, entity }
  const occurrence = {
    id: 83013,
    self,
    timing: 'auto',
    command: { command: { kind: 'stepEntity', target: self, dir: 'left' } },
  }
  const slot = {
    source: 'auto',
    kind: 'step',
    commandEpoch: 2279,
    activationOwnerId: entity,
    dir: 'left',
  }
  const cause = (phase, order) => ({
    phase,
    order,
    scene,
    sceneVisit,
    entity,
    runId: 1439,
    occurrence,
    slot,
    slotId: 2232,
    worldTick: tick,
    clock: { frameId: 69441 },
  })
  const pose = (x, gait, autoSlot = 'step') => ({
    position: [x, 25, 0],
    facing: 'left',
    frameDebug: {
      autoSlot,
      gait,
      gaitOwner: { source: 'auto', epoch: gait === 40 ? 2279 : 2277 },
      gaitActivationOwner: entity,
      explicit: null,
      action: null,
      override: null,
      lastMovedWorldTick: gait === 40 ? tick : tick - 1,
    },
  })
  const events = []
  function actor(order, source, state) {
    events.push({
      kind: 'actor',
      order,
      scene,
      sceneVisit,
      tick,
      id: entity,
      source,
      before: events.at(-1)?.state ?? pose(94.5, 39),
      state,
    })
  }
  actor(33536, 'commit:meta.entity.pos', pose(94.25, 39))
  if (inputFirst) actor(33537, 'before:player.input', pose(94.25, 40))
  if (!batched) actor(33543, 'commit:refreshRuntimeProjection', pose(94.25, 40))
  actor(33557, 'commit:refreshRuntimeProjection', pose(94.25, 40, null))
  const causes = [
    cause('motion-slot-committed', 33539),
    { ...cause('motion-slot-settled', 33553), outcome: 'attempted' },
    cause('leaf-completed', 33558),
  ]
  return { causes, events }
}

test('automatic steps must reconcile all four observed orderings even if no chosen draw uses the step', () => {
  for (const input of [true, false])
    for (const batch of [true, false]) {
      const raw = patrol(input, batch)
      const { steps, summary } = auditAutomaticSteps(raw)
      assert.equal(summary.verified, 1)
      assert.equal(steps.get(33558).first.order, input ? 33537 : batch ? 33557 : 33543)
      assert.equal(steps.get(33558).final.order, 33557)
      for (const field of ['events', 'causes']) {
        for (const record of raw[field]) {
          // The unchanged intermediate refresh can legitimately be coalesced.
          if (record.order === 33543 && input) continue
          assert.throws(() =>
            auditAutomaticSteps({ ...raw, [field]: raw[field].filter((e) => e !== record) }),
          )
        }
      }
    }
  const replaced = patrol(true, false)
  replaced.events.at(-1).state.frameDebug.gaitOwner.epoch++
  assert.throws(() => auditAutomaticSteps(replaced), /e93 step 1439\/83013/)
  // Even a consistent chain of poses cannot certify its own landing point.
  const shifted = patrol(true, false)
  for (const event of shifted.events) event.state.position[0] -= 0.25
  assert.throws(() => auditAutomaticSteps(shifted), /wrong stride/)
})

test('preflight rejects orphaned position writes from a collector that discarded the entire automatic run', async (t) => {
  const build = await mkdtemp(resolve(tmpdir(), 'chapter-steps-'))
  t.after(() => rm(build, { recursive: true, force: true }))
  const dir = resolve(build, 'continuous-reforge-2026-12-12T11-20-14-285Z')
  await mkdir(dir)
  const trace = patrol(true, false)
  trace.causes = []
  const pin = await writeEvidenceArtifact(dir, '017-live-trace.json', trace)
  await writeEvidenceArtifact(dir, 'continuous-017-live.json', {
    engine: 'reforge',
    fragment: '017',
    profile: 'continuous',
    status: 'passed',
    contextTraces: [pin],
  })
  await assert.rejects(
    replayStepSamples(build, ['017']),
    /unverified automatic position write at order 33536/,
  )
})

// At the pier one actor had a second observation of its gait and one did not.
// Keep the real ordering from the sparse case: the cache owns its only final pose.
test('a committed step can end at scene retirement only with its exact durable continuation', () => {
  const raw = patrol(false, true)
  const [commit] = raw.causes
  const [move] = raw.events
  const { scene, entity, sceneVisit, worldTick: tick, clock } = commit
  const activityId = 731
  const sceneSession = 's004:71'
  const epoch = 490
  const base = { scene, sceneVisit, tick, clock }
  const owner = { entity, epoch, sceneSession, activityId }
  const lifecycle = (aborted) => ({ sceneSession, activations: [{ ...owner, aborted }] })
  Object.assign(commit, { activityId, tick, runnerId: 1440, lifecycle: lifecycle(false) })
  Object.assign(commit.slot, { activationEpoch: epoch, sceneSessionId: sceneSession })
  commit.occurrence.path = ['patrol', 0, 'body', 71]
  const registration = {
    ...commit,
    phase: 'motion-slot-registered',
    order: 33529,
    tick: tick - 1,
    worldTick: tick - 1,
  }
  const cursor = {
    behavior: 'default',
    at: { kind: 'stage', stage: 'patrol' },
    resume: {
      digest: 'b'.repeat(64),
      frames: [{ index: 0, control: { kind: 'loop', phase: 'body' } }, { index: 71 }],
    },
  }
  move.state.behavior = { auto: { cursor: structuredClone(cursor) } }
  cursor.resume.frames[1].control = { kind: 'leaf', command: 'stepEntity', phase: 'continuation' }
  const pos = { col: 94.25, row: 25, height: 0 }
  const saved = {
    entities: {
      [entity]: { facing: 'left', motion: { gait: { phase: 40, source: 'auto', owner: entity } } },
    },
    automatic: { [entity]: { cursor } },
  }
  const record = { ...base, lifecycle: lifecycle(false), snapshotId: 31, saved }
  const target = { scene: 's003', sceneVisit: sceneVisit + 1, tick }
  const sample = {
    events: [move, { ...target, kind: 'scene', order: 33603 }],
    worldRenders: [{ ...target, order: 33680 }],
    causes: [
      registration,
      commit,
      {
        ...record,
        order: 33547,
        phase: 'runtime-captured',
        source: 'captureSceneRuntime',
        positions: { [entity]: pos },
        live: [{ id: entity, pos, facing: 'left' }],
        cursors: { [entity]: { auto: { cursor } } },
      },
      {
        ...record,
        order: 33548,
        phase: 'runtime-stored',
        destination: 'cache',
        saved: structuredClone(saved),
      },
      {
        ...base,
        order: 33551,
        phase: 'auto-aborted',
        activationId: activityId,
        entity,
        epoch,
        sceneSession,
        aborted: true,
        lifecycle: lifecycle(true),
      },
      { ...commit, order: 33552, phase: 'motion-slot-cancelled', lifecycle: lifecycle(true) },
      {
        ...base,
        order: 33579,
        phase: 'session-invalidated',
        epoch: 72,
        lifecycle: { sceneSession: 's004:72', activations: [] },
      },
      {
        ...target,
        order: 33633,
        phase: 'run-ended',
        activityId,
        runId: commit.runId,
        runnerId: commit.runnerId,
        clock,
        occurrence: commit.occurrence,
        resolved: false,
        aborted: true,
      },
    ],
  }
  assert.deepEqual(auditAutomaticSteps(sample).summary, {
    commits: 1,
    completed: 0,
    verified: 1,
    cachedAtExit: 1,
    observations: {},
  })
  for (const record of sample.causes)
    assert.throws(() =>
      auditAutomaticSteps({ ...sample, causes: sample.causes.filter((c) => c !== record) }),
    )
  const leaked = { ...base, order: 33545 }
  assert.throws(() =>
    auditAutomaticSteps({ ...sample, worldRenders: [leaked, ...sample.worldRenders] }),
  )
  // The instance-aware recorder in 006 observes the retiring scene between
  // slot cancellation and session invalidation. No old pose may change.
  const tracked = structuredClone(sample)
  const released = structuredClone(raw.events.at(-1))
  released.source = 'observe:causal'
  released.before = move.state
  released.state.behavior = { auto: { cursor } }
  const retiring = { scene, sceneVisit: sceneVisit + 1, tick, source: released.source }
  const snapshot = { ...structuredClone(released), ...retiring, before: null, order: 33562 }
  tracked.events.at(-1).sceneVisit++
  tracked.worldRenders[0].sceneVisit++
  tracked.causes.at(-1).sceneVisit++
  tracked.causes.at(-2).sceneVisit++
  tracked.events.splice(1, 0, released, { ...retiring, kind: 'scene', order: 33560 }, snapshot)
  assert.equal(auditAutomaticSteps(tracked).summary.cachedAtExit, 1)
  snapshot.state.position[0] -= 0.25
  assert.throws(() => auditAutomaticSteps(tracked))
  // Even a consistent cache and matching runtime cursor cannot restart the stride.
  cursor.resume.frames[1].control.phase = 'done'
  sample.causes[3].saved = structuredClone(saved)
  assert.throws(() => auditAutomaticSteps(sample))
})
