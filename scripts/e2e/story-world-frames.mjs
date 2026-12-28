import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { assertDialogueCursors } from './rendered-dialogue-comparison.mjs'
import { readWorldSpritePose } from './world-dialogue-review.mjs'

export const asset = (value) =>
  typeof value === 'string' ? Number(value.split(/[.-]/u).at(-1)) : value
export const sorted = (values) =>
  values.toSorted((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
export const compact = (values) => values.filter((value, i) => !equal(value, values[i - 1]))
export const vector = (value, length) =>
  Array.isArray(value) && value.length === length && value.every(Number.isFinite)
export const foot = ([col, row]) => [16 * (col - row), 8 * (col + row)]
export const cameraAt = ([x, y]) => [x - 160, y - 112]
export const sprite = (row, id = 'party') => row?.cast.find((pose) => pose.id === id)
export const caption = (slot) =>
  slot.lines.some(Boolean) || slot.speaker !== null || slot.portrait !== null
export const hasInk = (row) => row.marks.length > 0 || row.slots.some(caption)
export const crew = (id) => id === 'party' || /^(party-member|follower)-\d+$/u.test(id)
// Tables are populated by the native capture's interning step. A string
// such as "0" can index an array in JS but is never a recorded table ID.
export function frameSample(frame, field, table, source = 'story') {
  const index = frame[field]
  assert(
    Number.isSafeInteger(index) && Object.hasOwn(table, index) && table[index] != null,
    `unbound ${source} ${field} at frame ${frame.id}`,
  )
  return table[index]
}

// Only a held composite can reuse an earlier ink layer. A non-world
// submission (for example a blackout) may omit the world sample.
export function compositeSamples(frame, { worlds, dialogues, ink }, images) {
  assert(frame.effects, 'missing final composite effects')
  const world =
    !frame.painted && frame.world === null ? undefined : frameSample(frame, 'world', worlds)
  const slots = frame.dialogue === null ? [] : frameSample(frame, 'dialogue', dialogues)
  const marks = frame.effects.held && frame.ink === null ? [] : frameSample(frame, 'ink', ink)
  const image = frameSample(frame, 'pixels', images)
  const backdropImage = frame.backdrop === null ? undefined : frameSample(frame, 'backdrop', images)
  return { world, slots, marks, image, backdropImage }
}

export function displayRows(presentation, bounds) {
  const { engine, width, height, frames, pixels } = presentation
  assertDialogueCursors(presentation)
  assert.deepEqual([width, height, presentation.overflow, presentation.errors], [64, 40, false, []])
  const images = pixels.map((sample) => {
    const luma = Buffer.from(sample, 'base64')
    assert.equal(luma.length, width * height)
    return { luma, black: luma.every((value) => value <= 7) }
  })
  const rows = frames.map((frame, index) => {
    assert.equal(frame.id, index, 'missing native submission')
    assert(Number.isFinite(frame.atMs) && (index === 0 || frame.atMs > frames[index - 1].atMs))
    const { world, slots, marks, image, backdropImage } = compositeSamples(
      frame,
      presentation,
      images,
    )
    const cast = (world?.cast ?? []).map(({ asset: source, rect, ...pose }) => ({
      ...pose,
      asset: asset(source),
      rect:
        engine === 'reforge' && crew(pose.id) && vector(rect, 4)
          ? [rect[0], rect[1] - 3, rect[2], rect[3]]
          : rect,
    }))
    const { black } = image
    const fading =
      frame.effects.held ||
      frame.effects.blackHold ||
      (engine === 'game' ? frame.effects.paletteFade != null : frame.effects.paletteFade > 0)
    return {
      ...frame,
      world,
      cast,
      black,
      fading,
      image,
      backdropImage,
      slots,
      marks,
      backdropBlack: backdropImage?.black,
      lit: Boolean(frame.painted && world && !black && !frame.effects.battle),
    }
  })
  assert(rows.length > 0, 'missing captured presentations')
  if (!bounds) return rows
  const first = rows.findLastIndex(({ atMs }) => atMs <= bounds.startAtMs)
  assert(first >= 0 && bounds.startAtMs < bounds.endAtMs)
  return rows.slice(first).filter(({ atMs }) => atMs <= bounds.endAtMs)
}

export function witness(row) {
  if (!row) return null
  const [cx, cy] = row.world?.camera ?? []
  const overlaps = ([x, y, w, h], [left, top, width, height]) =>
    x < left + width && x + w > left && y < top + height && y + h > top
  const covers = (row.world?.cover ?? []).filter(({ rect: [x, y, w, h] }) =>
    row.cast.some((pose) => overlaps([cx + x, cy + y, w, h], pose.rect)),
  )
  const layers = row.cast.flatMap((pose) =>
    row.cast
      .filter((other) => pose.drawOrder < other.drawOrder && overlaps(pose.rect, other.rect))
      .map(({ id }) => `${pose.id}/${id}`),
  )
  return {
    frame: row.id,
    atMs: row.atMs,
    scene: row.world?.scene,
    map: row.world?.map,
    camera: row.world?.camera,
    music: asset(row.effects.music),
    cast: row.cast,
    slots: row.slots,
    occlusion: {
      tiles: [
        ...new Set(covers.map(({ tile, rect, depth }) => JSON.stringify([tile, rect, depth]))),
      ].sort(),
      actors: layers.sort(),
    },
  }
}

export function actorPose({ id, asset, position, facing, frame, rect }) {
  return { id, asset, position, facing, frame, rect }
}

export function poseWithoutRect({ id: _id, rect: _rect, ...pose }) {
  return pose
}

function centeredOnParty(row) {
  const lead = sprite(row)
  return lead && equal(cameraAt(lead.position), row.world.camera)
}

export async function inspectDraws(
  rows,
  story,
  atlas,
  issue,
  sceneMaps,
  cameraOk = centeredOnParty,
  verifiedCinema,
  verifiedBlackCaptions,
) {
  const resources = new Map(story.resources.map((entry) => [entry.order, entry]))
  const checked = new Set()
  for (const row of rows) {
    if (row.cinematic && !verifiedCinema?.has(row.id)) issue('unexpected-cinematic-layer', row)
    if (!row.painted || !row.world || row.effects.battle) continue
    const { world, cast } = row
    if (
      world.map !== sceneMaps[world.scene] ||
      !vector(world.camera, 2) ||
      (row.lit && !cameraOk(row))
    )
      issue('wrong-drawn-world-or-camera', row, { actual: witness(row) })
    if (
      row.backdropBlack &&
      row.slots.some(caption) &&
      !row.fading &&
      !verifiedBlackCaptions?.has(row.id)
    )
      issue('black-world-under-visible-dialogue', row)
    assert(
      Array.isArray(world.cover) &&
        world.cover.every(({ rect, depth }) => vector(rect, 4) && Number.isFinite(depth)),
      'missing actual foreground tile submissions',
    )
    if (new Set(cast.map(({ id }) => id)).size !== cast.length)
      issue('duplicate-visible-actor', row)
    const clipped = (world.clippedCompanions ?? []).map((p) => ({ ...p, asset: asset(p.asset) }))
    const [cx, cy] = world.camera
    const ids = new Set(cast.map((p) => p.id))
    for (const p of clipped) {
      const [x, y, w, h] = p.rect
      assert(!ids.has(p.id) && /^party-member-[1-9][0-9]*$/u.test(p.id))
      assert(w > 0 && h > 0 && (x + w <= cx || y + h <= cy || x >= cx + 320 || y >= cy + 200))
      ids.add(p.id)
    }
    for (const pose of clipped.length ? [...cast, ...clipped] : cast) {
      const { id, position, rect, facing, asset, frame, drawOrder, frameResourceId } = pose
      const actual = resources.get(frameResourceId)
      if (
        !vector(position, 2) ||
        !vector(rect, 4) ||
        !['left', 'right', 'up', 'down'].includes(facing) ||
        !Number.isInteger(asset) ||
        !Number.isInteger(frame) ||
        !Number.isInteger(drawOrder) ||
        !actual ||
        !equal(rect.slice(2), [actual.width, actual.height])
      ) {
        issue('unbound-visible-actor-draw', row, { id, actual: pose })
        continue
      }
      const lookup = `${asset}/${frame}`
      const pair = `${lookup}/${frameResourceId}`
      if (checked.has(pair)) continue
      checked.add(pair)
      if (!atlas.has(lookup)) atlas.set(lookup, readWorldSpritePose(asset, frame))
      let original
      try {
        original = await atlas.get(lookup)
      } catch (error) {
        issue('unavailable-original-sprite-resource', row, {
          id,
          asset,
          frame,
          frameResourceId,
          reason: error.code ?? error.name,
        })
        continue
      }
      if (
        actual.width !== original.width ||
        actual.height !== original.height ||
        !equal(actual.pixels, [...original.pixels]) ||
        !equal(actual.opaque, [...original.opaque])
      )
        issue('wrong-original-sprite-resource', row, { id, asset, frame, frameResourceId })
    }
  }
}

export function standing(rows, marker, expected, issue, id) {
  const row = rows.find(({ id }) => id === marker?.frameId)
  const pose = sprite(row)
  if (
    !row?.lit ||
    row.fading ||
    hasInk(row) ||
    row.world.scene !== expected.scene ||
    row.atMs !== marker.atMs ||
    !equal(pose?.position, foot(expected.position)) ||
    !equal(pose?.position, marker.position) ||
    pose?.facing !== expected.facing ||
    marker.facing !== expected.facing ||
    !equal(row.world.camera, cameraAt(foot(expected.position)))
  )
    issue('wrong-native-standing-frame', row, { id, marker, expected, actual: witness(row) })
  return witness(row)
}
