import assert from 'node:assert/strict'
import { assertDialogueCursors } from './rendered-dialogue-comparison.mjs'
import { frameSample } from './story-world-frames.mjs'

export const foot = ([col, row]) => [16 * (col - row), 8 * (col + row)]
export const identifier = (asset) =>
  typeof asset === 'string' ? Number(asset.split('.').at(-1)) : asset
export const textKey = (value) =>
  String(value)
    .replace(/\s/gu, '')
    .replace(/[∶：:]/gu, '：')

export function visiblePose(pose, engine) {
  const sprite = identifier(pose.asset)
  // The recorded Reforge sprite ground anchor is 3 px below the Game party anchor.
  const partySprite = pose.id === 'party' || pose.id.startsWith('party-member-')
  return {
    id: pose.id,
    sprite,
    position: pose.position,
    facing: pose.facing,
    frame: pose.frame,
    rect: pose.rect.map((n, i) => n - (i === 1 && engine === 'reforge' && partySprite ? 3 : 0)),
  }
}

export function readRescueFrames(presentation, bounds) {
  const { engine, frames, worlds, dialogues, ink, pixels } = presentation
  assertDialogueCursors(presentation)
  assert.equal(presentation.overflow, false)
  assert.deepEqual(presentation.errors, [])
  assert.deepEqual([presentation.width, presentation.height], [64, 40])
  const light = pixels.map((sample) => {
    const bytes = Buffer.from(sample, 'base64')
    assert.equal(bytes.length, 2560)
    return {
      black: bytes.every((value) => value <= 7),
      lit: bytes.filter((value) => value >= 15).length / bytes.length,
    }
  })
  const rows = frames.map((frame, i) => {
    assert.equal(frame.id, i)
    assert(Number.isFinite(frame.atMs) && (!i || frame.atMs > frames[i - 1].atMs))
    // A battle can submit no world, and a held canvas can reuse one without
    // painting it again. Only an explicit null denotes an absent layer.
    const world =
      !frame.painted && frame.world === null
        ? undefined
        : frameSample(frame, 'world', worlds, 'rescue')
    const slots = frame.dialogue === null ? [] : frameSample(frame, 'dialogue', dialogues, 'rescue')
    const marks =
      frame.effects.held && frame.ink === null ? [] : frameSample(frame, 'ink', ink, 'rescue')
    assert(Array.isArray(slots), `invalid rescue dialogue at frame ${frame.id}`)
    const cast = world?.cast.map((pose) => visiblePose(pose, engine)) ?? []
    return {
      ...frame,
      world,
      cast,
      leader: cast.find(({ id }) => id === 'party'),
      slots,
      marks: marks.map(([kind, value, x, y, ...size]) => [
        kind,
        kind === 'portrait' ? identifier(value) : kind === 'cursor' ? null : textKey(value),
        Math.round(x),
        Math.round(y),
        ...size,
      ]),
      light: frameSample(frame, 'pixels', light, 'rescue'),
      backdropLight:
        frame.backdrop === null ? undefined : frameSample(frame, 'backdrop', light, 'rescue'),
      fade:
        frame.effects.held ||
        frame.effects.blackHold ||
        (engine === 'game' ? frame.effects.paletteFade != null : frame.effects.paletteFade > 0),
    }
  })
  assert(bounds.startAtMs < bounds.endAtMs, 'invalid story capture bounds')
  // The start marker is sampled after the first settled canvas submission, before the first key.
  const first = rows.findLastIndex(({ atMs }) => atMs <= bounds.startAtMs)
  const inStory = rows.slice(first).filter(({ atMs }) => atMs <= bounds.endAtMs)
  assert(first >= 0 && inStory.length > 0, 'missing presentation bounds')
  return inStory
}

export function frameMark(row) {
  return {
    frame: row.id,
    atMs: row.atMs,
    scene: row.world?.scene,
    position: row.leader?.position,
    camera: row.world?.camera,
    ambience: row.world?.ambience,
    cast: row.cast,
  }
}
