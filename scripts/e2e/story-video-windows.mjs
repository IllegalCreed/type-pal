import assert from 'node:assert/strict'
import { bindSceneHandoffVideo, decodeSceneHandoff } from './scene-handoff.mjs'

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

function bindWindows(windows, frames, samples, startClock, trim = 0) {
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
