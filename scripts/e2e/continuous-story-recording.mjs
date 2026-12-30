import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { installLocalCapture } from './capture-browser.mjs'
import {
  assertIntroCapture,
  captureCleanupComplete,
  decodedWarmupProof,
  isAudioFailureMessage,
  isAudioResource,
} from './capture-local.mjs'
import { probeTitleFrames, writeNativeRecording } from './capture-webm.mjs'
import { continuousJourneyBudget } from './continuous-action-policy.mjs'

const panelWidth = 640
const panelHeight = 400

/** Diagnostic only. Native submissions and effects keep their own timestamps and limits. */
export function installFrameTiming() {
  const type = 'long-animation-frame'
  const supported = globalThis.PerformanceObserver?.supportedEntryTypes?.includes(type) ?? false
  let frames = []
  let omitted = 0
  const collect = (entries) => {
    for (const entry of entries) {
      if (frames.length >= 512) {
        omitted++
        continue
      }
      const { startTime, duration, blockingDuration, renderStart, styleAndLayoutStart } = entry
      const scripts = entry.scripts.map((script) => ({
        start: script.startTime,
        duration: script.duration,
        function: script.sourceFunctionName,
        invoker: script.invokerType,
      }))
      frames.push({
        startTime,
        duration,
        blockingDuration,
        renderStart,
        styleAndLayoutStart,
        scripts,
      })
    }
  }
  const observer = supported && new PerformanceObserver((list) => collect(list.getEntries()))
  if (observer) observer.observe({ type })
  globalThis.__readChapterFrameTiming = () => {
    if (observer) collect(observer.takeRecords())
    const batch = { supported, throughMs: performance.now(), frames, omitted }
    frames = []
    omitted = 0
    return batch
  }
}

// MediaRecorder keeps one WebM across every park. Reserve the panel's
// configured VP9 + Opus rate for each planned active interval. Review time
// never earns extra bytes. Keep the fragment allowance as the floor and
// bound each browser's whole recording to 2 GiB, including a stalled run.
function panelByteLimit(count) {
  const bitsPerSecond = panelWidth * panelHeight * 14 + 192_000
  const activeMs = count * continuousJourneyBudget(1)
  return Math.min(
    2 * 1024 ** 3,
    Math.max(512 * 1024 ** 2, Math.ceil((bitsPerSecond * activeMs) / 8000)),
  )
}

/** Reuse the fragment recorder at panel size without changing frozen producer inputs. */
export function continuousRecordingScript(chapter = 1, plan) {
  let source = installLocalCapture.toString()
  for (const [before, after] of [
    ['output.width = 1280', `output.width = ${panelWidth}`],
    ['output.height = 800', `output.height = ${panelHeight}`],
    ['512 * 1024 * 1024', String(panelByteLimit(plan?.length ?? 1))],
  ]) {
    assert.equal(source.split(before).length, 2, `continuous recording anchor changed: ${before}`)
    source = source.replace(before, after)
  }
  if (chapter > 1) {
    const anchor = String.raw`/^005\/\d+$/u`
    assert.equal(source.split(anchor).length, 2)
    // Only a successor needs a media pause. Use the actual run (including --stop-at).
    assert(plan.length && plan.every((id) => /^\d{3}$/u.test(id)))
    const edges = plan.slice(0, -1)
    const pattern = edges.length ? edges.join('|') : '(?!)'
    source = source.replace(anchor, () => `/^(?:${pattern})\\/[1-9]\\d*$/u`)
    source = source.replace('actual 005 parking boundary', 'actual chapter parking boundary')
  }
  return `(${source})();(${installFrameTiming})()`
}

function captureCheckpoint() {
  const capture = window.__localCapture.state()
  const screen = document.querySelector('canvas#screen')
  const sample = document.createElement('canvas')
  sample.width = 32
  sample.height = 20
  const context = sample.getContext('2d')
  context.drawImage(screen, 0, 0, sample.width, sample.height)
  const { data } = context.getImageData(0, 0, sample.width, sample.height)
  const luma = new Uint8Array(sample.width * sample.height)
  for (let i = 0; i < luma.length; i++)
    luma[i] = Math.round(0.299 * data[4 * i] + 0.587 * data[4 * i + 1] + 0.114 * data[4 * i + 2])
  return {
    atMs: capture.wallAt,
    timing: window.__readChapterFrameTiming(),
    document: performance.timeOrigin,
    activeElapsedMs: capture.activeElapsedMs,
    phase: capture.phase,
    failures: capture.failures,
    frames: capture.renderedFrames,
    intro: capture.intro,
    luma: btoa(String.fromCharCode(...luma)),
  }
}

export function createContinuousRecording({ page, out, engine, health, chapter = 1 }) {
  const marks = []
  const audioFailures = []
  let armed = false
  let stopped = false
  const onConsole = (message) => {
    if (isAudioFailureMessage(message.type(), message.text())) audioFailures.push(message.text())
  }
  const onResponse = (response) => {
    if (response.status() >= 400 && isAudioResource(response.url()))
      audioFailures.push(`HTTP ${response.status()}: ${response.url()}`)
  }
  const onRequestFailed = (request) => {
    if (isAudioResource(request.url()))
      audioFailures.push(`${request.url()}: ${request.failure()?.errorText}`)
  }
  page.on('console', onConsole)
  page.on('response', onResponse)
  page.on('requestfailed', onRequestFailed)
  const detach = () => {
    page.off('console', onConsole)
    page.off('response', onResponse)
    page.off('requestfailed', onRequestFailed)
  }
  const healthy = () => {
    health()
    assert.deepEqual(audioFailures, [], 'continuous recording audio pipeline')
  }

  return {
    async arm(videoPath) {
      assert(!armed && !stopped)
      armed = true
      if (chapter > 1) {
        const state = await page.evaluate(() =>
          window.__localCapture.arm({ videoPath: null, startOnVideo: false }),
        )
        assert.deepEqual(state.failures, [])
        return
      }
      await page.evaluate(
        (videoPath) => window.__localCapture.arm({ videoPath, startOnVideo: true }),
        videoPath,
      )
      const warmup = Buffer.from(
        await page.evaluate(() => window.__localCapture.warmup()),
        'base64',
      )
      const proof = decodedWarmupProof(probeTitleFrames(warmup), warmup)
      await page.evaluate((proof) => window.__localCapture.ready(proof), proof)
      healthy()
    },
    async mark(fragment) {
      healthy()
      const { intro, phase, failures, timing, ...mark } = await page.evaluate(captureCheckpoint)
      assert(
        phase === 'recording' || (phase === 'parked' && (fragment === '005' || chapter > 1)),
        `continuous recording stopped before ${fragment}`,
      )
      assert.deepEqual(failures, [])
      if (chapter === 1) assertIntroCapture(intro)
      assert(marks.length === 0 || mark.document === marks[0].document)
      assert(marks.length === 0 || mark.frames > marks.at(-1).frames)
      marks.push({ fragment, ...mark })
      return timing
    },
    async finish() {
      try {
        healthy()
        assert(armed && !stopped && marks.length > 0)
        // Keep the final actual scene long enough to seek to it in the published video.
        if (chapter === 1) await page.evaluate(() => new Promise((done) => setTimeout(done, 450)))
        const stats = await page.evaluate(() => window.__localCapture.finish())
        stopped = true
        assert.equal(stats.phase, 'stopped', stats.failures.join('\n'))
        assert(captureCleanupComplete(stats.cleanup), 'continuous recorder cleanup incomplete')
        assert(
          stats.canvasFrames > 0 &&
            (chapter > 1 || stats.videoFrames > 0) &&
            stats.audioContexts > 0,
        )
        const startSeconds = chapter > 1 ? 0 : (stats.intro.inputAt - stats.startedAt) / 1000
        if (chapter === 1) assert(startSeconds >= assertIntroCapture(stats.intro))
        const path = resolve(out, 'continuous-story.webm')
        const sha256 = await writeNativeRecording(page, path, stats.bytes, healthy)
        healthy()
        const recording = { engine, path, sha256, startSeconds, stats, marks }
        await writeFile(
          resolve(out, 'continuous-recording.json'),
          `${JSON.stringify(recording, null, 2)}\n`,
          {
            flag: 'wx',
          },
        )
      } finally {
        detach()
      }
    },
    async abort() {
      detach()
      if (stopped) return
      stopped = true
      if (armed && !page.isClosed()) await page.evaluate(() => window.__localCapture.finish(true))
    },
  }
}
