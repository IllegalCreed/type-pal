import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { readBaiheParent } from './baihe-parent.mjs'
import { RETURN_END, RETURN_STEP, readReturnStart } from './baihe-return-route.mjs'
import { sha256 } from './browser-journey.mjs'
import { continuousStageInputs, openContinuousStoryEvidence } from './continuous-story-evidence.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'

const readbacks = {
  game: '164076fc71497c9951f4b7f32e7a4efb4c3cb1828b9f8c082a591efac173a259',
  reforge: '2b93bde725056c4d7999f7cc28674884a3c2fcc70f3cd21cbf6c6ca959a35864',
}
// Only the chapter endpoint incorporates every reviewed village correction.
// The independent step after restoring it must never enter the next input.
export async function readChapterThreeCheckpoint(engine, from) {
  const report = resolve(from)
  const bytes = await readFile(report)
  const reportSha256 = sha256(bytes)
  if (engine === 'reforge' && reportSha256 !== readbacks.reforge) {
    // A correction to an already visited scene invalidates that endpoint
    // for native restore. Rebuild from the nearest legal ancestor. With no
    // accepted shortcut this checks the actual save and the full ancestry.
    return readBaiheParent(engine, report, {
      id: '052',
      entry: 'baihe-return',
      end: RETURN_END,
      read: readReturnStart,
    })
  }
  assert.equal(reportSha256, readbacks[engine], 'expected verified chapter three readback')
  const r = JSON.parse(bytes)
  assert.deepEqual(
    [r.engine, r.name, r.profile, r.status, r.errors],
    [engine, `${engine}-baihe-readback`, 'verify', 'passed', []],
  )
  const end = { ...RETURN_END, controlReturned: true }
  assert.deepEqual(r.village, { ...end, earthOrb: 1 })
  assert.deepEqual(r.step, RETURN_STEP.completion)
  const { batch, runs, controller } = await openContinuousStoryEvidence(r.source.path)
  assert.equal(controller.sha256, r.source.controller)
  assert.deepEqual(
    [batch.chapter, batch.wholeChapter, batch.terminal, batch.status],
    [3, true, '052', 'passed'],
  )
  const { directory, receipt } = continuousStageInputs(runs, batch, '052')[
    engine === 'game' ? 0 : 1
  ]
  assert.deepEqual(receipt, r.source.endpoint)
  const { value, binding } = await readEvidenceArtifact(directory, receipt)
  assert.deepEqual(
    [binding.status, value.engine, value.fragment, value.status, value.endWorld],
    ['verified', engine, '052', 'passed', end],
  )
  const saved = await readEvidenceArtifact(dirname(report), r.save)
  assert.equal(saved.binding.status, 'verified')
  assert.deepEqual(saved.value, engine === 'game' ? value.world : value.diagnosticHandoff.payload)
  const original = Buffer.from(JSON.stringify(saved.value))
  assert.equal(sha256(original), r.source.terminal)
  assert.equal(sha256(Buffer.concat([original, Buffer.from('\n')])), r.save.sha256)
  return {
    original,
    predecessor: {
      report,
      reportSha256,
      fragment: '052',
      sha256: r.save.sha256,
      terminal: r.source.terminal,
    },
  }
}
