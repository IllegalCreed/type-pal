import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { isDeepStrictEqual as equal } from 'node:util'
import { gunzipSync } from 'node:zlib'
import { parsePalSpriteChunk } from '../../../packages/shared/src/rle.ts'
import { continuousGrid } from '../continuous-route.mjs'
import { gameNpcRequestedFrame } from '../game-pose-semantics.mjs'
import { actorRenderPasses, admitsEventSprite } from '../native-actor-passes.mjs'

// These three villagers use the original indexed frames. Match both the
// color indices and the mask: index zero alone does not imply transparency.
function villageResources(trace, sprite) {
  const source = new URL(`../../../data/extracted/data/sprite/${sprite}.rle`, import.meta.url)
  const atlas = parsePalSpriteChunk(gunzipSync(readFileSync(source)))
  const resources = new Map(trace.resources.map((r) => [r.order, r]))
  assert.equal(resources.size, trace.resources.length, 'duplicate village resource')
  const verified = new Map()
  return ({ state, order }) => {
    const resource = resources.get(state.frameResourceId)
    const pose = atlas[state.frame]
    if (!pose || resource?.kind !== 'sprite-frame' || !(resource.order < order)) return false
    const rect = state.geometry?.worldRect
    if (!Array.isArray(rect) || rect[2] !== pose.width || rect[3] !== pose.height) return false
    if (verified.get(resource) === pose) return true
    if (
      resource.width !== pose.width ||
      resource.height !== pose.height ||
      !equal(resource.pixels, [...pose.pixels]) ||
      !equal(resource.opaque, [...pose.opaque])
    )
      return false
    verified.set(resource, pose)
    return true
  }
}

function checkActorFrame(engine, original, actor, state, renderId, fail) {
  if (!equal(state.position, actor.position))
    fail('patrol-draw-at-uncommitted-position', {
      renderId,
      position: state.position,
      expected: actor.position,
    })
  if (state.facing !== actor.facing)
    fail('patrol-draw-facing', { renderId, facing: state.facing, expected: actor.facing })
  if (state.drawStatus !== 'drawn') return
  const game = engine === 'game'
  const asset = game ? original.spriteNum : `sprite-${original.spriteNum}`
  const frame = game
    ? gameNpcRequestedFrame(original.nSpriteFrames, actor.frame, actor.facing)
    : actor.frame
  if (state.assetId !== asset || !Number.isSafeInteger(state.frame) || state.frame !== frame)
    fail('patrol-draw-pose', {
      renderId,
      asset: state.assetId,
      frame: state.frame,
      expected: [asset, frame],
    })
}

function checkPlacement(pass, state, engine, fail) {
  const { renderId } = pass
  const rect = state.geometry?.worldRect
  const camera = pass.view?.camera
  if (
    !Number.isFinite(camera?.x) ||
    !Number.isFinite(camera?.y) ||
    !Array.isArray(rect) ||
    rect.length !== 4 ||
    !rect.every(Number.isFinite) ||
    rect[2] <= 0 ||
    rect[3] <= 0
  ) {
    fail('patrol-draw-geometry', { renderId })
    return
  }
  const point = continuousGrid(state.position, engine)
  assert(point?.every(Number.isFinite), `missing actor position at ${renderId}`)
  const [col, row] = point
  const [x, y, w, h] = rect
  if (x + Math.floor(w / 2) !== 16 * (col - row) || y + h !== 8 * (col + row) + 7)
    fail('patrol-draw-origin', { renderId, rect, position: state.position })
  const inView = admitsEventSprite(rect, camera)
  if (!state.visible || state.drawStatus !== (inView ? 'drawn' : 'not-drawn'))
    fail('patrol-render-admission', {
      renderId,
      inView,
      status: state.drawStatus,
      visible: state.visible,
    })
}

// Validate the whole recorded span before restricting it to the story.
// A held pose can continue into the tail recorded while saving the game.
export function* villageDraws({ trace, rows, engine, original, storyEnd = Infinity }, fail) {
  const views = new Map(trace.worldRenders.map((v) => [v.renderId, v]))
  const commits = rows.filter((row) => row.kind === 'actor')
  const matches = villageResources(trace, original.spriteNum)
  for (const row of rows)
    if (row.kind === 'actor-render')
      assert(Number.isSafeInteger(row.throughRenderId), `missing village span end for ${row.id}`)
  let cursor = -1
  for (const [renderId, draw] of actorRenderPasses({
    worldRenders: trace.worldRenders,
    events: rows,
  })) {
    const view = views.get(renderId)
    if (draw.sceneVisit !== view.sceneVisit || draw.scene !== view.scene)
      fail('patrol-draw-visit', { renderId, visit: draw.sceneVisit, expected: view.sceneVisit })
    if (view.atMs > storyEnd) continue
    // The render tap can publish the current animation frame after this
    // pass starts. No later pass may supply the frame for this one.
    while (commits[cursor + 1]?.order < view.order || commits[cursor + 1]?.renderId === renderId)
      cursor++
    const commit = commits[cursor]
    if (!commit || commit.sceneVisit !== view.sceneVisit)
      fail('patrol-missing-visit-commit', { renderId })
    else checkActorFrame(engine, original, commit.state, draw.state, renderId, fail)
    checkPlacement(view, draw.state, engine, fail)
    if (draw.state.drawStatus === 'drawn' && !matches(draw))
      fail('patrol-draw-resource', {
        renderId,
        resource: draw.state.frameResourceId,
        frame: draw.state.frame,
      })
    yield { renderId, state: draw.state, view }
  }
}
