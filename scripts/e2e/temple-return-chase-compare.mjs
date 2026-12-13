import assert from 'node:assert/strict'
import { dirname } from 'node:path'
import { isDeepStrictEqual as equal } from 'node:util'
import { readCheckpointInput } from './evidence-artifact.mjs'
import { readLongEvidenceArtifact } from './long-evidence.mjs'

function chaseSubjects(presentation, original, commands) {
  const ids = new Set(
    presentation.worlds.filter((w) => w.scene === 's006').flatMap((w) => w.cast.map((p) => p.id)),
  )
  const subjects = Object.entries(original).filter(
    ([id, o]) =>
      ids.has(id) && o.autoLabel && commands[Number(o.autoLabel.slice(2))]?.opcode === 0x4c,
  )
  assert(subjects.some(([id]) => id === 'e165') && subjects.some(([id]) => id === 'e161'))
  return subjects
}

function startChaseActors(subjects, spriteProof) {
  return Object.fromEntries(
    subjects.map(([id, o]) => [
      id,
      {
        source: o.autoLabel,
        sprite: o.spriteNum,
        period:
          o.nSpriteFrames ||
          spriteProof.frameCounts[`sprite.pal.${String(o.spriteNum).padStart(3, '0')}`],
        origin: o.currentFrameNum,
        counts: [],
        updates: 0,
        frame: o.currentFrameNum,
      },
    ]),
  )
}

function advanceChaseActor(s, landing, stop, a, id, o, commands, game, fragment) {
  const events = landing
    ? s.events.filter(
        (e) =>
          e.sceneVisit === landing.sceneVisit &&
          e.scene === 's006' &&
          e.id === id &&
          e.order > landing.order &&
          e.order < stop &&
          e.kind === 'actor',
      )
    : []
  const commits = game
    ? events.filter((e) => e.source === 'commit:monsterChasePlayer')
    : events.filter((e) => e.before && e.state.frameDebug.gait !== e.before.frameDebug.gait)
  if (game) {
    const calls = s.causes.filter(
      (c) =>
        landing &&
        c.sceneVisit === landing.sceneVisit &&
        c.order > landing.order &&
        c.order < stop &&
        c.phase === 'command' &&
        c.channel === 'auto' &&
        c.actor === o.id &&
        c.ip === Number(o.autoLabel.slice(2)),
    )
    assert.deepEqual(
      commits.map((e) => e.tick),
      calls.map((c) => c.tick),
    )
    assert(calls.every((c) => equal(c.command, commands[Number(o.autoLabel.slice(2))])))
  }
  for (const [i, e] of commits.entries()) {
    const phase = game ? e.state.frame : e.state.frameDebug.gait
    const before = game ? e.before.frame : (e.before.frameDebug.gait ?? o.currentFrameNum)
    assert.equal(before % a.period, (a.frame + i) % a.period)
    assert.equal(
      phase % a.period,
      (a.frame + i + 1) % a.period,
      `${fragment} ${id}: native world tick ${e.tick}`,
    )
    if (!game) {
      assert.equal(e.state.frameDebug.gaitOwner?.source, 'hostile')
      assert.equal(e.state.frameDebug.lastMovedWorldTick, e.tick)
    }
    if (i)
      assert.equal(
        e.tick,
        commits[i - 1].tick + 1,
        `${fragment} ${id}: missing active hillside tick`,
      )
  }
  a.updates += commits.length
  a.frame = (a.origin + a.updates) % a.period
  a.counts.push(commits.length)
  return {
    firstTick: commits[0]?.tick ?? null,
    lastTick: commits.at(-1)?.tick ?? null,
    updates: commits.length,
    frame: a.frame,
  }
}

/** Reconstruct the inherited gait from the actual first hillside visit, including the native save cut. */
export async function readChaseLineage(
  terminal,
  engine,
  presentation,
  original,
  commands,
  spriteProof,
) {
  const game = engine === 'game'
  const subjects = chaseSubjects(presentation, original, commands)
  const history = [terminal]
  for (const fragment of ['015', '014', '013']) {
    const ref = history[0].artifacts[0].value.predecessor
    const prior = await readCheckpointInput(ref, engine, fragment)
    assert.equal(prior.artifacts[0].sha256, ref.reportSha256)
    history.unshift(prior)
  }
  const actors = startChaseActors(subjects, spriteProof)
  const stages = []
  for (const {
    payload,
    artifacts: [document, checkpoint],
  } of history) {
    const report = document.value
    const trace = await readLongEvidenceArtifact(dirname(document.path), report.contextTraces[0])
    assert.equal(trace.binding.status, 'verified')
    const s = trace.value
    const save = game
      ? s.saveCaptures.at(-1)
      : s.causes.findLast((e) => e.phase === 'runtime-save-payload')
    assert(save, 'the terminal save needs its original native write')
    const landing = s.worldRenders.find((e) => e.scene === 's006')
    assert.equal(Boolean(landing), ['014', '015'].includes(report.fragment))
    const native = {}
    for (const [id, o] of subjects) {
      const a = actors[id],
        raw = game
          ? payload.gs.allEventObjects.find((e) => e.id === o.id)?.scriptedFrame
          : payload.sceneRuntime?.s006?.entities?.[id]?.motion?.gait?.phase
      const captured = game
        ? save.payload.gs.allEventObjects.find((e) => e.id === o.id)?.scriptedFrame
        : save.output.s006?.entities?.[id]?.motion?.gait?.phase
      assert.equal(
        raw,
        captured,
        `${report.fragment} ${id}: actual save write versus stored chase phase`,
      )
      const receipt = advanceChaseActor(
        s,
        landing,
        save.order,
        a,
        id,
        o,
        commands,
        game,
        report.fragment,
      )
      assert.equal(
        raw ?? o.currentFrameNum,
        game ? a.frame : a.origin + a.updates,
        `${report.fragment} ${id}: lost chase phase in checkpoint`,
      )
      if (!game && report.fragment !== '013')
        assert.equal(payload.sceneRuntime.s006.entities[id].motion.gait?.source, 'hostile')
      native[id] = { ...receipt, stored: raw ?? null }
    }
    stages.push({
      fragment: report.fragment,
      report: document.path,
      reportSha256: document.sha256,
      checkpoint: checkpoint.sha256,
      trace: report.contextTraces[0],
      saveOrder: save.order,
      native,
    })
  }
  return { actors, stages }
}

// Restore the specific scene's actual earlier cache capture, paired with the live projection.
function nativeSceneCache(trace, history, scene) {
  const projection = trace.causes.find(
    (event) => event.phase === 'runtime-projection-start' && event.scene === scene,
  )
  assert(Number.isSafeInteger(projection?.snapshotId), `${scene}: no live cache projection`)
  const earlier = history
    .map((stage) => stage.causes.filter((event) => event.snapshotId === projection.snapshotId))
    .filter((events) => events.length)
  const captureAndStore = earlier.find((rows) =>
    rows.some(
      (event) =>
        event.phase === 'runtime-stored' && event.destination === 'cache' && event.scene === scene,
    ),
  )
  const capture = captureAndStore?.find((event) => event.phase === 'runtime-captured')
  const stores = captureAndStore?.filter(
    (event) => event.phase === 'runtime-stored' && event.destination === 'cache',
  )
  assert(capture?.scene === scene && stores?.length === 1, `${scene}: cache ancestor missing`)
  const [store] = stores
  assert(capture.order < store.order && store.atMs <= projection.atMs, `${scene}: cache order`)
  assert.deepEqual(capture.saved, store.saved, `${scene}: cache changed before reentry`)
  verifyHostileProjection(trace, projection, capture.saved)
  return { capture, store, projection }
}

function verifyHostileProjection(trace, projection, saved) {
  const { scene, sceneVisit, snapshotId } = projection
  for (const [id, pose] of Object.entries(saved.entities)) {
    if (pose.motion?.gait?.source !== 'hostile') continue
    const writes = trace.causes.filter(
      (event) =>
        event.phase === 'runtime-projection-pose' &&
        event.scene === scene &&
        event.sceneVisit === sceneVisit &&
        event.snapshotId === snapshotId &&
        event.entity === id,
    )
    assert.equal(writes.length, 1, `${scene}/${id}: actual gait projection missing`)
    assert.deepEqual(writes[0].actualMotion, pose.motion, `${scene}/${id}: cached gait changed`)
  }
}

/** A diagnostic import starts a new clock. Require its actual restored cache and saved gait. */
export function inspectRestoredChaseLineage(side, original, commands, spriteProof) {
  const { trace, presentation, origin } = side
  const { restore, checkpoint, leaving } = origin
  assert.equal(restore.document, side.report.first.document)
  assert.equal(restore.commit.loadId, restore.native.loadId)
  const sceneRuntime = Object.fromEntries(
    ['s006', 's004'].map((scene) => {
      const loads = restore.loads.filter((row) => row.scene === scene)
      assert.equal(loads.length, 1)
      const [load] = loads
      assert.equal(load.loadId, restore.commit.loadId)
      assert.deepEqual(load.input, checkpoint.sceneRuntime[scene])
      assert.deepEqual(load.saved, checkpoint.sceneRuntime[scene])
      const projection = trace.causes.find(
        (row) => row.phase === 'runtime-projection-start' && row.scene === scene,
      )
      assert(projection && restore.commit.atMs < projection.atMs)
      assert.equal(projection.snapshotId, load.snapshotId)
      verifyHostileProjection(trace, projection, load.saved)
      return [scene, load.saved]
    }),
  )
  const stored = leaving.causes.findLast(
    (row) => row.phase === 'runtime-stored' && row.scene === 's006' && row.destination === 'cache',
  )
  assert.deepEqual(stored.saved, sceneRuntime.s006)
  const entry = leaving.causes.find((row) => row.phase === 'runtime-loaded' && row.scene === 's006')
  const subjects = chaseSubjects(presentation, original, commands)
  const actors = startChaseActors(subjects, spriteProof)
  const frames = {}
  for (const [id, definition] of subjects) {
    const initial = leaving.events.find(
      (row) =>
        row.kind === 'actor' &&
        row.id === id &&
        row.scene === 's006' &&
        row.source === 'commit:scene-ready',
    )
    const seed = entry.saved.entities[id].motion.gait
    const actor = actors[id]
    assert.equal(seed.source, 'hostile')
    assert.equal(initial.state.frameDebug.gait, seed.phase)
    actor.frame = seed.phase % actor.period
    actor.updates = seed.phase - actor.origin
    const proof = advanceChaseActor(
      leaving,
      initial,
      stored.order,
      actor,
      id,
      definition,
      commands,
      false,
      '015',
    )
    assert.equal(sceneRuntime.s006.entities[id].motion.gait.phase, actor.origin + actor.updates)
    actor.restoredPhase = seed.phase
    actor.crossing = proof
    frames[id] = actor.frame
  }
  return { sceneRuntime, frames, lineage: { status: 'proved', actors, findings: [] } }
}

export function inspectContinuousChaseLineage(side, original, commands, spriteProof) {
  const {
    trace,
    predecessor,
    precedingReports,
    precedingTraces,
    precedingWorldBridges,
    presentation,
    report,
  } = side
  const game = report.engine === 'game'
  assert.deepEqual(
    precedingReports?.map((r) => r.fragment),
    ['013', '014', '015', '016'],
  )
  assert.equal(precedingTraces?.length, 4)
  const [, arrivalTrace, leaving] = precedingTraces
  const [, , bridge] = precedingWorldBridges ?? []
  const entering = bridge
    ? {
        ...arrivalTrace,
        causes: [...arrivalTrace.causes, ...bridge.causes],
        events: [...arrivalTrace.events, ...bridge.events],
        worldRenders: [...arrivalTrace.worldRenders, ...bridge.worldRenders],
      }
    : arrivalTrace
  if (bridge) {
    assert.deepEqual(
      [bridge.from, bridge.to, bridge.afterOrder],
      ['014', '015', arrivalTrace.order],
      'hillside bridge is detached from the recorded arrival',
    )
  }
  const landed = entering.worldRenders.find((draw) => draw.scene === 's006')
  const lastEnteringDraw = entering.worldRenders.findLast((draw) => draw.scene === 's006')
  const firstLeavingDraw = leaving.worldRenders.find((draw) => draw.scene === 's006')
  assert(
    landed && Number.isInteger(lastEnteringDraw.tick) && Number.isInteger(firstLeavingDraw?.tick),
  )
  assert(firstLeavingDraw.atMs > lastEnteringDraw.atMs)
  const source = game ? null : nativeSceneCache(trace, [leaving], 's006')
  const sceneRuntime = source && {
    s006: source.capture.saved,
    s004: nativeSceneCache(trace, precedingTraces, 's004').capture.saved,
  }
  const subjects = chaseSubjects(presentation, original, commands)
  const actors = startChaseActors(subjects, spriteProof)
  const incoming = (id, original) =>
    game
      ? predecessor.gs.allEventObjects.find((entry) => entry.id === original.id).scriptedFrame
      : sceneRuntime.s006.entities[id]?.motion?.gait?.phase
  const frames = Object.fromEntries(
    subjects.map(([id, original]) => {
      const phase = incoming(id, original)
      assert(Number.isInteger(phase), `${id}: live hillside origin phase missing`)
      return [id, phase % actors[id].period]
    }),
  )
  const gaps =
    firstLeavingDraw.tick > lastEnteringDraw.tick + 1
      ? [
          {
            issue: 'continuous-chase-advance-evidence-gap',
            from: { fragment: '014', tick: lastEnteringDraw.tick },
            to: { fragment: '015', tick: firstLeavingDraw.tick },
          },
        ]
      : []
  if (!gaps.length) {
    const exit = leaving.worldRenders.find((draw) => draw.scene !== 's006')
    assert(exit, '015 did not leave the hillside')
    for (const [id, definition] of subjects) {
      const actor = actors[id]
      const before = advanceChaseActor(
        entering,
        landed,
        Infinity,
        actor,
        id,
        definition,
        commands,
        game,
        '014',
      )
      const after = advanceChaseActor(
        leaving,
        { ...firstLeavingDraw, order: -1 },
        source?.capture.order ?? exit.order,
        actor,
        id,
        definition,
        commands,
        game,
        '015',
      )
      if (before.lastTick !== null && after.firstTick !== null) {
        assert.equal(
          after.firstTick,
          before.lastTick + 1,
          `${id}: hillside actor skipped a handoff tick`,
        )
      }
      assert.equal(incoming(id, definition), game ? actor.frame : actor.origin + actor.updates)
    }
  }
  return {
    sceneRuntime,
    frames,
    lineage: {
      status: gaps.length ? 'needs-review' : 'proved',
      actors: gaps.length ? {} : actors,
      findings: gaps,
      ...(source && {
        snapshotId: source.capture.snapshotId,
        captureOrder: source.capture.order,
        storeOrder: source.store.order,
        projectionOrder: source.projection.order,
      }),
    },
  }
}

// Original 0x4c ends in PAL_NPCWalkOneStep even at speed zero. Directional sprites
// advance within their facing group. For a non-directional sprite the whole RLE strip cycles.
export function verifyChaseCycle(
  views,
  trace,
  engine,
  source,
  predecessor,
  frames,
  playerTicks,
  sceneRuntime = predecessor.sceneRuntime,
) {
  const game = engine === 'game'
  const id = `e${source.id}`
  const group = source.nSpriteFrames
  const period = group || frames
  assert([0, 2].includes(group) && period > 1)
  const saved = game
    ? predecessor.gs.allEventObjects.find((e) => e.id === source.id)
    : sceneRuntime?.s006?.entities[id]
  const savedPhase = game
    ? saved.scriptedFrame
    : (saved?.motion?.gait?.phase ?? source.currentFrameNum)
  const entranceFrame = savedPhase % period
  const landing = trace.worldRenders.find((p) => p.scene === 's006')
  const events = trace.events.filter(
    (e) => e.sceneVisit === landing.sceneVisit && e.scene === 's006' && e.id === id,
  )
  const firstDraw = events.find((e) => e.kind === 'actor-render' && e.state.drawStatus === 'drawn')
  const loaded = events.filter((e) => e.kind === 'actor' && e.order < firstDraw?.order)
  const initial = game
    ? loaded.find((e) => e.source === 'commit:scene-materialized')
    : loaded.findLast((e) => e.tick === landing.tick)
  const rawPhase = (state) => (game ? state.frame : (state.frameDebug.gait ?? 0))
  const display = (state, phase) =>
    ['down', 'left', 'up', 'right'].indexOf(state.facing) * group + (phase % period)
  const steps = []
  const callers = game
    ? trace.causes.filter(
        (c) =>
          c.sceneVisit === landing.sceneVisit &&
          c.scene === 's006' &&
          c.actor === source.id &&
          c.phase === 'command' &&
          c.command?.opcode === 0x4c,
      )
    : []
  let problem
  const reject = (reason, event, expected, actual) => {
    problem ??= { reason, order: event?.order, tick: event?.tick, expected, actual }
  }
  if (
    !game &&
    (!Number.isInteger(saved?.motion?.gait?.phase) || saved.motion.gait.source !== 'hostile')
  )
    reject(
      '016 has no saved chase phase from the previous hillside visit',
      initial,
      'hostile gait',
      saved?.motion?.gait ?? null,
    )
  if (
    !initial ||
    rawPhase(initial.state) !== savedPhase ||
    (!game && initial.state.frameDebug.gaitOwner?.source !== 'hostile')
  )
    reject(
      'first logical phase differs from the incoming 016 save',
      initial,
      savedPhase,
      initial && rawPhase(initial.state),
    )
  let current
  let drawn = 0
  for (const e of events) {
    if (e.kind === 'actor') {
      current = e.state
      if (initial && e.order <= initial.order) continue
      const phase = rawPhase(current)
      if (game && e.source === 'commit:monsterChasePlayer') {
        const caller = callers[steps.length]
        if (
          caller?.tick !== e.tick ||
          caller?.ip !== Number(source.autoLabel.slice(2)) ||
          caller?.order >= e.order
        )
          reject('advance without the original chase command', e, source.autoLabel, caller?.ip)
        if (!e.before || phase !== (rawPhase(e.before) + 1) % period)
          reject(
            'wrong successor of the original chase phase',
            e,
            e.before && (rawPhase(e.before) + 1) % period,
            phase,
          )
        steps.push(e.tick)
      } else if (!game && e.before && phase !== rawPhase(e.before)) {
        const previous = rawPhase(e.before)
        // A directional enemy explicitly faces the party and resets its pose on contact.
        if (id === 'e165' && phase === 0 && !current.frameDebug.gaitOwner) continue
        if (phase !== previous + 1 || current.frameDebug.gaitOwner?.source !== 'hostile')
          reject(
            'wrong successor or owner of the native chase phase',
            e,
            (previous + 1) % period,
            phase,
          )
        steps.push(current.frameDebug.lastMovedWorldTick)
      }
    } else if (e.kind === 'actor-render' && e.state.drawStatus === 'drawn') {
      drawn++
      const expected = current && display(current, rawPhase(current))
      if (
        !current ||
        e.state.frame !== expected ||
        e.state.facing !== current.facing ||
        !equal(e.state.position, current.position)
      )
        reject(
          'submitted sprite disagrees with the chase phase at this native draw',
          e,
          expected,
          e.state.frame,
        )
    }
  }
  if (!drawn) reject('no native draw', undefined, 'native sprite', drawn)
  if (game && callers.length !== steps.length)
    reject(
      'not every original chase command advanced the counter',
      callers.at(-1),
      callers.length,
      steps.length,
    )
  if (id === 'e165') {
    if (steps.length)
      reject('contact enemy advanced after reaching the party', undefined, 0, steps.length)
  } else {
    const completed = new Set(steps)
    const missing = playerTicks.find((tick) => !completed.has(tick))
    const skipped = steps.find((tick, i) => i > 0 && tick !== steps[i - 1] + 1)
    if (
      completed.size !== steps.length ||
      steps.some((tick) => !Number.isInteger(tick)) ||
      missing !== undefined ||
      skipped !== undefined
    )
      reject(
        'a real interior walking tick lacked exactly one chase advance',
        undefined,
        missing ?? skipped,
        steps.length,
      )
  }
  if (problem) views.findings.push({ issue: 'hostile-chase-animation', id, ...problem })
  return {
    valid: !problem,
    entranceFrame,
    period,
    scheduledSteps: steps.length,
    interiorPlayerSteps: playerTicks.length,
    nativeDraws: drawn,
    firstTick: steps[0] ?? null,
    lastTick: steps.at(-1) ?? null,
  }
}
