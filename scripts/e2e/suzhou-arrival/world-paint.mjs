import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { verifyReforgeWorldPaintInterval } from '../opening-hold-intent.mjs'
import { assertDialogueCursors } from '../rendered-dialogue-comparison.mjs'
import { readWorldSpritePose } from '../world-dialogue-review.mjs'

export const assetId = (id) => (typeof id === 'string' ? Number(id.split('.').at(-1)) : id)

export const compactText = (text) => text.replace(/\s/gu, '')

export function speakerName(speaker, locale = {}) {
  if (speaker == null) return null
  const title = Object.hasOwn(locale, speaker) ? locale[speaker] : speaker
  return title.replace(/[∶：:]$/u, '').trim()
}

export const worldPx = ([col, row]) => [16 * (col - row), 8 * (col + row)]

export const actorPx = (position, engine) => (engine === 'game' ? position : worldPx(position))

const dark = (sample) => sample?.every((value) => value <= 7) ?? false

const sameId = (a, b) => a.id.localeCompare(b.id)

export const difference = (a, b) => a.map((value, axis) => value - b[axis])

export function compositeRows(presentation, engine) {
  const { frames, worlds, ink, dialogues, pixels, overflow, errors } = presentation
  assertDialogueCursors(presentation)
  assert.equal(presentation.engine, engine)
  assert.equal(overflow, false)
  assert.deepEqual(errors, [])
  assert(frames.length > 0, 'missing native composite frames')
  const sampled = pixels.map((encoded) => {
    const bytes = Buffer.from(encoded, 'base64')
    assert.equal(bytes.length, 64 * 40, 'incomplete composite sample')
    return bytes
  })
  return frames.map((frame, index) => {
    assert.equal(frame.id, index)
    assert(Number.isFinite(frame.atMs) && (index === 0 || frame.atMs > frames[index - 1].atMs))
    assert(sampled[frame.pixels] !== undefined, 'native composite has no pixel sample')
    assert(
      ink[frame.ink] && dialogues[frame.dialogue],
      'native composite has no ink or dialogue record',
    )
    return {
      ...frame,
      world: worlds[frame.world] ?? null,
      ink: ink[frame.ink],
      slots: dialogues[frame.dialogue],
      imageSample: sampled[frame.pixels],
      backdropSample: sampled[frame.backdrop],
      darkBackdrop: sampled[frame.backdrop] ? dark(sampled[frame.backdrop]) : null,
      darkImage: dark(sampled[frame.pixels]),
    }
  })
}

export function worldIsPainted(row) {
  return row.painted && row.world && !row.effects.held && !row.effects.blackHold
}

export function visibleWorld(row) {
  return worldIsPainted(row) && !row.darkImage && row.darkBackdrop === false
}

export function orderedCast(row, engine, issue) {
  const observed = row.world?.cast ?? []
  if (new Set(observed.map(({ id }) => id)).size !== observed.length)
    issue('duplicate-actor-in-native-composite', { frame: row.id, cast: observed })
  return observed
    .map(({ id, asset, position, facing, frame, rect, frameResourceId }) => {
      const party = id === 'party' || id.startsWith('party-member-')
      const [x, y, w, h] = rect
      const gap = engine === 'game' && party ? 4 : 7
      if (
        !Number.isInteger(frameResourceId) ||
        x !== position[0] - Math.floor(w / 2) ||
        y !== position[1] + gap - h
      )
        issue(
          'unbound-native-sprite-rectangle',
          { id, frame: row.id, position, rect, frameResourceId },
          id,
        )
      return { id, asset: assetId(asset), position, facing, frame, size: [w, h] }
    })
    .sort(sameId)
}

export function occlusion(row, resources) {
  if (!row.world) return null
  const {
    cast,
    camera: [cx, cy],
    cover,
  } = row.world
  const overlaps = ([x, y, w, h], [left, top, width, height]) =>
    x < left + width && x + w > left && y < top + height && y + h > top
  const intersectsPaint = (tile, actor) => {
    if (!overlaps(tile, actor.rect)) return false
    const frame = resources.get(actor.frameResourceId)
    if (!frame?.opaque) return true
    const [tx, ty, tw, th] = tile
    const [sx, sy, sw, sh] = actor.rect
    const left = Math.max(0, Math.ceil(tx - sx))
    const right = Math.min(sw, Math.ceil(tx + tw - sx))
    const top = Math.max(0, Math.ceil(ty - sy))
    const bottom = Math.min(sh, Math.ceil(ty + th - sy))
    for (let y = top; y < bottom; y++) {
      const offset = y * frame.width
      if (frame.opaque.slice(offset + left, offset + right).some(Boolean)) return true
    }
    return false
  }
  const tiles = cover.flatMap(({ tile, rect: [x, y, w, h], depth }) =>
    cast.some((actor) => intersectsPaint([x + cx, y + cy, w, h], actor))
      ? [JSON.stringify([tile, x, y, w, h, depth])]
      : [],
  )
  const actors = cast.flatMap((back) =>
    cast
      .filter((front) => back.drawOrder < front.drawOrder && overlaps(back.rect, front.rect))
      .map((front) => `${back.id}/${front.id}`),
  )
  return { tiles: [...new Set(tiles)].sort(), actors: actors.sort() }
}

function slotsAtDraw(slots, locale, native) {
  return slots
    .map((slot) => ({
      slot: slot.slot,
      text: native ? slot.visibleText.replace(/\n/gu, '') : slot.lines.join(''),
      speaker: speakerName(slot.speaker, locale),
      portrait: assetId(native ? (slot.portraitIcon ?? slot.portraitAsset ?? null) : slot.portrait),
    }))
    .sort((a, b) => a.slot.localeCompare(b.slot))
}

export function bindNativeDraws(rows, trace, engine, locale, issue) {
  const actors = new Map()
  const dialogues = new Map()
  for (const tap of trace.events) {
    if (tap.kind !== 'actor-render' || tap.state.drawStatus !== 'drawn') continue
    for (let renderId = tap.renderId; renderId <= tap.throughRenderId; renderId++) {
      if (!actors.has(renderId)) actors.set(renderId, [])
      actors.get(renderId).push(tap)
    }
  }
  for (const tap of trace.causes) {
    if (tap.phase !== 'dialogue-presentation') continue
    if (!dialogues.has(tap.renderId)) dialogues.set(tap.renderId, [])
    dialogues.get(tap.renderId).push(tap)
  }
  const draws = trace.worldRenders
  const checked = new Map()
  let cursor = 0
  for (const row of rows) {
    if (!row.painted || row.effects.held || !row.world) continue
    while (draws[cursor + 1]?.atMs <= row.atMs) cursor++
    const draw = draws[cursor]
    if (!draw?.view?.camera || draw.atMs > row.atMs || draw.scene !== row.world.scene) {
      issue('composite-without-native-world-draw', { frame: row.id, scene: row.world.scene, draw })
      continue
    }
    checked.set(row.id, draw)
    const { x, y } = draw.view.camera
    if (!equal([x, y], row.world.camera)) {
      issue('wrong-native-camera-in-composite', {
        frame: row.id,
        composed: row.world.camera,
        drawn: [x, y],
      })
    }
    const nativeCast = (actors.get(draw.renderId) ?? [])
      .flatMap(({ id, state }) => {
        const rect = state.geometry.worldRect
        const [ax, ay, width, height] = rect
        if (ax + width <= x || ay + height <= y || ax >= x + 320 || ay >= y + 200) return []
        return [
          {
            id,
            rect,
            facing: state.facing,
            frame: state.frame,
            frameResourceId: state.frameResourceId,
            drawOrder: state.drawOrder,
          },
        ]
      })
      .sort(sameId)
    const composited = row.world.cast
      // The generic world trace has native bindings for the leader and all NPCs. Followers are
      // recorded by the composite's own native sprite draw and bound to original bytes below.
      .filter(({ id }) => !id.startsWith('party-member-'))
      .map(({ id, rect, facing, frame, frameResourceId, drawOrder }) => ({
        id,
        rect,
        facing,
        frame,
        frameResourceId,
        drawOrder,
      }))
      .sort(sameId)
    if (!equal(nativeCast, composited))
      issue('sprite-draw-absent-or-changed-in-composite', {
        frame: row.id,
        renderId: draw.renderId,
        drawn: nativeCast,
        composited,
      })

    // Game can reuse the preceding native surface while its palette is fading.
    if (engine === 'game' && row.effects.paletteFade !== null) continue
    const dialog = dialogues
      .get(draw.renderId)
      ?.findLast(
        (tap) =>
          tap.sceneVisit === draw.sceneVisit && tap.atMs >= draw.atMs && tap.atMs <= row.atMs,
      )
    const composedSlots = slotsAtDraw(row.slots, locale, false)
    const nativeSlots = dialog && slotsAtDraw(dialog.slots, locale, true)
    if (!equal(nativeSlots, composedSlots))
      issue('painted-dialogue-detached-from-native-draw', {
        frame: row.id,
        renderId: draw.renderId,
        native: nativeSlots,
        composed: composedSlots,
      })
  }
  if (!checked.size) issue('no-independent-world-draw-witnesses', {})
  return checked
}

export async function inspectSpriteBytes(rows, resources, issue) {
  const records = new Map()
  for (const row of rows) {
    if (!worldIsPainted(row) || !row.imageSample.some(Boolean)) continue
    for (const pose of row.world.cast) {
      const id = assetId(pose.asset)
      const key = `${id}/${pose.frame}/${pose.frameResourceId}`
      if (!records.has(key)) records.set(key, { pose, asset: id, canvas: row.id })
    }
  }
  const atlases = new Map()
  const paletteSources = {}
  for (const { pose, asset, canvas } of records.values()) {
    const key = `${asset}/${pose.frame}`
    try {
      if (!atlases.has(key)) atlases.set(key, await readWorldSpritePose(asset, pose.frame))
      const original = atlases.get(key)
      const resource = resources.get(pose.frameResourceId)
      Object.assign(paletteSources, original.sources)
      if (
        !resource ||
        !equal(pose.rect.slice(2), [resource.width, resource.height]) ||
        !equal(resource.pixels, [...original.pixels]) ||
        !equal(resource.opaque, [...original.opaque])
      )
        issue('wrong-actual-sprite-frame-bytes', { frame: canvas, pose }, pose.id)
    } catch (error) {
      issue(
        'missing-original-sprite-frame-resource',
        { frame: canvas, pose, error: error.message },
        pose.id,
      )
    }
  }
  return { bindings: records.size, sources: paletteSources }
}

export function normalizeInk(ink, locale) {
  return ink
    .map(([kind, asset, x, y, ...size]) => [
      kind,
      kind === 'portrait' ? assetId(asset) : kind === 'title' ? speakerName(asset, locale) : asset,
      Math.round(x),
      Math.round(y),
      ...size,
    ])
    .sort((a, b) => a[3] - b[3] || a[2] - b[2] || a[0].localeCompare(b[0]))
}

function inkMatchesSlot([kind, value, x, y, width, height], slot, engine, locale) {
  const top = slot.slot === 'top'
  const center = slot.slot === 'center'
  const baseY = center ? 40 : top ? 26 : 126
  const xText = center ? 80 : slot.portraitLayout ? (top ? 96 : 20) : 44
  const xTitle = slot.portraitLayout ? (top ? 80 : 4) : 12
  if (kind === 'text')
    return (
      x === xText && slot.lines.some((line, index) => line === value && baseY + index * 18 === y)
    )
  if (kind === 'title')
    return (
      x === xTitle &&
      y === baseY - 18 &&
      speakerName(value, locale) === speakerName(slot.speaker, locale)
    )
  if (kind === 'portrait') {
    const [cx, cy] = top ? [48, 55] : [270, 144]
    const half = (size) => (engine === 'game' ? Math.floor(size / 2) : size / 2)
    return assetId(value) === slot.portrait && x === cx - half(width) && y === cy - half(height)
  }
  // Cursor x is checked against the drawn reference and source glyph advances on the confirmed page.
  return (
    kind === 'cursor' &&
    !center &&
    slot.lines.some((line, index) => line && baseY + index * 18 === y)
  )
}

export function inspectInk(row, engine, locale, issue) {
  if (!row.world || row.effects.held || row.effects.blackHold) return
  const ink = row.ink.filter(([kind]) => kind !== 'cursor')
  const markCount = row.slots.reduce(
    (count, { speaker, portrait, lines }) =>
      count + Number(Boolean(speaker)) + Number(portrait !== null) + lines.filter(Boolean).length,
    0,
  )
  if (
    ink.length !== markCount ||
    row.ink.some((mark) => !row.slots.some((slot) => inkMatchesSlot(mark, slot, engine, locale))) ||
    ink.some((mark, index) => ink.slice(0, index).some((other) => equal(other, mark)))
  )
    issue('wrong-dialogue-ink-position-or-layers', {
      frame: row.id,
      ink: row.ink,
      slots: row.slots,
    })
}

export function measureSuzhouFrameDelivery(trace, draws, from, to) {
  const first = draws.get(from.frame)
  const last = draws.get(to.frame)
  assert(
    from.atMs >= first?.atMs &&
      from.atMs - first.atMs <= 35 &&
      to.atMs >= last?.atMs &&
      to.atMs - last.atMs <= 35,
    'Suzhou composite is detached from its actual native draw',
  )
  return verifyReforgeWorldPaintInterval(trace, first, last)
}
