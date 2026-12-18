import assert from 'node:assert/strict'
import { decodeGrayFrames } from './decode-gray-frames.mjs'

const width = 80
const height = 50
function background(frame) {
  // Inspect both sides above the lower dialogue, outside the central caption.
  let lit = 0
  for (let y = 18; y < 25; y++) {
    for (let x = 4; x < 76; x++) {
      if (x >= 32 && x < 48) continue
      if (frame[y * width + x] >= 16) lit++
    }
  }
  let picture = 0
  for (const value of frame) {
    if (value >= 16) picture++
  }
  return { litFraction: lit / (7 * 56), pictureLitFraction: picture / frame.length }
}

export function decodeWorldDialoguePixels(path, panel) {
  return decodeGrayFrames(path, panel, { width, height, scale: 'area', inspect: background })
}

export function checkWorldDialoguePixels(
  frames,
  { start, end, minLitFraction, sample = 'backdrop' },
) {
  assert(Number.isFinite(start) && Number.isFinite(end) && start >= 0 && end > start)
  assert(minLitFraction > 0 && minLitFraction <= 1)
  const first = frames.findLastIndex(({ seconds }) => seconds <= start)
  const after = frames.findIndex(({ seconds }) => seconds >= end)
  if (first < 0 || after <= first) return { status: 'missing-frames', start, end }
  const coverage = frames.slice(first, after + 1)
  const visible = coverage.slice(0, -1)
  const gap = coverage.find(
    (row, index) => index && row.seconds - coverage[index - 1].seconds > 0.15,
  )
  if (gap) return { status: 'missing-frames', firstGapAt: gap.seconds, start, end }
  const light = sample === 'picture' ? 'pictureLitFraction' : 'litFraction'
  assert(
    visible.every((row) => Number.isFinite(row[light])),
    `missing ${sample} pixel samples`,
  )
  const dark = visible.find((row) => row[light] < minLitFraction)
  const result = {
    start,
    end,
    checkedFrames: visible.length,
    minimumLitFraction: Math.min(...visible.map((row) => row[light])),
  }
  return dark
    ? { ...result, status: 'background-hidden', firstDarkFrame: dark }
    : { ...result, status: 'passed' }
}
