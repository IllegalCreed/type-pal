import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { promisify } from 'node:util'
import { sha256 } from './browser-journey.mjs'
import { checkQuietStart, inspectSilence, scriptedSilence } from './capture-transcode.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { inspectCaptureHolds, returnCaptureCadence } from './return-to-inn-capture-cadence.mjs'
import { decodeCanvasHandoff, lumaDistance } from './scene-handoff.mjs'
import {
  bindWindows,
  decodedPaints,
  journeyWindows,
  nearestPaint,
  paintWitness,
  submittedPaints,
} from './story-video-windows.mjs'
import { bindWaveTail, terminalWave } from './story-wave-tail.mjs'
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
      '-map',
      '0:a:0',
      '-af',
      // Trim both streams on the capture clock before reducing them to
      // the comparison rate. An output -ss at 8 kHz quantizes each start
      // independently and can introduce a fractional sample phase error.
      [
        'aresample=48000:async=1:first_pts=0',
        `atrim=start=${start.toFixed(6)}:duration=${duration.toFixed(6)}`,
        'asetpts=PTS-STARTPTS',
        `aresample=${sampleRate}`,
        `pan=mono|c0=${channels}`,
      ].join(','),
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
  const nativeStart = Math.max(0, trim) + 0.25
  const duration = source.lastSeconds - nativeStart - 0.25
  const [native, encoded] = await Promise.all([
    monoAudio(source.recording, nativeStart, duration, '0.5*c0+0.5*c1'),
    monoAudio(clip, nativeStart - trim, duration, `c${panel}`),
  ])
  if (source.silence) {
    assert(native.every((n) => n === 0) && encoded.every((n) => n === 0), 'silent channel changed')
    assert(Math.abs(native.length - encoded.length) <= 24)
    return {
      id: 'original-audio-channel',
      silence: 'scripted',
      samples: source.silence,
      sampleRate,
      status: 'passed',
    }
  }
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
    `split channel ${panel} is not aligned to ${source.engine} audio (correlation ${best.coefficient}, shift ${best.shift})`,
  )
  return { id: 'original-audio-channel', ...best, sampleRate, status: 'passed' }
}

function bindEncoded(
  decoded,
  { samples, windows, witnesses, startedAt, wave, sourceEnd },
  trim = 0,
) {
  const results = bindWindows(windows, decoded, samples, startedAt, trim)
  for (const witness of witnesses) {
    const { id, atMs } = witness
    const seconds = (atMs - startedAt) / 1000 - trim
    const closest = nearestPaint(decoded, witness, seconds)
    results.push({ id, seconds, closest, status: 'passed' })
  }
  const ending = witnesses.at(-1)
  const last = decoded.at(-1)
  const tail = wave && bindWaveTail(decoded, samples, ending, startedAt, trim, sourceEnd)
  const error = tail ? tail.error : lumaDistance(ending.luma, last.luma)
  assert(last.seconds >= (ending.atMs - startedAt) / 1000 - trim + 0.1 && error <= 8)
  return [
    ...results,
    ...(tail ? [{ id: 'terminal-wave', ...wave, ...tail.binding }] : []),
    { id: ending.id.replace(/-control$/u, '-terminal-hold'), error, status: 'passed' },
  ]
}

// The first submitted picture can precede the browser encoder clock. Its
// visible time is then zero, but only if the encoder actually took that paint.
export function visibleOpening(startAtMs, startedAt, opening, firstSample, engine) {
  assert(Number.isFinite(startAtMs) && Number.isFinite(startedAt))
  if (startAtMs >= startedAt) return startAtMs
  assert(
    firstSample.captureFrame === 0 &&
      firstSample.native === opening.id &&
      firstSample.pixels === opening.pixels,
    `${engine} capture started after the initial native picture`,
  )
  return startedAt
}

export async function publishStoryBattleSplit(
  {
    compare,
    fragment,
    start,
    end,
    scenes,
    firstEvent,
    lastEvent,
    openingMotion,
    battlePages,
    worldPages,
    messageWitnesses,
    messageSample,
    checkMessagePixels,
  },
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
    inspectCaptureHolds(native)
    const recording = resolve(dir, basename(report.media.video.path))
    const recordingSha256 = report.media.video.sha256
    assert.equal(sha256(await readFile(recording)), recordingSha256)
    if (scriptedSilence(fragment)) {
      assert.equal(report.fragment, fragment)
      checkQuietStart(report, report.media.semanticStart)
      const { duration, silence, peak, rms } = report.media.measured
      assert.deepEqual([peak, rms], [0, 0])
      assert.equal(silence.encoded, await inspectSilence(recording, duration))
      assert(Number.isSafeInteger(silence.raw) && silence.raw > 0)
      side.silence = silence.encoded
    }
    const starts = report.media.browser.events.filter((e) => e.kind === 'recording-start')
    assert.deepEqual(
      starts.map(({ width, height }) => [width, height]),
      [[1280, 800]],
      'unexpected capture dimensions',
    )
    const decoded = await decodeCanvasHandoff(recording)
    const startedAt = report.media.browser.startedAt
    const seconds = (atMs) => (atMs - startedAt) / 1000
    const { startAtMs } = report.storyBounds
    const firstSample = native.media[0]
    const opening = native.frames[report.markers.start.frameId]
    const openingAtMs = visibleOpening(startAtMs, startedAt, opening, firstSample, side.engine)
    const anchor = seconds(openingAtMs)
    const windows = journeyWindows(report.storyBounds, 'original-speed-part')
    const witnesses = side.witnesses.map((point) => paintWitness(native, point))
    assert.equal(witnesses.at(-1).id, lastEvent)
    if (openingMotion) {
      const [first, step] = side.witnesses
      assert.equal(first.id, firstEvent)
      assert.equal(step.id, openingMotion)
      const still = native.frames.slice(first.frame, step.frame)
      assert(
        still.length && still.every((f) => f.pixels === opening.pixels),
        'motion precedes split anchor',
      )
      assert.notEqual(native.frames[step.frame].pixels, opening.pixels)
      const secondsToMotion = seconds(witnesses[1].atMs)
      assert(secondsToMotion >= anchor && secondsToMotion - anchor < 1, 'expected an opening step')
      side.openingMotion = { id: openingMotion, seconds: secondsToMotion }
    }
    assert.equal(side.battle.pages.length, battlePages)
    assert.equal(side.pages.length, worldPages)
    // Settlement screens and item notices can be the only text on a
    // traversal. Check their backgrounds without inventing dialogue pages.
    const messages = [
      ...[...side.battle.pages, ...side.pages].map(({ ids, atMs }) => ({ id: ids[0], atMs })),
      ...(messageWitnesses?.(witnesses, { openingAtMs }) ?? []),
    ]
    const samples = submittedPaints(native)
    const wave = terminalWave(native, side.witnesses.at(-1).frame)
    const nativeBindings = bindEncoded(decoded, { samples, windows, witnesses, startedAt, wave })
    assert(
      nativeBindings.every(({ status }) => status === 'passed'),
      JSON.stringify(nativeBindings),
    )
    // Bind every native frame first. Use the published area projection
    // only for the second comparison, retaining the original witnesses.
    const projected = await decodeCanvasHandoff(recording, { projectArea: true })
    assert.equal(projected.length, decoded.length, 'area projection lost frames')
    for (const [i, frame] of projected.entries())
      assert.equal(frame.seconds, decoded[i].seconds, `area projection timestamp at frame ${i}`)
    originals.set(side.engine, {
      windows,
      witnesses,
      startedAt,
      wave,
      sourceEnd: decoded.at(-1).seconds,
      samples: decodedPaints(projected, startedAt),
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
      spans: messages.map(({ id, atMs }) => ({
        id,
        start: seconds(atMs) + 0.04,
        end: seconds(atMs) + 0.17,
        ...(messageSample?.(id, seconds(atMs)) ?? { minLitFraction: 0.06 }),
      })),
    })
    if (checkMessagePixels) side.messagePixels = await checkMessagePixels(recording, side.spans)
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
      ...bindEncoded(
        await decodeCanvasHandoff(clip, { panel }),
        originals.get(source.engine),
        trim,
      ),
      ...(checkMessagePixels ? await checkMessagePixels(clip, source.spans, { trim, panel }) : []),
      await bindOriginalAudio(source, clip, trim, panel),
    ],
    { frameRate: 120, alignOpening: Boolean(openingMotion) },
  )
}
