import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { promisify } from 'node:util'
import { RETURN_END } from './baihe-return-route.mjs'
import { summitGoal } from './capital-chapter.mjs'
import { compareContinuousChapterStory } from './continuous-chapter-parity.mjs'
import {
  canvasSampleError,
  chapterPictureWindow,
  nativePictureSize,
  parkedPictureWindow,
  probeContinuousRecording,
  sharedParkTail,
} from './continuous-media-probe.mjs'
import { bindChapterRecordingPause } from './continuous-story-evidence.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { guiyinGoal } from './guiyin-chapter.mjs'
import { bedsideGoal } from './shushan-chapter.mjs'
import { dockPlan } from './suzhou-chapter.mjs'
import { recompareSuzhouChapter } from './suzhou-chapter-parity.mjs'
import { bindSuzhouPauses } from './suzhou-chapter-pauses.mjs'
import { GATE_END } from './suzhou-gate-route.mjs'
import { publishWorldDialogueSplit } from './world-dialogue-review.mjs'
import { capitalGoal, yangzhouChapters } from './yangzhou-chapter.mjs'

const run = promisify(execFile)
const args = process.argv.slice(2)
assert(
  [3, 5].includes(args.length),
  'use CONTINUOUS_BOTH_JSON OUTPUT_MP4 OUTPUT_JSON [NEXT_MP4 NEXT_JSON]',
)
const [receiptPath, output, outputReceipt, nextOutput, nextReceipt] = args.map((path) =>
  resolve(path),
)
const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'))
const summary = await readJson(receiptPath)
const fromDock = summary.chapter > 1
if (summary.chapter === 5) {
  assert.equal(summary.terminal, capitalGoal.fragment)
  assert.deepEqual(summary.chapters, yangzhouChapters(summary.boundaries))
  assert.equal(args.length, 5, 'publish both chapters from the shared native recordings')
} else assert.equal(args.length, 3)
if (summary.chapter === 4)
  assert(guiyinGoal && guiyinGoal.fragment === summary.terminal, 'outskirts required')
const finalControl =
  summary.chapter === 8
    ? bedsideGoal.end
    : summary.chapter === 7
      ? summitGoal.end
      : summary.chapter === 5
        ? capitalGoal.end
        : summary.chapter === 4
          ? guiyinGoal.end
          : summary.chapter === 3
            ? RETURN_END
            : GATE_END
const fragments = fromDock
  ? dockPlan(summary.chapter)()
  : Array.from({ length: 24 }, (_, index) => String(index + 1).padStart(3, '0'))
const engines = ['game', 'reforge']
assert.equal(summary.execution, 'fragment-drivers', 'chapter must use one fragment executor')
assert(
  summary.status === 'passed' && summary.wholeChapter && summary.terminal === fragments.at(-1),
  'whole chapter replay is required',
)
assert(
  engines.every((engine) => typeof summary.engineReports?.[engine] === 'string'),
  'replay both engines with --record before publishing a split',
)
assert.deepEqual(
  summary.boundaries.map(({ fragment }) => fragment),
  fragments,
)
if (fromDock)
  assert.deepEqual(
    summary.boundaries.at(-1).engines.map((e) => e.end),
    engines.map(() => ({ ...finalControl, controlReturned: true })),
  )
else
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

const parity = await (fromDock ? recompareSuzhouChapter : compareContinuousChapterStory)(
  receiptPath,
)
if (parity.status !== 'passed') {
  await writeFile(outputReceipt, `${JSON.stringify(parity, null, 2)}\n`, { flag: 'wx' })
  if (fromDock) assert.fail(`chapter comparison failed at ${parity.fragment}`)
  const rejected = parity.fragments.find(({ status }) => status !== 'passed')
  if (rejected) assert.fail(`chapter story comparison failed at ${rejected.fragment}`)
  assert.fail(`missing paired barrier for ${fragments[parity.fragments.length]}`)
}

async function sha256(path) {
  const hash = createHash('sha256')
  for await (const bytes of createReadStream(path)) hash.update(bytes)
  return hash.digest('hex')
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
  assert.equal(story.execution, summary.execution)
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
  assert.equal(story.actions.filter(({ reason }) => reason === '新的故事').length, fromDock ? 0 : 1)
  assert(
    !story.actions.some(
      ({ key, fragment, phase }) =>
        ['F5', 'F9'].includes(key) &&
        !(fromDock && fragment === fragments[0] && phase === 'restore' && key === 'F9'),
    ),
  )
  const opening = story.fragments[0]
  const { first } = opening.receipt
    ? (await readEvidenceArtifact(directory, opening.receipt)).value
    : opening
  for (const { fragment, luma, document: markDocument } of media.marks) {
    assert.equal(markDocument, first.document, `recording document changed at ${fragment}`)
    assert.equal(Buffer.from(luma, 'base64').length, 640)
  }
  const recording = resolve(directory, 'continuous-story.webm')
  assert.equal(media.path, recording)
  assert.equal(await sha256(recording), media.sha256, 'original continuous recording changed')
  const { startedAt, durationMs, activeDurationMs, finishedAt, boundaryPauses = [] } = media.stats
  const pause = await (fromDock ? bindSuzhouPauses : bindChapterRecordingPause)(
    directory,
    story,
    media,
  )
  const activeAt = (wallAt) =>
    wallAt -
    startedAt -
    boundaryPauses.reduce(
      (total, { wallFrom, wallThrough }) =>
        total + Math.max(0, Math.min(wallAt, wallThrough) - wallFrom),
      0,
    )
  if (activeDurationMs !== undefined) assert.equal(activeDurationMs, activeAt(finishedAt))
  const timing = await probeContinuousRecording(
    recording,
    (activeDurationMs ?? durationMs) / 1000,
    pause?.seconds,
  )
  const marks = media.marks.map(({ atMs, activeElapsedMs, ...mark }) => {
    const elapsed = activeAt(atMs)
    if (activeElapsedMs !== undefined) assert.equal(activeElapsedMs, elapsed)
    if (pause?.terminal?.fragment === mark.fragment) {
      assert.equal(elapsed / 1000, pause.terminal.observedSeconds)
      return { ...mark, ...pause.terminal }
    }
    return { ...mark, seconds: elapsed / 1000 }
  })
  let parkCut
  if (pause?.terminal && timing.audioThrough < pause.terminal.observedSeconds) {
    const last = await readEvidenceArtifact(directory, story.fragments.at(-1).receipt)
    assert.equal(last.binding.status, 'verified')
    const presentation = await readEvidenceArtifact(directory, last.value.presentation)
    assert.equal(presentation.binding.status, 'verified')
    parkCut = sharedParkTail(
      { ...pause.terminal, pausedMs: pause.paused },
      timing,
      media,
      last.value,
      presentation.value,
    )
  }
  const spans = marks.map(({ fragment, seconds, luma }, i) => ({
    id: fragment,
    ...(pause?.terminal && i === marks.length - 1
      ? parkCut
        ? chapterPictureWindow(seconds, parkCut.end, true)
        : parkedPictureWindow(pause.terminal, timing)
      : chapterPictureWindow(seconds, timing.lastSeconds, i === marks.length - 1)),
    minLitFraction: Math.min(
      0.12,
      Buffer.from(luma, 'base64').filter((v) => v >= 18).length / 1280,
    ),
    sample: 'picture',
  }))
  const terminal = marks.at(-1)
  const terminalError =
    pause?.terminal || terminal.seconds + 0.08 + 1 / 60 > timing.lastSeconds
      ? await lastNativePicture(recording, timing, terminal, parkCut)
      : undefined
  recordings.push({
    engine,
    browserReport,
    revision: browser.revision,
    recording,
    recordingSha256: media.sha256,
    ...(pause && { pause }),
    anchor: media.startSeconds,
    ...timing,
    ...(parkCut && { parkCut, sourceEnd: parkCut.end, lastSeconds: parkCut.end }),
    terminalError,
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

// A frozen tail on the shorter panel cannot prove the original made it
// to the chapter endpoint. Check its final decoded picture before padding.
async function lastNativePicture(recording, timing, mark, parkCut) {
  const { lastSeconds, previousVideoSeconds } = timing
  const start = mark.observedSeconds === undefined ? lastSeconds - 0.12 : mark.seconds
  const expected = Buffer.from(mark.luma, 'base64')
  const { stdout, stderr } = await run(
    'ffmpeg',
    [
      '-v',
      parkCut ? 'info' : 'error',
      '-nostdin',
      '-copyts',
      '-ss',
      start.toFixed(6),
      '-i',
      recording,
      '-an',
      '-vf',
      `scale=320:200:flags=area,format=gray${parkCut ? ',settb=1/1000,showinfo' : ''}`,
      '-enc_time_base',
      '1:1000',
      '-fps_mode',
      'passthrough',
      '-f',
      'rawvideo',
      'pipe:1',
    ],
    {
      encoding: 'buffer',
      timeout: 30_000,
      maxBuffer: nativePictureSize * Math.ceil((lastSeconds - start + 1) * 60),
    },
  )
  assert(stdout.length >= nativePictureSize && stdout.length % nativePictureSize === 0)
  const worst = (grid) => {
    let error = 0
    const first = mark.observedSeconds === undefined ? stdout.length - nativePictureSize : 0
    for (let i = first; i < stdout.length; i += nativePictureSize)
      error = Math.max(error, canvasSampleError(grid, stdout, i))
    return error
  }
  if (parkCut) {
    const pts = Array.from(
      stderr.toString().matchAll(/\bpts:\s*(\d+)\s+pts_time:/g),
      (m) => Number(m[1]) / 1000,
    )
    assert.equal(pts.length, stdout.length / nativePictureSize)
    assert.deepEqual(pts.slice(-2), [previousVideoSeconds, lastSeconds])
    parkCut.decodedTail = pts.slice(-2)
    parkCut.error = worst(Buffer.from(parkCut.luma, 'base64'))
    assert(parkCut.error <= 11, 'native tail diverges from the submitted park')
  }
  const error = worst(expected)
  assert(error <= 11, `wrong final native picture: ${mark.fragment}`)
  return error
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
        `crop=640:400:${panel * 640}:0,scale=320:200:flags=area,format=gray`,
        '-f',
        'rawvideo',
        'pipe:1',
      ],
      { encoding: 'buffer', timeout: 30_000, maxBuffer: 16 * 1024 * 1024 },
    )
    assert(images.length >= nativePictureSize && images.length % nativePictureSize === 0)
    let error = Infinity
    for (let i = 0; i < images.length; i += nativePictureSize) {
      error = Math.min(error, canvasSampleError(expected, images, i))
    }
    if (side.terminalError !== undefined && fragment === side.marks.at(-1).fragment) {
      error = canvasSampleError(expected, images, images.length - nativePictureSize)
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

// An active elapsed mark is the common edge between a native park and
// the next resume. The wall time spent comparing never enters either film.
function section(side, chapter) {
  const gate = summary.chapters[0].fragments.length - 1
  assert.equal(side.marks[gate].fragment, '081')
  const cut = side.marks[gate].seconds
  assert.equal(cut, side.pause.seconds[gate])
  const { terminalError, ...source } = side
  const first = chapter === 5
  const marks = first ? side.marks.slice(0, gate + 1) : side.marks.slice(gate + 1)
  const spans = first ? side.spans.slice(0, gate + 1) : side.spans.slice(gate + 1)
  if (first) {
    spans[gate] = { ...spans[gate], ...chapterPictureWindow(cut, cut, true) }
    return { ...source, marks, spans, sourceEnd: cut, lastSeconds: cut }
  }
  return { ...side, marks, spans, sourceStart: cut }
}

async function publish(target, evidence, segment) {
  const sides = segment ? recordings.map((side) => section(side, segment.chapter)) : recordings
  const boundaries = segment
    ? summary.boundaries.filter((edge) => segment.fragments.includes(edge.fragment))
    : summary.boundaries
  for (const side of sides) {
    assert.deepEqual(
      side.marks.map((m) => m.fragment),
      boundaries.map((b) => b.fragment),
    )
  }
  await publishWorldDialogueSplit(
    {
      status: 'passed',
      kind: 'whole-chapter-continuous-review',
      chapter: segment?.chapter ?? summary.chapter ?? 1,
      receipt: receiptPath,
      boundaries,
      parity: segment ? { status: parity.status, boundaries } : parity,
      recordings: sides,
    },
    target,
    evidence,
    checkScene,
  )
  console.log(`[continuous split] PASS ${target}`)
}
if (summary.chapter === 5) {
  await publish(output, outputReceipt, summary.chapters[0])
  await publish(nextOutput, nextReceipt, summary.chapters[1])
} else await publish(output, outputReceipt)
