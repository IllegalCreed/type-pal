import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { promisify } from 'node:util'
import { sha256 } from './browser-journey.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { returnCaptureCadence } from './return-to-inn-capture-cadence.mjs'
import { bindSceneHandoffVideo, decodeSceneHandoff } from './scene-handoff.mjs'
import { publishWorldDialogueSplit } from './world-dialogue-review.mjs'

const run = promisify(execFile)
const sampleRate = 8000

async function monoAudio(path, start, duration, channels) {
  const { stdout } = await run(
    'ffmpeg',
    [
      '-v',
      'error',
      '-nostdin',
      '-i',
      path,
      '-ss',
      start.toFixed(6),
      '-t',
      duration.toFixed(6),
      '-map',
      '0:a:0',
      '-af',
      // Use the presentation clock used by publishWorldDialogueSplit.
      // Browser AAC packet timestamps can jitter around the trim boundary.
      `aresample=async=1:first_pts=0,pan=mono|c0=${channels}`,
      '-ar',
      String(sampleRate),
      '-f',
      's16le',
      'pipe:1',
    ],
    { encoding: 'buffer', maxBuffer: Math.ceil((duration + 1) * sampleRate * 2) },
  )
  assert(stdout.length > 2 * sampleRate && stdout.length % 2 === 0)
  return new Int16Array(Uint8Array.from(stdout).buffer)
}

async function bindOriginalAudio(source, clip, trim, panel) {
  const duration = source.lastSeconds - trim - 0.5
  const [native, encoded] = await Promise.all([
    monoAudio(source.recording, trim + 0.25, duration, '0.5*c0+0.5*c1'),
    monoAudio(clip, 0.25, duration, `c${panel}`),
  ])
  const maximumShift = 24
  assert(
    Math.abs(native.length - encoded.length) <= maximumShift,
    `${source.engine} audio sample count differs: ${native.length} vs ${encoded.length}`,
  )
  const end = Math.min(native.length, encoded.length) - maximumShift
  const aligned = []
  for (let shift = -maximumShift; shift <= maximumShift; shift++) {
    let a = 0,
      b = 0,
      product = 0
    for (let index = maximumShift; index < end; index++) {
      const sample = native[index]
      const other = encoded[index + shift]
      a += sample ** 2
      b += other ** 2
      product += sample * other
    }
    aligned.push({ shift, coefficient: product / Math.sqrt(a * b) })
  }
  const best = aligned.sort((a, b) => b.coefficient - a.coefficient)[0]
  assert(
    best.coefficient >= 0.96,
    `split channel ${panel} is not aligned to ${source.engine} audio`,
  )
  return { id: 'original-audio-channel', ...best, sampleRate, status: 'passed' }
}

function assertNativeSubmissions({ frames, media }) {
  for (let index = 1; index < media.length; index++) {
    const previous = media[index - 1]
    const current = media[index]
    assert.equal(current.captureFrame, previous.captureFrame + 1)
    assert(current.native >= previous.native, 'capture moved backwards in native submissions')
    const omitted = frames
      .slice(previous.native + 1, current.native)
      .find(({ pixels }) => pixels !== previous.pixels && pixels !== current.pixels)
    assert(!omitted, `capture omitted a distinct canvas submission ${omitted?.id}`)
  }
}

function distance(left, right) {
  assert.equal(left.length, right.length)
  let total = 0
  for (const [i, value] of left.entries()) total += Math.abs(value - right[i])
  return total / left.length
}

function bindEncoded(decoded, { samples, windows, witnesses, startedAt }, trim = 0) {
  const results = windows.map((window) => ({
    id: window.id,
    ...bindSceneHandoffVideo(decoded, samples, window, startedAt, trim),
  }))
  for (const { id, atMs, luma } of witnesses) {
    const seconds = (atMs - startedAt) / 1000 - trim
    const closest = decoded
      .filter((frame) => Math.abs(frame.seconds - seconds) <= 0.085)
      .map((frame) => ({ seconds: frame.seconds, error: distance(luma, frame.luma) }))
      .sort((a, b) => a.error - b.error)[0]
    assert(
      closest && closest.error <= 8,
      `missing encoded ${id} near ${seconds.toFixed(3)} seconds`,
    )
    results.push({ id, seconds, closest, status: 'passed' })
  }
  const ending = witnesses.at(-1)
  const last = decoded.at(-1)
  const error = distance(ending.luma, last.luma)
  assert(last.seconds >= (ending.atMs - startedAt) / 1000 - trim + 0.1 && error <= 8)
  return [
    ...results,
    { id: ending.id.replace(/-control$/u, '-terminal-hold'), error, status: 'passed' },
  ]
}

export async function publishStoryBattleSplit(
  { compare, fragment, start, end, scenes, firstEvent, lastEvent, battlePages, worldPages },
  args = process.argv.slice(2),
) {
  const paths = args.map((path) => resolve(path))
  assert.equal(
    paths.length,
    6,
    'provide two verification reports, two capture reports, an MP4 and a receipt',
  )
  const [gameVerify, reforgeVerify, gameCapture, reforgeCapture, output, receipt] = paths
  const formal = await compare(gameVerify, reforgeVerify)
  const comparison = await compare(gameCapture, reforgeCapture)
  for (const result of [formal, comparison]) {
    assert.equal(result.status, 'passed', JSON.stringify(result.findings))
    assert.deepEqual(result.sourceChanges, [])
  }
  assert.equal(new Set(comparison.recordings.map(({ revision }) => revision)).size, 1)

  const originals = new Map()
  for (const [index, side] of comparison.recordings.entries()) {
    const verify = formal.recordings[index]
    assert.equal(verify.profile, 'verify')
    assert.equal(side.profile, 'capture')
    assert.equal(side.revision, verify.revision)
    assert.deepEqual(side.predecessor, verify.predecessor)
    assert.notEqual(side.report, verify.report)
    for (const name of [
      `${fragment}-presentation.json`,
      `${fragment}-battle.json`,
      `${fragment}-trace.json`,
      `${fragment}-fresh-trace.json`,
    ]) {
      const artifact = (recording) =>
        recording.originals.find(({ path }) => basename(path) === name)
      assert(artifact(side) && artifact(verify), `missing independent ${name}`)
      assert.notEqual(artifact(side).sha256, artifact(verify).sha256)
    }

    const dir = dirname(side.report)
    const report = JSON.parse(await readFile(side.report, 'utf8'))
    assert.equal(report.media.status, 'passed')
    assert.equal(report.media.browser.cleanup.complete, true)
    for (const [point, mark, event] of [
      [start, report.media.semanticStart, firstEvent],
      [end, report.media.semanticEnd, lastEvent],
    ])
      assert.deepEqual([mark.event, mark.scene, mark.grid], [event, point.scene, point.position])
    const { value: native, binding } = await readEvidenceArtifact(dir, report.presentation)
    assert.equal(binding.status, 'verified')
    const cadence = returnCaptureCadence(native, scenes)
    assert.equal(cadence.status, 'passed', JSON.stringify(cadence.findings))
    assertNativeSubmissions(native)
    const recording = resolve(dir, basename(report.media.video.path))
    const recordingSha256 = report.media.video.sha256
    assert.equal(sha256(await readFile(recording)), recordingSha256)
    const decoded = await decodeSceneHandoff(recording)
    const startedAt = report.media.browser.startedAt
    const seconds = (atMs) => (atMs - startedAt) / 1000
    const { startAtMs, endAtMs } = report.storyBounds
    const recordedStart = seconds(startAtMs)
    assert(Number.isFinite(recordedStart))
    const firstSample = native.media[0]
    const opening = native.frames[report.markers.start.frameId]
    if (recordedStart < 0) {
      assert(
        firstSample.captureFrame === 0 &&
          firstSample.native === opening.id &&
          firstSample.pixels === opening.pixels,
        `${side.engine} capture started after the initial native picture`,
      )
    }
    const anchor = Math.max(0, recordedStart)
    const from = startAtMs + 80
    const to = endAtMs - 65
    const windows = Array.from({ length: Math.ceil((to - from) / 8000) }, (_, index) => ({
      id: `original-speed-part-${index + 1}`,
      source: { atMs: from + index * 8000 },
      firstTargetDialogue: { atMs: Math.min(to, from + (index + 1) * 8000) },
    }))
    const witnesses = side.witnesses.map(({ id, frame }) => {
      const row = native.frames[frame]
      assert(row, `missing native canvas for ${id}`)
      const luma = Buffer.from(native.pixels[row.pixels], 'base64')
      assert.equal(luma.length, 2560)
      return { id, atMs: row.atMs, luma }
    })
    assert.equal(witnesses.at(-1).id, lastEvent)
    assert.equal(side.battle.pages.length, battlePages)
    assert.equal(side.pages.length, worldPages)
    const samples = native.media.map(({ atMs, captureFrame, pixels }) => ({
      atMs,
      captureFrame,
      luma: native.pixels[pixels],
    }))
    const nativeBindings = bindEncoded(decoded, { samples, windows, witnesses, startedAt })
    assert(
      nativeBindings.every(({ status }) => status === 'passed'),
      JSON.stringify(nativeBindings),
    )
    originals.set(side.engine, {
      windows,
      witnesses,
      startedAt,
      samples: decoded.map(({ seconds, luma }, captureFrame) => ({
        atMs: startedAt + seconds * 1000,
        captureFrame,
        luma: luma.toString('base64'),
      })),
    })
    Object.assign(side, {
      recording,
      recordingSha256,
      anchor,
      openingSample: {
        marker: opening.id,
        capture: firstSample.captureFrame,
        native: firstSample.native,
        offsetMs: startedAt - startAtMs,
      },
      cadence,
      nativeBindings,
      lastSeconds: decoded.at(-1).seconds,
      spans: [...side.battle.pages, ...side.pages].map(({ ids, atMs }) => ({
        id: ids[0],
        start: seconds(atMs) + 0.04,
        end: seconds(atMs) + 0.17,
        minLitFraction: 0.06,
      })),
    })
  }

  comparison.formalAcceptance = formal.recordings.map(({ engine, originals }) => ({
    engine,
    report: originals[0],
  }))
  await publishWorldDialogueSplit(
    comparison,
    output,
    receipt,
    async (source, clip, trim, panel) => [
      ...bindEncoded(await decodeSceneHandoff(clip, panel), originals.get(source.engine), trim),
      await bindOriginalAudio(source, clip, trim, panel),
    ],
    { frameRate: 120 },
  )
}
