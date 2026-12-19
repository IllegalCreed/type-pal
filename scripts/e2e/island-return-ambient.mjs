import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { gameNpcRequestedFrame } from './game-pose-semantics.mjs'
import { asset, nativeActorFrame } from './island-return-frames.mjs'
import { renderedPoseEvidence } from './npc-transition-contract.mjs'
import {
  indexWaitReceipts,
  verifyOpeningWaitReceipt,
  verifyReforgeWorldPaintInterval,
} from './opening-hold-intent.mjs'
import { proveReforgeEventCull } from './reforge-viewport-evidence.mjs'
import { verifyRuntimeHandoffs } from './runtime-handoff-contract.mjs'
import { foot } from './story-world-frames.mjs'
export const originalCommand = (event) => event.occurrence?.command?.command
export function townEntryPatrol(handoff, trace, save, engine, previousCache) {
  const first = handoff?.firstVisible
  const npc = first?.cast.find(({ id }) => id === 'e93')
  if (!npc || npc.sprite !== 47) return null
  const game = engine === 'game'
  const cached = previousCache?.stored.saved ?? save.sceneRuntime?.s004
  const entity = game ? save.gs.allEventObjects.find(({ id }) => id === 93) : cached?.entities?.e93
  const rfPosition = !game && save.world.script.entityPos.s004?.e93
  const origin = game
    ? [entity?.x, entity?.y]
    : rfPosition && foot([rfPosition.col, rfPosition.row])
  const phase = game
    ? entity?.scriptedFrame
    : (entity?.fixedFrame ??
      (entity?.motion?.explicitAnimation ?? entity?.motion?.walkPhase ?? 0) % 2)
  if (
    !entity ||
    !Number.isInteger(phase) ||
    !equal(origin, npc.position) ||
    entity.facing !== npc.facing ||
    npc.frame !== gameNpcRequestedFrame(2, phase, npc.facing)
  )
    return null
  const pass = trace.worldRenders.findLast(
    ({ scene, atMs }) => scene === 's004' && atMs <= first.atMs,
  )
  if (!pass || !equal(first.camera, [pass.view.camera.x, pass.view.camera.y])) return null
  const draw = trace.events.findLast(
    (row) =>
      row.sceneVisit === pass.sceneVisit &&
      row.scene === 's004' &&
      row.id === 'e93' &&
      row.kind === 'actor-render' &&
      row.renderId <= pass.renderId &&
      (row.throughRenderId ?? row.renderId) >= pass.renderId,
  )
  if (
    !draw ||
    draw.state.drawStatus !== 'drawn' ||
    !equal(draw.state.geometry?.worldRect, npc.rect) ||
    npc.frame !== draw.state.frame ||
    npc.facing !== draw.state.facing ||
    !equal(origin, game ? draw.state.position : foot(draw.state.position))
  )
    return null
  const cause = trace.causes.find(
    (row) =>
      row.scene === 's004' &&
      row.sceneVisit === pass.sceneVisit &&
      (game
        ? row.phase === 'auto-before' && row.actor === 93
        : row.phase === 'run-started' &&
          row.author?.entity === 'e93' &&
          row.author.channel === 'auto' &&
          row.author.behavior === 'default'),
  )
  const cursor = game ? entity.autoCursor : cached?.automatic?.e93?.cursor
  if (!cause || !cursor) return null
  if (game) {
    if (
      entity.autoLabel !== 'L_36311' ||
      !equal([cause.before?.ip, cause.before?.idle], [cursor.ip, cursor.idleFrameCount]) ||
      !equal(
        [cause.before?.position, cause.before?.facing, cause.before?.frame],
        [origin, entity.facing, phase],
      )
    )
      return null
  } else if (
    cursor.at?.stage !== 'patrol' ||
    !cursor.resume ||
    cause.stage !== 'patrol' ||
    !equal(cause.resume, cursor.resume)
  )
    return null
  return { pose: npc, cursor, drawOrder: draw.order, resumedAtOrder: cause.order }
}

function verifyTownAmbientRestore(trace, predecessor, worldDraw, rendered, events, previousCache) {
  assert(worldDraw && rendered?.pose, 'town restore lacks a native reveal')
  const { scene, sceneVisit } = worldDraw
  const id = rendered.pose.id
  const saved = previousCache?.stored.saved ?? predecessor.sceneRuntime?.[scene]
  const priorPose = saved?.entities[id]
  const priorAutomatic = saved?.automatic[id]
  assert(priorPose && priorAutomatic?.cursor.resume, 'town pose or cursor not saved by 018')

  const handoffs = previousCache
    ? verifyRuntimeHandoffs(
        {
          causes: trace.causes.filter(
            (row) =>
              row.scene === scene &&
              row.sceneVisit === sceneVisit &&
              (/^runtime-(projection-|wait-)/u.test(row.phase) ||
                /^wait-/u.test(row.phase) ||
                row.phase === 'command' ||
                row.phase === 'motion-slot-committed' ||
                row.phase === 'cadence' ||
                row.phase === 'clock'),
          ),
        },
        { previousCache },
      )
    : verifyRuntimeHandoffs(trace)
  const projections = handoffs.projections.filter(
    (row) => row.scene === scene && row.sceneVisit === sceneVisit && row.endOrder < worldDraw.order,
  )
  assert.equal(projections.length, 1, 'town pose has no unique actual projection')
  const [projection] = projections
  const snapshot = handoffs.snapshots.find(({ snapshotId }) => snapshotId === projection.snapshotId)
  assert.equal(
    snapshot?.phase,
    previousCache ? 'runtime-stored' : 'runtime-loaded',
    'town projection did not come from the native predecessor',
  )
  assert.deepEqual(snapshot.saved.entities[id], priorPose, 'town projected a different saved pose')
  assert.deepEqual(
    snapshot.saved.automatic[id],
    priorAutomatic,
    'town projected a different saved wait or cursor',
  )
  const poseOrder = projection.poseReceipts?.find(({ entity }) => entity === id)?.order
  const ready = events.find((row) => row.source === 'commit:scene-ready')
  assert(
    ready && poseOrder < ready.order && ready.order < worldDraw.order,
    'town pose was not ready before the reveal',
  )
  assert.deepEqual(
    [ready.state.frame, ready.state.frameDebug?.override, ready.state.facing],
    [priorPose.fixedFrame, priorPose.fixedFrame, priorPose.facing],
    'town ready pose does not equal the saved phase',
  )

  const causes = trace.causes
  const runs = causes.filter(
    (row) =>
      row.scene === scene &&
      row.sceneVisit === sceneVisit &&
      row.phase === 'run-started' &&
      row.author?.entity === id &&
      row.author.channel === 'auto' &&
      row.author.behavior === 'default',
  )
  assert.equal(runs.length, 1, 'town restore lacks its actual automatic invocation')
  const [run] = runs
  assert(run.order > worldDraw.order, 'town automatic phase advanced before the first reveal')
  assert.deepEqual(
    run.resume,
    priorAutomatic.cursor.resume,
    'town resumed a different saved cursor',
  )
  const setter = causes.find((event) => {
    const command = originalCommand(event)
    return (
      event.runId === run.runId &&
      event.phase === 'command' &&
      command?.kind === 'setEntityFrame' &&
      equal(command.target, { scene, entity: id }) &&
      command.frame !== priorPose.fixedFrame
    )
  })
  assert(setter, 'town resumed without its first changed frame command')

  const consumed = handoffs.consumed.filter(
    (event) => event.origin?.snapshotId === projection.snapshotId && event.entity === id,
  )
  assert.equal(
    consumed.length,
    priorAutomatic.wait ? 1 : 0,
    'town saved wait consumption is incomplete',
  )
  const [remainder] = consumed
  const timers = causes.filter(
    (event) =>
      event.runId === run.runId && event.phase === 'wait-start' && event.order < setter.order,
  )
  if (remainder) {
    assert(
      remainder.runId === run.runId && remainder.order < setter.order,
      'town consumed the wait on another invocation',
    )
    if (remainder.waitId !== null)
      assert(
        timers.some(({ waitId }) => waitId === remainder.waitId),
        'town remainder has no actual timer',
      )
  }
  const waits = timers.map((timer) => {
    const receipt = verifyOpeningWaitReceipt(timer, causes, trace.worldRenders, undefined, handoffs)
    return { start: timer.order, end: receipt.end.order, ms: timer.ms }
  })
  const passes = trace.worldRenders.filter(
    (row) => row.scene === scene && row.sceneVisit === sceneVisit,
  )
  const byId = new Map(
    renderedPoseEvidence(trace, id, scene)
      .filter((row) => row.sceneVisit === sceneVisit)
      .map((row) => [row.renderId, row]),
  )
  const seed = passes.filter((row) => row.order < setter.order)
  assert(seed.includes(worldDraw), 'town restore lacks its initial native world paint')
  assert(
    seed
      .filter(({ order }) => order > run.order)
      .every(({ order }) => waits.some((wait) => wait.start < order && order < wait.end)),
    'town painted an unexplained frame after the saved phase resumed',
  )
  for (const pass of seed) {
    const pose = byId.get(pass.renderId)
    assert(
      pass.order > projection.endOrder && pose?.visible,
      'town world was drawn before its saved pose was ready',
    )
    assert.deepEqual(
      [foot(pose.position), pose.facing, pose.geometry?.worldRect],
      [rendered.pose.position, priorPose.facing, rendered.pose.rect],
      'town pose shifted before the first automatic change',
    )
    assert(
      pose.drawStatus === 'drawn'
        ? pose.frame === priorPose.fixedFrame &&
            asset(pose.resourceAssetId ?? pose.assetId) === rendered.pose.sprite
        : proveReforgeEventCull(pose, pass, priorPose.fixedFrame),
      'town published a different initial frame before automatic motion',
    )
  }
  const completion = causes.find(
    (event) =>
      event.phase === 'leaf-completed' &&
      event.runId === setter.runId &&
      event.occurrence?.id === setter.occurrence.id,
  )
  const next = passes.find((pass) => pass.order > setter.order)
  const nextPose = byId.get(next?.renderId)
  assert(
    completion && nextPose?.visible && completion.order < next.order,
    'town change lacks its next native paint',
  )
  assert.deepEqual(
    [foot(nextPose.position), nextPose.facing],
    [rendered.pose.position, priorPose.facing],
    'town shifted when its restored phase advanced',
  )
  const nextFrame = originalCommand(setter).frame
  assert(
    nextPose.drawStatus === 'drawn'
      ? nextPose.frame === nextFrame
      : proveReforgeEventCull(nextPose, next, nextFrame),
    'town first automatic frame did not appear on the next native paint',
  )
  return {
    handoffs,
    restore: {
      ready: ready.order,
      projected: poseOrder,
      snapshot: snapshot.order,
      resumed: run.order,
      remainingMs: remainder?.remainingMs ?? null,
      waits,
      firstDraw: seed[0].order,
      firstChangedDraw: next.order,
      setter: setter.order,
      activeMs: setter.clock.now - run.clock.now,
    },
  }
}

function proveTownFrameInterval(previous, next, expectedMs, trace, waitIndex, handoffs) {
  assert(previous?.runId && previous.runId === next?.runId, 'town frame changed invocation')
  const timers = waitIndex
    .through(previous.order, next.order)
    .filter((event) => event.phase === 'wait-start' && event.runId === previous.runId)
  assert(timers.length, 'town frame interval lacks its authored wait')
  // The script owns the period. The timer can spend the preceding pose's
  // late wake only if runtimeWaitHistory proved that exact amount and owner.
  let authoredMs = 0
  const waits = timers.map((timer) => {
    const consumed = handoffs?.consumed.find((row) => row.waitId === timer.waitId)
    assert(consumed && !consumed.origin, 'town pose lacks a live automatic wait')
    authoredMs += consumed.durationMs
    const receipt = verifyOpeningWaitReceipt(
      timer,
      trace.causes,
      trace.worldRenders,
      undefined,
      handoffs,
      { waitIndex },
    )
    assert(receipt.end.order < next.order, 'town frame changed before its wait settled')
    return timer.waitId
  })
  assert.equal(authoredMs, expectedMs, 'town pose differs from the authored period')
  const first = waitIndex.nextDraw(previous.order)
  const last = waitIndex.nextDraw(next.order)
  assert.equal(
    first?.causalFrame.frameId,
    previous.clock.frameId,
    'town first pose missed its draw',
  )
  assert.equal(last?.causalFrame.frameId, next.clock.frameId, 'town next pose missed its draw')
  const activeMs = next.clock.now - previous.clock.now
  return { activeMs, waits, first, last }
}

export function inspectRevealAmbient(
  rows,
  trace,
  handoff,
  engine,
  source,
  issue,
  predecessor,
  previousCache,
) {
  const game = engine === 'game'
  const { id: actor, entity, original, periods } = source.ambient[handoff.id]
  const first = handoff.firstVisible
  const canvas = rows.find(({ id }) => id === first?.frame)
  const resource = canvas?.cast.find(({ id }) => id === actor)?.frameResourceId
  const rendered = resource != null && nativeActorFrame(trace, first, actor, engine, resource)
  const worldDraw = trace.worldRenders.find(({ order }) => order === rendered?.pass)
  const entry = Number(original.autoLabel.slice(2))
  const paintedSprite = Number(entity.sprite.split('-').at(-1))
  const withinVisit = (row) =>
    row.scene === first?.scene && row.sceneVisit === worldDraw?.sceneVisit
  const events = trace.events.filter(
    (row) =>
      withinVisit(row) && row.kind === 'actor' && row.id === actor && row.state.frame != null,
  )
  const townRestore = !game && actor === 'e86'
  let town, restoreError
  if (townRestore) {
    try {
      town = verifyTownAmbientRestore(
        trace,
        predecessor,
        worldDraw,
        rendered,
        events,
        previousCache,
      )
    } catch (error) {
      restoreError = error.message
    }
  }
  const restore = town?.restore
  // Before the verified ready commit the entity model is still being assembled.
  const observed = restore ? events.filter(({ order }) => order >= restore.ready) : events
  const changes = observed.filter(
    (row, index) => row.state.frame !== observed[index - 1]?.state.frame,
  )
  const causes = trace.causes.filter(withinVisit)
  const ticks = new Map()
  if (game)
    for (const row of causes)
      if (row.phase === 'auto-batch-start' && !ticks.has(row.tick)) ticks.set(row.tick, ticks.size)
  const binding = (row) => {
    if (!game && actor === 'e203')
      return row.state.frameDebug?.action === row.state.frame &&
        row.state.frameDebug.override == null
        ? row.order
        : null
    return causes.findLast((cause) => {
      if (cause.order >= row.order || cause.phase !== 'command' || row.atMs - cause.atMs > 40)
        return false
      const cmd = originalCommand(cause)
      return game
        ? cause.channel === 'auto' &&
            cause.actor === original.id &&
            source.commands[cause.ip]?.opcode === 20 &&
            source.commands[cause.ip].operands[0] === row.state.frame &&
            equal(cause.command, source.commands[cause.ip])
        : cmd?.kind === 'setEntityFrame' &&
            cmd.frame === row.state.frame &&
            equal(cmd.target, { scene: first.scene, entity: actor }) &&
            causes.some(
              ({ phase, author, runId }) =>
                phase === 'run-started' &&
                runId === cause.runId &&
                author?.channel === 'auto' &&
                author.entity === actor &&
                author.behavior === 'default',
            )
    })?.order
  }
  const expectedPosition = [original.x, original.y]
  const bindings = changes.map(binding)
  const byOrder = new Map(causes.map((event) => [event.order, event]))
  const timerIndex = townRestore && indexWaitReceipts(trace.causes, trace.worldRenders)
  const cadence = changes.slice(1).map((row, index) => {
    const previous = changes[index]
    const frame = row.state.frame
    const from = previous.state.frame
    const expectedMs = periods.get(`${from}/${frame}`)
    const wallMs = row.atMs - previous.atMs
    const cause = bindings[index + 1]
    const base = { from, frame, order: row.order, cause, wallMs, expectedMs }
    if (game) return { ...base, activeMs: (ticks.get(row.tick) - ticks.get(previous.tick)) * 100 }
    if (!townRestore) return { ...base, activeMs: wallMs }
    if (index === 0) return { ...base, activeMs: restore?.activeMs }
    try {
      const { activeMs, waits, first, last } = proveTownFrameInterval(
        byOrder.get(bindings[index]),
        byOrder.get(cause),
        expectedMs,
        trace,
        timerIndex,
        town?.handoffs,
      )
      const delivery =
        Math.abs(wallMs - expectedMs) > 45
          ? verifyReforgeWorldPaintInterval(trace, first, last)
          : undefined
      return { ...base, activeMs, waits, delivery }
    } catch (error) {
      return { ...base, timingError: error.message }
    }
  })
  const frames = new Set([...periods.keys()].flatMap((edge) => edge.split('/').map(Number)))
  const proof =
    rendered?.pose &&
    worldDraw &&
    equal(
      [rendered.pose.position, rendered.pose.facing, rendered.pose.sprite],
      [expectedPosition, 'down', paintedSprite],
    ) &&
    frames.has(rendered.pose.frame) &&
    events.every(
      ({ state }) =>
        state.visible &&
        state.facing === 'down' &&
        state.sprite === paintedSprite &&
        equal(game ? state.position : foot(state.position), expectedPosition),
    ) &&
    cadence.length >= 3 &&
    (!townRestore || restore?.setter === cadence[0].cause) &&
    cadence.every(
      ({ expectedMs, activeMs, cause }, index) =>
        Number.isInteger(expectedMs) && cause && (!index || Math.abs(activeMs - expectedMs) <= 45),
    )
  if (!proof) {
    issue('unproved-ambient-pose-or-cadence-at-scene-reveal', null, {
      id: actor,
      scene: first?.scene,
      rendered,
      cadence,
      ...(restoreError ? { restoreError } : {}),
    })
    return null
  }
  return { actor, rendered, source: entry, cadence, ...(restore ? { restore } : {}) }
}
