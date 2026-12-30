import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { ffmpegOutput } from './ffmpeg-output.mjs'

// Finished files have a terminal container. The live prefix exception in
// decodedWarmupProof does not apply here, even when FFmpeg exits successfully.
function mediaOutput(command, args, options) {
  const { status, signal, error, stdout, stderr } = spawnSync(command, args, options)
  if (error) throw error
  const diagnostic = stderr.toString().trim()
  assert(status === 0 && !diagnostic, `${command} (${signal ?? status}) ${diagnostic}`)
  return stdout
}

export function transcodeFragment(native, target, { trim, fastTranscode }) {
  mediaOutput(
    'ffmpeg',
    [
      '-v',
      'error',
      '-nostdin',
      ...(trim.length ? ['-copyts'] : []),
      '-i',
      native,
      ...trim,
      '-c:v',
      'libx264',
      ...(fastTranscode ? ['-preset', 'veryfast'] : []),
      '-crf',
      '18',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-movflags',
      '+faststart',
      target,
    ],
    { timeout: 120_000 },
  )
}

export function inspectFragment(target) {
  const info = JSON.parse(
    mediaOutput(
      'ffprobe',
      ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', target],
      { encoding: 'utf8', timeout: 30_000 },
    ),
  )
  const pcm = mediaOutput(
    'ffmpeg',
    [
      '-v',
      'error',
      '-nostdin',
      '-i',
      target,
      '-vn',
      '-af',
      'pan=mono|c0=c0',
      '-ar',
      '8000',
      '-f',
      'f32le',
      '-',
    ],
    { maxBuffer: 32 * 1024 * 1024, timeout: 30_000 },
  )
  return { info, pcm }
}

export async function sampleFragmentFrames(out, target, duration) {
  const frames = []
  for (const [index, fraction] of [0.05, 0.5, 0.95].entries()) {
    const path = resolve(out, `story-frame-${index + 1}.png`)
    mediaOutput(
      'ffmpeg',
      [
        '-v',
        'error',
        '-nostdin',
        '-ss',
        String(duration * fraction),
        '-i',
        target,
        '-frames:v',
        '1',
        path,
      ],
      { timeout: 30_000 },
    )
    const pixels = mediaOutput(
      'ffmpeg',
      [
        '-v',
        'error',
        '-nostdin',
        '-i',
        path,
        '-vf',
        'scale=32:20',
        '-f',
        'rawvideo',
        '-pix_fmt',
        'rgb24',
        '-',
      ],
      { timeout: 30_000 },
    )
    // A fade can legitimately be black. A missing or partial RGB image cannot.
    assert.equal(pixels.length, 32 * 20 * 3, `incomplete RGB sample ${index + 1}`)
    frames.push({
      path,
      sha256: createHash('sha256')
        .update(await readFile(path))
        .digest('hex'),
      nonBlack: pixels.some((channel) => channel > 8),
    })
  }
  assert(
    frames.some((frame) => frame.nonBlack),
    'all sampled frames are empty/black',
  )
  return frames
}

// Music 27 stops before the farewell. These optional searches start from
// the resulting save and never issue an audio command. The main route is audible.
export function scriptedSilence(fragment) {
  return fragment === '157-bedside' || fragment === '157-medicine'
}

export function checkQuietStart(report, start) {
  assert(scriptedSilence(report.fragment))
  assert.equal(report.case, 'story')
  assert.deepEqual(start, { event: 'first-control-at-healers-home', scene: 's174', grid: [47, 14] })
  assert.match(report.predecessor.reportSha256, /^[a-f0-9]{64}$/u)
  assert(['game', 'reforge'].includes(report.engine))
}

// Inspect both channels at native rate. Averaging or decimation would hide
// phase cancellation or a single non-zero sample. No noise floor is allowed.
export async function inspectSilence(file, duration) {
  const pcm = await ffmpegOutput(
    ['-i', file, '-map', '0:a:0', '-f', 'f32le', 'pipe:1'],
    Math.ceil((duration + 1) * 48000 * 8),
  )
  const samples = pcm.length / 8
  assert(
    Number.isInteger(samples) && samples > 0 && Math.abs(samples / 48000 - duration) < 0.15,
    'missing stereo silence',
  )
  for (let i = 0; i < pcm.length; i += 4)
    assert(pcm.readFloatLE(i) === 0, 'unexpected sound during silent scene')
  return samples
}

export function assertSplitSound({ fragment, peaks, decoded }) {
  if (!scriptedSilence(fragment)) {
    assert(
      peaks?.length === 2 && peaks.every((n) => Number.isFinite(n) && n >= 16),
      'the split needs both engines’ original audio',
    )
    return
  }
  assert.deepEqual(peaks, [0, 0])
  assert.deepEqual(
    decoded.map((q) => q.engine),
    ['game', 'reforge'],
  )
  for (const panel of decoded) {
    const check = panel.sceneChecks.at(-1)
    assert.equal(check.id, 'original-audio-channel')
    assert.equal(check.status, 'passed')
    assert.equal(check.silence, 'scripted')
    assert(Number.isSafeInteger(check.samples) && check.samples > 0)
  }
}
