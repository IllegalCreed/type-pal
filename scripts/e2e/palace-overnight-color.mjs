import assert from 'node:assert/strict'
import { ffmpegOutput } from './ffmpeg-output.mjs'

export const blackoutNarrationIp = 4742
const glyphSize = 16
const glyphCount = 4
const width = glyphSize * glyphCount
const frameBytes = width * glyphSize * 3
const encoderMargin = 0.02

export function blackoutNarrationWindow(cues, presentation, startClock) {
  const cue = cues.find(({ rows }) => rows[0].ip === blackoutNarrationIp)
  const from = presentation.frames[cue?.start]
  const until = presentation.frames[cue?.end]
  const row = cue?.layout[0]?.find(({ kind }) => kind === 'text')
  assert(
    from && until && row && cue.firstComplete.slot === 'center',
    'missing drawn blackout narration',
  )
  const [x, y] = row.coords
  return {
    x,
    y,
    start: (from.atMs - startClock) / 1000 + encoderMargin,
    end: (until.atMs - startClock) / 1000 - encoderMargin,
  }
}

function glyphColor(pixels, glyph, expected) {
  const channels = [0, 0, 0]
  let ink = 0
  let error = 0
  for (let y = 0; y < glyphSize; y++) {
    for (let x = glyph * glyphSize; x < (glyph + 1) * glyphSize; x++) {
      const index = (y * width + x) * 3
      const rgb = [pixels[index], pixels[index + 1], pixels[index + 2]]
      if (Math.max(...rgb) < 110) continue // Black matte and compression noise are outside the ink.
      ink++
      for (const [channel, value] of rgb.entries()) {
        channels[channel] += value
        error += Math.abs(value - expected[channel])
      }
    }
  }
  return {
    ink,
    rgb: channels.map((sum) => (ink ? Math.round(sum / ink) : null)),
    error: ink ? error / (ink * 3) : null,
  }
}

/** Sample each glyph during the completed hold in the actually decoded movie. */
export async function checkBlackoutNarrationColor(
  video,
  window,
  expected,
  { trim = 0, panel, minimumInk = [8, 8, 8, 8] } = {},
) {
  const { x, y, start, end } = window
  // crop silently shifts an out-of-bounds rectangle back into the image.
  assert(panel === undefined || panel === 0 || panel === 1, 'invalid split panel')
  assert(
    Number.isSafeInteger(x) &&
      x >= 0 &&
      x + width <= 320 &&
      Number.isSafeInteger(y) &&
      y >= 0 &&
      y + glyphSize <= 200,
    'narration glyphs outside the viewport',
  )
  assert(
    [start, end, trim].every(Number.isFinite) &&
      trim >= 0 &&
      start - trim >= 0 &&
      end - start > 0.05,
    'missing complete blackout narration hold',
  )
  assert(
    expected.length === 3 && expected.every((ch) => Number.isInteger(ch) && ch >= 0 && ch <= 255),
  )
  assert(
    minimumInk.length === glyphCount &&
      minimumInk.every((count) => Number.isInteger(count) && count > 0),
  )
  const viewport = panel === undefined ? '' : `crop=640:400:${640 * panel}:0,`
  const sampler = `${viewport}scale=320:200:flags=neighbor,crop=${width}:${glyphSize}:${x}:${y}`
  const stdout = await ffmpegOutput([
    '-ss',
    (start - trim).toFixed(6),
    '-i',
    video,
    '-t',
    (end - start).toFixed(6),
    '-map',
    '0:v:0',
    '-an',
    '-vf',
    sampler,
    '-fps_mode',
    'passthrough',
    // Distinct VFR paints can be closer than one nominal output tick.
    // Preserve the recording's clock as well as its frame count.
    '-enc_time_base:v',
    'demux',
    '-pix_fmt',
    'rgb24',
    '-f',
    'rawvideo',
    'pipe:1',
  ])
  const frames = stdout.length / frameBytes
  assert(Number.isInteger(frames) && frames >= 3, 'missing decoded blackout narration frames')
  let firstFrame
  let firstWrong
  for (let frame = 0; frame < frames; frame++) {
    const pixels = stdout.subarray(frame * frameBytes, (frame + 1) * frameBytes)
    const glyphs = Array.from({ length: glyphCount }, (_, glyph) =>
      glyphColor(pixels, glyph, expected),
    )
    firstFrame ??= glyphs
    // Tolerate H.264 chroma edges. The old green tint shifts every glyph by over 50 RGB levels.
    if (glyphs.some(({ ink, error }, index) => ink < minimumInk[index] || error > 26)) {
      firstWrong = { frame, glyphs }
      break
    }
  }
  return {
    status: firstWrong ? 'wrong-blackout-narration-color' : 'passed',
    start: start - trim,
    end: end - trim,
    frames,
    expected,
    firstFrame,
    firstWrong,
  }
}
