import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { assertDialogueCursors } from './rendered-dialogue-comparison.mjs'
import {
  actorPose,
  compositeSamples,
  crew,
  sprite as priorActor,
  vector as shape,
  caption as slotHasInk,
} from './story-world-frames.mjs'
import { readWorldSpritePose } from './world-dialogue-review.mjs'

const maps = { s019: 'map-008', s020: 'map-009' }
const directions = ['up', 'down', 'left', 'right']
export const ordinal = (value) =>
  typeof value === 'string' ? Number(value.split('.').at(-1)) : value
export const properPartyAnchor = ({ position: [x, y], rect: [rx, ry, width, height] }) =>
  rx === x - Math.floor(width / 2) && ry === y + 4 - height

export function drawingRows(presentation, bounds) {
  const { engine, frames, pixels } = presentation
  assertDialogueCursors(presentation)
  assert.deepEqual(
    [presentation.width, presentation.height, presentation.overflow],
    [64, 40, false],
  )
  assert.deepEqual(presentation.errors, [])
  assert(frames.length, 'no actual canvas submissions')
  const samples = pixels.map((sample) => {
    const luma = Buffer.from(sample, 'base64')
    assert.equal(luma.length, 2560, 'canvas sample does not match its dimensions')
    return { luma, black: luma.every((value) => value <= 7) }
  })
  const first = bounds ? frames.findLastIndex(({ atMs }) => atMs <= bounds.startAtMs) : 0
  assert(first >= 0, 'missing native drawing at the story start')
  assert(
    frames.every(
      ({ id, atMs }, index) =>
        id === index && Number.isFinite(atMs) && (!index || atMs >= frames[index - 1].atMs),
    ),
    'noncontiguous or unordered drawing',
  )
  return frames
    .slice(first)
    .filter(({ atMs }) => !bounds || atMs <= bounds.endAtMs)
    .map((frame) => {
      const { effects } = frame
      const {
        world,
        slots,
        marks,
        image,
        backdropImage: backdrop,
      } = compositeSamples(frame, presentation, samples)
      const cast = (world?.cast ?? []).map(({ asset, rect, ...actor }) => ({
        ...actor,
        asset: ordinal(asset),
        rect:
          engine === 'reforge' && crew(actor.id) && shape(rect, 4)
            ? [rect[0], rect[1] - 3, rect[2], rect[3]]
            : rect,
      }))
      const lit = frame.painted && !image.black && !backdrop?.black && !effects.battle
      const fading =
        effects.held ||
        effects.blackHold ||
        (engine === 'game' ? effects.paletteFade != null : effects.paletteFade > 0)
      return { ...frame, world, image, backdrop, slots, marks, cast, lit, fading }
    })
}

export function overlaps([x, y, width, height], [left, top, w, h]) {
  return x < left + w && x + width > left && y < top + h && y + height > top
}

function visibleOcclusion(row) {
  if (!shape(row.world?.camera, 2)) return null
  const [cx, cy] = row.world.camera
  const cast = row.cast.filter((pose) => shape(pose.rect, 4))
  const cover = (row.world.cover ?? []).filter(({ rect }) => {
    if (!shape(rect, 4)) return false
    const [x, y, w, h] = rect
    return cast.some((actor) => overlaps([cx + x, cy + y, w, h], actor.rect))
  })
  // The indexed renderer may submit the same foreground tile from several sprite scans.
  const tiles = [
    ...new Set(cover.map(({ tile, rect, depth }) => JSON.stringify([tile, ...rect, depth]))),
  ].sort()
  const order = cast
    .flatMap((actor) =>
      cast
        .filter((other) => other.drawOrder > actor.drawOrder && overlaps(actor.rect, other.rect))
        .map((other) => `${actor.id}/${other.id}`),
    )
    .sort()
  return { tiles, order }
}

export function witness(row) {
  if (!row) return null
  return {
    frame: row.id,
    atMs: row.atMs,
    scene: row.world?.scene,
    map: row.world?.map,
    camera: row.world?.camera,
    cast: row.cast.map(actorPose).sort((left, right) => left.id.localeCompare(right.id)),
    occlusion: visibleOcclusion(row),
    music: ordinal(row.effects?.music),
    slots: row.slots,
  }
}

export function recordDrawResource(row, pose, resource, atlas, observed) {
  const { id, asset, frame, frameResourceId } = pose
  const key = `${asset}/${frame}`
  if (!atlas.has(key))
    atlas.set(
      key,
      readWorldSpritePose(asset, frame).catch(() => null),
    )
  const binding = `${id}/${key}/${frameResourceId}`
  if (!observed.has(binding))
    observed.set(binding, { row, id, pose, resource, original: atlas.get(key) })
}

export function bindDraws(rows, trace, atlas, issue) {
  const resources = new Map(trace.resources.map((resource) => [resource.order, resource]))
  const observed = new Map()
  for (const row of rows) {
    if (row.effects?.battle || row.cinematic) issue('unexpected-presentation-layer', row)
    if (!row.painted || !row.world) continue
    const { scene, map, camera, cover } = row.world
    if (map !== maps[scene] || !shape(camera, 2))
      issue('wrong-native-map-or-unbound-camera', row, { map, camera })
    if (
      !Array.isArray(cover) ||
      cover.some(({ rect, depth }) => !shape(rect, 4) || !Number.isFinite(depth))
    )
      issue('missing-painted-tile-occlusion', row)
    const seen = new Set()
    for (const pose of row.cast) {
      const { id, asset, frame, frameResourceId, position, facing, rect, drawOrder } = pose
      const resource = resources.get(frameResourceId)
      if (seen.has(id)) issue('duplicate-painted-actor', row, { id })
      seen.add(id)
      if (
        !Number.isInteger(asset) ||
        !Number.isInteger(frame) ||
        frame < 0 ||
        !Number.isInteger(drawOrder) ||
        !shape(position, 2) ||
        !shape(rect, 4) ||
        !directions.includes(facing) ||
        !resource ||
        !equal(rect.slice(2), [resource.width, resource.height])
      ) {
        issue('unbound-actor-resource-or-pose', row, { id, actual: pose })
        continue
      }
      recordDrawResource(row, pose, resource, atlas, observed)
    }
    if (row.lit && !seen.has('party')) issue('lit-world-has-no-painted-leader', row)
    if (row.slots.some(slotHasInk) && (!row.backdrop || !row.marks.length))
      issue('dialogue-has-no-separate-backdrop-or-paint', row)
  }
  return observed
}

export async function verifyDrawResources(observed, issue) {
  for (const { row, id, pose, resource, original } of observed.values()) {
    const frame = await original
    if (
      !frame ||
      resource.width !== frame.width ||
      resource.height !== frame.height ||
      !equal(resource.pixels, [...frame.pixels]) ||
      !equal(resource.opaque, [...frame.opaque])
    )
      issue('wrong-native-sprite-frame-pixels', row, { id, actual: actorPose(pose) })
  }
}

export function sourceTrack(rows, id, observedPoses) {
  return rows
    .map((row) => {
      const actor = priorActor(row, id)
      return { row, pose: actor ? (observedPoses?.get(row.id)?.get(id) ?? actorPose(actor)) : null }
    })
    .filter(({ pose }, index, track) => !index || !equal(pose, track[index - 1].pose))
}
