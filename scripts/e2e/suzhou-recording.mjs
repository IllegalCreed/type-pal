import assert from 'node:assert/strict'
import { basename, dirname } from 'node:path'
import { isDeepStrictEqual as equal } from 'node:util'
import { assertActorRecording } from './actor-recording-contract.mjs'
import { auditAutomaticSteps } from './automatic-step-projection.mjs'
import { assertBoatGameSaveCapture } from './boat-game-save-domain.mjs'
import { repoRoot } from './browser-journey.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { assertDependencyClosure, recordingDependencies } from './evidence-dependencies.mjs'
import { readLongEvidenceArtifact } from './long-evidence.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { inspectOrdinaryPlayerStride, inspectStoryWalkCycle } from './ordinary-player-stride.mjs'
import { partyPoseTimers, verifyPartyPoseTimer } from './party-pose-timing.mjs'
import { assertNoUnplannedYield } from './route-yield.mjs'
import { inspectStoryActorDraws } from './story-actor-draws.mjs'
import { displayRows, inspectDraws, standing } from './story-world-frames.mjs'
import { continuousSuzhouContext, verifyRouteReleases } from './suzhou-continuous-context.mjs'
import { verifySuzhouHandoff } from './suzhou-encounter-handoff.mjs'
import {
  historicalProducer,
  verifyCheckpointCommits,
  verifyRecordingHashes,
  withCheckpointAncestors,
} from './suzhou-releases.mjs'

const pin = ({ path, sha256, byteLength }) => ({ path, sha256, byteLength })

export async function readSuzhouRecording(path, engine, source, findings, options) {
  if (typeof path !== 'string')
    return readContinuousSuzhouRecording(path, engine, source, findings, options)
  const {
    fragment,
    entry,
    traceConfig = 'scripts/e2e/suzhou-encounter.config.mts',
    start,
    end,
    startEvent,
    endEvent,
    maps,
    readStart,
    verifyStart,
  } = options
  const file = await readEvidenceArtifact(dirname(path), { path: basename(path) })
  const r = file.value
  assert.notEqual(r.mode, 'continuous', 'standalone receipt required')
  const { markers, storyBounds, dependencies, contextTraces, profile, checks } = r
  assert.deepEqual(
    [r.fragment, r.engine, r.case, r.status, r.route.status, r.kind],
    [fragment, engine, 'story', 'passed', 'passed', profile],
  )
  assert(['verify', 'capture'].includes(profile))
  assert.deepEqual(r.errors, [])
  assert.deepEqual(
    [checks.terminalSave, checks.terminalRestore, r.persistence.freshContext, contextTraces.length],
    ['passed', 'passed', true, 2],
  )
  assert.deepEqual(r.checkpointWorld, { ...end, controlReturned: true })
  for (const action of r.actions.filter((a) => a.phase === 'terminal-save'))
    assert.equal(action.scene, end.scene, 'terminal save scene')
  if (profile === 'capture') {
    for (const [mark, point, event] of [
      [r.media.semanticStart, start, startEvent],
      [r.media.semanticEnd, end, endEvent],
    ])
      assert.deepEqual([mark.event, mark.scene, mark.grid], [event, point.scene, point.position])
  }
  assert.deepEqual(storyBounds, { startAtMs: markers.start.atMs, endAtMs: markers.end.atMs })
  assert.deepEqual(
    [dependencies.definition.entry, dependencies.definition.packageName],
    [`scripts/e2e/${entry}.mjs`, engine],
  )
  assert.match(r.revision, /^[0-9a-f]{40}$/u)
  assert.equal(dependencies.definition.traceConfig, traceConfig)
  for (const name of [
    ...Object.keys(maps).map((key) => `projects/pal/content/scenes/${key}.json`),
    ...Object.values(maps).map((key) => `projects/pal/content/maps/${key}.json`),
    ...Object.keys(maps).map((key) => `data/extracted/data/scene/${Number(key.slice(1))}.json`),
    'projects/pal/content/enemies.json',
    'data/extracted/events/all.json',
    'projects/pal/content/locale.json',
    'projects/pal/content/enemy-teams.json',
    'projects/pal/content/battle-fields.json',
  ]) {
    assert(
      dependencies.definition.declared.includes(name) && r.hashes[name],
      `missing recorded source ${name}`,
    )
  }
  assert.deepEqual(r.hashes, dependencies.hashes)
  // Only a byte-bound ancestor may retain its historical producer. Its
  // raw trace, evidence bindings and scene oracles are still checked below.
  const retained = await historicalProducer(file)
  if (!retained) {
    const current = await recordingDependencies(repoRoot, dependencies.definition)
    assertDependencyClosure(dependencies, current)
    verifyRecordingHashes(file, current.hashes)
  }
  const { original, predecessor } = await readStart(engine, r.predecessor.report)
  assert.deepEqual(predecessor, r.predecessor)
  const bound = async (ref, loader = readEvidenceArtifact) => {
    const result = await loader(dirname(path), ref)
    assert.equal(result.binding.status, 'verified')
    return result
  }
  const artifacts = await Promise.all([
    bound(r.presentation),
    bound(r.battleTrace),
    bound(contextTraces[0], readLongEvidenceArtifact),
    bound(r.checkpoint),
    bound(contextTraces[1], readLongEvidenceArtifact),
    bound(r.freshPresentation),
  ])
  const [presentation, recording, story, save, fresh, restored] = artifacts.map((a) => a.value)
  assert.deepEqual([presentation.engine, restored.engine], [engine, engine])
  // The same tap supplies street audio even on routes without a fight.
  assert.deepEqual(
    [recording.engine, recording.overflow, recording.errors],
    [engine, false, []],
    'invalid Suzhou event recording',
  )
  for (const trace of [story, fresh]) {
    assertActorRecording(trace, engine)
    assertNoUnplannedYield(trace, engine)
  }
  assert.deepEqual(verifyStart(engine, story, original), checks.predecessorRestore)
  assert.deepEqual(
    { ...verifyTempleRestore(engine, fresh, save), freshContext: true },
    r.persistence,
  )
  const program =
    engine === 'reforge' && !retained
      ? await verifyCheckpointCommits(story.restoreCommits[0], fresh.restoreCommits[0], file.sha256)
      : undefined
  if (engine === 'game') {
    const capture = story.saveCaptures.at(-1),
      completed = story.saveCompletions.at(-1)
    assert(capture.order < completed.order)
    assert.equal(completed.captureSeq, capture.seq)
    assertBoatGameSaveCapture(save, capture.payload)
  }
  return audit(
    {
      r,
      file,
      story,
      fresh,
      recording,
      presentation,
      restored,
      save,
      original: expectedLiveEntry(original, program),
      path,
      predecessor,
      artifacts,
      program,
    },
    source,
    findings,
    options,
  )
}
export async function readContinuousSuzhouRecording(input, engine, source, findings, options) {
  const context = await continuousSuzhouContext(input, engine, options)
  const result = await audit(context, source, findings, options)
  result.priorSide = input.prior?.side
  result.dockHashes = context.dockHashes
  result.side.releases = verifyRouteReleases(context.r, context.story)
  Object.assign(
    result.side,
    verifySuzhouHandoff(
      result.inspected,
      context.r,
      context.story,
      input.prior?.side.handoff,
      source,
    ),
  )
  if (engine === 'reforge') {
    result.side.automaticSteps = auditAutomaticSteps(context.story).summary
    const plans = partyPoseTimers(context.story.causes)
    for (const start of plans.keys()) verifyPartyPoseTimer(start, plans)
    result.side.partyPoseHolds = plans.size
  }
  return result
}

// State oracles compare the exit with the expected live entry. The raw
// predecessor is checked above before this point. Only an independently
// verified program transition can rebind automatic cursor digests. Derive
// both mirrors from the original bytes, never from the observed exit.
export function expectedLiveEntry(bytes, proof) {
  if (!proof) return bytes
  const entry = JSON.parse(bytes)
  let holders = 0
  for (const [scene, actors] of Object.entries(entry.world.script.behaviors.entities)) {
    for (const [id, actor] of Object.entries(actors)) {
      const resume = actor.auto?.cursor?.resume
      if (!resume) continue
      const mirror = entry.sceneRuntime[scene].automatic[id].cursor.resume
      assert.equal(resume.digest, proof.origin)
      assert.deepEqual(mirror, resume)
      resume.digest = proof.current
      mirror.digest = proof.current
      holders++
    }
  }
  assert(holders > 0 && proof.origin !== proof.current)
  assert.equal(holders, proof.continuations)
  return Buffer.from(JSON.stringify(entry))
}

async function audit(
  {
    r,
    file,
    story,
    fresh,
    recording,
    presentation,
    restored,
    save,
    original,
    path,
    predecessor,
    artifacts,
    program,
  },
  source,
  findings,
  {
    start,
    end,
    startEvent,
    endEvent,
    maps,
    verifyWalk,
    cameraOk,
    freshStep,
    freshFacing,
    verifyFreshDialogue,
  },
) {
  const { engine, profile, markers, storyBounds } = r
  const steps = verifyWalk(r, story, fresh)
  for (const inspect of [inspectStoryWalkCycle, inspectOrdinaryPlayerStride]) {
    const result = inspect(r, story, presentation, steps.stride)
    for (const finding of result.findings) findings.push({ engine, ...finding })
  }
  const issue = (rule, row, detail = {}) =>
    findings.push({ engine, issue: rule, frame: row?.id, ...detail })
  const full = displayRows(presentation, fresh ? storyBounds : undefined)
  const rows = fresh ? full : full.slice(markers.start.frameId, markers.end.frameId + 1),
    inspected = !fresh && r.fragment === '025' ? full.slice(markers.start.frameId) : full,
    reloaded = fresh ? displayRows(restored) : []
  for (const [frames, trace] of [[inspected, story], ...(fresh ? [[reloaded, fresh]] : [])]) {
    inspectStoryActorDraws(frames, trace, engine, issue)
    await inspectDraws(
      frames,
      trace,
      source.atlas,
      issue,
      maps,
      trace === story ? cameraOk : undefined,
    )
  }
  standing(rows, markers.start, start, issue, startEvent)
  standing(rows, markers.end, end, issue, endEvent)
  if (fresh) {
    standing(reloaded, markers.freshStart, end, issue, 'restore')
    if (freshStep.completion.mode === 'dialogue') {
      assert(verifyFreshDialogue, 'readback crossed a trigger without a dialogue oracle')
      verifyFreshDialogue(reloaded, fresh, markers.freshStep, source, engine)
    } else {
      standing(
        reloaded,
        markers.freshStep,
        { ...freshStep.completion, facing: freshFacing },
        issue,
        'step',
      )
    }
  }
  return {
    r,
    story,
    fresh,
    recording,
    save,
    original,
    rows,
    inspected,
    reloaded,
    issue,
    steps,
    side: {
      engine,
      profile,
      revision: r.revision,
      report: path,
      predecessor,
      originals: [file, ...artifacts].map(pin),
      ...(program && { checkpointSource: program }),
      frames: rows.length,
    },
  }
}

export async function compareSuzhouPair(fragment, gamePath, reforgePath, source, inspectRecording) {
  const findings = []
  const game = await inspectRecording(gamePath, 'game', source, findings)
  const reforge = await withCheckpointAncestors(() =>
    inspectRecording(reforgePath, 'reforge', source, findings),
  )
  assert.equal(game.side.profile, reforge.side.profile)
  assert.equal(game.side.revision, reforge.side.revision)
  const keys = new Set([...Object.keys(game.shared), ...Object.keys(reforge.shared)])
  for (const key of keys) {
    if (!Object.hasOwn(game.shared, key) || !Object.hasOwn(reforge.shared, key)) {
      findings.push({
        issue: `missing-${key}`,
        engine: Object.hasOwn(game.shared, key) ? 'reforge' : 'game',
      })
      continue
    }
    const left = game.shared[key]
    const right = reforge.shared[key]
    if (equal(left, right)) continue
    if (!Array.isArray(left) || !Array.isArray(right)) {
      findings.push({ issue: `different-${key}`, game: left, reforge: right })
      continue
    }
    let index = 0
    while (index < Math.min(left.length, right.length) && equal(left[index], right[index])) index++
    findings.push({ issue: `different-${key}`, index, game: left[index], reforge: right[index] })
  }
  return {
    fragment,
    case: 'story',
    kind: game.side.profile,
    status: findings.length ? 'needs-review' : 'passed',
    recordings: [game.side, reforge.side],
    findings,
    sourceChanges: [],
    comparison: { findings },
  }
}
