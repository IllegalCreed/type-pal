import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { compareNightExit } from './night-exit-compare.mjs'
import { NIGHT_CASES, NIGHT_START } from './night-exit-route.mjs'
import { returnCaptureCadence } from './return-to-inn-capture-cadence.mjs'
import { bindStoryVideo } from './story-video-windows.mjs'
import { publishWorldDialogueSplit } from './world-dialogue-review.mjs'

const [mode, ...paths] = process.argv.slice(2)
assert(
  Object.hasOwn(NIGHT_CASES, mode) && paths.length === 4,
  'expected case, Game and Reforge capture reports, output, and receipt',
)
const journey = NIGHT_CASES[mode]
const [game, reforge, output, receipt] = paths.map((path) => resolve(path))
const comparison = await compareNightExit(game, reforge, mode)
assert.equal(comparison.status, 'passed', JSON.stringify(comparison.comparison.findings))
const panelChecks = new Map()
for (const [i, side] of comparison.recordings.entries()) {
  const reportPath = [game, reforge][i]
  const directory = dirname(reportPath)
  const report = JSON.parse(await readFile(reportPath, 'utf8'))
  assert.equal(report.profile, 'capture')
  assert.equal(report.media.status, 'passed')
  assert.deepEqual(report.media.semanticStart, {
    event: 'bedroom-start',
    scene: NIGHT_START.scene,
    grid: NIGHT_START.position,
  })
  assert.deepEqual(report.media.semanticEnd, {
    event: journey.captureEnd,
    scene: journey.end.scene,
    grid: journey.end.position,
  })
  const { value: presentation } = await readEvidenceArtifact(directory, report.presentation)
  const cadence = returnCaptureCadence(presentation, journey.sceneVisits)
  assert.equal(cadence.status, 'passed', JSON.stringify(cadence.findings))
  const recording = resolve(directory, basename(report.media.video.path))
  const recordingSha256 = report.media.video.sha256
  assert.equal(sha256(await readFile(recording)), recordingSha256)
  const startClock = report.media.browser.startedAt
  const anchor = (report.storyBounds.startAtMs - startClock) / 1000
  assert(Number.isFinite(anchor) && anchor >= 0)
  const spans = side.cues.map(({ id, firstAtMs }) => {
    const start = (firstAtMs - startClock) / 1000
    return { id, start, end: start + 0.18, minLitFraction: 0.12 }
  })
  const windows = [
    {
      id: 'full-journey',
      source: { atMs: report.storyBounds.startAtMs + 120 },
      firstTargetDialogue: { atMs: report.storyBounds.endAtMs - 80 },
    },
    ...side.cuts,
  ]
  const { nativeBindings, lastSeconds, checkPanel } = await bindStoryVideo(
    recording,
    presentation,
    windows,
    startClock,
  )
  panelChecks.set(side.engine, checkPanel)
  Object.assign(side, {
    recording,
    recordingSha256,
    anchor,
    lastSeconds,
    startClock,
    spans,
    cadence,
    nativeBindings,
  })
}
await publishWorldDialogueSplit(comparison, output, receipt, (side, video, trim, panel) =>
  panelChecks.get(side.engine)(video, trim, panel),
)
