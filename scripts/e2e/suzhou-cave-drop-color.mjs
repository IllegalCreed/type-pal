import assert from 'node:assert/strict'
import { ffmpegOutput } from './ffmpeg-output.mjs'

// The unprinted band at the top of both scroll sizes and a clear area
// of field 27. Game's native cave captures give these RGB means. Check
// each band separately so a missing tint cannot offset a second tint.
const bands = [
  { name: 'scroll', x: 128, y: 44, width: 64, height: 4, rgb: [73, 134, 120] },
  { name: 'field', x: 35, y: 110, width: 56, height: 27, rgb: [30, 53, 41] },
]
const stride = 320 * 200 * 3

function meanRgb(frame, { x, y, width, height }) {
  const sum = [0, 0, 0]
  for (let row = y; row < y + height; row++) {
    let offset = (row * 320 + x) * 3
    for (let col = 0; col < width; col++) {
      for (let k = 0; k < 3; k++) sum[k] += frame[offset++]
    }
  }
  return sum.map((n) => Math.round(n / (width * height)))
}

export async function checkCaveDropColors(video, spans, { panel, trim = 0 } = {}) {
  const drops = spans.filter(({ id }) => id.startsWith('cave-drop-'))
  assert.equal(new Set(drops.map(({ id }) => id)).size, 4)
  assert.equal(drops.length, 4)
  assert(panel === undefined || panel === 0 || panel === 1)
  const viewport = panel === undefined ? '' : `crop=640:400:${panel * 640}:0,`
  const results = []
  for (const { id, start, end } of drops) {
    // Use the settled part of the same witness window, past encoder latency.
    const from = start + 0.06
    assert(from >= trim && end - from > 0.05)
    const raw = await ffmpegOutput(
      [
        '-ss',
        (from - trim).toFixed(6),
        '-i',
        video,
        '-t',
        (end - from).toFixed(6),
        '-an',
        '-vf',
        `${viewport}scale=320:200:flags=area`,
        '-fps_mode',
        'passthrough',
        '-enc_time_base:v',
        'demux',
        '-pix_fmt',
        'rgb24',
        '-f',
        'rawvideo',
        'pipe:1',
      ],
      32 * stride,
    )
    const frames = raw.length / stride
    assert(Number.isInteger(frames) && frames >= 2, `missing RGB frames for ${id}`)
    const samples = []
    for (let i = 0; i < frames; i++) {
      const frame = raw.subarray(i * stride, (i + 1) * stride)
      const colors = {}
      for (const band of bands) {
        const rgb = meanRgb(frame, band)
        assert(
          rgb.every((n, k) => Math.abs(n - band.rgb[k]) <= 8),
          `${id} ${band.name} frame ${i} RGB ${rgb} outside cave range ${band.rgb}`,
        )
        colors[band.name] = rgb
      }
      samples.push(colors)
    }
    results.push({ id: `${id}-colors`, status: 'passed', samples })
  }
  return results
}
