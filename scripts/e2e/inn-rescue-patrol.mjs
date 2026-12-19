import { isDeepStrictEqual as equal } from 'node:util'
import { gameNpcRequestedFrame } from './game-pose-semantics.mjs'
import { patrolEffects, patrolFoot } from './inn-door-patrol.mjs'
import { foot, identifier } from './inn-rescue-frames.mjs'
import { renderedPoseEvidence } from './npc-transition-contract.mjs'
import { proveReforgeEventCull } from './reforge-viewport-evidence.mjs'
import { extendDoorRecording, proveDoorHandoff } from './temple-return-inn-door-patrol.mjs'

function patrolWidth([x, y, width, height], [cameraX, cameraY]) {
  if (y + height <= cameraY || y >= cameraY + 200) return 0
  return Math.max(0, Math.min(x + width, cameraX + 320) - Math.max(x, cameraX))
}

function patrolIndex(original, origin) {
  return [0, 1, 2, 3, 4].findIndex((index) => equal(patrolFoot(original, index), origin))
}

export function savedPatrolSeed(initial, trace, prior, original, game) {
  if (!initial?.cast.some((actor) => actor.id === 'e93')) return null
  const saved = game
    ? prior.gs.allEventObjects.find(({ id }) => id === 93)
    : prior.sceneRuntime.s004?.entities?.e93
  const position = game ? [saved?.x, saved?.y] : prior.world.script.entityPos.s004?.e93
  const origin = game ? position : position && foot([position.col, position.row])
  const facing = saved?.facing
  const layout = original.nSpriteFrames
  const savedIndex = patrolIndex(original, origin)
  if (savedIndex < 0 || !['down', 'left', 'right'].includes(facing) || layout !== 2) return null
  const phase =
    (game ? saved?.scriptedFrame : saved.fixedFrame) ??
    (saved.motion?.explicitAnimation ?? saved.motion?.walkPhase ?? 0) % layout
  const cause = trace.causes.find(
    (row) =>
      row.atMs <= initial.atMs &&
      row.scene === 's004' &&
      (game
        ? row.phase === 'auto-before' && row.actor === 93
        : row.phase === 'run-started' &&
          equal(row.self, { scene: 's004', entity: 'e93' }) &&
          row.author?.channel === 'auto' &&
          row.author?.behavior === 'default'),
  )
  if (!cause) return null
  const cursor = game ? saved.autoCursor : prior.sceneRuntime.s004.automatic?.e93?.cursor
  if (game) {
    const before = cause.before
    if (
      !cursor ||
      !equal([before.ip, before.idle], [cursor.ip, cursor.idleFrameCount]) ||
      !equal([before.position, before.facing, before.frame], [origin, facing, phase])
    )
      return null
  } else if (
    cursor?.behavior !== 'default' ||
    cursor.at?.stage !== 'patrol' ||
    cause.stage !== 'patrol' ||
    !cursor.resume ||
    !equal(cause.resume, cursor.resume) ||
    cause.digest !== cursor.resume.digest
  )
    return null

  return { origin, facing, cursor, phase, savedIndex, cause, causes: trace.causes }
}

const isPatrolState = (entry) =>
  entry.scene === 's004' && entry.id === 'e93' && entry.kind === 'actor'

export function livePatrolSeed(trace, previous, bridge, original, game, commands) {
  const extended = extendDoorRecording(previous, bridge)
  const patrol = proveDoorHandoff(extended, bridge, commands, original, game)
  const oldDraw = extended.worldRenders.at(-1)
  const newDraw = trace.worldRenders.find((entry) => entry.scene === 's004')
  const left = extended.causes
  const lastClock = left.findLast((row) => row.phase === 'clock')
  const firstClock = trace.causes.find((row) => row.phase === 'clock')
  if (
    !oldDraw ||
    !newDraw ||
    oldDraw.atMs >= newDraw.atMs ||
    lastClock?.scene !== 's004' ||
    firstClock?.scene !== 's004' ||
    firstClock.clock?.frameId !== lastClock.clock?.frameId + 1
  )
    return null

  const middle = (event) => event.sceneVisit === oldDraw.sceneVisit && event.order < oldDraw.order
  const seed = extended.events.findLast((entry) => isPatrolState(entry) && middle(entry))
  const owner = previous.causes.findLast(
    (row) =>
      row.scene === 's004' &&
      middle(row) &&
      (game
        ? row.phase === 'auto-before' && row.actor === 93
        : row.phase === 'run-started' &&
          equal(row.self, { scene: 's004', entity: 'e93' }) &&
          row.author?.channel === 'auto' &&
          row.author?.behavior === 'default' &&
          row.stage === 'patrol'),
  )
  const first = trace.causes.find(
    (row) =>
      row.scene === 's004' &&
      (game
        ? row.phase === 'auto-before' && row.actor === 93
        : row.occurrence?.timing === 'auto' &&
          equal(row.occurrence.self, { scene: 's004', entity: 'e93' })),
  )
  if (
    !seed ||
    !owner?.runId ||
    !first ||
    first.runId !== owner.runId ||
    first.activityId !== owner.activityId ||
    first.sceneVisit !== newDraw.sceneVisit ||
    left.some((row) => row.runId === owner.runId && row.phase === 'run-ended')
  )
    return null

  const { state } = seed
  const origin = game ? state.position : foot(state.position)
  const savedIndex = patrolIndex(original, origin)
  const debug = state.frameDebug
  const phase = game
    ? (state.localFrame ?? state.scriptedFrame ?? state.frame)
    : (debug?.override ?? (debug?.gait ?? debug?.explicit ?? 0) % 2)
  const cursor = game ? [state.auto, state.autoIp] : state.behavior?.auto?.cursor
  if (
    savedIndex < 0 ||
    !['down', 'left', 'right'].includes(state.facing) ||
    original.nSpriteFrames !== 2 ||
    !Number.isInteger(phase) ||
    (game
      ? state.auto !== original.autoLabel || !Number.isSafeInteger(state.autoIp)
      : cursor?.behavior !== 'default' ||
        cursor?.at?.stage !== 'patrol' ||
        debug?.authority !== 'world')
  )
    return null
  // Previous draws and owners remain independent native receipts. Shift only
  // the causal inputs compared against the new collector's local draw order.
  const rebased = -bridge.throughOrder - 1
  const causes = [
    ...left
      .filter(
        (row) =>
          row.scene === 's004' &&
          row.sceneVisit === oldDraw.sceneVisit &&
          row.order > oldDraw.order,
      )
      .map((row) => ({ ...row, sceneVisit: newDraw.sceneVisit, order: row.order + rebased })),
    ...trace.causes,
  ]
  const cause = { ...owner, sceneVisit: newDraw.sceneVisit, order: oldDraw.order + rebased }
  return {
    origin,
    facing: state.facing,
    cursor,
    phase,
    savedIndex,
    cause,
    causes,
    extended,
    ancestry: {
      patrol,
      ownerOrder: owner.order,
      drawOrder: oldDraw.order,
      fromFrame: lastClock.clock.frameId,
      toFrame: firstClock.clock.frameId,
    },
  }
}

// Project the script first. Neither the captured sprite nor the camera can
// decide which way the actor should have walked.
function patrolTrajectory(draws, effects, commands, original, seed) {
  const { facing, savedIndex } = seed
  let { phase } = seed
  const layout = original.nSpriteFrames
  const moves = []
  const history = new Map()
  let lastEffect = 0
  let currentFacing = facing
  let index = savedIndex
  let returning = index === 4 || (index > 0 && facing !== 'right')
  for (const draw of draws) {
    let step
    while (effects[lastEffect]?.order < draw.order) {
      const effect = effects[lastEffect++]
      if (effect.from !== index) return null
      if (effect.opcode === 20) {
        currentFacing = 'down'
        phase = commands[effect.ip].operands[0]
      } else {
        phase = (phase + 1) % layout
        if (effect.opcode !== 135) {
          const east = effect.opcode === 14
          if (step || east === returning) return null
          currentFacing = east ? 'right' : 'left'
          index += east ? 1 : -1
          if (index === 0 || index === 4) returning = index === 4
          step = { ...effect, position: patrolFoot(original, index), drawOrder: draw.order }
          moves.push(step)
        }
      }
    }
    history.set(draw.order, {
      position: patrolFoot(original, index),
      facing: currentFacing,
      frame: gameNpcRequestedFrame(layout, phase, currentFacing),
      effect: effects[lastEffect - 1],
    })
  }
  return { history, moves }
}

function checkedCulls(draws, history, passes, trace, sprite, game) {
  const lastPass = passes.at(-1)
  const byRender = new Map(passes.map((pass) => [pass.renderId, pass]))
  const resources = new Map(trace.resources.map((resource) => [resource.order, resource]))
  const cullPoses = new Map(
    game
      ? []
      : renderedPoseEvidence(trace, 'e93', 's004')
          .filter((pose) => pose.sceneVisit === lastPass.sceneVisit && pose.viewportCull)
          .map((pose) => [pose.renderId, pose]),
  )
  const culls = []
  for (const draw of draws) {
    const expected = history.get(draw.order)
    const state = draw.state
    const actual = game ? state.position : foot(state.position)
    const rect = state.geometry?.worldRect
    if (
      !state.visible ||
      !equal(actual, expected.position) ||
      state.facing !== expected.facing ||
      !rect?.every(Number.isFinite) ||
      rect[2] <= 0 ||
      rect[3] <= 0
    )
      return null
    const expectedFrame = expected.frame
    if (state.drawStatus === 'drawn') {
      const asset = game ? state.assetId : identifier(state.resourceAssetId)
      const resource = resources.get(state.frameResourceId)
      if (
        asset !== sprite ||
        state.frame !== expectedFrame ||
        !resource ||
        !equal(rect, [
          actual[0] - Math.floor(resource.width / 2),
          actual[1] + 7 - resource.height,
          resource.width,
          resource.height,
        ])
      )
        return null
    } else if (game) {
      const camera = byRender.get(draw.renderId)?.view.camera
      if (state.drawStatus !== 'not-drawn' || !camera || patrolWidth(rect, [camera.x, camera.y]))
        return null
    } else {
      const selected = state.viewportCull
      if (identifier(selected?.resourceAssetId) !== sprite) return null
      const throughRenderId = Math.min(draw.throughRenderId ?? draw.renderId, lastPass.renderId)
      for (let renderId = draw.renderId; renderId <= throughRenderId; renderId++) {
        const pose = cullPoses.get(renderId)
        const clock = byRender.get(renderId)
        if (
          !pose ||
          !proveReforgeEventCull(pose, clock, expectedFrame) ||
          patrolWidth(rect, [clock.view.camera.x, clock.view.camera.y])
        )
          return null
      }
      culls.push({
        renderId: draw.renderId,
        throughRenderId,
        drawOrder: draw.order,
        selectedFrame: selected.frame,
        selectedFrameResourceId: selected.selectedFrameResourceId,
      })
    }
  }
  return culls
}

// A single actor submission may cover several world passes. Check every
// visible slice against the corresponding camera before coalescing repeats.
function displayedPatrol(village, passes, draws, history, cameras, sprite) {
  const poses = []
  for (const row of village) {
    const camera = row.world.camera
    if (!cameras.some((point) => equal(camera, point))) return null
    const pose = row.cast.find(({ id }) => id === 'e93')
    const pass = passes.findLast(({ atMs }) => atMs <= row.atMs)
    if (!pass || !equal(camera, [pass.view.camera.x, pass.view.camera.y])) return null
    const draw = draws.findLast(
      ({ renderId, throughRenderId }) =>
        renderId <= pass.renderId && pass.renderId <= (throughRenderId ?? renderId),
    )
    if (!draw) return null
    const { state } = draw
    const { position, effect } = history.get(draw.order)
    const exposed = patrolWidth(state.geometry.worldRect, camera)
    if (!exposed) {
      if (pose) return null
      continue
    }
    if (
      !pose ||
      state.drawStatus !== 'drawn' ||
      !equal(pose.rect, state.geometry.worldRect) ||
      !equal(pose.position, position) ||
      pose.facing !== state.facing ||
      pose.frame !== state.frame ||
      pose.sprite !== sprite
    )
      return null
    if (draw.order !== poses.at(-1)?.drawOrder || exposed !== poses.at(-1)?.exposed)
      poses.push({
        position: pose.position,
        facing: pose.facing,
        pose: pose.frame,
        exposed,
        frame: row.id,
        atMs: row.atMs,
        drawOrder: draw.order,
        ...(effect && { sourceIp: effect.ip, causeOrder: effect.order }),
      })
  }
  return poses
}

export function entryPatrol(initial, rows, trace, original, commands, engine, seed) {
  const actor = initial?.cast.find(({ id }) => id === 'e93')
  if (
    !actor ||
    initial.scene !== 's004' ||
    actor.sprite !== 47 ||
    original.autoLabel !== 'L_36311' ||
    !seed
  )
    return null
  const game = engine === 'game'
  const { origin, facing, cursor, cause, causes, ancestry } = seed
  const village = rows.filter(
    (row) =>
      row.id >= initial.frame && row.world?.scene === 's004' && row.painted && !row.light.black,
  )
  const passes = trace.worldRenders.filter(
    ({ scene, sceneVisit, atMs }) =>
      scene === 's004' && sceneVisit === cause.sceneVisit && atMs <= village.at(-1).atMs,
  )
  const lastPass = passes.at(-1)
  const nextCamera = [initial.camera[0] + 16, initial.camera[1] - 8]
  if (!lastPass || !village.some(({ world }) => equal(world.camera, nextCamera))) return null
  const draws = trace.events.filter(
    (row) =>
      row.scene === 's004' &&
      row.sceneVisit === cause.sceneVisit &&
      row.id === 'e93' &&
      row.kind === 'actor-render' &&
      row.renderId <= lastPass.renderId,
  )
  if (!draws.length) return null
  const effects = patrolEffects({ causes }, cause, commands, draws.at(-1).order, game)
  if (!effects) return null
  const path = patrolTrajectory(draws, effects, commands, original, seed)
  if (!path) return null
  const { history, moves } = path
  const culls = checkedCulls(draws, history, passes, trace, actor.sprite, game)
  if (!culls) return null
  const poses = displayedPatrol(
    village,
    passes,
    draws,
    history,
    [initial.camera, nextCamera],
    actor.sprite,
  )
  if (!poses) return null
  return {
    origin,
    facing,
    cursor,
    scriptOrder: ancestry?.ownerOrder ?? cause.order,
    ...(ancestry && { ancestry, runId: cause.runId }),
    throughFrame: village.at(-1).id,
    moves,
    poses,
    culls,
  }
}
