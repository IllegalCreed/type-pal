import assert from 'node:assert/strict'
import source from '../../data/extracted/events/all.json' with { type: 'json' }
import { canonicalPosition } from './coordinate-evidence.mjs'
import { gameNpcDrawEligible, spriteResource } from './game-pose-semantics.mjs'
import { compactChanges } from './npc-observation.mjs'
import { screenProjection } from './npc-rendered-poses.mjs'
import { proveReforgeEventCull } from './reforge-viewport-evidence.mjs'
import { TraceObligation } from './trace-refinement.mjs'

const sourceCommands = source.segments[0].commands
function initialFacingWriter(trace, seed, setter, id) {
  const actor = Number(id.slice(1))
  const matches = (event) =>
    event.actor === actor && event.scene === seed.scene && event.sceneVisit === seed.sceneVisit
  const command = trace.causes?.findLast(
    (event) =>
      matches(event) &&
      event.phase === 'command' &&
      event.channel === 'auto' &&
      event.order > seed.order &&
      event.order < setter.order,
  )
  const direction = ['down', 'left', 'up', 'right'].indexOf(setter.state.facing)
  assert(
    command &&
      setter.source === 'commit:applyRawOpcode' &&
      setter.tick === command.tick &&
      Number.isSafeInteger(command.autoCallId) &&
      command.command?.op === 'raw' &&
      command.command.opcode === 15 &&
      JSON.stringify(command.command.operands) === JSON.stringify([direction, 0, 0]) &&
      JSON.stringify(command.command) === JSON.stringify(sourceCommands[command.ip]) &&
      command.command.label === seed.state.auto,
    'initial facing lacks its primary automatic writer',
  )
  const settled = trace.causes.find(
    (event) =>
      matches(event) &&
      event.phase === 'auto-step' &&
      event.autoCallId === command.autoCallId &&
      event.runId === command.runId &&
      event.order > setter.order,
  )
  assert(
    settled &&
      settled.tick === setter.tick &&
      settled.before?.facing === seed.state.facing &&
      settled.after?.facing === setter.state.facing &&
      JSON.stringify(settled.before.position) === JSON.stringify(seed.state.position) &&
      JSON.stringify(settled.after.position) === JSON.stringify(setter.state.position),
    'initial facing lacks its actual automatic settlement',
  )
  return { command: command.order, ip: command.ip, settlement: settled.order }
}

function facingPrefixDraws(trace, renders, transitions, engine) {
  const { scene, sceneVisit, order } = transitions[0]
  const first = renders.findIndex((pose) => pose.screenVisible === true)
  const visible = renders[first]
  assert(visible && first > 0 && visible.sceneVisit === sceneVisit)
  const scope = trace.renderScope
  const clocks = (trace.worldRenders ?? []).filter(
    (clock) =>
      clock.scene === scene &&
      clock.sceneVisit === sceneVisit &&
      clock.order > order &&
      (!scope || (clock.order > scope.afterOrder && clock.order <= scope.throughOrder)) &&
      clock.renderId <= visible.renderId,
  )
  const prefix = renders.slice(0, first)
  assert.equal(clocks.length, first + 1, 'initial facing draw coverage differs')
  const projectionOf = (pose, clock) => {
    assert(
      ['renderId', 'scene', 'sceneVisit', 'tick', 'atMs'].every((key) => pose[key] === clock[key]),
      'initial facing pose refers to a different world draw',
    )
    const projection = screenProjection(pose.geometry, clock.view)
    assert(projection && pose.visible === true, 'initial facing draw lacks real sprite geometry')
    return projection
  }
  for (const [index, pose] of prefix.entries()) {
    const clock = clocks[index]
    const projection = projectionOf(pose, clock)
    assert(pose.screenVisible === false, 'initial facing prefix could have been visible')
    if (pose.drawStatus === 'drawn') {
      assert(pose.frameSource === 'drawn' && projection.screenVisible === false)
    } else {
      assert(pose.drawStatus === 'not-drawn' && pose.frameSource === 'none' && pose.frame === null)
      const [col, row] = pose.position ?? []
      assert(
        engine === 'game'
          ? !gameNpcDrawEligible([16 * (col - row), 8 * (col + row)], pose.geometry, clock.view)
          : proveReforgeEventCull(pose, clock),
        'initial facing lacks a native viewport rejection',
      )
    }
  }
  const clock = clocks.at(-1)
  const sample = trace.resources?.find((entry) => entry.order === visible.frameResourceId)
  const committed = transitions.findLast(
    (event) => event.sceneVisit === sceneVisit && event.order < visible.order,
  )
  assert(
    projectionOf(visible, clock).screenVisible &&
      visible.drawStatus === 'drawn' &&
      visible.frameSource === 'drawn' &&
      committed &&
      committed.state.facing === visible.facing &&
      JSON.stringify(canonicalPosition(committed.state.position)) ===
        JSON.stringify(visible.position) &&
      Number.isSafeInteger(visible.frame) &&
      visible.frame >= 0 &&
      sample?.kind === 'sprite-frame' &&
      sample.order < visible.order &&
      sample.width > 0 &&
      sample.height > 0 &&
      Array.isArray(sample.pixels) &&
      sample.pixels.length === sample.width * sample.height &&
      Array.isArray(sample.opaque) &&
      sample.opaque.length === sample.pixels.length &&
      JSON.stringify([sample.width, sample.height]) ===
        JSON.stringify(visible.geometry.worldRect.slice(2)),
    'initial facing first visible pose lacks its actual paint',
  )
  const view = clock.view
  const camera = Array.isArray(view.camera) ? view.camera : [view.camera.x, view.camera.y]
  return { prefix, visible, camera, sample }
}

/** A scene-materialization pose may exist only in an independently observed
 * offscreen prefix. Admit its removal only at the real native facing write. */
export function invisibleInitialFacingProjection({
  game,
  reforge,
  gameTransitions,
  reforgeTransitions,
  gameRenders,
  reforgeRenders,
  id,
}) {
  const g = gameTransitions[0],
    r = reforgeTransitions[0]
  if (!game || !reforge || !g || !r || g.state.facing === r.state.facing) return null
  try {
    assert(g.scene === r.scene && g.state.facing && r.state.facing)
    for (const seed of [g, r]) {
      assert(seed.source === 'commit:scene-ready' && seed.before === null)
      assert(Number.isSafeInteger(seed.sceneVisit))
    }
    const position = canonicalPosition(g.state.position)
    assert(
      position && JSON.stringify(position) === JSON.stringify(canonicalPosition(r.state.position)),
    )
    const index = gameTransitions.findIndex((event) => event.state.facing !== g.state.facing)
    const setter = gameTransitions[index]
    assert(index > 0 && setter.sceneVisit === g.sceneVisit && setter.scene === g.scene)
    const facingWord = (states) => compactChanges(states.map((event) => event.state.facing))
    assert.deepEqual(facingWord(gameTransitions.slice(index)), facingWord(reforgeTransitions))
    const writer = initialFacingWriter(game, g, setter, id)
    for (const field of ['position', 'visible', 'state', 'frame', 'sprite']) {
      const left =
        field === 'position' ? canonicalPosition(setter.state[field]) : setter.state[field]
      const right = field === 'position' ? canonicalPosition(r.state[field]) : r.state[field]
      assert.deepEqual(left, right)
    }
    const left = facingPrefixDraws(game, gameRenders, gameTransitions, 'game')
    const right = facingPrefixDraws(reforge, reforgeRenders, reforgeTransitions, 'reforge')
    assert(left.prefix.some((pose) => pose.order < setter.order))
    assert(left.visible.order > setter.order)
    const fields = (pose) => [pose.position, pose.facing, pose.frame, pose.geometry.worldRect]
    assert.deepEqual(fields(left.visible), fields(right.visible))
    assert.deepEqual(left.camera, right.camera)
    const asset = spriteResource(setter.state.sprite)
    assert(asset && right.visible.resourceAssetId === asset)
    if (left.visible.resourceAssetId) assert.equal(left.visible.resourceAssetId, asset)
    assert.deepEqual(left.sample.pixels, right.sample.pixels)
    assert.deepEqual(left.sample.opaque, right.sample.opaque)
    return {
      type: 'invisible-initial-facing-projection',
      id,
      game: {
        initial: { order: g.order, facing: g.state.facing },
        setter: { order: setter.order, facing: setter.state.facing, ...writer },
        prefixRenders: left.prefix.length,
      },
      reforge: {
        initial: { order: r.order, facing: r.state.facing },
        prefixRenders: right.prefix.length,
      },
      firstVisible: {
        game: left.visible.renderId,
        reforge: right.visible.renderId,
        camera: left.camera,
        frame: left.visible.frame,
        asset,
      },
    }
  } catch (error) {
    if (!(error instanceof assert.AssertionError || error instanceof TraceObligation)) throw error
    return null
  }
}
