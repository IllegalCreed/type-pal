import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { checkBoatCheckpoint } from './boat-checkpoint-contract.mjs'
import {
  CONTINUOUS_STORY_FRAGMENTS,
  continuousStoryActions,
  continuousStoryPlan,
} from './continuous-story.mjs'
import { readCheckpointInput, readEvidenceArtifact } from './evidence-artifact.mjs'
import { recompareRecording } from './recompare-recording.mjs'
import { readSaveHandoff } from './save-handoff.mjs'

const engines = ['game', 'reforge']

/** Receipts are JSON artifacts: optional undefined fields are absent on the wire. */
export function assertComparisonReceipt(receipt, current) {
  assert.deepEqual(
    receipt,
    JSON.parse(JSON.stringify(current)),
    'comparison stale or not bound to complete current raw/provenance',
  )
  assert.equal(current.status, 'passed', 'current comparison not accepted')
}

/** Standalone comparators also publish the journey as the first original. */
function recordedReportBinding({ report, originals }) {
  const binding = report && typeof report === 'object' ? report : originals?.[0]
  assert(binding?.path, 'comparison lacks an original journey report binding')
  assert.match(binding.sha256 ?? '', /^[a-f0-9]{64}$/u, 'comparison lacks a journey report digest')
  if (typeof report === 'string')
    assert.equal(resolve(report), resolve(binding.path), 'journey report differs from bound origin')
  return binding
}

/** Rebuild evidence/provenance from raw, not the receipt's self-declared file inventory. */
export async function verifyRecordedAcceptance(reference) {
  const bytes = await readFile(reference.path)
  assert.equal(
    createHash('sha256').update(bytes).digest('hex'),
    reference.sha256,
    'comparison receipt bytes changed',
  )
  const receipt = JSON.parse(bytes)
  assert.equal(receipt.fragment, reference.fragment)
  assert.equal(receipt.status, 'passed', 'dual-track comparison not accepted')
  assert.deepEqual(
    receipt.recordings?.map((r) => r.engine),
    engines,
    'comparison engine pairing differs',
  )
  const reportBindings = receipt.recordings.map(recordedReportBinding)
  const paths = reportBindings.map(({ path }) => resolve(path))
  const current = await recompareRecording(reference.fragment, ...paths)
  assertComparisonReceipt(receipt, current)
  assert(
    Array.isArray(current.sourceChanges) &&
      current.sourceChanges.every((change) => change.impact === 'declared-oracle'),
    'recorded execution/collection inputs changed; impact review or new evidence required',
  )
  const loaded = await Promise.all(
    reportBindings.map(({ path, sha256, byteLength }) =>
      readEvidenceArtifact(dirname(path), { path: basename(path), sha256, byteLength }),
    ),
  )
  return {
    fragment: reference.fragment,
    reports: loaded.map(({ value }) => value),
    paths,
    reportBindings,
    receipt: {
      fragment: reference.fragment,
      comparison: reference.sha256,
      ...(current.verifier && { verifier: current.verifier.sha256 }),
    },
  }
}

/** Get the two pinned --from inputs only after the standalone story clears its dual gate. */
export async function resolveRecordedPredecessors(reference, saveProviders = {}) {
  assert.match(reference.fragment, /^\d{3}$/u, 'handoff requires a main-story fragment')
  const { fragment, reports, paths, reportBindings } = await verifyRecordedAcceptance(reference)
  const predecessors = await Promise.all(
    engines.map(async (engine, index) => {
      const report = reports[index]
      assert.equal(report.profile ?? report.kind, 'verify', 'handoff requires a verify recording')
      assert.equal(report.case ?? 'story', 'story', 'handoff requires a main-story recording')
      const save = saveProviders[engine]
      if (['004', '005'].includes(fragment)) {
        assert(save, `missing ${engine} ${fragment} saves provider`)
        const provider = await readSaveHandoff(save, report)
        return {
          report: provider.report.path,
          reportSha256: provider.report.sha256,
          sha256: provider.checkpoint,
        }
      }
      assert(!save, `${fragment} owns its terminal checkpoint`)
      const predecessor = {
        report: paths[index],
        reportSha256: reportBindings[index].sha256,
        sha256: report.checkpoint?.sha256,
      }
      assert.match(
        predecessor.sha256 ?? '',
        /^[a-f0-9]{64}$/u,
        'missing terminal checkpoint digest',
      )
      const {
        artifacts: [observed],
      } = await readCheckpointInput(predecessor, report.engine, fragment)
      assert.equal(
        observed.sha256,
        predecessor.reportSha256,
        'journey report changed during handoff',
      )
      if (fragment === '006') await checkBoatCheckpoint(predecessor.report, report)
      return predecessor
    }),
  )
  return Object.fromEntries(engines.map((engine, index) => [engine, predecessors[index]]))
}

/** Binding contract only. Callers must supply independently verified recordings, not a status flag. */
export function assertContinuousTapeBinding(tape, validated, handoffs) {
  const fragments = CONTINUOUS_STORY_FRAGMENTS.map(({ id }) => id)
  assert.deepEqual(
    validated.map((v) => v.fragment),
    fragments,
    'continuous accepted chain differs',
  )
  assert.equal(tape.kind, 'continuous-story-action-tape')
  assert.equal(tape.mode, 'story-only')
  assert.deepEqual(tape.boundary, { fragmentLoad: false, fragmentSave: false })
  assert.deepEqual(tape.handoffs, handoffs, 'tape save handoffs differ from verified evidence')
  assert.deepEqual(
    handoffs?.map(({ fragment, engine }) => `${fragment}/${engine}`),
    ['004/game', '004/reforge', '005/game', '005/reforge'],
    'missing separate saves handoffs',
  )
  const reports = (index) => validated.map((v) => v.reports[index])
  assert.deepEqual(
    tape.plan,
    continuousStoryPlan({ gameReports: reports(0), reforgeReports: reports(1) }),
    'tape plan differs from accepted recordings',
  )
  for (const [index, engine] of ['game', 'reforge'].entries()) {
    assert.deepEqual(
      tape.actions?.[engine],
      validated.map((v) => ({
        fragment: v.fragment,
        actions: continuousStoryActions(v.reports[index]),
      })),
      'tape inputs differ from accepted recordings',
    )
    for (let i = 1; i < validated.length; i++) {
      const prior = validated[i - 1],
        next = validated[i].reports[index]
      const provider = handoffs.find((h) => h.fragment === prior.fragment && h.engine === engine)
      assert.equal(
        resolve(next.predecessor?.report ?? ''),
        resolve(provider?.report.path ?? prior.paths[index]),
        'independent predecessor report chain differs',
      )
      const checkpoint = provider?.checkpoint ?? prior.reports[index].checkpoint?.sha256
      assert(checkpoint, 'accepted recording lacks checkpoint')
      assert.equal(
        next.predecessor?.sha256,
        checkpoint,
        'independent predecessor checkpoint differs',
      )
    }
  }
}

/** Mandatory at both publication and direct replay, before any browser starts. */
export async function assertContinuousAcceptance(tape) {
  const { validated, handoffs } = await prepareContinuousAcceptance(tape.acceptance)
  assertContinuousTapeBinding(tape, validated, handoffs)
  return { status: 'passed', receipts: validated.map((v) => v.receipt), handoffs }
}

/** Derive save providers from accepted next-fragment inputs, without a second manual chain. */
export async function prepareContinuousAcceptance(references) {
  const fragments = CONTINUOUS_STORY_FRAGMENTS.map(({ id }) => id)
  assert.deepEqual(
    references?.map((r) => r.fragment),
    fragments,
    'continuous replay requires six ordered dual-track acceptance receipts',
  )
  const validated = []
  for (const reference of references) validated.push(await verifyRecordedAcceptance(reference))
  const handoffs = []
  for (const index of [3, 4])
    for (const engine of [0, 1]) {
      const next = validated[index + 1].reports[engine]
      assert(next.predecessor?.report, 'next fragment lacks actual saves predecessor')
      handoffs.push(
        await readSaveHandoff(next.predecessor.report, validated[index].reports[engine]),
      )
    }
  return { validated, handoffs }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [fragment, path, sha256, game, reforge, ...extra] = process.argv.slice(2)
  assert(
    path && sha256 && Boolean(game) === Boolean(reforge) && !extra.length,
    'usage: continuous-acceptance.mjs FRAGMENT COMPARISON SHA256 [GAME_SAVES REFORGE_SAVES]',
  )
  const pair = await resolveRecordedPredecessors({ fragment, path, sha256 }, { game, reforge })
  process.stdout.write(`${JSON.stringify(pair, null, 2)}\n`)
}
