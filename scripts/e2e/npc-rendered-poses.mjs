import assert from 'node:assert/strict'
import { canonicalPosition } from './coordinate-evidence.mjs'
import { gameNpcDrawEligible } from './game-pose-semantics.mjs'
import { movementDrawOpportunity } from './movement-draw-opportunity.mjs'
import { actorTransitions, compactChanges, movementTransitions } from './npc-observation.mjs'
import { proveReforgeEventCull } from './reforge-viewport-evidence.mjs'

// Project the world sprite bounds through the recorded camera and canvas transform.
// Intersection alone does not prove that a native draw call ran.
export function screenProjection(geometry, view) {
  if (
    !geometry ||
    !Array.isArray(geometry.worldRect) ||
    geometry.worldRect.length !== 4 ||
    !view?.camera ||
    !Array.isArray(view.canvasSize) ||
    view.canvasSize.length !== 2 ||
    !Array.isArray(view.transform) ||
    view.transform.length !== 6
  )
    return null
  const [worldX, worldY, width, height] = geometry.worldRect,
    cameraX = Array.isArray(view.camera) ? view.camera[0] : view.camera.x,
    cameraY = Array.isArray(view.camera) ? view.camera[1] : view.camera.y
  if (
    ![worldX, worldY, width, height, cameraX, cameraY, ...view.canvasSize, ...view.transform].every(
      Number.isFinite,
    ) ||
    width <= 0 ||
    height <= 0 ||
    view.canvasSize.some((size) => size <= 0)
  )
    return null
  const [a, b, c, d, e, f] = view.transform
  const determinant = a * d - b * c
  if (!Number.isFinite(determinant) || determinant === 0) return null
  let x = worldX - cameraX,
    y = worldY - cameraY
  if (view.pixelRounding === 'round-after-camera') {
    x = Math.round(x)
    y = Math.round(y)
  }
  const corners = [
      [x, y],
      [x + width, y],
      [x, y + height],
      [x + width, y + height],
    ].map(([u, v]) => [a * u + c * v + e, b * u + d * v + f]),
    left = Math.min(...corners.map(([u]) => u)),
    top = Math.min(...corners.map(([, v]) => v)),
    right = Math.max(...corners.map(([u]) => u)),
    bottom = Math.max(...corners.map(([, v]) => v))
  if (
    !corners.flat().every(Number.isFinite) ||
    ![right - left, bottom - top].every((size) => Number.isFinite(size) && size > 0)
  )
    return null
  return {
    rect: [left, top, right - left, bottom - top],
    screenVisible: right > 0 && bottom > 0 && left < view.canvasSize[0] && top < view.canvasSize[1],
  }
}

/** Actual completed renders, including every pose change without a position commit. */
export function renderedPoseEvidence(trace, id, onlyScene) {
  return (trace.events ?? [])
    .filter(
      (event) =>
        event.kind === 'actor-render' &&
        event.source === 'render:world' &&
        event.id === id &&
        (!onlyScene || event.scene === onlyScene),
    )
    .sort((a, b) => a.order - b.order)
    .flatMap((event) => {
      const pose = {
        sceneVisit: event.sceneVisit ?? null,
        scene: event.scene,
        position: canonicalPosition(event.state.position),
        facing: event.state.facing,
        frame: event.state.frame,
        visible: event.state.visible,
        frameSource: event.state.frameSource ?? null,
        assetId: event.state.assetId ?? null,
        resourceAssetId: event.state.resourceAssetId ?? null,
        frameResourceId: event.state.frameResourceId ?? null,
        spriteSource: event.state.spriteSource ?? null,
        drawStatus: event.state.drawStatus ?? null,
        geometry: event.state.geometry ?? null,
        ...(event.state.viewportCull ? { viewportCull: event.state.viewportCull } : {}),
      }
      const project = (clock, identity = clock) => {
        const projected = screenProjection(pose.geometry, clock.view)
        const provedViewportCull = proveReforgeEventCull({ ...identity, ...pose }, clock)
        const [col, row] = pose.position ?? []
        const nativeGameCulled =
          projected?.screenVisible === true &&
          id !== 'party' &&
          pose.visible === true &&
          pose.drawStatus === 'not-drawn' &&
          pose.geometry &&
          clock.view?.pixelRounding === 'unrounded' &&
          !gameNpcDrawEligible([16 * (col - row), 8 * (col + row)], pose.geometry, clock.view)
        return {
          ...(provedViewportCull ? { provedViewportCull } : {}),
          screenVisible:
            provedViewportCull || nativeGameCulled ? false : (projected?.screenVisible ?? null),
          screenRect: projected?.rect ?? null,
        }
      }
      if (event.throughRenderId === undefined) {
        const clock =
          pose.viewportCull && trace.worldRenders?.find((row) => row.renderId === event.renderId)
        return [
          {
            ...pose,
            ...(clock ? project(clock, event) : {}),
            order: event.order,
            atMs: event.atMs,
            tick: event.tick ?? null,
            renderId: event.renderId ?? null,
          },
        ]
      }
      const clocks = (trace.worldRenders ?? []).filter(
        (clock) => clock.renderId >= event.renderId && clock.renderId <= event.throughRenderId,
      )
      assert(
        Number.isSafeInteger(event.renderId) &&
          Number.isSafeInteger(event.throughRenderId) &&
          event.throughRenderId >= event.renderId &&
          clocks.length === event.throughRenderId - event.renderId + 1 &&
          clocks.every(
            (clock, index) =>
              clock.renderId === event.renderId + index &&
              clock.sceneVisit === event.sceneVisit &&
              clock.scene === event.scene,
          ) &&
          clocks[0].tick === event.tick &&
          clocks[0].atMs === event.atMs &&
          clocks.at(-1).order === event.throughOrder &&
          clocks.at(-1).atMs === event.throughAtMs,
        `incomplete render span: ${id} at order ${event.order}`,
      )
      return clocks.map((clock, index) => ({
        ...pose,
        ...project(clock),
        order: index === 0 ? event.order : clock.order,
        atMs: clock.atMs,
        tick: clock.tick,
        renderId: clock.renderId,
      }))
    })
    .filter(
      (event) =>
        !trace.renderScope ||
        (event.order > trace.renderScope.afterOrder &&
          event.order <= trace.renderScope.throughOrder),
    )
}

export function renderedPoseSequence(evidence, anchor, overlays = []) {
  // Compare pose changes independently of browser render frequency. The full
  // raw evidence retains every hold and clock for the cadence contract.
  return compactChanges(
    evidence
      .filter(({ screenVisible, order }) => screenVisible !== false || order === anchor)
      .map(({ scene, facing, frame, visible, order }) => ({
        scene,
        facing,
        frame: overlays.find((entry) => entry.order === order)?.suspendedFrame ?? frame,
        visible,
      })),
  )
}

export function comparablePoseWindows(game, reforge, leftMoves, rightMoves, alignedMoves) {
  if (alignedMoves) return [{ kind: 'complete-route', game, reforge }]
  const windows = [],
    pathKey = ({ scene, from, to }) => JSON.stringify({ scene, from, to })
  if (
    leftMoves.length &&
    rightMoves.length &&
    JSON.stringify([leftMoves[0].scene, leftMoves[0].from]) ===
      JSON.stringify([rightMoves[0].scene, rightMoves[0].from])
  )
    windows.push({
      kind: 'before-first-move',
      game: game.filter((event) => event.order < leftMoves[0].order),
      reforge: reforge.filter((event) => event.order < rightMoves[0].order),
    })
  for (let i = 0; i < Math.min(leftMoves.length, rightMoves.length); i++) {
    if (pathKey(leftMoves[i]) !== pathKey(rightMoves[i])) break
    // Both next commits must exist. An unmatched stationary tail has no shared
    // closing boundary and cannot stand in for the other engine's moving window.
    if (!leftMoves[i + 1] || !rightMoves[i + 1]) break
    const between = (events, moves) =>
      events.filter(
        (event) =>
          event.order >= moves[i].order &&
          event.order < moves[i + 1].order &&
          event.scene === moves[i].scene &&
          event.sceneVisit === moves[i].sceneVisit,
      )
    windows.push({
      kind: 'shared-move',
      from: leftMoves[i].from,
      to: leftMoves[i].to,
      game: between(game, leftMoves),
      reforge: between(reforge, rightMoves),
    })
  }
  return windows
}

export function renderEvidenceSource(evidence) {
  if (!evidence.length) return { observed: false, invalid: [] }
  const invalid = evidence
    .filter(
      ({
        frame,
        frameSource,
        drawStatus,
        geometry,
        screenVisible,
        viewportCull,
        provedViewportCull,
      }) =>
        (viewportCull && !provedViewportCull) ||
        (geometry !== null && screenVisible === null) ||
        !(
          (frameSource === 'drawn' &&
            drawStatus === 'drawn' &&
            Number.isSafeInteger(frame) &&
            frame >= 0) ||
          (frameSource === 'none' && drawStatus === 'not-drawn' && frame === null)
        ),
    )
    .map(({ order, frame, frameSource, drawStatus }) => ({ order, frame, frameSource, drawStatus }))
  return { observed: true, invalid }
}

function renderedHolds(evidence) {
  const holds = []
  for (const event of evidence) {
    const pose = {
        scene: event.scene,
        position: event.position,
        facing: event.facing,
        frame: event.frame,
        visible: event.visible,
      },
      previous = holds.at(-1)
    if (
      previous?.sceneVisit === event.sceneVisit &&
      JSON.stringify(previous.pose) === JSON.stringify(pose)
    )
      continue
    if (
      previous &&
      previous.sceneVisit === event.sceneVisit &&
      previous.pose.scene === event.scene
    ) {
      previous.endOrder = event.order
      previous.endAtMs = event.atMs
      previous.elapsedMs =
        Number.isFinite(event.atMs) && Number.isFinite(previous.atMs) && event.atMs >= previous.atMs
          ? event.atMs - previous.atMs
          : null
      previous.ticks =
        Number.isSafeInteger(event.tick) &&
        Number.isSafeInteger(previous.tick) &&
        event.tick >= previous.tick
          ? event.tick - previous.tick
          : null
    }
    holds.push({
      pose,
      sceneVisit: event.sceneVisit,
      order: event.order,
      atMs: event.atMs,
      tick: event.tick,
      // A scene's first observed pose may have started before recording. Neither
      // this left-open hold nor a final right-open hold has a known full duration.
      startKnown:
        !!previous &&
        previous.sceneVisit === event.sceneVisit &&
        previous.pose.scene === event.scene,
      endOrder: null,
      endAtMs: null,
      elapsedMs: null,
      ticks: null,
    })
  }
  return holds
}

export function compareRenderedHolds(game, reforge, id) {
  const left = renderedHolds(game),
    right = renderedHolds(reforge),
    poses = (holds) => holds.map(({ pose }) => pose)
  // Never zip unaligned poses or use equal total dwell as proof of equal authored
  // waits: an input wait could compensate a missing authored wait. The raw holds
  // remain diagnostic evidence until their timing responsibilities are captured.
  const alignedPoses = JSON.stringify(poses(left)) === JSON.stringify(poses(right))
  const bounded = (holds) =>
      holds.filter(({ startKnown, endOrder }) => startKnown && endOrder !== null),
    a = bounded(left),
    b = bounded(right)
  if (!a.length && !b.length) return []
  if ([...a, ...b].some(({ elapsedMs }) => elapsedMs === null))
    return [{ type: 'evidence-gap', id, field: 'render-hold-clock', game: a, reforge: b }]
  // frameNum and motion.worldTick are not the same clock. Even equal tick
  // differences can hide different elapsed draw durations. Keep the observation
  // unresolved until authored timing, typing, input dwell and presentation delay
  // are attributed; neither invent a timing tolerance nor call this an NPC bug.
  return [
    {
      type: 'evidence-gap',
      id,
      field: 'render-hold-attribution',
      alignedPoses,
      clocks: {
        elapsedMs: 'engine-local performance.now draw intervals, not authored wait durations',
        gameTicks: 'frameNum',
        reforgeTicks: 'motion.worldTick',
      },
      game: a,
      reforge: b,
    },
  ]
}

export function movementFrameEvidence(trace, id, onlyScene) {
  const events = actorTransitions(trace, id, onlyScene),
    moves = movementTransitions(trace, id, onlyScene).filter(
      (move) => events.find((event) => event.order === move.order)?.state.visible !== false,
    ),
    renders = renderedPoseEvidence(trace, id, onlyScene),
    sceneBoundaries = (trace.events ?? [])
      .filter((event) => event.kind === 'scene')
      .sort((a, b) => a.order - b.order)
  return moves.map((move, index) => {
    // A commit may still carry the previous render's cache. Both engines need a real render
    // at this exact position before the next move, including when its frame index is unchanged.
    const sceneEnd = sceneBoundaries.find((event) => event.order > move.order)?.order ?? Infinity,
      nextDraw = trace.worldRenders?.find((event) => event.order > move.order),
      frameEvent = renders.find(
        (event) =>
          event.scene === move.scene &&
          (event.sceneVisit ?? null) === move.sceneVisit &&
          event.order >= move.order &&
          event.order < Math.min(moves[index + 1]?.order ?? Infinity, sceneEnd) &&
          (!trace.worldRenders || event.renderId === nextDraw?.renderId) &&
          JSON.stringify(event.position) === JSON.stringify(move.to),
      )
    return {
      order: move.order,
      position: move.to,
      renderOrder: frameEvent?.order ?? null,
      frame: frameEvent?.visible === false ? null : (frameEvent?.frame ?? null),
      draw: frameEvent ?? null,
      opportunity: frameEvent ? null : movementDrawOpportunity(trace, move),
    }
  })
}

export function movementFrameParity(gameTrace, reforgeTrace, id, onlyScene, commonPrefixOnly) {
  let game = movementFrameEvidence(gameTrace, id, onlyScene),
    reforge = movementFrameEvidence(reforgeTrace, id, onlyScene)
  if (commonPrefixOnly) {
    const left = movementTransitions(gameTrace, id, onlyScene),
      right = movementTransitions(reforgeTrace, id, onlyScene),
      pathKey = ({ scene, from, to }) => JSON.stringify({ scene, from, to }),
      gameByOrder = new Map(game.map((step) => [step.order, step])),
      reforgeByOrder = new Map(reforge.map((step) => [step.order, step]))
    game = []
    reforge = []
    for (let i = 0; i < Math.min(left.length, right.length); i++) {
      if (pathKey(left[i]) !== pathKey(right[i])) break
      const a = gameByOrder.get(left[i].order),
        b = reforgeByOrder.get(right[i].order)
      if (!a && !b) continue // Neither side draws this hidden movement.
      game.push(a ?? { order: left[i].order, position: left[i].to, renderOrder: null, frame: null })
      reforge.push(
        b ?? { order: right[i].order, position: right[i].to, renderOrder: null, frame: null },
      )
    }
    // Only the first actual draw bound to each exact shared commit is comparable here.
    // A shorter route's later stationary tail is not the other route's pre-divergence window.
    // The unmatched remainder remains an explicit movement-leg-alignment evidence gap.
  }
  const culled = game.map((step, index) => {
    const a = step.draw,
      b = reforge[index]?.draw
    return !!(
      a &&
      b &&
      a.scene === b.scene &&
      a.sceneVisit !== null &&
      b.sceneVisit !== null &&
      JSON.stringify(a.position) === JSON.stringify(b.position) &&
      a.facing === b.facing &&
      [a, b].every(
        (draw) =>
          draw.visible === true &&
          draw.screenVisible === false &&
          draw.geometry &&
          !renderEvidenceSource([draw]).invalid.length,
      )
    )
  })
  const equivalentSteps = game.map(
    (step, index) =>
      !!(
        culled[index] ||
        step.opportunity ||
        reforge[index]?.opportunity ||
        step.frame === reforge[index]?.frame
      ),
  )
  return {
    game,
    reforge,
    equivalentSteps,
    culled: game.flatMap((step, index) =>
      culled[index]
        ? [{ position: step.position, game: step.draw, reforge: reforge[index].draw }]
        : [],
    ),
    opportunities: game.flatMap((step, index) =>
      step.opportunity || reforge[index]?.opportunity
        ? [
            {
              position: step.position,
              game: step.opportunity,
              reforge: reforge[index]?.opportunity ?? null,
            },
          ]
        : [],
    ),
    missing:
      game.length !== reforge.length ||
      game.some((step, index) => step.frame === null && !culled[index] && !step.opportunity) ||
      reforge.some((step, index) => step.frame === null && !culled[index] && !step.opportunity),
    equal: game.length === reforge.length && equivalentSteps.every(Boolean),
  }
}
