import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { returnCaptureCadence } from './return-to-inn-capture-cadence.mjs'
import { bindSceneHandoffVideo, decodeSceneHandoff } from './scene-handoff.mjs'
import { decodedPaints, submittedPaints } from './story-video-windows.mjs'
import { compareTempleReturn } from './temple-return-compare.mjs'
import {
  TEMPLE_RETURN_END,
  TEMPLE_RETURN_SCENES,
  TEMPLE_RETURN_START,
} from './temple-return-route.mjs'
import { publishWorldDialogueSplit } from './world-dialogue-review.mjs'

/** Match the two orientations in the encoded video using only pixels where their sprites differ. */
function bindEntranceBeeVideo(presentation, battle, decoded, startClock, trim = 0) {
  const contact = presentation.frames
    .slice(0, battle.firstFighterImage)
    .filter((f) => f.painted && presentation.worlds[f.world]?.scene === 's006')
    .flatMap((frame) => {
      const world = presentation.worlds[frame.world]
      const bee = world.cast.find((p) => p.id === 'e165')
      return bee ? [{ frame, world, bee }] : []
    })
  const down = contact.findLast(({ bee }) => bee.facing === 'down')
  const up = contact.find(({ bee }) => bee.facing === 'up')
  assert(down && up && down.frame.id < up.frame.id)
  assert.deepEqual(down.world.camera, up.world.camera)
  assert.deepEqual(
    [down.bee.frame, up.bee.frame],
    battle.contactPoses.map((pose) => pose.frame),
  )
  const marks = [down, up]
  const templates = marks.map(({ frame }) =>
    Buffer.from(presentation.pixels[frame.pixels], 'base64'),
  )
  const indices = []
  for (let i = 0; i < templates[0].length; i++) {
    const x = (i % presentation.width) * 5 + 2 + up.world.camera[0]
    const y = Math.floor(i / presentation.width) * 5 + 2 + up.world.camera[1]
    const covered = marks.some(
      ({
        bee: {
          rect: [l, t, w, h],
        },
      }) => x >= l && x < l + w && y >= t && y < t + h,
    )
    if (covered && Math.abs(templates[0][i] - templates[1][i]) >= 24) indices.push(i)
  }
  assert(indices.length >= 4, 'no discriminating source pixels for the contact turn')
  const at = (up.frame.atMs - startClock) / 1000 - trim
  const poses = []
  for (const frame of decoded) {
    if (frame.seconds < at - 0.16 || frame.seconds > at + 0.09) continue
    const errors = templates.map(
      (template) =>
        indices.reduce((sum, i) => sum + Math.abs(template[i] - frame.luma[i]), 0) / indices.length,
    )
    const best = errors[0] < errors[1] ? 0 : 1
    if (errors[best] > 12 || errors[1 - best] - errors[best] < 16) continue
    if (poses.at(-1)?.facing !== marks[best].bee.facing)
      poses.push({
        facing: marks[best].bee.facing,
        spriteFrame: marks[best].bee.frame,
        seconds: frame.seconds,
        error: errors[best],
      })
  }
  assert.deepEqual(
    poses.map((p) => p.facing),
    ['down', 'up'],
    'encoded contact must show both original sprite poses in order',
  )
  return {
    samples: indices.length,
    source: marks.map(({ frame, bee }, side) => ({
      frame: frame.id,
      atMs: frame.atMs,
      facing: bee.facing,
      spriteFrame: bee.frame,
      rect: bee.rect,
      luma: indices.map((i) => [i, templates[side][i]]),
    })),
    poses,
  }
}

function bindWindows(side, windows, frames, samples, presentation, startClock, trim = 0) {
  return windows.map((window) => {
    try {
      return {
        id: window.id,
        ...bindSceneHandoffVideo(frames, samples, window, startClock, trim),
        ...(window.id === 'entrance-bee-turn-before-combat' && {
          contact: bindEntranceBeeVideo(presentation, side.battle, frames, startClock, trim),
        }),
      }
    } catch (cause) {
      throw new Error(`${side.engine} ${window.id} video binding failed`, { cause })
    }
  })
}

const paths = process.argv.slice(2)
assert.equal(paths.length, 4, 'expected Game capture, Reforge capture, split MP4, and receipt')
const [game, reforge, output, receipt] = paths.map((path) => resolve(path))
const comparison = await compareTempleReturn(game, reforge)
assert.equal(comparison.status, 'passed', JSON.stringify(comparison.comparison.findings))
const decoded = new Map()
for (const [i, side] of comparison.recordings.entries()) {
  const reportPath = [game, reforge][i]
  const directory = dirname(reportPath)
  const report = JSON.parse(await readFile(reportPath, 'utf8'))
  assert.equal(report.profile, 'capture')
  assert.equal(report.media.status, 'passed')
  assert.deepEqual(report.media.semanticStart, {
    event: 'temple-return-start',
    scene: TEMPLE_RETURN_START.scene,
    grid: TEMPLE_RETURN_START.position,
  })
  assert.deepEqual(report.media.semanticEnd, {
    event: 'inn-arrival-dialogue',
    scene: TEMPLE_RETURN_END.scene,
    grid: TEMPLE_RETURN_END.position,
  })
  assert.equal(report.media.browser.cleanup.complete, true)
  const { value: presentation } = await readEvidenceArtifact(directory, report.presentation)
  const cadence = returnCaptureCadence(presentation, TEMPLE_RETURN_SCENES)
  assert.equal(cadence.status, 'passed', JSON.stringify(cadence.findings))
  const longerHolds = []
  for (let index = 1; index < presentation.media.length; index++) {
    const previous = presentation.media[index - 1],
      sample = presentation.media[index]
    const gapMs = sample.atMs - previous.atMs
    if (gapMs < 150) continue
    const skipped = presentation.frames
      .slice(previous.native + 1, sample.native)
      .find((f) => f.pixels !== previous.pixels && f.pixels !== sample.pixels)
    assert(!skipped, `capture lost native image ${skipped?.id} inside a ${gapMs} ms gap`)
    longerHolds.push({ atMs: sample.atMs, gapMs, from: previous.native, to: sample.native })
  }
  cadence.longerHolds = longerHolds
  const recording = resolve(directory, basename(report.media.video.path))
  assert.equal(sha256(await readFile(recording)), report.media.video.sha256)
  const startClock = report.media.browser.startedAt
  const seconds = (atMs) => (atMs - startClock) / 1000
  const anchor = seconds(report.storyBounds.startAtMs)
  assert(Number.isFinite(anchor) && anchor >= 0)
  const spans = [
    { id: 'temple-return-start', start: anchor + 0.06, end: anchor + 0.2, minLitFraction: 0.08 },
    ...side.pages.map((page) => ({
      id: page.ids[0],
      start: seconds(page.atMs) + 0.04,
      end: seconds(page.atMs) + 0.16,
      minLitFraction: 0.06,
    })),
  ]
  const windows = [
    {
      id: 'full-journey',
      source: { atMs: report.storyBounds.startAtMs + 100 },
      firstTargetDialogue: { atMs: report.storyBounds.endAtMs - 65 },
    },
    ...side.handoffs,
    side.battle,
    {
      id: 'entrance-bee-turn-before-combat',
      source: side.handoffs[1].firstVisible,
      firstTargetDialogue: { atMs: presentation.frames[side.battle.roster.id].atMs },
    },
    ...side.battle.notices.map((n, i) => ({
      id: `honeycomb-reward-${i + 1}`,
      source: { atMs: n.firstMs },
      firstTargetDialogue: { atMs: n.lastMs },
    })),
    {
      id: 'envoys-advance-turn-and-reply',
      source: { atMs: side.pages[3].atMs },
      firstTargetDialogue: { atMs: side.pages[4].atMs },
    },
    {
      id: 'envoys-leave-after-final-reply',
      source: { atMs: side.departures.confirmedAtMs },
      firstTargetDialogue: side.handoffs[1].firstTargetDialogue,
    },
    {
      id: 'inn-reveal-turn-and-question',
      source: side.greeting.first,
      firstTargetDialogue: side.greeting.dialogue,
    },
  ]
  const native = await decodeSceneHandoff(recording)
  const samples = submittedPaints(presentation)
  const nativeBindings = bindWindows(side, windows, native, samples, presentation, startClock)
  assert(
    nativeBindings.every(({ status }) => status === 'passed'),
    JSON.stringify(nativeBindings),
  )
  decoded.set(side.engine, {
    windows,
    presentation,
    samples: decodedPaints(native, startClock),
  })
  Object.assign(side, {
    recording,
    recordingSha256: report.media.video.sha256,
    anchor,
    lastSeconds: native.at(-1).seconds,
    startClock,
    spans,
    cadence,
    nativeBindings,
  })
}

await publishWorldDialogueSplit(comparison, output, receipt, async (side, video, trim, panel) => {
  const { windows, samples, presentation } = decoded.get(side.engine)
  const frames = await decodeSceneHandoff(video, panel)
  return bindWindows(side, windows, frames, samples, presentation, side.startClock, trim)
})
