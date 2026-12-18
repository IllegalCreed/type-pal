import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { isDeepStrictEqual as equal } from 'node:util'
import { assertBoatGameRestore, assertBoatGameSaveCapture } from './boat-game-save-domain.mjs'
import { repoRoot } from './browser-journey.mjs'
import { committedRouteReceipt } from './committed-route.mjs'
import { continuousGrid } from './continuous-route.mjs'
import { assertErrandCollector } from './errand-contract.mjs'
import { readCheckpointInput, readEvidenceArtifact } from './evidence-artifact.mjs'
import { assertDependencyClosure, recordingDependencies } from './evidence-dependencies.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import {
  inspectRecoveryPresentation,
  recoveryDialogueGroups,
} from './inn-recovery-presentation.mjs'
import { RECOVERY_FRESH_WALK, RECOVERY_WALK } from './inn-recovery-route.mjs'
import { verifyRecoveryCheckpoint, verifyTreatment } from './inn-recovery-treatment.mjs'
import { assertInputLedger } from './input-ledger.mjs'
import { readLongEvidenceArtifact } from './long-evidence.mjs'
import { assertReforgeRestoreInput } from './restore-input-contract.mjs'

function restoreProof(trace, payload, engine) {
  if (engine === 'reforge') return assertReforgeRestoreInput(trace, payload)
  assert.equal(trace.gameRestores.length, 1)
  assert.equal(trace.gameRestores[0].source, 'commit:loadGameFromSlot')
  return assertBoatGameRestore(payload, trace.gameRestores[0].payload)
}

function routeProof(leg, spec, trace, engine) {
  const plan = fixedRoutePlan(engine, spec)
  assert.deepEqual(leg.inputPlan, plan)
  assert(Number.isInteger(leg.startOrder) && leg.startOrder < leg.endOrder)
  const { replay, startOrder, endOrder } = leg
  const scene = plan.completion.scene
  const actual = committedRouteReceipt({
    id: spec.id,
    engine,
    trace,
    startOrder,
    endOrder,
    scene: spec.scene,
    end: {
      position: plan.completion.position,
      scene: engine === 'game' ? Number(scene.slice(1)) + 1 : scene,
    },
    ready: true,
    inputCount: replay.steps.length,
  })
  assert.deepEqual(actual, replay)
  assert.deepEqual(
    actual.steps.map(({ order: _order, ...step }) => step),
    plan.steps,
  )
  return actual.steps.map(({ key, to }) => [key, continuousGrid(to, engine)])
}

async function readRecovery(path, engine, commands, groups, locale) {
  const directory = dirname(path)
  const raw = await readEvidenceArtifact(directory, { path: basename(path) })
  const report = raw.value
  assert.equal(report.fragment, '013')
  assert.equal(report.engine, engine)
  assert.equal(report.status, 'passed')
  assert.equal(report.route.status, 'passed')
  assert.equal(report.kind, report.profile)
  assert.equal(report.case, 'story')
  assert.equal(report.persistence.freshContext, true)
  assert.equal(report.checks.terminalSave, 'passed')
  assert.equal(report.checks.terminalRestore, 'passed')
  assert.deepEqual(report.errors, [])

  const definition = report.dependencies.definition
  assert.equal(definition.entry, 'scripts/e2e/inn-recovery.mjs')
  assert.equal(definition.traceConfig, `scripts/e2e/inn-recovery-${engine}.config.mts`)
  assert.equal(definition.packageName, engine)
  const current = await recordingDependencies(repoRoot, definition)
  assertDependencyClosure(report.dependencies, current)
  assert.deepEqual(report.hashes, report.dependencies.hashes)
  const sourceChanges = Object.entries(report.hashes)
    .filter(([file, digest]) => current.hashes[file] !== digest)
    .map(([file, recorded]) => ({ engine, file, recorded, current: current.hashes[file] }))
  for (const path of [
    'data/extracted/events/all.json',
    'projects/pal/content/locale.json',
    'projects/pal/content/items.json',
    'projects/pal/content/scenes/s001.json',
    'projects/pal/content/scenes/s002.json',
  ])
    assert(
      report.hashes[path] && definition.declared.includes(path),
      `missing scenario input ${path}`,
    )

  const prior = await readCheckpointInput(report.predecessor, engine, '012')
  assert.equal(prior.artifacts[0].sha256, report.predecessor.reportSha256)
  assert.equal(prior.artifacts[0].value.profile, 'verify')
  assert.equal(prior.artifacts[0].value.checks.terminalRestore, 'passed')
  assert.equal(report.contextTraces.length, 2)
  const [presented, terminal, story, fresh] = await Promise.all([
    readEvidenceArtifact(directory, report.presentation),
    readEvidenceArtifact(directory, report.checkpoint),
    ...report.contextTraces.map((ref) => readLongEvidenceArtifact(directory, ref)),
  ])
  const originals = [presented, terminal, story, fresh]
  assert(originals.every(({ binding }) => binding.status === 'verified'))
  assertErrandCollector(story.value, '013 story')
  assertErrandCollector(fresh.value, '013 fresh bedroom')
  const ingest = restoreProof(story.value, prior.payload, engine)
  const restored = restoreProof(fresh.value, terminal.value, engine)
  assert.deepEqual(report.checks.predecessorRestore, ingest)
  assert.deepEqual(report.persistence, { ...restored, freshContext: true })
  if (engine === 'game') {
    const saved = story.value.saveCaptures.at(-1)
    const ack = story.value.saveCompletions.at(-1)
    assert.equal(ack.captureSeq, saved.seq)
    assert(saved.order < ack.order)
    assertBoatGameSaveCapture(terminal.value, saved.payload)
  }
  return inspectRecoveryJourney({
    report,
    engine,
    commands,
    groups,
    locale,
    story: story.value,
    fresh: fresh.value,
    prior: prior.payload,
    terminal: terminal.value,
    presentation: presented.value,
    originals: [raw, ...prior.artifacts, ...originals],
    sourceChanges,
  })
}

function inspectRecoveryJourney({
  report,
  engine,
  commands,
  groups,
  locale,
  story,
  fresh,
  prior,
  terminal,
  presentation,
  originals,
  sourceChanges,
}) {
  assert.equal(presentation.engine, engine, 'wrong 013 presentation engine')
  assertInputLedger(report.actions, { requireReceipts: true })
  assert.deepEqual(
    report.actions.filter(({ phase }) => phase === 'use-pill').map(({ key }) => key),
    ['Enter'],
  )
  assert.equal(report.pages.length, groups.length)
  assert.deepEqual(
    report.pages.map(({ scene, text }) => [scene, text.replace(/\s/gu, '')]),
    groups.map(({ scene, rows }) => [
      scene,
      rows
        .map(({ text }) => text)
        .join('')
        .replace(/\s/gu, ''),
    ]),
  )

  assert.equal(report.route.legs.length, fresh ? 2 : 1)
  const moves = [routeProof(report.route.legs[0], RECOVERY_WALK, story, engine)]
  if (fresh) moves.push(routeProof(report.route.legs[1], RECOVERY_FRESH_WALK, fresh, engine))
  const checkpoint = verifyRecoveryCheckpoint(prior, terminal, engine)
  const item = verifyTreatment(story, report, commands)
  const inspection = inspectRecoveryPresentation(presentation, groups, locale, {
    dispatchAtMs: report.item.dispatchedAtMs,
    resources: story.resources,
  })
  return {
    revision: report.revision,
    profile: report.profile,
    engine,
    sourceChanges,
    originals: originals.map(({ path, sha256, byteLength }) => ({
      path,
      sha256,
      byteLength,
    })),
    moves,
    checkpoint,
    item,
    ...inspection,
  }
}

async function readRecoverySources() {
  const read = async (name) => JSON.parse(await readFile(resolve(repoRoot, name), 'utf8'))
  const [source, locale] = await Promise.all([
    read('data/extracted/events/all.json'),
    read('projects/pal/content/locale.json'),
  ])
  const { commands } = source.segments.find(({ name }) => name === 'all')
  return { commands, groups: recoveryDialogueGroups(commands), locale }
}

export async function compareInnRecovery(gamePath, reforgePath) {
  const { commands, groups, locale } = await readRecoverySources()
  const recordings = []
  for (const [engine, path] of [
    ['game', gamePath],
    ['reforge', reforgePath],
  ])
    recordings.push(await readRecovery(resolve(path), engine, commands, groups, locale))
  return compareRecoveryJourneys(recordings)
}

function observedRecoverySide(
  { report, presentation, trace, predecessor, terminal, files },
  sources,
  profile,
) {
  assert.deepEqual(
    [report.fragment, report.profile, report.case, report.status, report.route.status],
    ['013', profile, 'story', 'passed', 'passed'],
  )
  assertErrandCollector(trace, '013 live story')
  return inspectRecoveryJourney({
    report,
    engine: report.engine,
    ...sources,
    story: trace,
    prior: predecessor,
    terminal,
    presentation,
    originals: files,
    sourceChanges: [],
  })
}

export async function compareContinuousInnRecovery(sides) {
  const sources = await readRecoverySources()
  return compareRecoveryJourneys(
    sides.map((side) => observedRecoverySide(side, sources, 'continuous')),
  )
}

export async function compareDiagnosticInnRecovery(gamePath, side) {
  const sources = await readRecoverySources()
  const game = await readRecovery(
    resolve(gamePath),
    'game',
    sources.commands,
    sources.groups,
    sources.locale,
  )
  const reforge = observedRecoverySide(side, sources, 'continuous-diagnostic')
  assert.deepEqual(
    [game.profile, reforge.engine, game.moves.length, reforge.moves.length],
    ['verify', 'reforge', 2, 1],
  )
  return compareRecoveryJourneys([game, reforge], { storyMoves: true })
}

function compareRecoveryJourneys(recordings, { storyMoves = false } = {}) {
  const [game, reforge] = recordings
  assert.equal(game.revision, reforge.revision)
  if (storyMoves) assert.deepEqual(game.moves[0], reforge.moves[0])
  else {
    assert.equal(game.profile, reforge.profile)
    assert.deepEqual(game.moves, reforge.moves)
  }
  assert.deepEqual(game.checkpoint, reforge.checkpoint)
  const findings = recordings.flatMap(({ engine, findings }) =>
    findings.map((finding) => ({
      engine,
      ...finding,
    })),
  )
  for (const [index, cue] of game.cues.entries()) {
    const candidate = reforge.cues[index]
    for (const field of ['layout', 'camera', 'cast']) {
      if (!equal(cue[field], candidate[field]))
        findings.push({
          issue: 'different-presented-cue',
          cue: cue.id,
          field,
          original: cue[field],
          reforge: candidate[field],
        })
    }
    if (Math.abs(cue.luma - candidate.luma) > 4)
      findings.push({
        issue: 'different-dialogue-composition-brightness',
        cue: cue.id,
        original: cue.luma,
        reforge: candidate.luma,
      })
  }
  const sourceChanges = recordings.flatMap(({ sourceChanges }) => sourceChanges)
  return {
    kind: 'archived-recording-recomparison',
    fragment: '013',
    status: findings.length || sourceChanges.length ? 'needs-review' : 'passed',
    recordings,
    comparison: { findings },
    sourceChanges,
  }
}
