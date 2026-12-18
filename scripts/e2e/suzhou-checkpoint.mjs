import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { sha256 } from './browser-journey.mjs'
import { readCheckpointInput } from './evidence-artifact.mjs'

// Each route checks eligibility of its own predecessor, including any rebuilt
// chapter. Resolve the checkpoint inside that report's directory in all cases.
export async function readSuzhouCheckpoint(predecessor, engine, fragment) {
  const {
    artifacts: [, save],
  } = await readCheckpointInput(predecessor, engine, fragment)
  assert.equal(save.binding.status, 'verified', 'incomplete checkpoint binding')
  const original = await readFile(save.path)
  assert.equal(sha256(original), save.sha256)
  return original
}
