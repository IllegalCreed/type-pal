import assert from 'node:assert/strict'

import { applyCachedPose, cachedPoseCommands } from './runtime-cached-pose.mjs'
import { runtimeWaitHistory } from './runtime-wait-history.mjs'

export { firstReforgeTimerEpoch, verifyReforgeTimerRegistration } from './runtime-wait-history.mjs'

// Match capture and projection in trace order. Timer history owns the
// independent step clock, pause arithmetic and one-shot consumption checks.
export function verifyRuntimeHandoffs(trace, { previousCache, liveEntry } = {}) {
  const causes = trace.causes ?? []
  const snapshots = new Map(),
    current = new Map(),
    projected = new Map()
  const completedProjections = [],
    captures = []
  const timers = runtimeWaitHistory(causes, trace.events)
  const poses = cachedPoseCommands()
  let activeLoad
  const cachedPoseWrites = []
  let pendingSave = null,
    assembled = null
  const snapshot = (event) => {
    assert(snapshots.has(event.snapshotId), 'runtime snapshot origin missing')
    return snapshots.get(event.snapshotId)
  }
  if (previousCache) {
    const { captured, stored } = previousCache
    assert.equal(captured.phase, 'runtime-captured')
    assert.equal(stored.phase, 'runtime-stored')
    assert.equal(stored.destination, 'cache')
    assert(captured.order < stored.order && captured.atMs <= stored.atMs)
    assert(Number.isSafeInteger(stored.snapshotId))
    assert.deepEqual(
      [stored.engine, stored.scene, stored.snapshotId, stored.saved],
      [captured.engine, captured.scene, captured.snapshotId, captured.saved],
      'preceding cache commit does not match its native capture',
    )
    assert(causes[0] && stored.atMs <= causes[0].atMs, 'preceding cache is from a later visit')
    snapshots.set(stored.snapshotId, stored)
    current.set(stored.scene, { snapshotId: stored.snapshotId, saved: stored.saved })
  }
  for (const event of causes) {
    if (event.engine !== 'reforge') continue
    timers.observe(event)
    const edit = poses.observe(event)
    if (edit) {
      const { writer, command } = edit
      const target = command.target.scene
      const base = current.get(target) ?? {
        snapshotId: null,
        saved: { entities: {}, actions: [], automatic: {}, chaseClaims: [] },
      }
      const saved = applyCachedPose(base.saved, command)
      if (saved !== base.saved) current.set(target, { ...base, saved })
      if (edit.writesPose)
        cachedPoseWrites.push({
          command: writer.order,
          completed: event.order,
          target: command.target,
        })
    }
    if (event.phase === 'runtime-captured') {
      assert(
        Number.isSafeInteger(event.snapshotId) && event.snapshotId > 0,
        'runtime capture lacks snapshot identity',
      )
      assert(!snapshots.has(event.snapshotId), 'runtime capture identity reused')
      assert.deepEqual(event.source, 'captureSceneRuntime', 'runtime capture source differs')
      assert(Array.isArray(event.live), 'runtime capture lacks actual live entities')
      assert.deepEqual(
        Object.keys(event.saved.entities).sort(),
        event.live.map((e) => e.id).sort(),
        'runtime capture lost an entity',
      )
      for (const live of event.live) {
        assert.deepEqual(
          event.positions[live.id],
          live.pos,
          'runtime captured position differs from live entity',
        )
        assert.deepEqual(
          event.saved.entities[live.id].facing ?? null,
          live.facing,
          'runtime captured facing differs',
        )
        assert.deepEqual(
          event.saved.entities[live.id].fixedFrame ?? null,
          live.fixedFrame,
          'runtime captured frame differs',
        )
      }
      timers.verifyCapture(event)
      snapshots.set(event.snapshotId, event)
      captures.push(event)
    }
    if (event.phase === 'runtime-loaded') {
      assert(!snapshots.has(event.snapshotId), 'loaded runtime identity reused')
      assert.deepEqual(event.saved, event.input, 'loaded runtime snapshot differs from input')
      assert(
        (trace.restoreCommits ?? []).some(
          (restore) =>
            Number.isSafeInteger(event.loadId) &&
            restore.loadId === event.loadId &&
            JSON.stringify(restore.inputPayload?.sceneRuntime?.[event.scene]) ===
              JSON.stringify(event.saved),
        ),
        'loaded runtime snapshot lacks independently recorded restore payload',
      )
      // restorePayload replaces the whole scene cache. The observer emits
      // one row per imported scene, all sharing this load identity.
      if (activeLoad !== event.loadId) {
        activeLoad = event.loadId
        current.clear()
      }
      snapshots.set(event.snapshotId, event)
      // The reader independently reconstructs the active handles from the
      // original bytes and checkpoint proof. The native load above still has
      // to match the unmodified file. Only the committed cache uses live IDs.
      let saved = event.saved
      if (liveEntry) {
        const [commit] = trace.restoreCommits
        assert.equal(trace.restoreCommits.length, 1)
        assert.equal(commit.loadId, event.loadId)
        assert(event.order < commit.order)
        saved = liveEntry.sceneRuntime[event.scene]
        assert.deepEqual(
          saved,
          commit.payload.sceneRuntime[event.scene],
          'live checkpoint cache changed',
        )
      }
      current.set(event.scene, { snapshotId: event.snapshotId, saved })
    }
    if (event.phase === 'runtime-stored') {
      const origin = snapshot(event)
      assert.deepEqual(event.saved, origin.saved, 'stored runtime snapshot changed')
      assert.deepEqual(event.scene, origin.scene, 'stored runtime snapshot changed scene')
      assert(['save', 'cache'].includes(event.destination), 'unknown runtime destination')
      if (event.destination === 'cache')
        current.set(event.scene, { snapshotId: event.snapshotId, saved: origin.saved })
      else {
        assert(!pendingSave, 'runtime save assembly missing')
        pendingSave = origin
      }
    }
    if (event.phase === 'runtime-save-assembled') {
      assert(pendingSave && !assembled, 'runtime assembly lacks unique current capture')
      const expected = Object.fromEntries(
        [...current].map(([scene, value]) => [scene, value.saved]),
      )
      expected[pendingSave.scene] = pendingSave.saved
      assert.deepEqual(event.activeScene, pendingSave.scene, 'runtime save active scene differs')
      assert.deepEqual(
        event.scenes,
        expected,
        'runtime save assembly differs from stored snapshots',
      )
      assembled = event
    }
    if (event.phase === 'runtime-save-payload') {
      assert(assembled, 'runtime payload lacks save assembly')
      assert.deepEqual(event.scenes, assembled.scenes, 'runtime payload uses different assembly')
      assert.deepEqual(
        event.output,
        assembled.scenes,
        'runtime payload changed assembled snapshots',
      )
      assembled = null
      pendingSave = null
    }
    if (event.phase === 'runtime-projection-start') {
      if (event.snapshotId === null) {
        assert(!current.has(event.scene), 'stored runtime snapshot ignored')
        continue
      }
      const stored = current.get(event.scene)
      assert(stored, 'runtime projected unknown scene state')
      if (stored.snapshotId === null) {
        assert(
          Number.isSafeInteger(event.snapshotId) && !snapshots.has(event.snapshotId),
          'new cached pose reused a snapshot identity',
        )
        stored.snapshotId = event.snapshotId
        snapshots.set(event.snapshotId, { ...event, saved: stored.saved })
      }
      assert.deepEqual(event.snapshotId, stored.snapshotId, 'runtime projected stale snapshot')
      assert.deepEqual(snapshot(event).scene, event.scene, 'runtime projected wrong scene')
      assert(!projected.get(event.scene)?.pending, 'runtime projection missing its end')
      projected.set(event.scene, {
        ...event,
        saved: stored.saved,
        pending: true,
        poses: [],
        waits: [],
      })
    }
    if (event.phase === 'runtime-projection-pose') {
      const projection = projected.get(event.scene)
      assert(projection, 'runtime pose lacks projection start')
      assert.deepEqual(
        event.sceneVisit,
        projection.sceneVisit,
        'runtime pose uses another scene visit',
      )
      assert.deepEqual(event.snapshotId, projection.snapshotId, 'runtime pose uses wrong snapshot')
      assert(
        Object.hasOwn(projection.saved.entities, event.entity),
        'runtime pose not present in stored snapshot',
      )
      const pose = projection.saved.entities[event.entity]
      assert(!projection.poses.includes(event.entity), 'runtime projected entity twice')
      projection.poses.push(event.entity)
      projection.poseReceipts ??= []
      projection.poseReceipts.push({ entity: event.entity, order: event.order })
      if (pose.facing !== undefined)
        assert.deepEqual(event.facing, pose.facing, 'runtime facing not restored')
      assert.deepEqual(
        event.fixedFrame,
        pose.fixedFrame ?? null,
        'runtime fixed frame not restored',
      )
      const matches = (id) =>
        JSON.stringify(projection.saved.automatic[id]?.cursor) ===
        JSON.stringify(projection.cursors[id]?.auto?.cursor)
      const motion = structuredClone(pose.motion)
      if (motion.gait?.owner && !matches(motion.gait.owner)) delete motion.gait
      if (motion.move && !matches(motion.move.owner)) {
        delete motion.move
        delete motion.gait
      }
      assert.deepEqual(event.motion, motion, 'runtime owned motion projection differs')
      assert.deepEqual(event.actualMotion, motion, 'runtime motion restore did not apply its input')
    }
    if (event.phase === 'runtime-wait-restored') {
      const origin = snapshot(event),
        projection = projected.get(origin.scene)
      assert(projection?.pending, 'restored wait lacks projection')
      assert.deepEqual(event.scene, projection.scene, 'restored wait uses another scene')
      assert.deepEqual(event.sceneVisit, projection.sceneVisit, 'restored wait uses another visit')
      assert.deepEqual(event.snapshotId, projection.snapshotId, 'restored wait uses stale snapshot')
      const automatic = (
        liveEntry && origin.phase === 'runtime-loaded'
          ? liveEntry.sceneRuntime[origin.scene]
          : origin.saved
      ).automatic[event.entity]
      assert(automatic?.wait, 'restored wait not stored')
      assert.deepEqual(
        automatic.cursor,
        projection.cursors[event.entity]?.auto?.cursor,
        'restored wait owner cursor mismatched',
      )
      assert.deepEqual(event.value, automatic.wait, 'restored wait changed value')
      timers.restore(event)
      projection.waits.push(event.entity)
    }
    if (event.phase === 'runtime-projection-end' && event.snapshotId !== null) {
      const projection = projected.get(event.scene)
      assert(projection?.pending, 'runtime projection end without start')
      assert.deepEqual(
        event.sceneVisit,
        projection.sceneVisit,
        'runtime projection ended in another visit',
      )
      assert.deepEqual(
        event.snapshotId,
        projection.snapshotId,
        'runtime projection ended with wrong snapshot',
      )
      assert.deepEqual(
        projection.poses.sort(),
        event.entities.filter((id) => Object.hasOwn(projection.saved.entities, id)).sort(),
        'runtime projection lost entity effects',
      )
      const expected = Object.fromEntries(
        Object.entries(projection.saved.automatic)
          .filter(
            ([id, automatic]) =>
              automatic.wait &&
              JSON.stringify(automatic.cursor) ===
                JSON.stringify(projection.cursors[id]?.auto?.cursor),
          )
          .map(([id, automatic]) => [id, automatic.wait]),
      )
      assert.deepEqual(
        projection.waits.sort(),
        Object.keys(expected).sort(),
        'runtime projection lost wait edges',
      )
      assert.deepEqual(event.waits, expected, 'runtime projected wait map differs')
      projection.pending = false
      projection.endOrder = event.order
      completedProjections.push(structuredClone(projection))
    }
  }
  assert(!pendingSave && !assembled, 'runtime save assembly/payload evidence incomplete')
  poses.verifyComplete()
  assert(
    [...projected.values()].every((e) => !e.pending),
    'runtime projection evidence incomplete',
  )
  return {
    snapshots: [...snapshots.values()],
    projections: completedProjections,
    consumed: timers.consumed,
    captures,
    cachedPoseWrites,
  }
}

/** A completed proof belongs to one actual visit and its individual restore write. */
export function assertRestoredPoseHandoff(event, handoffs) {
  const matches = handoffs.projections.filter(
    (projection) =>
      projection.snapshotId === event.snapshotId &&
      projection.scene === event.scene &&
      projection.sceneVisit === event.sceneVisit &&
      projection.order < event.order &&
      event.order < projection.endOrder &&
      projection.poseReceipts?.some(
        (pose) => pose.entity === event.entity && pose.order === event.order,
      ),
  )
  assert.equal(matches.length, 1, 'restored pose lacks unique verified handoff')
}
