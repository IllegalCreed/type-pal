import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual as equal } from 'node:util'
import { assertActorRecording } from './actor-recording-contract.mjs'
import { assertBoatReport } from './boat-contract.mjs'
import { compareBoatStory } from './boat-observations.mjs'
import {
  continuousCausalOwnerTrace,
  continuousRuntimeHistory,
  extendContinuousCausalWindow,
} from './continuous-causal-window.mjs'
import { assertContinuousWorldCheckpoint } from './continuous-checkpoint.mjs'
import {
  assertContinuousEvidenceUnchanged,
  assertContinuousStoryBoundary,
  continuousEvidencePin as bind,
  continuousStageInputs,
  openContinuousStoryEvidence,
  readContinuousStoryStage,
} from './continuous-story-evidence.mjs'
import { assertErrandEndWorld } from './errand-contract.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { localDependencyGraph, recordingDependencies } from './evidence-dependencies.mjs'
import { assertInnStoryHandoff, innEndPresented } from './inn-contract.mjs'
import {
  compareIslandEntranceLive,
  islandEntranceSemanticPaths,
} from './island-entrance-comparison.mjs'
import { assertKitchenStoryEnd, kitchenEndPresented } from './kitchen-contract.mjs'
import { assertMealEndWorld } from './meal-contract.mjs'
import { scopeNpcStoryTrace } from './npc-story-scope.mjs'
import { compareNpcStateTraces } from './npc-transition-contract.mjs'
import { auditStoryCapabilities, storyComparisonFindings } from './obligation-registry.mjs'
import { assertOpeningHandoff } from './opening-handoff.mjs'
import { assertOpeningEvidence } from './opening-policy.mjs'
import { checkStoryWindow, readStoryContract } from './recorded-story-contract.mjs'
import { reviewStoryContractSources } from './recording-applicability.mjs'
import { assertReforgeOpening, reforgeRoomReady } from './reforge-opening-policy.mjs'
import { checkSpriteResources } from './sprite-resource-contract.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const engines = ['game', 'reforge']
const fragments = ['001', '002', '003', '004', '005', '006', '007']
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')

function openingTrace(raw) {
  for (const name of [
    'actors',
    'lifecycle',
    'renders',
    'controls',
    'worldRenders',
    'causes',
    'pages',
  ])
    assert(Array.isArray(raw[name]), `opening matrix lacks ${name}`)
  return {
    events: [...raw.actors, ...raw.lifecycle, ...raw.renders, ...raw.controls].sort(
      (a, b) => a.order - b.order,
    ),
    pages: raw.pages,
    worldRenders: raw.worldRenders,
    causes: raw.causes,
    resources: raw.resources,
    errors: raw.errors,
    overflow: raw.overflow,
  }
}

async function readStage(input, fragment, engine, prior) {
  const stage = await readContinuousStoryStage(input, fragment, engine, prior)
  const { report, raw } = stage
  assertActorRecording(raw, engine)
  for (const name of ['worldRenders', 'causes', 'pages'])
    assert(Array.isArray(raw[name]), `missing native ${name}`)
  const trace =
    fragment === '007'
      ? raw
      : scopeNpcStoryTrace(fragment === '001' ? openingTrace(raw) : raw, report.storyScope)
  return { ...stage, trace }
}

async function special(stage, contract, prior, precedingRuntime) {
  const { report, raw } = stage
  const { engine, fragment } = report
  let nativeEnd = report.endWorld
  if (fragment === '006') {
    nativeEnd = report.storyEndWorld
    assertBoatReport(report, nativeEnd)
  }
  const proof = await checkStoryWindow(
    stage.artifacts.report.path,
    report,
    precedingRuntime && fragment === '006' && engine === 'reforge'
      ? { ...raw, precedingRuntime }
      : raw,
    contract,
    nativeEnd,
  )
  switch (fragment) {
    case '001': {
      assertContinuousWorldCheckpoint({ fragment, engine, payload: report.world })
      const start = report.actions.filter(({ reason }) => reason === '新的故事')
      assert.equal(start.length, 1, 'missing unique story start input')
      if (engine === 'game') {
        assertOpeningEvidence({
          videos: report.videos,
          lines: report.dialogueHistory,
          final: report.state,
        })
      } else {
        const [project, assets] = await Promise.all(
          ['manifest.json', 'assets/index.json'].map(async (path) =>
            JSON.parse(await readFile(resolve(root, 'projects/pal', path))),
          ),
        )
        const entry = project.entryPoints.find(({ id }) => id === 'new-game')
        const introPath = `/projects/pal/${assets.assets[entry.introVideo].path}`
        assertReforgeOpening(report, introPath)
        assertOpeningHandoff(report.handoff, introPath)
        assert(reforgeRoomReady(report.state.runtime), '001 did not return control in actual room')
      }
      break
    }
    case '002':
      assert(innEndPresented(raw), '002 control return lacks an actual draw')
      assertInnStoryHandoff(report.world, engine)
      break
    case '003':
      assert(prior, '003 lacks actual preceding 002 handoff')
      assert(kitchenEndPresented(raw), '003 control return lacks an actual draw')
      assertKitchenStoryEnd(report.world, engine, prior.report.world, contract)
      break
    case '004':
      assertMealEndWorld(report.storyEndWorld, engine)
      assert.equal(digest(JSON.stringify(report.storyEndWorld)), report.storyEndWorldHash)
      break
    case '005':
      assertErrandEndWorld(report.storyEndWorld, engine)
      assert.equal(digest(JSON.stringify(report.storyEndWorld)), report.storyEndWorldHash)
      break
  }
  return proof
}

async function inspectFragment(fragment, inputs, boundary, history, sourceReview) {
  const { prior, causalWindows, priorComparison } = history
  const detail = { fragment, status: 'needs-review', findings: [] }
  const check = async (field, fn, engine) => {
    try {
      return await fn()
    } catch (error) {
      detail.findings.push({
        type: 'evidence-gap-or-native-rejection',
        field,
        ...(engine && { engine }),
        reason: error.message,
      })
    }
  }
  const pair = await Promise.all(
    inputs.map((input, index) =>
      check(
        'live-report-and-raw-artifact',
        () => readStage(input, fragment, engines[index], prior?.[index]),
        engines[index],
      ),
    ),
  )
  detail.artifacts = Object.fromEntries(
    pair.flatMap((stage, i) => (stage ? [[engines[i], stage.artifacts]] : [])),
  )
  if (pair.some((stage) => !stage)) return { detail, pair: null, causalWindows: [] }
  detail.boundary = await check('same-logical-endpoint', () =>
    assertContinuousStoryBoundary(fragment, pair, boundary),
  )
  const nextWindows = await Promise.all(
    pair.map(async ({ report, raw, artifacts }, index) => {
      if (fragment === '001' && !report.causalRange) return undefined
      return check(
        'native-causal-continuation',
        async () => {
          let bridge
          if (fragment !== '001') {
            assert(
              report.causalBridge,
              `continuous ${fragment} lacks a captured native causal bridge`,
            )
            const artifact = await readEvidenceArtifact(
              dirname(artifacts.report.path),
              report.causalBridge,
            )
            assert.equal(artifact.binding.status, 'verified', 'causal bridge must be byte-bound')
            artifacts.causalBridge = bind(artifact)
            bridge = artifact.value
          }
          return extendContinuousCausalWindow(causalWindows[index], report, raw, bridge)
        },
        engines[index],
      )
    }),
  )
  const proveImmutableInputs = async () => {
    for (const stage of pair)
      for (const input of Object.values(stage.artifacts).flat())
        await check('immutable-evidence', async () =>
          assert.equal(digest(await readFile(input.path)), input.sha256),
        )
  }
  if (fragment === '007') {
    const proof = await check('island-route-battle-chase', async () => {
      const semanticSources = Object.fromEntries(
        await Promise.all(
          islandEntranceSemanticPaths.map(async (path) => [
            path,
            digest(await readFile(resolve(root, path))),
          ]),
        ),
      )
      return compareIslandEntranceLive(
        root,
        pair.map((stage, i) => ({
          report: stage.report,
          trace: stage.trace,
          sources: inputs[i].hashes,
        })),
        semanticSources,
      )
    })
    if (proof) detail.findings.push(...storyComparisonFindings(proof, fragment))
    await proveImmutableInputs()
    if (!detail.findings.length) detail.status = 'passed'
    return { detail, pair, causalWindows: nextWindows }
  }
  const continuousHistory =
    fragment >= '003' &&
    nextWindows.every(Boolean) &&
    (await check('same-page-actor-predecessor', () =>
      Object.fromEntries(
        nextWindows.map((window, index) => [
          engines[index],
          continuousRuntimeHistory(window, pair[index].raw, prior[index]),
        ]),
      ),
    ))
  const contract = await check('current-semantic-sources', () => readStoryContract(fragment, root))
  let storyProofs
  if (contract) {
    await check('recorded-semantic-sources', async () => {
      const [recorded, peer] = pair.map(
        ({ report }) => (report.matrixVerdict ?? report.core).sourceHashes,
      )
      assert(recorded && Object.keys(recorded).length, 'recorded story source hashes are missing')
      assert.deepEqual(recorded, peer, 'two story executions used different contract inputs')
      if (equal(recorded, contract.hashes)) return
      detail.sourceChanges = reviewStoryContractSources(
        recorded,
        contract.hashes,
        await sourceReview(inputs),
      )
      const producerChanges = detail.sourceChanges.filter(({ impact }) => impact !== 'verifier')
      if (producerChanges.length)
        detail.findings.push({
          type: 'source-applicability',
          field: 'recorded-semantic-sources',
          changes: producerChanges,
        })
    })
    storyProofs = await Promise.all(
      pair.map((stage, i) =>
        check(
          'specialized-native-fragment',
          () => special(stage, contract, prior?.[i], continuousHistory?.[engines[i]]),
          engines[i],
        ),
      ),
    )
    for (const [index, proof] of storyProofs.entries())
      if (proof?.artifacts.length) pair[index].artifacts.specialized = proof.artifacts
  }
  const resources = await Promise.all(
    pair.map(({ trace }, i) =>
      check(
        'actual-sprite-resources',
        () => checkSpriteResources(trace, engines[i], root),
        engines[i],
      ),
    ),
  )
  for (const [i, proof] of resources.entries())
    if (!proof || proof.status !== 'proved')
      detail.findings.push({
        type: 'resource-conformance',
        field: 'actual-sprite-bytes',
        engine: engines[i],
        proof,
      })
  const gameTrace =
    fragment === '006' && continuousHistory
      ? { ...pair[0].trace, precedingRuntime: continuousHistory.game }
      : pair[0].trace
  const reforgeTrace = continuousHistory
    ? { ...pair[1].trace, precedingRuntime: continuousHistory.reforge }
    : pair[1].trace
  const comparison = await check('shared-npc-story-comparison', () =>
    compareNpcStateTraces(gameTrace, reforgeTrace, fragment, {
      rawGame: pair[0].raw,
      rawReforge: pair[1].raw,
      continuousHistory,
      ...(fragment === '004' &&
        continuousHistory && {
          capturedAncestors: {
            continuousHistory,
            comparison: priorComparison,
          },
        }),
      frameCounts: resources[1]?.status === 'proved' ? resources[1].frameCounts : {},
      ...(nextWindows.every(Boolean) && {
        causalOwnerTraces: Object.fromEntries(
          nextWindows.map((window, index) => [engines[index], continuousCausalOwnerTrace(window)]),
        ),
      }),
    }),
  )
  if (comparison) {
    detail.npc = {
      findings: comparison.findings.length,
      timing: comparison.storyTiming?.status,
      gates: Object.keys(comparison),
    }
    detail.findings.push(...comparison.findings)
    if (fragment === '006' && storyProofs?.every((proof) => proof?.status === 'proved')) {
      const { findings } = compareBoatStory(
        ...storyProofs.map((proof) => proof.observations),
        comparison.storyTiming,
      )
      detail.findings.push(...findings)
    }
  }
  const { capabilityAudit, findings } = auditStoryCapabilities(fragment, pair)
  detail.capabilityAudit = capabilityAudit
  detail.findings.push(...findings)
  if (fragment === '004' && !comparison?.storyTiming?.capturedAmbient)
    detail.findings.push({
      type: 'evidence-gap',
      field: 'same-page-003-to-004-native-e62-continuation',
    })
  await proveImmutableInputs()
  if (!detail.findings.length) detail.status = 'passed'
  return { detail, pair, causalWindows: nextWindows, comparison }
}

export function createEarlyContinuousComparison() {
  let history = { causalWindows: [] }
  let sourceRoles
  const sourceReview = (inputs) => {
    sourceRoles ??= (async () => {
      const recorded = inputs.map(({ hashes, dependencies }) => {
        assert.equal(dependencies?.version, 1, 'recording source needs a dependency manifest')
        assert.deepEqual(hashes, dependencies.hashes, 'recorded dependency bytes differ')
        return dependencies
      })
      const [verifier, ...current] = await Promise.all([
        localDependencyGraph(root, ['scripts/e2e/continuous-early-parity.mjs']),
        ...recorded.map(({ definition }) => recordingDependencies(root, definition)),
      ])
      return { producerManifests: [...recorded, ...current], verifierFiles: verifier.files }
    })()
    return sourceRoles
  }
  return async (fragment, inputs, boundary) => {
    const next = await inspectFragment(fragment, inputs, boundary, history, sourceReview)
    history = {
      causalWindows: next.causalWindows,
      prior: next.pair,
      priorComparison: next.comparison,
    }
    return next
  }
}

/** Recompare the completed native prefix without replaying any input. */
export async function compareEarlyContinuousStory(controllerPath) {
  const { controller, batch, runs, revision } = await openContinuousStoryEvidence(controllerPath)
  const inspect = createEarlyContinuousComparison()
  const results = []
  for (const fragment of fragments) {
    if (fragment > batch.terminal) break
    const { detail } = await inspect(
      fragment,
      continuousStageInputs(runs, batch, fragment),
      batch.boundaries?.find((item) => item.fragment === fragment),
    )
    results.push(detail)
  }
  await assertContinuousEvidenceUnchanged([
    controller,
    ...runs.flatMap(({ browser, run }) => [browser, run]),
  ])
  return {
    kind: 'continuous-early-story-parity',
    status:
      batch.status === 'passed' && results.every(({ status }) => status === 'passed')
        ? 'passed'
        : 'needs-review',
    controller: bind(controller),
    revision,
    runtime: Object.fromEntries(
      runs.map(({ browser, run }, i) => [engines[i], { browser: bind(browser), run: bind(run) }]),
    ),
    fragments: results,
  }
}
