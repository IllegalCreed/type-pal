import assert from 'node:assert/strict'
import { bindMoveWaitProducer } from './automatic-move-wait.mjs'
import { auditAutomaticSteps } from './automatic-step-projection.mjs'
import { repoRoot } from './browser-journey.mjs'
import { createEarlyContinuousComparison } from './continuous-early-parity.mjs'
import {
  assertContinuousEvidenceUnchanged,
  assertContinuousStoryBoundary,
  continuousRecordingSources,
  continuousStageInputs,
  continuousStoryComparisonSide,
  openContinuousStoryEvidence,
  readContinuousStoryStage,
} from './continuous-story-evidence.mjs'
import { hashRepositoryFiles } from './evidence-dependencies.mjs'
import { compareFairyIslandMazeStory } from './fairy-island-maze-comparison.mjs'
import { compareFairyIslandPoolStory } from './fairy-island-pool-comparison.mjs'
import { compareContinuousInnAmbush } from './inn-ambush-compare.mjs'
import { compareContinuousInnDeparture } from './inn-departure-compare.mjs'
import { compareContinuousInnDoorReturn } from './inn-door-return-compare.mjs'
import { compareContinuousInnRecovery } from './inn-recovery-compare.mjs'
import { compareContinuousInnRescue } from './inn-rescue-compare.mjs'
import { compareContinuousIslandReturn } from './island-return-compare.mjs'
import { compareContinuousJiuJianxianTeaching } from './jiu-jianxian-compare.mjs'
import { compareContinuousMountainTemple } from './mountain-temple-compare.mjs'
import { compareContinuousNightExit } from './night-exit-compare.mjs'
import { storyComparisonFindings } from './obligation-registry.mjs'
import { compareContinuousPalaceFarewell } from './palace-farewell-compare.mjs'
import { compareContinuousPalaceOvernight } from './palace-overnight-compare.mjs'
import { partyPoseTimers, verifyPartyPoseTimer } from './party-pose-timing.mjs'
import { compareContinuousReturnToInn } from './return-to-inn-compare.mjs'
import { compareContinuousSuzhouArrival } from './suzhou-arrival-compare.mjs'
import { compareContinuousTempleReturn } from './temple-return-compare.mjs'
import { compareWaterMoonPalaceStory } from './water-moon-palace-comparison.mjs'

const engines = ['game', 'reforge']
const fragments = Array.from({ length: 24 }, (_, index) => String(index + 1).padStart(3, '0'))
const comparators = new Map([
  ['008', (sides) => compareFairyIslandMazeStory(repoRoot, ...sides)],
  ['009', (sides) => compareFairyIslandPoolStory(repoRoot, ...sides)],
  ['010', (sides) => compareWaterMoonPalaceStory(...sides)],
  ['011', compareContinuousPalaceOvernight],
  ['012', compareContinuousReturnToInn],
  ['013', compareContinuousInnRecovery],
  ['014', compareContinuousNightExit],
  ['015', compareContinuousMountainTemple],
  ['016', compareContinuousJiuJianxianTeaching],
  ['017', compareContinuousTempleReturn],
  ['018', compareContinuousInnRescue],
  ['019', compareContinuousIslandReturn],
  ['020', compareContinuousPalaceFarewell],
  ['021', compareContinuousInnDoorReturn],
  ['022', compareContinuousInnAmbush],
  ['023', compareContinuousInnDeparture],
  ['024', compareContinuousSuzhouArrival],
])

const inheritedStages = { '015': 1, '017': 4, '018': 1, '019': 1, '021': 2, '024': 3 }

async function inspectFragment(fragment, inputs, expectedBoundary, history) {
  const detail = { fragment, status: 'needs-review', findings: [] }
  try {
    const compare = comparators.get(fragment)
    assert(compare, `missing continuous comparison for ${fragment}`)
    const prior = history.at(-1)
    const pair = await Promise.all(
      inputs.map((input, index) =>
        readContinuousStoryStage(input, fragment, engines[index], prior[index]),
      ),
    )
    detail.boundary = assertContinuousStoryBoundary(fragment, pair, expectedBoundary)
    const sides = await Promise.all(
      pair.map(async (stage, index) => {
        const side = await continuousStoryComparisonSide(stage, prior[index], inputs[index])
        if (engines[index] === 'reforge') bindMoveWaitProducer(inputs[index], stage.raw)
        const relevant = inheritedStages[fragment]
        const preceding = relevant ? history.slice(-relevant).map((earlier) => earlier[index]) : []
        return {
          ...side,
          precedingTraces: preceding.map(({ raw }) => raw),
          precedingWorldBridges: preceding.map(({ worldBridge }) => worldBridge),
          precedingReports: preceding.map(({ report }) => report),
          files: [
            ...side.files,
            ...preceding.flatMap(({ artifacts }) => Object.values(artifacts).flat()),
          ],
        }
      }),
    )
    detail.recordings = sides.map(({ files }) => files)
    const proof = await compare(sides)
    detail.findings.push(...storyComparisonFindings(proof, fragment))
    await assertContinuousEvidenceUnchanged(sides.flatMap(({ files }) => files))
    if (!detail.findings.length) detail.status = 'passed'
    return { detail, pair }
  } catch (error) {
    const source = error.stack?.split('\n').find((line) => line.includes('/scripts/e2e/'))
    detail.findings.push({
      type: 'evidence-gap-or-native-rejection',
      reason: error.message,
      ...(source && { source: source.trim() }),
    })
    return { detail }
  }
}

/** Consume each bound pair once, both during execution and when recomputing it from disk. */
export function createContinuousChapterComparison() {
  let early = createEarlyContinuousComparison()
  let next = 0
  let rejected = false
  const history = []
  return async (fragment, inputs, boundary) => {
    assert(!rejected, 'chapter comparison already rejected a fragment')
    assert.equal(fragment, fragments[next], 'chapter comparison is out of sequence')
    assert.equal(inputs.length, engines.length, 'chapter comparison needs both engines')
    const { detail, pair } = early
      ? await early(fragment, inputs, boundary)
      : await inspectFragment(fragment, inputs, boundary, history)
    if (pair?.[1]) {
      try {
        detail.automaticSteps = auditAutomaticSteps(pair[1].raw).summary
      } catch (error) {
        detail.findings.push({
          type: 'automatic-step-evidence',
          engine: 'reforge',
          reason: error.message,
        })
        detail.status = 'needs-review'
      }
      try {
        const plans = partyPoseTimers(pair[1].raw.causes)
        for (const start of plans.keys()) verifyPartyPoseTimer(start, plans)
        detail.partyPoseHolds = plans.size
      } catch (error) {
        detail.findings.push({
          type: 'party-pose-timing',
          engine: 'reforge',
          reason: error.message,
        })
        detail.status = 'needs-review'
      }
    }
    rejected = detail.status !== 'passed'
    if (!rejected) {
      next++
      history.push(pair)
      if (history.length > 4) history.shift()
      if (fragment === '007') early = undefined
    }
    return detail
  }
}

async function inspectRecordedStory({ controller, batch, runs, revision }) {
  const inspect = createContinuousChapterComparison()
  const result = {
    kind: 'continuous-story-recomparison',
    status: 'needs-review',
    revision,
    terminal: batch.terminal,
    fragments: [],
  }
  for (const fragment of fragments) {
    if (fragment > batch.terminal || batch.barriers[fragment]?.length !== engines.length) break
    const boundary = batch.boundaries?.find((point) => point.fragment === fragment)
    const detail = await inspect(fragment, continuousStageInputs(runs, batch, fragment), boundary)
    result.fragments.push(detail)
    if (detail.status !== 'passed') break
  }
  await assertContinuousEvidenceUnchanged([
    controller,
    ...runs.flatMap(({ browser, run }) => [browser, run]),
  ])
  if (
    result.fragments.at(-1)?.fragment === batch.terminal &&
    result.fragments.every(({ status }) => status === 'passed')
  )
    result.status = 'passed'
  return result
}

/** Recompute completed raw pairs even when the actual run stopped at a fragment gate. */
export async function recompareContinuousStory(controllerPath) {
  return inspectRecordedStory(await openContinuousStoryEvidence(controllerPath))
}

export async function compareContinuousChapterStory(controllerPath) {
  const opened = await openContinuousStoryEvidence(controllerPath)
  const { batch, runs } = opened
  assert.equal(batch.status, 'passed', 'the chapter execution failed')
  assert.equal(batch.terminal, '024', 'missing the whole-chapter execution')
  assert.deepEqual(
    batch.boundaries.map(({ fragment }) => fragment),
    fragments,
  )
  for (const { browser, run } of runs) {
    assert.equal(browser.value.status, 'passed', 'the owned browser run failed')
    assert.equal(run.value.status, 'passed', 'the engine story run failed')
  }
  const recorded = continuousRecordingSources(runs.map(({ browser }) => browser.value))
  assert.deepEqual(
    await hashRepositoryFiles(repoRoot, Object.keys(recorded)),
    recorded,
    'chapter used a different runtime or recorder candidate',
  )
  return inspectRecordedStory(opened)
}
