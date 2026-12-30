import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import { decodeGrayFrames } from './decode-gray-frames.mjs'

export const HANDOFF_SAMPLE_WIDTH = 64
export const HANDOFF_SAMPLE_HEIGHT = 40
const frameSize = HANDOFF_SAMPLE_WIDTH * HANDOFF_SAMPLE_HEIGHT

export function decodeSceneHandoff(path, panel) {
  return decodeGrayFrames(path, panel, {
    width: HANDOFF_SAMPLE_WIDTH,
    height: HANDOFF_SAMPLE_HEIGHT,
    scale: 'neighbor',
    inspect: (luma) => ({ luma }),
  })
}

const panelWidth = 640
const panelHeight = 400

// The 64×40 canvas sample uses unsmoothed drawImage. On an even
// reduction Chromium resolves centre ties to the upper-left pixel.
// From a 1280×800 recording, neighbour at 640×400 selects 2n+1,
// so offset 4 in a ten-pixel cell selects 9 in the original twenty.
export function canvasPanelSample(pixels) {
  assert.equal(pixels.length, panelWidth * panelHeight, 'incomplete 640×400 panel')
  const luma = Buffer.alloc(frameSize)
  let i = 0
  for (let y = 4; y < panelHeight; y += 10)
    for (let x = 4; x < panelWidth; x += 10) luma[i++] = pixels[y * panelWidth + x]
  assert.equal(i, frameSize)
  return { luma }
}

// The reference for a split panel must also model its 2×2 area filter.
export function decodeCanvasHandoff(path, { panel, projectArea = false } = {}) {
  assert(panel === undefined || panel === 0 || panel === 1)
  assert(!projectArea || panel === undefined, 'project only a full recording')
  return decodeGrayFrames(path, panel, {
    width: panelWidth,
    height: panelHeight,
    scale: projectArea ? 'area' : 'neighbor',
    inspect: canvasPanelSample,
  })
}

const cueOnScreen = (row, cue) => row.dialogue?.includes(cue)
const isBlack = ({ luma }) => luma.every((value) => value <= 7)
const grid = (index) => [index % HANDOFF_SAMPLE_WIDTH, Math.floor(index / HANDOFF_SAMPLE_WIDTH)]
const mean = (numbers) => numbers.reduce((sum, value) => sum + value, 0) / numbers.length

function fadePixels(reference, frames, bands = { background: [3, 17], dialogue: [21, 38] }) {
  const contains = ([from, to], y) => y >= from && y < to
  const background = []
  const dialogue = []
  for (const [index, value] of reference.entries()) {
    const [x, y] = grid(index)
    if (x <= 2 || x >= 61) continue
    if (contains(bands.background, y) && value >= 24) background.push(index)
    if (contains(bands.dialogue, y) && value >= 76) dialogue.push(index)
  }
  assert(
    background.length >= 80 && dialogue.length >= 30,
    'missing source image and dialogue pixels',
  )
  const ratio = (sample, indices) =>
    mean(indices.map((index) => sample[index])) / mean(indices.map((index) => reference[index]))
  return frames.map(({ luma, ...row }) => ({
    ...row,
    backgroundFactor: ratio(luma, background),
    dialogueFactor: ratio(luma, dialogue),
  }))
}

function witness(row) {
  const { luma: _luma, ...evidence } = row
  return evidence
}

/** Any extra transfer seen in the output must carry its own scene proof. */
export function requireSceneTransferCoverage(frames, expectedRoute) {
  const route = []
  for (const { world } of frames) {
    const scene = world?.scene
    if (scene && route.at(-1) !== scene) route.push(scene)
  }
  return isDeepStrictEqual(route, expectedRoute)
    ? null
    : { issue: 'unreviewed-scene-transfer', expected: expectedRoute, route }
}

/** Apply the declared target composition to every visible frame of the reveal. */
export function firstWrongSceneView(visible, expected) {
  assert(visible.length > 0, 'missing first visible scene and camera')
  const wrong = visible.find(({ world }) => !isDeepStrictEqual(world, expected))
  return wrong ? { issue: 'wrong-visible-scene-frame', expected, ...witness(wrong) } : null
}

/**
 * The caller supplies authored source/target cues and the actual first target composition.
 * Coalescing rendered frames by scene, or substituting the settled state, hides a one-frame error.
 */
export function compareSceneHandoff(recording, contract) {
  assert(Array.isArray(recording) && recording.length > 0, 'missing submitted canvas frames')
  const frames = recording.map(({ luma, ...row }) => ({
    ...row,
    luma: Buffer.from(luma, 'base64'),
  }))
  assert(frames.every((row) => row.luma.length === frameSize))
  const targetCue = frames.findIndex(
    (row) => row.world?.scene === contract.target.scene && cueOnScreen(row, contract.targetCue),
  )
  const sourceFrames = frames.slice(0, targetCue)
  const sourceCue = sourceFrames.findLastIndex(
    (row, index) =>
      row.world?.scene === contract.source &&
      cueOnScreen(row, contract.sourceCue) &&
      !row.held &&
      !row.effect &&
      index + 1 < sourceFrames.length &&
      (!cueOnScreen(sourceFrames[index + 1], contract.sourceCue) ||
        sourceFrames[index + 1].held ||
        Boolean(sourceFrames[index + 1].effect)),
  )
  assert(targetCue > 0 && sourceCue >= 0, 'missing actual source or target dialogue anchor')
  const segment = frames.slice(sourceCue, targetCue + 1)
  assert(segment.length > 2, 'missing rendered handoff frames')
  assert(
    segment.every((row, index) => {
      const previous = segment[index - 1]
      return (
        !previous ||
        (row.captureFrame === previous.captureFrame + 1 &&
          row.atMs >= previous.atMs &&
          row.atMs - previous.atMs <= 120 &&
          row.id >= previous.id)
      )
    }),
    'submitted frame order or cadence has missing evidence',
  )

  const findings = []
  const blackAt = segment.findIndex(isBlack)
  const sourceReference = segment[0]
  const fade = fadePixels(
    sourceReference.luma,
    segment.slice(1, blackAt < 0 ? undefined : blackAt),
    contract.fadeBands,
  )
  const mismatchedFade = fade.find(
    ({ backgroundFactor, dialogueFactor }) =>
      backgroundFactor >= 0.08 &&
      backgroundFactor <= 0.94 &&
      Math.abs(backgroundFactor - dialogueFactor) > 0.12,
  )
  if (mismatchedFade)
    findings.push({ issue: 'dialogue-did-not-fade-with-scene', ...mismatchedFade })
  const sourceActive = fade.filter(
    ({ backgroundFactor }) => backgroundFactor >= 0.1 && backgroundFactor <= 0.85,
  )
  if (sourceActive.length < 8 || blackAt < 0)
    findings.push({ issue: 'no-complete-fade-out', gradientFrames: sourceActive.length, blackAt })
  const firstVisible =
    blackAt < 0 ? -1 : segment.findIndex((row, i) => i > blackAt && !isBlack(row))
  if (firstVisible < 0) findings.push({ issue: 'target-never-revealed' })
  const revealed =
    firstVisible < 0 ? [] : segment.slice(firstVisible).filter((row) => !isBlack(row))
  if (revealed.length > 0) {
    const badArrival = firstWrongSceneView(revealed, contract.target)
    if (badArrival) findings.push(badArrival)
  }
  const leaked = revealed.find((row) => cueOnScreen(row, contract.sourceCue))
  if (leaked) findings.push({ issue: 'stale-dialogue-on-target-scene', ...witness(leaked) })

  return {
    status: findings.length ? 'rejected' : 'passed',
    findings,
    source: witness(sourceReference),
    firstBlack: blackAt < 0 ? null : witness(segment[blackAt]),
    firstVisible: firstVisible < 0 ? null : witness(segment[firstVisible]),
    firstTargetDialogue: witness(segment.at(-1)),
    observedFrames: segment.length,
    fadeFrames: sourceActive.length,
  }
}

export function lumaDistance(left, right) {
  assert.equal(left.length, frameSize)
  assert.equal(right.length, left.length)
  let total = 0
  for (let i = 0; i < left.length; i++) total += Math.abs(left[i] - right[i])
  return total / left.length
}

/** Bind every decoded native or composite frame in the handoff to a submitted canvas sample. */
export function bindSceneHandoffVideo(frames, recording, proof, startClock, trim = 0) {
  const start = (proof.source.atMs - startClock) / 1000 - trim
  const end = (proof.firstTargetDialogue.atMs - startClock) / 1000 - trim
  const first = recording.findLastIndex(({ atMs }) => atMs < proof.source.atMs - 80)
  const last = recording.findIndex(({ atMs }) => atMs > proof.firstTargetDialogue.atMs + 80)
  const samples = recording
    .slice(Math.max(first, 0), last < 0 ? undefined : last + 1)
    .map(({ atMs, luma, captureFrame }) => ({
      seconds: (atMs - startClock) / 1000 - trim,
      luma: Buffer.from(luma, 'base64'),
      captureFrame,
    }))
  const span = frames.filter(({ seconds }) => seconds >= start && seconds <= end)
  assert(span.length > 16, 'video omits the scene handoff')
  assert(
    samples.every(({ luma }) => luma.length === frameSize),
    'wrong canvas sample size',
  )
  assert(
    span.every(({ luma }) => luma.length === frameSize),
    'wrong decoded frame size',
  )
  let maximumError = 0
  for (const frame of span) {
    const nearby = samples.filter((row, index) => {
      // A variable-rate frame remains on screen until the next actual submit.
      // Outside that interval, keep the existing encoder clock allowance.
      const next = samples[index + 1]
      return (
        Math.abs(row.seconds - frame.seconds) <= 0.085 ||
        (next && row.seconds <= frame.seconds && frame.seconds < next.seconds)
      )
    })
    const nearest = nearby
      .map(({ luma, ...row }) => ({ ...row, error: lumaDistance(frame.luma, luma) }))
      .toSorted((a, b) => a.error - b.error)[0]
    if (!nearest || !(nearest.error <= 8))
      return {
        status: 'encoded-handoff-mismatch',
        firstUnmatchedSeconds: frame.seconds,
        nearest,
      }
    maximumError = Math.max(maximumError, nearest.error)
  }
  return { status: 'passed', decodedFrames: span.length, start, end, maximumError }
}
