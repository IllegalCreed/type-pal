import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
import { once } from 'node:events'
import { createInterface } from 'node:readline'
import { promisify } from 'node:util'

const run = promisify(execFile)
const timeout = 90_000

// A stop mark can be created immediately after the last submitted picture.
// Preserve a full 120 ms of native footage and one closing timestamp for
// the 60 Hz split. A middle mark must still have its own trailing frames.
export function chapterPictureWindow(seconds, lastSeconds, terminal) {
  const frame = 1 / 60
  assert(Number.isFinite(seconds) && seconds >= 0.04)
  assert(Number.isFinite(lastSeconds) && seconds <= lastSeconds + frame, 'mark past recording')
  const end = terminal ? Math.min(seconds + 0.08, lastSeconds - frame) : seconds + 0.08
  assert(end >= 0.12 && end + frame <= lastSeconds, 'missing chapter picture window')
  return { start: end - 0.12, end }
}

// Native video packets timestamp the beginning of a sample. The last
// checkpoint read can fall between draws. Require a full recorded interval
// after the actual park and an audio packet covering that later observation.
export function parkedPictureWindow(terminal, timing) {
  const { seconds, observedSeconds } = terminal
  const { lastSeconds, lastAudioSeconds, audioThrough } = timing
  assert(seconds <= observedSeconds && observedSeconds <= audioThrough, 'unrecorded canvas read')
  assert(
    lastAudioSeconds <= Math.min(observedSeconds, lastSeconds) && lastSeconds <= audioThrough,
    'native tail and canvas read must share the final audio packet',
  )
  assert(seconds + 0.12 <= lastSeconds, 'short native park')
  return chapterPictureWindow(seconds, lastSeconds, true)
}

/** Verify actual packet timing without buffering the chapter's entire packet dump. */
export async function probeContinuousRecording(path, expectedDuration, pauseAt) {
  const seams = (pauseAt === undefined ? [] : [pauseAt].flat()).map((at, index, all) => {
    assert(
      Number.isFinite(at) && at > 0 && at < expectedDuration && (!index || all[index - 1] < at),
    )
    return { at, edges: [{}, {}] }
  })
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
      'packet=stream_index,pts_time,duration_time:packet_side_data=',
      '-of',
      'csv=p=0',
      path,
    ],
    { timeout, stdio: ['ignore', 'pipe', 'inherit'] },
  )
  const closed = once(child, 'close')
  const lines = createInterface({ input: child.stdout, crlfDelay: Infinity })
  let lastSeconds, lastAudioSeconds, audioThrough
  let frames = 0,
    longestGap = 0,
    gapsOver150Ms = 0
  const consume = async () => {
    for await (const line of lines) {
      const [stream, raw, duration] = line.split(',', 3)
      const at = Number(raw)
      assert(raw && Number.isFinite(at), 'recording packet is missing its clock')
      for (const { at: seam, edges } of seams) {
        if (stream !== '0' && stream !== '1') continue
        const edge = edges[Number(stream)]
        if (at < seam) edge.before = at
        else edge.after ??= at
      }
      if (stream === '1') {
        if (pauseAt !== undefined && lastAudioSeconds !== undefined)
          assert(at > lastAudioSeconds, 'non-monotonic original audio clock')
        lastAudioSeconds = at
        audioThrough = at + Number(duration)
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
  if (Number.isFinite(audioThrough)) result.audioThrough = audioThrough
  if (pauseAt === undefined) return result
  const packets = seams.map(({ at, edges }) => {
    assert(
      edges.every(({ before, after }) => before < at && after >= at),
      'native park is not bracketed by both original media streams',
    )
    return { video: edges[0], audio: edges[1] }
  })
  return { ...result, pausePackets: Array.isArray(pauseAt) ? packets : packets[0] }
}
