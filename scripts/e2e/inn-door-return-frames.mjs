import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import {
  INN_DOOR_RETURN_LEGS,
  INN_DOOR_RETURN_SCENES,
  INN_DOOR_RETURN_START,
} from './inn-door-return-route.mjs'
import { assertDialogueCursors } from './rendered-dialogue-comparison.mjs'
import { firstWrongSceneView, requireSceneTransferCoverage } from './scene-handoff.mjs'
import { readWorldSpritePose } from './world-dialogue-review.mjs'

const maps = {
  s019: 'map-008',
  s016: 'map-119',
  s018: 'map-025',
  s015: 'map-007',
  s014: 'map-003',
  s005: 'map-002',
  s004: 'map-001',
}

export const foot = ([col, row]) => [16 * (col - row), 8 * (col + row)]

export const cameraAt = ([x, y]) => [x - 160, y - 112]

export const asset = (value) =>
  typeof value === 'string' ? Number(value.split(/[.-]/u).at(-1)) : value

export const compact = (values) => values.filter((value, index) => !equal(value, values[index - 1]))

export const actor = (row, id = 'party') => row?.cast.find((body) => body.id === id)

export const crew = (row) => row.cast.filter(({ id }) => id === 'party' || id === 'party-member-1')

const shown = (slot) => slot.lines.some(Boolean) || slot.speaker != null || slot.portrait != null

export const hasInk = (row) => row.slots.some(shown) || row.marks.length > 0

const directions = new Set(['up', 'left', 'down', 'right'])

const vec = (value, size) =>
  Array.isArray(value) && value.length === size && value.every(Number.isFinite)

export function drawingRows(recording, bounds, issue) {
  const { engine, frames, worlds, dialogues, ink, pixels, width, height } = recording
  assertDialogueCursors(recording)
  assert.deepEqual([width, height, recording.overflow, recording.errors], [64, 40, false, []])
  assert(frames.length, 'no native pixel submissions')
  const images = pixels.map((encoded) => {
    const luma = Buffer.from(encoded, 'base64')
    assert.equal(luma.length, width * height)
    return { luma, black: luma.every((value) => value <= 7) }
  })
  assert(
    frames.every(
      ({ id, atMs }, index) =>
        id === index && Number.isFinite(atMs) && (!index || atMs >= frames[index - 1].atMs),
    ),
    'noncontiguous native render sequence',
  )
  const from = bounds ? frames.findLastIndex(({ atMs }) => atMs <= bounds.startAtMs) : 0
  assert(from >= 0, 'no frame at the native start')
  return frames
    .slice(from)
    .filter(({ atMs }) => !bounds || atMs <= bounds.endAtMs)
    .map((raw) => {
      const { effects } = raw
      const world = worlds[raw.world]
      const image = images[raw.pixels]
      const backdrop = images[raw.backdrop]
      const slots = dialogues[raw.dialogue] ?? []
      const marks = ink[raw.ink] ?? []
      const cast = (world?.cast ?? []).map(({ asset: sprite, rect, ...pose }) => ({
        ...pose,
        asset: asset(sprite),
        rect:
          engine === 'reforge' && /^(party|party-member-1)$/u.test(pose.id) && vec(rect, 4)
            ? [rect[0], rect[1] - 3, rect[2], rect[3]]
            : rect,
      }))
      const row = { ...raw, world, cast, image, backdrop, slots, marks }
      row.fading =
        effects?.held ||
        effects?.blackHold ||
        (engine === 'game' ? effects?.paletteFade != null : effects?.paletteFade > 0)
      row.lit = Boolean(
        raw.painted && world && image && !image.black && !backdrop?.black && !effects?.battle,
      )
      if (
        !effects ||
        !image ||
        (raw.painted && !world && !effects.battle) ||
        (raw.world !== null && !world) ||
        (raw.dialogue !== null && !dialogues[raw.dialogue]) ||
        (raw.ink !== null && !ink[raw.ink]) ||
        (raw.backdrop !== null && !backdrop)
      )
        issue('unbound-canvas-frame', row)
      return row
    })
}

export function pose({ id, asset, frame, position, facing, rect }) {
  return { id, asset, frame, position, facing, rect }
}

export function overlaps([x, y, w, h], [bx, by, bw, bh]) {
  return x < bx + bw && x + w > bx && y < by + bh && y + h > by
}

export function witness(row) {
  if (!row) return null
  const { world, cast } = row
  const [cx, cy] = world?.camera ?? []
  const occlusion = (world?.cover ?? []).filter(
    ({ rect }) =>
      vec(rect, 4) &&
      cast.some((body) => {
        const [x, y, w, h] = rect
        return vec(body.rect, 4) && overlaps([cx + x, cy + y, w, h], body.rect)
      }),
  )
  return {
    frame: row.id,
    atMs: row.atMs,
    scene: world?.scene,
    map: world?.map,
    camera: world?.camera,
    cast: cast.map(pose).sort((a, b) => a.id.localeCompare(b.id)),
    music: asset(row.effects?.music),
    slots: row.slots,
    occlusion: [
      ...new Set(occlusion.map(({ tile, rect, depth }) => JSON.stringify([tile, rect, depth]))),
    ].sort(),
  }
}

export async function verifyDraws(rows, trace, atlas, issue) {
  const resources = new Map(trace.resources.map((resource) => [resource.order, resource]))
  const seen = new Set()
  for (const [index, row] of rows.entries()) {
    const { world, cast } = row
    if (row.effects?.battle && world && hasInk(row))
      issue('world-dialogue-painted-during-battle', row)
    if (row.cinematic) issue('unrequested-video-layer', row)
    if (!row.painted || !world) continue
    const previous = rows[index - 1],
      following = rows[index + 1]
    // Game submits the new map into the old black palette before starting its fade-in.
    // The one staging paint must sit between the held prior black and the new map fade.
    const blackLoadPaint =
      previous?.image.black &&
      previous.effects.held &&
      previous.world?.scene !== world.scene &&
      following?.world?.scene === world.scene &&
      following.effects.paletteFade === 'in' &&
      following.image.black &&
      equal(world.camera, following.world.camera) &&
      !hasInk(row)
    if (row.image?.black && !row.fading && !row.effects.battle && !blackLoadPaint)
      issue('unexpected-black-world-draw-on-return', row)
    if (row.backdrop?.black && !row.fading && hasInk(row))
      issue('black-backdrop-under-return-dialogue', row)
    const leader = actor(row)
    const ids = new Set(cast.map(({ id }) => id))
    if (ids.size !== cast.length) issue('duplicate-painted-actor', row)
    if (
      world.map !== maps[world.scene] ||
      !vec(world.camera, 2) ||
      (row.lit &&
        (!leader || !vec(leader.position, 2) || !equal(cameraAt(leader.position), world.camera)))
    )
      issue('wrong-world-camera-or-leader-foot', row, { actual: witness(row) })
    if (
      !Array.isArray(world.cover) ||
      world.cover.some(({ rect, depth }) => !vec(rect, 4) || !Number.isFinite(depth))
    )
      issue('missing-foreground-tile-evidence', row)
    if (row.slots.some(shown) && (!row.backdrop || !row.marks.length))
      issue('missing-dialogue-composited-background-or-paint', row)
    for (const body of cast) {
      const resource = resources.get(body.frameResourceId)
      if (
        !Number.isInteger(body.asset) ||
        !Number.isInteger(body.frame) ||
        body.frame < 0 ||
        !directions.has(body.facing) ||
        !vec(body.position, 2) ||
        !vec(body.rect, 4) ||
        !Number.isInteger(body.drawOrder) ||
        !resource ||
        !equal(body.rect.slice(2), [resource.width, resource.height])
      ) {
        issue('unbound-native-actor-pose', row, { id: body.id, actual: pose(body) })
        continue
      }
      const key = `${body.asset}/${body.frame}`
      const bound = `${key}/${body.frameResourceId}`
      if (seen.has(bound)) continue
      seen.add(bound)
      if (!atlas.has(key))
        atlas.set(
          key,
          readWorldSpritePose(body.asset, body.frame).catch(() => null),
        )
      const expected = await atlas.get(key)
      if (
        !expected ||
        resource.width !== expected.width ||
        resource.height !== expected.height ||
        !equal(resource.pixels, [...expected.pixels]) ||
        !equal(resource.opaque, [...expected.opaque])
      )
        issue('wrong-native-sprite-frame-resource', row, { id: body.id, actual: pose(body) })
    }
  }
}

/** Check the first nonblack reveal, including a preceding distinct paint that settles a frame later. */
export function inspectInnDoorReturnHandoffs(rows, visits, issue) {
  const traversal = requireSceneTransferCoverage(
    rows,
    visits.map(({ scene }) => scene),
  )
  if (traversal) issue(traversal.issue, rows[0], traversal)
  let start = -1
  const next = (row, index) =>
    index > start && (row.lit || (!row.image?.black && row.painted && !row.effects?.battle))
  return visits.flatMap(({ scene, position }, index) => {
    const painted = rows.findIndex(
      (row, i) => i > start && row.painted && row.world?.scene === scene,
    )
    const first = rows.findIndex((row, i) => i >= painted && next(row, i))
    if (painted < 0 || first < 0 || first < painted) {
      issue('missing-rendered-scene-visit', null, { id: scene })
      return []
    }
    const stop = rows.findIndex(
      (row, i) => i >= first && row.lit && !row.fading && row.world.scene === scene,
    )
    if (stop < 0) {
      issue('missing-settled-scene-reveal', rows[first], { id: scene })
      return []
    }
    const visible = rows.slice(first, stop + 1).filter((row) => !row.image.black)
    const composition = { scene, map: maps[scene], camera: cameraAt(position), position }
    const wrong = firstWrongSceneView(
      visible.map((row) => ({
        id: row.id,
        atMs: row.atMs,
        world: {
          scene: row.world?.scene,
          map: row.world?.map,
          camera: row.world?.camera,
          position: actor(row)?.position,
        },
      })),
      composition,
    )
    if (wrong)
      issue(
        wrong.issue,
        visible.find(({ id }) => id === wrong.id),
        { id: scene, expected: wrong.expected, actual: wrong.world },
      )
    const inherited = visible.find((row) => hasInk(row))
    if (inherited) issue('stale-dialogue-on-first-visible-arrival', inherited, { id: scene })
    const premature = rows
      .slice(painted + 1, first)
      .find((row) => !row.image.black && row.world && row.world.scene !== scene && !row.fading)
    if (premature)
      issue('departed-world-returned-between-load-and-reveal', premature, { id: scene })
    const previous = index && rows.slice(start, painted).findLast((row) => row.lit && !row.fading)
    const transition = previous ? rows.slice(rows.indexOf(previous) + 1, first) : []
    const black = transition.findLast((row) => row.image.black)
    const firstBlack = transition.find((row) => row.image.black)
    if (index && (!previous || !firstBlack))
      issue('missing-native-black-between-return-scenes', rows[first], {
        id: scene,
        source: witness(previous || undefined),
      })
    const leak = transition.find((row) => row.id > firstBlack?.id && !row.image.black)
    if (leak)
      issue('nonblack-frame-after-mask-before-target', leak, { id: scene, actual: witness(leak) })
    start = stop
    return [
      {
        id: scene,
        source: witness(previous || undefined),
        firstVisible: witness(rows[first]),
        settled: witness(rows[stop]),
        black: witness(black),
        firstBlack: witness(firstBlack),
      },
    ]
  })
}

export function inspectDepartureFormation(rows, engine, issue, continuous) {
  const [key, count] = INN_DOOR_RETURN_LEGS[0].holds[0]
  assert.equal(key, 'ArrowLeft')
  const [x, y] = foot(INN_DOOR_RETURN_START.position)
  const firstDraws = Array.from({ length: count + 1 }, (_, index) =>
    rows.find(
      (row) =>
        row.lit &&
        row.world.scene === INN_DOOR_RETURN_START.scene &&
        equal(actor(row)?.position, [x - 16 * index, y - 8 * index]),
    ),
  )
  // The first two moves consume the 020 trail. A Reforge reload seeds a new trail.
  const inherited =
    engine === 'game' || continuous
      ? [
          [1408, 368, 'right'],
          [1408, 368, 'right'],
          [1440, 384, 'right'],
        ]
      : [
          [1440, 384, 'left'],
          [1440, 384, 'left'],
          [1440, 384, 'left'],
        ]
  for (const [index, row] of firstDraws.entries()) {
    const leader = actor(row),
      follower = actor(row, 'party-member-1')
    const expected = inherited[index] ?? [x - 16 * index + 48, y - 8 * index + 24, 'left']
    if (
      !row ||
      leader?.asset !== 2 ||
      leader.facing !== 'left' ||
      follower?.asset !== 3 ||
      !equal([...follower.position, follower.facing], expected) ||
      Math.floor(follower.frame / 3) !== (follower.facing === 'right' ? 3 : 1)
    )
      issue('wrong-drawn-graveyard-departure-formation', row, {
        id: 'party-member-1',
        step: index,
        expected,
        actual: witness(row),
      })
  }
  return firstDraws.map(witness)
}

export function arrivalPoints() {
  const expected = new Map([
    [INN_DOOR_RETURN_START.scene, INN_DOOR_RETURN_START.position],
    ['s005', [119, 50]],
  ])
  for (const { scene, completion } of INN_DOOR_RETURN_LEGS)
    if (completion.scene !== scene) expected.set(completion.scene, completion.position)
  return INN_DOOR_RETURN_SCENES.map((scene) => {
    assert(expected.has(scene), `uncharted 021 entry ${scene}`)
    return { scene, position: foot(expected.get(scene)) }
  })
}

export function verifyStanding(rows, marker, target, id, issue) {
  const row = rows.find(({ id }) => id === marker?.frameId)
  const lead = actor(row),
    expected = foot(target.position)
  if (
    !row?.lit ||
    row.fading ||
    row.atMs !== marker.atMs ||
    row.world.scene !== target.scene ||
    !equal(lead?.position, expected) ||
    !equal(marker.position, expected) ||
    (target.facing && lead.facing !== target.facing) ||
    lead.facing !== marker.facing ||
    hasInk(row)
  )
    issue('wrong-inn-return-standing-control', row, { id, marker, target, actual: witness(row) })
  return witness(row)
}
