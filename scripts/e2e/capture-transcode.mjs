import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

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
