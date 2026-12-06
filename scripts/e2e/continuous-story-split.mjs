import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { promisify } from 'node:util'
import { publishWorldDialogueSplit } from './world-dialogue-review.mjs'

const run = promisify(execFile)
const args = process.argv.slice(2)
assert.equal(args.length, 3, 'use CONTINUOUS_BOTH_JSON OUTPUT_MP4 OUTPUT_JSON')
const [receiptPath, output, outputReceipt] = args.map((path) => resolve(path))
const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'))
const fragments = Array.from({ length: 24 }, (_, index) => String(index + 1).padStart(3, '0'))
const engines = ['game', 'reforge']
const summary = await readJson(receiptPath)
assert(summary.wholeChapter && summary.terminal === '024', 'whole chapter replay is required')
assert(
  engines.every((engine) => typeof summary.engineReports?.[engine] === 'string'),
  'replay both engines with --record before publishing a split',
)
assert.deepEqual(
  summary.boundaries.map(({ fragment }) => fragment),
  fragments,
)
assert.deepEqual(summary.boundaries.at(-1), {
  fragment: '024',
  scene: 's021',
  position: [121, 52],
  facing: 'right',
})
assert.deepEqual(
  summary.results.map(({ engine, code }) => [engine, code]),
  engines.map((id) => [id, 0]),
)

async function sha256(path) {
  const hash = createHash('sha256')
  for await (const bytes of createReadStream(path)) hash.update(bytes)
  return hash.digest('hex')
}

async function probe(path, expectedDuration) {
  const { stdout } = await run(
    'ffprobe',
    [
      '-v',
      'error',
      '-show_streams',
      '-show_packets',
      '-show_entries',
      'stream=codec_type,codec_name,width,height,sample_rate:packet=stream_index,pts_time',
      '-of',
      'json',
      path,
    ],
    { maxBuffer: 32 * 1024 * 1024, timeout: 90_000 },
  )
  const { streams, packets } = JSON.parse(stdout)
  const [video, audio] = streams
  assert.equal(streams.length, 2)
  assert.deepEqual([video.codec_type, video.width, video.height], ['video', 640, 400])
  assert.equal(audio.codec_type, 'audio')
  assert.equal(audio.sample_rate, '48000')
  const timestamps = packets
    .filter(({ stream_index }) => stream_index === 0)
    .map(({ pts_time }) => Number(pts_time))
  const lastSeconds = timestamps.at(-1)
  assert(Math.abs(lastSeconds - expectedDuration) < 1.5, 'continuous recording was truncated')
  const lastAudioSeconds = Number(
    packets.findLast(({ stream_index }) => stream_index === 1)?.pts_time,
  )
  assert(Math.abs(lastAudioSeconds - lastSeconds) < 1.5, 'original audio ended before the chapter')
  let longestGap = 0
  let gapsOver150Ms = 0
  for (let i = 1; i < timestamps.length; i++) {
    const gap = timestamps[i] - timestamps[i - 1]
    assert(Number.isFinite(gap) && gap > 0, 'non-monotonic original video clock')
    longestGap = Math.max(longestGap, gap)
    if (gap > 0.15) gapsOver150Ms++
  }
  return { lastSeconds, lastAudioSeconds, frames: timestamps.length, longestGap, gapsOver150Ms }
}

const recordings = []
for (const engine of engines) {
  const browserReport = summary.engineReports[engine]
  const directory = dirname(browserReport)
  const [browser, story, media] = await Promise.all(
    [
      browserReport,
      resolve(directory, 'continuous-report.json'),
      resolve(directory, 'continuous-recording.json'),
    ].map(readJson),
  )
  assert.equal(browser.status, 'passed')
  assert.equal(story.status, 'passed')
  assert.equal(media.engine, engine)
  assert.deepEqual(
    story.fragments.map(({ fragment }) => fragment),
    fragments,
  )
  assert.deepEqual(
    media.marks.map(({ fragment }) => fragment),
    fragments,
  )
  assert.equal(browser.contexts.length, 1)
  assert.deepEqual(browser.contexts[0].initialDatabases, [])
  assert.equal(story.actions.filter(({ reason }) => reason === '新的故事').length, 1)
  assert(!story.actions.some(({ key }) => ['F5', 'F9'].includes(key)))
  const document = story.fragments[0].first.document
  const address = story.fragments[0].first.address
  const nativeRestoreField = engine === 'game' ? 'gameRestores' : 'restoreCommits'
  const originals = new Set()
  for (const [index, { fragment, luma, document: markDocument }] of media.marks.entries()) {
    assert.equal(markDocument, document, `recording document changed at ${fragment}`)
    const row = story.fragments[index]
    const start = row.first ?? row.session
    const end = row.last ?? row.session
    for (const boundary of [start, end])
      assert.deepEqual([boundary.document, boundary.address], [document, address])
    const reference = row.contextTrace ?? row.contextTraces[0]
    const file = resolve(directory, reference.path)
    assert.equal(dirname(file), directory)
    assert(!originals.has(file), `reused native recording at ${fragment}`)
    originals.add(file)
    const traceBytes = await readFile(file)
    assert.equal(createHash('sha256').update(traceBytes).digest('hex'), reference.sha256)
    const trace = JSON.parse(traceBytes)
    assert.equal(trace.overflow, false)
    for (const field of [nativeRestoreField, 'saveCaptures', 'saveCompletions', 'errors'])
      assert.deepEqual(trace[field], [], `${engine} ${fragment} ${field}`)
    assert.equal(Buffer.from(luma, 'base64').length, 640)
  }
  const recording = resolve(directory, 'continuous-story.webm')
  assert.equal(media.path, recording)
  assert.equal(await sha256(recording), media.sha256, 'original continuous recording changed')
  const timing = await probe(recording, media.stats.durationMs / 1000)
  const marks = media.marks.map(({ atMs, ...mark }) => ({
    ...mark,
    seconds: (atMs - media.stats.startedAt) / 1000,
  }))
  const spans = marks.map(({ fragment, seconds, luma }) => ({
    id: fragment,
    start: seconds - 0.04,
    end: seconds + 0.08,
    minLitFraction: Math.min(
      0.12,
      Buffer.from(luma, 'base64').filter((v) => v >= 18).length / 1280,
    ),
    sample: 'picture',
  }))
  recordings.push({
    engine,
    browserReport,
    revision: browser.revision,
    recording,
    recordingSha256: media.sha256,
    anchor: media.startSeconds,
    ...timing,
    marks,
    spans,
  })
  console.log(
    `[${engine}] ${timing.frames} original frames, ${timing.lastSeconds.toFixed(2)} seconds`,
  )
}
assert.equal(
  recordings[0].revision,
  recordings[1].revision,
  'both recordings need the same candidate',
)

function sampleError(expected, observed, offset) {
  let error = 0
  for (let i = 0; i < expected.length; i++) error += Math.abs(expected[i] - observed[offset + i])
  return error / expected.length
}

async function checkScene(side, clip, trim, panel) {
  const checks = []
  for (const { fragment, seconds, luma } of side.marks) {
    const at = seconds - trim
    const expected = Buffer.from(luma, 'base64')
    const { stdout: images } = await run(
      'ffmpeg',
      [
        '-v',
        'error',
        '-nostdin',
        '-ss',
        (at - 0.08).toFixed(6),
        '-i',
        clip,
        '-frames:v',
        '11',
        '-an',
        '-vf',
        `crop=640:400:${panel * 640}:0,scale=32:20:flags=area,format=gray`,
        '-f',
        'rawvideo',
        'pipe:1',
      ],
      { encoding: 'buffer', timeout: 30_000 },
    )
    assert(images.length >= expected.length && images.length % expected.length === 0)
    let error = Infinity
    for (let i = 0; i < images.length; i += expected.length) {
      error = Math.min(error, sampleError(expected, images, i))
    }
    checks.push({
      fragment,
      seconds: at,
      meanLumaError: error,
      status: error <= 11 ? 'passed' : 'wrong-picture',
    })
  }
  const { stdout: pcm } = await run(
    'ffmpeg',
    [
      '-v',
      'error',
      '-nostdin',
      '-ss',
      ((side.lastSeconds - trim) / 2).toFixed(6),
      '-i',
      clip,
      '-vn',
      '-af',
      `pan=mono|c0=c${panel}`,
      '-ar',
      '4000',
      '-f',
      's16le',
      'pipe:1',
    ],
    { encoding: 'buffer', maxBuffer: 16 * 1024 * 1024, timeout: 90_000 },
  )
  let peak = 0
  for (let i = 0; i < pcm.length; i += 2) peak = Math.max(peak, Math.abs(pcm.readInt16LE(i)))
  checks.push({ peak, domain: 'second-half-soundtrack', status: peak >= 16 ? 'passed' : 'silent' })
  return checks
}

await publishWorldDialogueSplit(
  {
    status: 'passed',
    kind: 'whole-chapter-continuous-review',
    receipt: receiptPath,
    boundaries: summary.boundaries,
    recordings,
  },
  output,
  outputReceipt,
  checkScene,
)
console.log(`[continuous split] PASS ${output}`)
