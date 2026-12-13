import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
import { once } from 'node:events'
import { createInterface } from 'node:readline'
import { promisify } from 'node:util'

const run = promisify(execFile)
const timeout = 90_000

/** Verify actual packet timing without buffering the chapter's entire packet dump. */
export async function probeContinuousRecording(path, expectedDuration, pauseAt) {
  assert(
    pauseAt === undefined ||
      (Number.isFinite(pauseAt) && pauseAt > 0 && pauseAt < expectedDuration),
  )
  const { stdout } = await run(
    'ffprobe',
    [
      '-v',
      'error',
      '-show_streams',
      '-show_entries',
      'stream=codec_type,width,height,sample_rate',
      '-of',
      'json',
      path,
    ],
    { timeout },
  )
  const { streams } = JSON.parse(stdout)
  const [video, audio] = streams
  assert.equal(streams.length, 2)
  assert.deepEqual([video.codec_type, video.width, video.height], ['video', 640, 400])
  assert.equal(audio.codec_type, 'audio')
  assert.equal(audio.sample_rate, '48000')

  const child = spawn(
    'ffprobe',
    [
      '-v',
      'error',
      '-show_entries',
      'packet=stream_index,pts_time:packet_side_data=',
      '-of',
      'csv=p=0',
      path,
    ],
    { timeout, stdio: ['ignore', 'pipe', 'inherit'] },
  )
  const closed = once(child, 'close')
  const lines = createInterface({ input: child.stdout, crlfDelay: Infinity })
  let lastSeconds, lastAudioSeconds
  const edges = [{}, {}]
  let frames = 0,
    longestGap = 0,
    gapsOver150Ms = 0
  const consume = async () => {
    for await (const line of lines) {
      const [stream, raw] = line.split(',', 2)
      const at = Number(raw)
      assert(raw && Number.isFinite(at), 'recording packet is missing its clock')
      if (pauseAt !== undefined && (stream === '0' || stream === '1')) {
        const edge = edges[Number(stream)]
        if (at < pauseAt) edge.before = at
        else edge.after ??= at
      }
      if (stream === '1') {
        if (pauseAt !== undefined && lastAudioSeconds !== undefined)
          assert(at > lastAudioSeconds, 'non-monotonic original audio clock')
        lastAudioSeconds = at
        continue
      }
      assert.equal(stream, '0', 'unexpected recording stream')
      if (frames) {
        const gap = at - lastSeconds
        assert(gap > 0, 'non-monotonic original video clock')
        longestGap = Math.max(longestGap, gap)
        if (gap > 0.15) gapsOver150Ms++
      }
      lastSeconds = at
      frames++
    }
  }
  try {
    const [, [code]] = await Promise.all([consume(), closed])
    assert.equal(code, 0, 'ffprobe packet scan failed')
  } finally {
    lines.close()
    if (child.exitCode === null && child.signalCode === null) child.kill()
    await closed.catch(() => {})
  }
  assert(Math.abs(lastSeconds - expectedDuration) < 1.5, 'continuous recording was truncated')
  assert(Math.abs(lastAudioSeconds - lastSeconds) < 1.5, 'original audio ended before the chapter')
  const result = { lastSeconds, lastAudioSeconds, frames, longestGap, gapsOver150Ms }
  if (pauseAt === undefined) return result
  assert(
    edges.every(({ before, after }) => before < pauseAt && after >= pauseAt),
    'native park is not bracketed by both original media streams',
  )
  return { ...result, pausePackets: { video: edges[0], audio: edges[1] } }
}
