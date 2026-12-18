import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { readCheckpointInput } from './evidence-artifact.mjs'
import { readLongEvidenceArtifact } from './long-evidence.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'

// Standalone journeys start from a verified save AND the recorded readback
// on a new page. A continuous journey keeps its live world instead.
export async function readInnStoryCheckpoint(from, engine, fragment, start) {
  const report = resolve(from)
  const bytes = await readFile(report)
  const prior = JSON.parse(bytes)
  assert.deepEqual(
    [
      prior.profile,
      prior.case,
      prior.route.status,
      prior.checks.terminalSave,
      prior.checks.terminalRestore,
      prior.persistence.freshContext,
    ],
    ['verify', 'story', 'passed', 'passed', 'passed', true],
    'expected a successful story save and independent readback',
  )
  assert.deepEqual(prior.checkpointWorld, { ...start, controlReturned: true })
  const predecessor = { report, reportSha256: sha256(bytes), sha256: prior.checkpoint.sha256 }
  const {
    payload,
    artifacts: [, save],
  } = await readCheckpointInput(predecessor, engine, fragment)
  assert.equal(save.binding.status, 'verified', 'unbound story save')
  const fresh = await readLongEvidenceArtifact(dirname(report), prior.contextTraces[1])
  assert.equal(fresh.binding.status, 'verified', 'unbound story readback')
  verifyTempleRestore(engine, fresh.value, payload)
  // Hand the browser the original serialization, including its exact byte count.
  const original = await readFile(save.path)
  assert.equal(sha256(original), save.sha256)
  return { predecessor, original, payload }
}
