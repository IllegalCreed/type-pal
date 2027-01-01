import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { checkAuthoredOwnership, checkAutomaticLifecycle } from './automatic-lifecycle-contract.mjs'
import { bindMoveWaitProducer } from './automatic-move-wait.mjs'
import { checkFollowCamera } from './camera-trace-model.mjs'
import {
  checkDialogueCorrespondence,
  checkGameDialogueCausality,
  checkOccurrenceLineage,
} from './causal-recording-contract.mjs'
import { checkCommandCoverage } from './command-obligations.mjs'
import { canonicalPosition } from './coordinate-evidence.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { compareInnTimingIntent } from './inn-timing-intent.mjs'
import { compareKitchenTimingIntent } from './kitchen-timing-intent.mjs'
import { readLongEvidenceArtifact } from './long-evidence.mjs'
import { checkLoopControl } from './loop-control-contract.mjs'
import { compareNpcActor } from './npc-actor-comparison.mjs'
import { actorTransitions, movementTransitions, observeNpcState } from './npc-observation.mjs'
import { renderedPoseEvidence } from './npc-rendered-poses.mjs'
import { scopeNpcStoryTrace } from './npc-story-scope.mjs'
import { compareOpeningHoldIntent } from './opening-hold-intent.mjs'
import { checkPersistentEffects } from './persistent-effect-model.mjs'
import { checkPresentationEffects } from './presentation-contract.mjs'
import { checkScriptInvocations } from './script-invocation-contract.mjs'
import { checkStoryExecutions } from './story-execution-contract.mjs'
import { storyExecutionSpecifications } from './story-execution-specs.mjs'
import {
  compareStoryPresentationIntent,
  storyParticipants,
  storyProofPrefix,
} from './story-presentation-intent.mjs'

export { canonicalPosition } from './coordinate-evidence.mjs'
export { invisibleInitialFacingProjection } from './npc-initial-facing.mjs'
export {
  actorTransitions,
  movementTransitions,
  observeNpcState,
  tracePartyContactEvents,
} from './npc-observation.mjs'
export {
  movementFrameEvidence,
  movementFrameParity,
  renderedPoseEvidence,
} from './npc-rendered-poses.mjs'

export async function readNpcTrace(reportPath) {
  const reportBytes = await readFile(reportPath),
    reportSha256 = createHash('sha256').update(reportBytes).digest('hex'),
    report = JSON.parse(reportBytes),
    dir = dirname(reportPath)
  const scope = (trace) =>
    report.storyScope
      ? scopeNpcStoryTrace(trace, report.storyScope)
      : { ...trace, storyScopeMissing: true }
  if (report.fragment === '001') {
    const matrix = report.matrix
    assert(
      matrix?.renders && matrix.controls && matrix.lifecycle,
      '001 lacks rendered/lifecycle NPC observations; record again',
    )
    return {
      report,
      trace: scope({
        events: [...matrix.actors, ...matrix.lifecycle, ...matrix.renders, ...matrix.controls].sort(
          (a, b) => a.order - b.order,
        ),
        pages: matrix.pages,
        worldRenders: matrix.worldRenders,
        causes: matrix.causes ?? [],
        resources: matrix.resources,
        errors: matrix.errors,
        overflow: matrix.overflow,
      }),
      tracePath: reportPath,
      rawTrace: matrix,
      artifactBinding: { status: 'verified', missing: [], source: 'embedded-report' },
      reportSha256,
      traceSha256: reportSha256,
    }
  }
  const traceName =
    report.contextTraces?.[0]?.path ??
    { '002': 'inn-trace.json', '003': 'kitchen-trace.json' }[report.fragment] ??
    null
  assert(traceName, `missing NPC trace registration in ${reportPath}`)
  const readArtifact = ['005', '006'].includes(report.fragment)
    ? readLongEvidenceArtifact
    : readEvidenceArtifact
  const artifact = await readArtifact(dir, report.contextTraces?.[0] ?? { path: traceName })
  if (
    report.engine === 'reforge' &&
    report.dependencies &&
    artifact.binding.status === 'verified'
  ) {
    assert.deepEqual(report.hashes, report.dependencies.hashes)
    bindMoveWaitProducer(report, artifact.value, report.core?.sourceHashes)
  }
  return {
    report,
    trace: scope(artifact.value),
    rawTrace: artifact.value,
    artifactBinding: artifact.binding,
    tracePath: artifact.path,
    reportSha256,
    traceSha256: artifact.sha256,
  }
}

function compareObservedState(
  { game, reforge, ids, fragment, gameTrace, reforgeTrace, sceneByActor },
  timing,
  acceptedDifferences,
) {
  const findings = []
  for (const id of ids) {
    compareNpcActor(
      {
        id,
        scene: sceneByActor[id],
        fragment,
        left: game.actors[id],
        right: reforge.actors[id],
        gameTrace,
        reforgeTrace,
      },
      timing,
      { findings, acceptedDifferences },
    )
  }
  if (!game.control.length || !reforge.control.length)
    findings.push({
      type: 'evidence-gap',
      field: 'control',
      game: game.control.length > 0,
      reforge: reforge.control.length > 0,
    })
  else if (game.control.at(-1) !== reforge.control.at(-1))
    findings.push({ type: 'control', game: game.control, reforge: reforge.control })
  if (!game.dialogue.length || !reforge.dialogue.length)
    findings.push({
      type: 'evidence-gap',
      field: 'dialogue',
      game: game.dialogue.length > 0,
      reforge: reforge.dialogue.length > 0,
    })
  else if (JSON.stringify(game.dialogue) !== JSON.stringify(reforge.dialogue))
    findings.push({ type: 'dialogue', game: game.dialogue, reforge: reforge.dialogue })
  if (
    fragment === '002' &&
    JSON.stringify(game.partyContacts.map((event) => [event.npc, event.delta])) !==
      JSON.stringify(reforge.partyContacts.map((event) => [event.npc, event.delta]))
  )
    findings.push({
      type: 'party-contact-response',
      game: game.partyContacts,
      reforge: reforge.partyContacts,
    })
  return findings
}

// Keep this order when appending the party and discovered story participants.
// A report's actor order also determines the order of its findings.
const requiredScenes = {
  '001': { e3: 's001', e8: 's001', e10: 's001', e11: 's001' },
  '002': {
    e54: 's003',
    e55: 's003',
    e56: 's003',
    e59: 's003',
    e60: 's003',
    e61: 's003',
    e73: 's003',
    e74: 's003',
  },
  '003': {
    e19: 's001',
    e20: 's001',
    e56: 's003',
    e59: 's003',
    e60: 's003',
    e61: 's003',
    e62: 's003',
  },
  '004': { e19: 's001', e26: 's001', e62: 's003' },
  '005': {
    e19: 's001',
    e62: 's003',
    e83: 's004',
    e84: 's004',
    e123: 's005',
    e124: 's005',
    e127: 's005',
  },
  '006': {
    e35: 's002',
    e36: 's002',
    e59: 's003',
    e60: 's003',
    e61: 's003',
    e116: 's005',
    e117: 's005',
    e123: 's005',
    e203: 's014',
  },
}

function actorsByScene(sceneByActor) {
  return Object.entries(sceneByActor).map(([entity, scene]) => ({ entity, scene }))
}

export function compareNpcStateTraces(gameTrace, reforgeTrace, fragment, options = {}) {
  const { causalOwnerTraces } = options
  const gameCausality = causalOwnerTraces?.game ?? gameTrace
  const reforgeCausality = causalOwnerTraces?.reforge ?? reforgeTrace
  assert(Object.hasOwn(requiredScenes, fragment), `no NPC state contract for ${fragment}`)
  const sceneByActor = { ...requiredScenes[fragment] }
  const ids = [...Object.keys(sceneByActor), 'party']
  const commonPresentation = ['004', '005', '006'].includes(fragment)
  const fullGame =
      commonPresentation && gameTrace.renderScope
        ? storyProofPrefix(gameTrace, options.rawGame)
        : null,
    fullReforge =
      commonPresentation && reforgeTrace.renderScope
        ? storyProofPrefix(reforgeTrace, options.rawReforge)
        : null
  const participants = fullReforge
    ? fragment === '006'
      ? actorsByScene(sceneByActor)
      : storyParticipants(fullReforge, actorsByScene(sceneByActor))
    : []
  for (const actor of participants)
    if (!ids.includes(actor.entity)) {
      ids.push(actor.entity)
      sceneByActor[actor.entity] = actor.scene
    }
  const game = observeNpcState(gameTrace, ids, sceneByActor),
    reforge = observeNpcState(reforgeTrace, ids, sceneByActor),
    acceptedDifferences = [],
    kitchenTiming =
      fragment === '003'
        ? compareKitchenTimingIntent(
            gameTrace,
            reforgeTrace,
            renderedPoseEvidence,
            movementTransitions,
            actorTransitions,
            canonicalPosition,
            options.continuousHistory,
          )
        : undefined,
    innTiming =
      fragment === '002'
        ? compareInnTimingIntent(
            gameTrace,
            reforgeTrace,
            renderedPoseEvidence,
            movementTransitions,
            actorTransitions,
            canonicalPosition,
            Boolean(causalOwnerTraces),
          )
        : undefined,
    holdIntent =
      fragment === '001'
        ? compareOpeningHoldIntent(gameTrace, reforgeTrace, {
            renders: renderedPoseEvidence,
            moves: movementTransitions,
            position: canonicalPosition,
          })
        : undefined,
    storyTiming = commonPresentation
      ? fullGame && fullReforge
        ? compareStoryPresentationIntent(fullGame, fullReforge, participants, {
            renders: renderedPoseEvidence,
            moves: movementTransitions,
            states: actorTransitions,
            position: canonicalPosition,
            frameCounts: options.frameCounts ?? {},
            terminalSpecifications: storyExecutionSpecifications(fragment),
            capturedAncestors: options.capturedAncestors,
            ...(fragment === '006' && {
              staticSourceExits: [
                { scene: 's003', entity: 'e44', destination: 's004', label: '006 inn exit' },
              ],
            }),
          })
        : { status: 'needs-review', errors: ['missing explicit story scope'] }
      : undefined,
    findings = compareObservedState(
      { game, reforge, ids, fragment, gameTrace, reforgeTrace, sceneByActor },
      { holdIntent, innTiming, kitchenTiming, storyTiming },
      acceptedDifferences,
    )
  if (innTiming && innTiming.status !== 'passed')
    findings.push({
      type: 'evidence-gap',
      field: 'inn-authored-timing',
      errors: innTiming.errors,
    })
  if (holdIntent && holdIntent.status !== 'passed')
    findings.push({
      type: 'evidence-gap',
      field: 'opening-authored-execution',
      errors: holdIntent.errors,
    })
  if (kitchenTiming && kitchenTiming.status !== 'passed')
    findings.push({
      type: 'evidence-gap',
      field: 'kitchen-authored-timing',
      errors: kitchenTiming.errors,
    })
  if (storyTiming && storyTiming.status !== 'passed')
    findings.push({
      type: 'evidence-gap',
      field: 'story-authored-presentation',
      errors: storyTiming.errors,
    })
  for (const [engine, trace] of [
    ['game', gameTrace],
    ['reforge', reforgeTrace],
  ]) {
    if (!Array.isArray(trace.errors) || trace.errors.length || trace.overflow !== false)
      findings.push({
        type: 'evidence-gap',
        field: 'collector-integrity',
        engine,
        errors: trace.errors ?? null,
        overflow: trace.overflow ?? null,
      })
    if (trace.storyScopeMissing)
      findings.push({ type: 'evidence-gap', field: 'story-boundary', engine })
  }
  const authority = checkAuthoredOwnership(reforgeTrace)
  if (authority && authority.status !== 'proved')
    findings.push({ type: 'evidence-gap', field: 'npc-authority-admission', proof: authority })
  const camera = {
    game: checkFollowCamera(gameTrace, 'game'),
    reforge: checkFollowCamera(reforgeTrace, 'reforge'),
  }
  for (const [engine, proof] of Object.entries(camera))
    if (proof.status !== 'proved')
      findings.push({ type: 'evidence-gap', field: 'follow-camera', engine, proof })
  const gameDialogue = checkGameDialogueCausality(gameTrace, {
    pagePolicy: 'instance',
  })
  const effects = {
    commandCoverage: checkCommandCoverage(reforgeTrace),
    gameLineage: checkOccurrenceLineage(gameCausality),
    reforgeLineage: checkOccurrenceLineage(reforgeCausality),
    reforgeInvocations: checkScriptInvocations(reforgeCausality),
    loopControl: checkLoopControl(fullReforge ?? reforgeTrace),
    gameDialogue,
    dialogueCorrespondence: checkDialogueCorrespondence(gameDialogue, reforgeTrace),
    persistentOverrides: checkPersistentEffects(reforgeTrace, actorsByScene(sceneByActor)),
    presentation: checkPresentationEffects(reforgeTrace),
  }
  for (const [field, proof] of Object.entries(effects))
    if (proof.status !== 'proved')
      findings.push({
        type: proof.status === 'unknown' ? 'evidence-gap' : 'effect-conformance',
        field,
        proof,
      })
  const storyExecutions = checkStoryExecutions(reforgeTrace, fragment)
  const lifecycle = checkAutomaticLifecycle(reforgeCausality)
  if (lifecycle.status !== 'proved')
    findings.push({
      type: lifecycle.status === 'unknown' ? 'evidence-gap' : 'effect-conformance',
      field: 'automatic-lifecycle',
      proof: lifecycle,
    })
  if (storyExecutions.status !== 'proved')
    findings.push({
      type: storyExecutions.status === 'unknown' ? 'evidence-gap' : 'effect-conformance',
      field: 'required-story-executions',
      proof: storyExecutions,
    })
  return {
    fragment,
    actors: ids,
    game,
    reforge,
    acceptedDifferences,
    ...(innTiming ? { innTiming } : {}),
    ...(kitchenTiming ? { kitchenTiming } : {}),
    ...(storyTiming ? { storyTiming } : {}),
    holdIntent,
    ...(authority ? { authority } : {}),
    camera,
    effects,
    storyExecutions,
    lifecycle,
    findings,

    // Older report consumers read this same ordered list under both names.
    violations: findings,
  }
}
