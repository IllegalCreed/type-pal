import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'

import { HANDOFF_SAMPLE_HEIGHT, HANDOFF_SAMPLE_WIDTH } from './scene-handoff.mjs'

const durationMs = 600
// One PAL world tick bounds capture jitter around the two actual palette endpoints.
const endpointJitterMs = 100
const activeFade = (frame) => frame.effects.paletteFade != null && frame.effects.paletteFade !== 0

function sample(presentation, frame) {
  const pixels = Buffer.from(presentation.pixels[frame.pixels], 'base64')
  assert.equal(
    pixels.length,
    HANDOFF_SAMPLE_WIDTH * HANDOFF_SAMPLE_HEIGHT,
    '023: incomplete transition image',
  )
  return {
    frame: frame.id,
    atMs: frame.atMs,
    peak: Math.max(...pixels),
    sum: pixels.reduce((total, value) => total + value, 0),
  }
}

function assertPaletteLeg(samples, lit, name) {
  const [first, last] = [samples[0], samples.at(-1)]
  const observedMs = last.atMs - first.atMs
  const visible = samples.filter(({ sum }) => sum > lit.sum * 0.2 && sum < lit.sum * 0.8)
  assert(
    new Set(visible.map(({ sum }) => sum)).size >= 3,
    `023: missing ${name} palette progression`,
  )
  assert(
    Math.abs(observedMs - durationMs) <= endpointJitterMs,
    `023: ${name} took ${observedMs.toFixed(1)}ms, expected ${durationMs}ms`,
  )
  return { first, last, intermediateFrames: visible.length, durationMs: observedMs }
}

/** Match the actual palette submissions between the hall door's load and arrival in s002. */
export function assertInnDepartureAuntRoomFade(presentation, trace, engine) {
  const { frames, worlds, dialogues, ink } = presentation
  const transfer = trace.causes.find((row) => {
    if (row.phase !== 'command' || row.scene !== 's003') return false
    if (engine === 'game') return row.ip === 48
    const command = row.occurrence?.command?.command
    return command?.kind === 'loadScene' && command.scene === 's002'
  })
  assert(transfer, '023: missing actual aunt-room transfer command')
  const start = frames.findIndex(({ atMs }) => atMs >= transfer.atMs)
  assert(start > 0, '023: missing source room before transfer')
  const entry = frames.findIndex(
    (frame, index) => index >= start && worlds[frame.world]?.scene === 's002',
  )
  assert(entry > start, '023: missing first aunt-room composite')
  const firstFrame = frames[entry]
  const first = sample(presentation, firstFrame)
  assert(
    firstFrame.painted && first.peak === 0,
    '023: aunt room appeared before the cover was ready',
  )

  const oldRoom = frames.slice(start, entry)
  const outgoing = oldRoom.findIndex(
    (frame) => activeFade(frame) && worlds[frame.world]?.scene === 's003',
  )
  assert(outgoing >= 0, '023: hall never actually faded out')
  const expectedSource = sample(presentation, frames[start + outgoing - 1])
  const hall = oldRoom.slice(outgoing).map((frame) => sample(presentation, frame))
  const black = hall.findIndex(({ peak }) => peak === 0)
  const beforeSwitch = black < 0 ? [...hall, first] : hall.slice(0, black + 1)
  assert(
    beforeSwitch.length >= 2 && beforeSwitch.at(-2).sum < expectedSource.sum * 0.2,
    '023: the hall cut to black without approaching it visibly',
  )
  const out = assertPaletteLeg(beforeSwitch, expectedSource, 'hall fade-out')

  const full = frames.findIndex((frame, index) => index > entry && !activeFade(frame))
  assert(full > entry + 1, '023: missing completed aunt-room reveal')
  const revealedFrames = frames.slice(entry, full + 1)
  const reveal = revealedFrames.map((frame) => sample(presentation, frame))
  const inRoom = assertPaletteLeg(reveal, reveal.at(-1), 'aunt-room fade-in')
  const firstLit = revealedFrames[reveal.findIndex(({ peak }) => peak > 0)]
  const visibleWorld = worlds[firstLit.world]
  const leader = visibleWorld.cast.find(({ id }) => id === 'party')
  assert.deepEqual(
    [visibleWorld.scene, visibleWorld.camera, leader?.position, leader?.facing],
    ['s002', [1072, 648], [1232, 760], 'up'],
    '023: aunt-room first light composed from the wrong room, camera or player state',
  )
  assert(
    revealedFrames.every((frame) => {
      const world = worlds[frame.world]
      return (
        world.scene === 's002' &&
        equal(world.camera, visibleWorld.camera) &&
        !(dialogues[frame.dialogue]?.length || ink[frame.ink]?.length)
      )
    }),
    '023: wrong backdrop, camera or retained dialogue during the aunt-room reveal',
  )
  return { order: transfer.order, out, in: inRoom, firstLit: firstLit.id }
}
