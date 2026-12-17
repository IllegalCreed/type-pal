import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const sha256 = async (path) =>
  createHash('sha256')
    .update(await readFile(path))
    .digest('hex')

export async function publishBattleSplit(comparisonPath, sides, target, preRollSeconds) {
  const anchor = ({ loadRevealSeconds, contactSeconds, inputSeconds }) =>
    loadRevealSeconds ?? contactSeconds ?? inputSeconds
  const preroll = Math.min(preRollSeconds, ...sides.map(anchor))
  for (const entry of sides) entry.trimSeconds = anchor(entry) - preroll
  const duration = Math.max(...sides.map(({ videoEnd, trimSeconds }) => videoEnd - trimSeconds))
  const filters = sides.flatMap(({ trimSeconds, videoEnd }, input) => {
    const start = trimSeconds.toFixed(6)
    const pad = (duration - (videoEnd - trimSeconds) + 0.1).toFixed(6)
    return [
      `[${input}:v]trim=start=${start},setpts=PTS-${start}/TB,fps=60:start_time=0,scale=640:400:flags=neighbor,setsar=1,tpad=stop_mode=clone:stop_duration=${pad}[v${input}]`,
      `[${input}:a]atrim=start=${start},asetpts=PTS-${start}/TB,aresample=async=1:first_pts=0,pan=mono|c0=0.5*c0+0.5*c1,apad[a${input}]`,
    ]
  })
  filters.push('[v0][v1]hstack=inputs=2[v]', '[a0][a1]join=inputs=2:channel_layout=stereo[a]')
  const command = [
    '-v',
    'error',
    '-nostdin',
    '-n',
    '-copyts',
    ...sides.flatMap(({ recording }) => ['-i', recording]),
    '-filter_complex',
    filters.join(';'),
    '-map',
    '[v]',
    '-map',
    '[a]',
    '-t',
    duration.toFixed(6),
    '-c:v',
    'libx264',
    '-preset',
    'fast',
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
  ]
  execFileSync('ffmpeg', command)

  const media = JSON.parse(
    execFileSync(
      'ffprobe',
      [
        '-v',
        'error',
        '-show_entries',
        'stream=codec_type,width,height,channels,avg_frame_rate:format=duration',
        '-of',
        'json',
        target,
      ],
      { encoding: 'utf8' },
    ),
  )
  const [video, audio] = media.streams
  assert.deepEqual(
    [video.width, video.height, video.avg_frame_rate, audio.channels],
    [1280, 400, '60/1', 2],
  )
  assert(
    Math.abs(Number(media.format.duration) - duration) <= 0.06,
    'encoded video lost its final frames',
  )
  const pcm = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-i', target, '-vn', '-ar', '8000', '-f', 's16le', 'pipe:1'],
    { maxBuffer: Math.ceil((duration + 1) * 8000 * 2 * 2) },
  )
  const peaks = [0, 0]
  for (let byte = 0; byte < pcm.length; byte += 2) {
    const channel = (byte / 2) % 2
    peaks[channel] = Math.max(peaks[channel], Math.abs(pcm.readInt16LE(byte)))
  }
  assert(
    peaks.every((peak) => peak >= 16),
    'one channel lost its captured audio',
  )
  const receipt = {
    comparison: resolve(comparisonPath),
    target: resolve(target),
    sha256: await sha256(target),
    speed: 1,
    channels: { left: 'game', right: 'reforge' },
    peaks,
    sides,
    media,
    command,
  }
  await writeFile(
    `${target.replace(/\.mp4$/u, '')}-media.json`,
    `${JSON.stringify(receipt, null, 2)}\n`,
    { flag: 'wx' },
  )
  return receipt
}
