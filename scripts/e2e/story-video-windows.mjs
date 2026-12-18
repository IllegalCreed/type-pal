import assert from 'node:assert/strict'
import {
  bindSceneHandoffVideo,
  decodeSceneHandoff,
  HANDOFF_SAMPLE_HEIGHT,
  HANDOFF_SAMPLE_WIDTH,
  lumaDistance,
} from './scene-handoff.mjs'

export function submittedPaints({ media, pixels }) {
  return media.map(({ atMs, captureFrame, pixels: index }) => ({
    atMs,
    captureFrame,
    luma: pixels[index],
  }))
}

// On the second pass the reference is the decoded input, not the browser
// clock resampled at the split video's frame rate.
export function decodedPaints(frames, startClock) {
  return frames.map(({ seconds, luma }, captureFrame) => ({
    atMs: startClock + seconds * 1000,
    captureFrame,
    luma: luma.toString('base64'),
  }))
}

export function bindWindows(windows, frames, samples, startClock, trim = 0) {
  return windows.map((window) => ({
    id: window.id,
    ...bindSceneHandoffVideo(frames, samples, window, startClock, trim),
  }))
}

export async function bindStoryVideo(recording, presentation, windows, startClock) {
  const frames = await decodeSceneHandoff(recording)
  const nativeBindings = bindWindows(windows, frames, submittedPaints(presentation), startClock)
  assert(
    nativeBindings.every(({ status }) => status === 'passed'),
    JSON.stringify(nativeBindings),
  )
  const samples = decodedPaints(frames, startClock)
  return {
    nativeBindings,
    lastSeconds: frames.at(-1).seconds,
    async checkPanel(video, trim, panel) {
      const decoded = await decodeSceneHandoff(video, panel)
      return bindWindows(windows, decoded, samples, startClock, trim)
    },
  }
}

// Keep both capture margins. Equal windows avoid an uncheckably short
// tail when a journey runs just over a multiple of eight seconds.
export function journeyWindows({ startAtMs, endAtMs }, prefix) {
  const from = startAtMs + 80
  const to = endAtMs - 65
  const count = Math.ceil((to - from) / 8000)
  assert(Number.isSafeInteger(count) && count > 0, 'invalid journey span')
  const span = (to - from) / count
  return Array.from({ length: count }, (_, index) => ({
    id: `${prefix}-${index + 1}`,
    source: { atMs: from + index * span },
    firstTargetDialogue: { atMs: index === count - 1 ? to : from + (index + 1) * span },
  }))
}

export function paintWitness(presentation, { id, frame }) {
  const row = presentation.frames[frame]
  assert(row?.id === frame && Number.isInteger(frame), `missing native paint for ${id}`)
  const luma = Buffer.from(presentation.pixels[row.pixels], 'base64')
  assert.equal(luma.length, HANDOFF_SAMPLE_WIDTH * HANDOFF_SAMPLE_HEIGHT)
  return { id, atMs: row.atMs, luma }
}

export function nearestPaint(decoded, { id, luma }, seconds) {
  let best
  for (const frame of decoded) {
    if (!(Math.abs(frame.seconds - seconds) <= 0.085)) continue
    const error = lumaDistance(luma, frame.luma)
    if (!best || error < best.error) best = { seconds: frame.seconds, error }
  }
  assert(best && best.error <= 8, `missing ${id} at ${seconds.toFixed(3)}s`)
  return best
}

// Both palace farewell and the return to the inn require the last control
// pose to persist through the end, in the source and in its split panel.
export function checkControlVideo(decoded, { windows, witnesses, samples, startClock }, trim = 0) {
  const parts = bindWindows(windows, decoded, samples, startClock, trim)
  for (const witness of witnesses) {
    const seconds = (witness.atMs - startClock) / 1000 - trim
    const nearest = nearestPaint(decoded, witness, seconds)
    parts.push({ id: witness.id, seconds, nearest, status: 'passed' })
  }
  const terminal = witnesses.at(-1)
  const last = decoded.at(-1)
  assert(last.seconds >= (terminal.atMs - startClock) / 1000 - trim + 0.1)
  const error = lumaDistance(terminal.luma, last.luma)
  assert(error <= 8, `the recording does not hold ${terminal.id}`)
  return [...parts, { id: 'terminal-hold', error, status: 'passed' }]
}
