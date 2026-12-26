import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { continuousStageInputs, openContinuousStoryEvidence } from './continuous-story-evidence.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { FOX_END } from './suzhou-fox-route.mjs'

// The published readbacks bind the actual uninterrupted chapter, including
// the previous handoff. Neither the probe step nor an older standalone save
// can be used in place of the terminal payload.
const accepted = {
  game: '7b546037ae28f8f22210a16e7607dad7f679b391a2086bfa33efaf3fee044e33',
  reforge: 'decf3e22f257e33e732240d8d199d21267c054b95669e68483ce694b575dd83f',
}
export async function readChapterTwoCheckpoint(engine, from, fragment) {
  assert(fragment === '036' || (engine === 'reforge' && fragment === '035'))
  const report = resolve(from)
  const bytes = await readFile(report)
  const reportSha256 = sha256(bytes)
  assert.equal(reportSha256, accepted[engine], 'expected chapter two endpoint readback')
  const r = JSON.parse(bytes)
  assert.deepEqual(
    [r.engine, r.profile, r.status, r.errors, r.gate.control],
    [engine, 'verify', 'passed', [], true],
  )
  assert.deepEqual(r.step, { scene: 's048', position: [119, 91], mode: 'ready' })
  const { batch, runs, controller } = await openContinuousStoryEvidence(r.source.path)
  assert.equal(controller.sha256, r.source.controller)
  assert.deepEqual(
    [batch.chapter, batch.wholeChapter, batch.terminal, batch.status],
    [2, true, '036', 'passed'],
  )
  const select = async (id, ref, point) => {
    const { directory, receipt } = continuousStageInputs(runs, batch, id)[engine === 'game' ? 0 : 1]
    assert.deepEqual(receipt, ref)
    const { value, binding } = await readEvidenceArtifact(directory, receipt)
    assert.deepEqual(
      [binding.status, value.engine, value.fragment, value.status],
      ['verified', engine, id, 'passed'],
    )
    assert.deepEqual(value.endWorld, { ...point, controlReturned: true })
    return engine === 'game' ? value.world : value.diagnosticHandoff.payload
  }
  const before = await select('035', r.source.predecessor, FOX_END)
  const end = await select('036', r.source.endpoint, {
    scene: 's048',
    position: [119, 90],
    facing: 'down',
  })
  const saved = await readEvidenceArtifact(dirname(report), r.save)
  assert.equal(saved.binding.status, 'verified')
  assert.deepEqual(saved.value, end)
  const parent = Buffer.from(JSON.stringify(before))
  assert.equal(sha256(parent), r.source.before)
  assert.equal(sha256(JSON.stringify(end)), r.source.terminal)
  const original = fragment === '035' ? parent : await readFile(saved.path)
  assert.equal(sha256(original), fragment === '035' ? r.source.before : r.save.sha256)
  return { original, predecessor: { report, reportSha256, fragment, sha256: sha256(original) } }
}
