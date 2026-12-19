import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { assertDialogueCursors } from './rendered-dialogue-comparison.mjs'
import { compositeSamples, foot } from './story-world-frames.mjs'
export const asset = (value) =>
  typeof value === 'string' ? Number(value.split('.').at(-1)) : value
export const text = (value) =>
  String(value ?? '')
    .replace(/\s/gu, '')
    .replace(/[∶：:]/gu, '：')
export const clocks = (points) => points.every(({ atMs }, i) => !i || atMs >= points[i - 1].atMs)
export function visibleRows(presentation, bounds) {
  assert.deepEqual(
    [presentation.width, presentation.height, presentation.overflow],
    [64, 40, false],
  )
  assert.deepEqual(presentation.errors, [])
  assert(clocks(presentation.frames))
  assertDialogueCursors(presentation)
  const luma = presentation.pixels.map((sample) => {
    const pixels = Buffer.from(sample, 'base64')
    assert.equal(pixels.length, 2560)
    return {
      black: pixels.every((value) => value <= 7),
      zero: pixels.every((value) => value === 0),
      lit: pixels.filter((value) => value >= 15).length / pixels.length,
    }
  })
  const first = bounds
    ? presentation.frames.findLastIndex(({ atMs }) => atMs <= bounds.startAtMs)
    : 0
  assert(first >= 0, 'no native frame at the story start')
  return presentation.frames
    .slice(first)
    .filter(({ atMs }) => !bounds || atMs <= bounds.endAtMs)
    .map((frame) => {
      const { world, slots, marks, image, backdropImage } = compositeSamples(
        frame,
        presentation,
        luma,
      )
      const cast =
        world?.cast.map(({ asset: raw, rect, ...pose }) => ({
          ...pose,
          sprite: asset(raw),
          rect:
            presentation.engine === 'reforge' && ['party', 'party-member-1'].includes(pose.id)
              ? [rect[0], rect[1] - 3, rect[2], rect[3]]
              : rect,
        })) ?? []
      return {
        ...frame,
        world,
        cast,
        leader: cast.find(({ id }) => id === 'party'),
        slots,
        marks: marks.map(([kind, value, ...coordinates]) => [
          kind,
          kind === 'portrait' ? asset(value) : kind === 'cursor' ? null : text(value),
          ...coordinates.map(Math.round),
        ]),
        light: image,
        backdropLight: backdropImage,
        fading:
          frame.effects.held ||
          frame.effects.blackHold ||
          (presentation.engine === 'game'
            ? frame.effects.paletteFade != null
            : frame.effects.paletteFade > 0),
      }
    })
}

export const poseKey = ({ id, sprite, position, facing, frame, rect }) => ({
  id,
  sprite,
  position,
  facing,
  frame,
  rect,
})
export const atFrame = (row) =>
  row && {
    frame: row.id,
    atMs: row.atMs,
    scene: row.world?.scene,
    position: row.leader?.position,
    camera: row.world?.camera,
    cast: row.cast.map(poseKey),
  }
export const isLitWorld = (row) => row.painted && !row.light.black && !row.effects.battle
export const hasInk = (row) =>
  row.marks.length > 0 ||
  row.slots.some((slot) => slot.lines.length || slot.speaker || slot.portrait)

export function nativeActorFrame(trace, view, id, engine, frameResourceId) {
  if (!view) return null
  const sameWorld = ({ scene, view: native }) =>
    scene === view.scene && equal([native.camera.x, native.camera.y], view.camera)
  const draw =
    trace.worldRenders.findLast(
      (row) => row.atMs <= view.atMs && view.atMs - row.atMs <= 35 && sameWorld(row),
    ) ??
    (frameResourceId != null &&
      trace.worldRenders.find(
        (row) => row.atMs >= view.atMs && row.atMs - view.atMs <= 20 && sameWorld(row),
      ))
  if (!draw) return null
  const body = trace.events.find(
    (row) =>
      row.kind === 'actor-render' &&
      row.id === id &&
      row.sceneVisit === draw.sceneVisit &&
      row.renderId <= draw.renderId &&
      row.throughRenderId >= draw.renderId,
  )
  if (!body) return null
  const { state } = body
  if (!state.position) return null
  const nativeRect = state.geometry?.worldRect
  const rect =
    engine === 'reforge' && id === 'party' && nativeRect
      ? [nativeRect[0], nativeRect[1] - 3, nativeRect[2], nativeRect[3]]
      : nativeRect
  const pose = view.cast.find((actor) => actor.id === id)
  const position = engine === 'game' ? state.position : foot(state.position)
  if (!pose) {
    return state.drawStatus === 'not-drawn' && state.visible
      ? { pose: null, position, pass: draw.order, draw: body.order }
      : null
  }
  if (
    state.drawStatus !== 'drawn' ||
    (frameResourceId != null && state.frameResourceId !== frameResourceId) ||
    !equal(
      [position, state.frame, state.facing, asset(state.resourceAssetId ?? state.assetId), rect],
      [pose.position, pose.frame, pose.facing, pose.sprite, pose.rect],
    )
  )
    return null
  return { pose, pass: draw.order, draw: body.order }
}
