import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { repoRoot, sha256 } from './browser-journey.mjs'
import { readContinuousStoryStage } from './continuous-story-evidence.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { SUZHOU_END } from './suzhou-arrival-route.mjs'

export const START = SUZHOU_END
export const SCENES = [START.scene]
// The last slot-1 turn also sets Game's logical direction. Its visible
// leader stays on frame 0 (down). The presentation proof checks both.
export const encounterEnd = (engine) => ({
  scene: START.scene,
  position: [93, 35],
  facing: engine === 'game' ? 'up' : 'down',
})
export const APPROACH = {
  id: 'approach-whipping',
  scene: START.scene,
  start: START.position,
  holds: [
    ['ArrowUp', 16],
    ['ArrowLeft', 26],
  ],
  completion: { scene: START.scene, position: [95, 36], mode: 'dialogue' },
}
export const FRESH = {
  id: 'after-servants-leave',
  scene: START.scene,
  start: encounterEnd('game').position,
  holds: [['ArrowDown', 1]],
  completion: { scene: START.scene, position: [93, 36], mode: 'ready' },
}

// Bind the two actual end saves from the accepted uninterrupted chapter. Its
// readback was performed separately, outside the 024 control sequence.
const receipts = {
  game: 'db9a5b7e6be41d908d8ff54bf7b6f30e3326004e68d1c3a5ddb36e6556559c67',
  reforge: 'd23a9b71dd7d510f165bfc2ec10424895dfea1117f2f85cbb1b2d6bef2cd1abd',
}
// A canonical content edit invalidates suspended automatic scripts, even
// when it only changes author labels. Rebuild on a single native page. Never
// edit the digest in a save or take an arbitrary standalone world snapshot.
async function readRebuiltDock(report, bytes) {
  const directory = dirname(report)
  const series = JSON.parse(bytes)
  assert.deepEqual(
    [series.status, series.engine, series.mode, series.execution, series.storyOnly],
    ['passed', 'reforge', 'continuous', 'fragment-drivers', true],
  )
  assert.deepEqual(
    series.fragments.map((f) => f.fragment),
    Array.from({ length: 24 }, (_, i) => String(i + 1).padStart(3, '0')),
  )
  const browser = await readEvidenceArtifact(directory, { path: 'report.json' })
  const run = browser.value
  assert.deepEqual(
    [run.name, run.status, run.contexts.length, run.dependencies.definition.entry, run.errors],
    ['continuous-reforge', 'passed', 1, 'scripts/e2e/continuous-story-replay-engine.mjs', []],
  )
  const sceneFile = 'projects/pal/content/scenes/s021.json'
  assert.equal(run.hashes[sceneFile], sha256(await readFile(resolve(repoRoot, sceneFile))))
  let stage
  for (const { fragment, receipt } of series.fragments) {
    stage = await readContinuousStoryStage({ directory, receipt }, fragment, 'reforge', stage)
  }
  const live = stage.report
  assert.deepEqual(live.endWorld, { ...START, controlReturned: true })
  const handoff = live.diagnosticHandoff
  assert.equal(handoff.status, 'captured')
  assert.equal(handoff.document, live.last.document)
  assert(handoff.atMs >= (stage.raw.causes.at(-1)?.atMs ?? 0))
  assert.equal(handoff.sceneRuntimeRef, undefined)
  const { position } = handoff.payload
  assert.deepEqual(live.world.position, {
    sceneId: position.sceneId,
    ...position.pos,
    facing: position.facing,
  })
  const original = Buffer.from(JSON.stringify(handoff.payload))
  return {
    original,
    predecessor: {
      report,
      reportSha256: sha256(bytes),
      browserSha256: browser.sha256,
      sha256: sha256(original),
    },
  }
}

export async function readSuzhouStart(engine, from) {
  const report = resolve(from)
  const bytes = await readFile(report)
  if (engine === 'reforge' && basename(report) === 'continuous-report.json')
    return readRebuiltDock(report, bytes)
  const reportSha256 = sha256(bytes)
  assert.equal(reportSha256, receipts[engine], 'wrong chapter-one readback')
  const prior = JSON.parse(bytes)
  assert.equal(prior.engine, engine)
  assert.deepEqual(prior.start, START)
  const original = await readFile(resolve(dirname(report), prior.save.path))
  assert.equal(original.length, prior.save.byteLength)
  assert.equal(sha256(original), prior.save.sha256)
  return { original, predecessor: { report, reportSha256, sha256: prior.save.sha256 } }
}

export function encounterPlan({ turn, selectingPlayerId: actorId, snapshot }) {
  const [opponent] = snapshot.enemies
  assert.equal(opponent.id, 'enemy-480@0')
  const li = actorId === 'li-xiaoyao'
  return {
    turn,
    actorId,
    kind: 'cast',
    skillId: li ? '345' : '327',
    targetSide: 'enemy',
    targetId: opponent.id,
  }
}

// A continuous Game save has no selected manual slot. The verified native
// import goes through slot 1 (bootstrap.loadGameFromSlot). Check both values.
export function verifyDockRestore(engine, trace, bytes) {
  const expected = JSON.parse(bytes)
  if (engine !== 'game') return verifyTempleRestore(engine, trace, expected)
  assert.equal(expected.gs.currentSaveSlot, 0)
  expected.gs.currentSaveSlot = 1
  return { ...verifyTempleRestore(engine, trace, expected), savedSlot: 0, loadedSlot: 1 }
}

// Earliest manual confirmation per page, in 100 ms beats since control at
// the dock. Measured with the native Game input run. Both sides still wait
// for a fully painted, readable page, even if its deadline has passed.
export const CONFIRM_BEATS = [
  85, 144, 194, 218, 234, 253, 303, 334, 361, 380, 404, 425, 462, 480, 499, 526, 544, 592, 607, 899,
  942, 991, 1042, 1071, 1137, 1152, 1169, 1201, 1237, 1258, 1306,
]
