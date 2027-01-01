import assert from 'node:assert/strict'
import { dirname } from 'node:path'
import { compareBaiheArrival } from './baihe-arrival-compare.mjs'
import { compareBead } from './baihe-bead-compare.mjs'
import { compareGeneral } from './baihe-general-compare.mjs'
import { compareBaiheIngredients } from './baihe-ingredients-compare.mjs'
import { comparePassage } from './baihe-passage-compare.mjs'
import { compareBridges, comparePool } from './baihe-pool-compare.mjs'
import { compareBaihePrescription } from './baihe-prescription-compare.mjs'
import { compareBaiheRecovery } from './baihe-recovery-compare.mjs'
import { compareRedKing } from './baihe-red-king-compare.mjs'
import { compareReturn } from './baihe-return-compare.mjs'
import { compareCrypt, compareTomb } from './baihe-tomb-compare.mjs'
import { capitalBoundary } from './capital-boundary.mjs'
import { summitGoal, verifySummit } from './capital-chapter.mjs'
import { capitalComparators } from './capital-chapter-checks.mjs'
import { mobileBoundary } from './capital-garden-boundary.mjs'
import {
  continuousRecordingSources,
  continuousStageInputs,
  openContinuousStoryEvidence,
} from './continuous-story-evidence.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { guiyinMain, verifyOutskirts } from './guiyin-chapter.mjs'
import { guiyinComparators } from './guiyin-chapter-checks.mjs'
import { compareAbbot } from './jade-abbot-compare.mjs'
import { compareCourtyard } from './jade-courtyard-compare.mjs'
import { compareJadeGate } from './jade-gate-compare.mjs'
import { miaoGoal } from './miao-chapter.mjs'
import { miaoComparators } from './miao-chapter-checks.mjs'
import { verifyShrine } from './miao-continuous.mjs'
import { forestBoundary } from './miao-wildlife.mjs'
import { bedsideGoal } from './shushan-chapter.mjs'
import { shushanComparators } from './shushan-chapter-checks.mjs'
import { verifyBedside } from './shushan-continuous.mjs'
import { compareSuzhouAlarm } from './suzhou-alarm-compare.mjs'
import { compareContinuousSuzhouArena } from './suzhou-arena-compare.mjs'
import { chapterSoundTail } from './suzhou-battle-contract.mjs'
import { compareSuzhouCave } from './suzhou-cave-compare.mjs'
import { dockPlan } from './suzhou-chapter.mjs'
import { compareContinuousSuzhouEncounter } from './suzhou-encounter-compare.mjs'
import { compareSuzhouFox } from './suzhou-fox-compare.mjs'
import { compareSuzhouGate } from './suzhou-gate-compare.mjs'
import { compareSuzhouGuardian } from './suzhou-guardian-compare.mjs'
import { compareContinuousSuzhouJinyuan } from './suzhou-jinyuan-compare.mjs'
import { expectedLiveEntry } from './suzhou-recording.mjs'
import { compareContinuousSuzhouRescue } from './suzhou-rescue-compare.mjs'
import { compareSuzhouSerpent } from './suzhou-serpent-compare.mjs'
import { compareSuzhouTournament } from './suzhou-tournament-compare.mjs'
import { compareSuzhouXiaohui } from './suzhou-xiaohui-compare.mjs'
import { towerHandoff } from './tower-handoff.mjs'
import { carryAmbience } from './yangzhou-ambient.mjs'
import { capitalGoal, verifyCapitalRoad } from './yangzhou-chapter.mjs'
import { yangzhouComparators } from './yangzhou-chapter-checks.mjs'

const suzhouChecks = [
  compareContinuousSuzhouEncounter,
  compareContinuousSuzhouRescue,
  compareContinuousSuzhouJinyuan,
  compareContinuousSuzhouArena,
  compareSuzhouTournament,
  compareSuzhouAlarm,
  compareSuzhouSerpent,
  compareSuzhouXiaohui,
  compareSuzhouCave,
  compareSuzhouGuardian,
  compareSuzhouFox,
  compareSuzhouGate,
]

const baiheChecks = [
  compareBaiheArrival,
  compareBaihePrescription,
  compareBaiheIngredients,
  compareBaiheRecovery,
  compareJadeGate,
  compareCourtyard,
  compareAbbot,
  comparePassage,
  compareBead,
  compareTomb,
  compareCrypt,
  compareGeneral,
  compareBridges,
  comparePool,
  compareRedKing,
  compareReturn,
]
// Each pillar returns the party to the same submerged scene. The live
// renderer keeps the wave clock through the park, including advances
// before the first captured composite. Keep cast and camera checks intact.
export function shushanPoolBoundary(head, report, story, _source, _pool, tail) {
  const project = (rows) => {
    if (rows[0].world.scene !== 's144') return []
    assert(rows.every((q) => q.world.scene === 's144'))
    return mobileBoundary(rows, report, story, null, [], true)
  }
  return new Map([...project(head), ...project(tail)])
}

export function createSuzhouChapterComparison(chapter = 2) {
  const plan = dockPlan(chapter)()
  const checks =
    chapter === 9
      ? plan.map((id) => miaoComparators.get(id))
      : chapter === 8
        ? plan.map((id) => shushanComparators.get(id))
        : chapter === 7
          ? plan.map((id) => capitalComparators.get(id))
          : chapter === 5
            ? plan.map((id) => yangzhouComparators.get(id))
            : chapter === 4
              ? plan.map((id) => guiyinComparators.get(id))
              : chapter === 3
                ? baiheChecks
                : suzhouChecks
  assert(checks.every((fn) => typeof fn === 'function'))
  assert.equal(checks.length, plan.length)
  let index = 0,
    previous
  return async (fragment, inputs) => {
    assert.equal(fragment, plan[index])
    try {
      const entryProjection =
        [4, 5, 7, 8, 9].includes(chapter) && !previous
          ? {
              fragment: plan[0],
              project: expectedLiveEntry,
            }
          : undefined
      const verifyEndpoint =
        chapter === 9 && fragment === miaoGoal.fragment
          ? verifyShrine
          : chapter === 8 && fragment === bedsideGoal.fragment
            ? verifyBedside
            : chapter === 7 && fragment === summitGoal.fragment
              ? verifySummit
              : chapter === 5 && fragment === capitalGoal.fragment
                ? verifyCapitalRoad
                : chapter === 4 && guiyinMain[index][0].end.scene === 's083'
                  ? verifyOutskirts
                  : undefined
      const entries = inputs.map((input, i) => ({
        ...input,
        prior: previous?.[i],
        entryProjection,
        verifyEndpoint,
        towerBoundary: chapter === 8 && /^14[3-8]$/u.test(fragment) ? towerHandoff : undefined,
        projectEntryFrames:
          chapter === 9
            ? forestBoundary
            : chapter === 8 && Number(fragment) >= 150
              ? shushanPoolBoundary
              : chapter === 7 && Number(fragment) <= 115
                ? capitalBoundary
                : undefined,
      }))
      const detail = await checks[index](...entries)
      assert.equal(detail.fragment, fragment)
      if (detail.status === 'passed' && detail.findings.length === 0) {
        previous = await Promise.all(
          entries.map(async ({ directory, receipt }, i) => {
            const side = detail.recordings[i]
            assert.equal(side.originals[0].sha256, receipt.sha256)
            const { value: r } = await readEvidenceArtifact(directory, receipt)
            const prior = previous?.[i]
            const ambientRuns =
              (chapter === 5 || chapter === 9) && r.engine === 'reforge'
                ? await carryAmbience(directory, r, prior?.side.ambientRuns)
                : undefined
            // The Reforge modal queue lives for the document. Carry only accepted
            // requests, not the observed token of the next (unverified) dialog.
            let handoff = ambientRuns ? { ...side, ambientRuns } : side
            if (chapter === 5 || chapter === 9) {
              const { value: recording } = await readEvidenceArtifact(directory, r.battleTrace)
              const soundTail = chapterSoundTail(recording, r, prior?.side.soundTail)
              handoff = { ...handoff, soundTail }
            }
            if ([7, 8, 9].includes(chapter) && r.engine === 'reforge') {
              const confirmed = prior ? prior.side.confirmRequests : 0
              handoff = { ...handoff, confirmRequests: confirmed + (r.choices?.length ?? 0) }
            }
            return {
              r,
              side: handoff,
              before: prior && { r: prior.r },
            }
          }),
        )
        detail.boundary = {
          fragment,
          engines: previous.map(({ r, side }) => ({
            engine: r.engine,
            document: r.last.document,
            end: r.endWorld,
            frames: side.frames,
            park: r.framePark.native.id,
            receipt: side.originals[0].sha256,
          })),
        }
        index++
      }
      return detail
    } catch (error) {
      return {
        fragment,
        status: 'needs-review',
        findings: [{ issue: 'suzhou-evidence', error: error.stack }],
      }
    }
  }
}

export async function recompareSuzhouChapter(path) {
  const { batch, runs } = await openContinuousStoryEvidence(path)
  const plan = dockPlan(batch.chapter)(batch.terminal)
  assert.deepEqual(
    batch.comparisons.map((r) => r.fragment),
    plan,
  )
  const compare = createSuzhouChapterComparison(batch.chapter),
    boundaries = []
  for (const [i, fragment] of plan.entries()) {
    const inputs = continuousStageInputs(runs, batch, fragment)
    continuousRecordingSources(inputs)
    const verdict = await compare(fragment, inputs)
    if (verdict.status !== 'passed') return verdict
    const saved = await readEvidenceArtifact(dirname(path), batch.comparisons[i].verdict)
    assert.equal(saved.binding.status, 'verified')
    assert.deepEqual(JSON.parse(JSON.stringify(verdict)), saved.value, 'continuous verdict changed')
    boundaries.push(verdict.boundary)
  }
  assert.deepEqual(boundaries, batch.boundaries)
  return { status: batch.status, boundaries }
}
