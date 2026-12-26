import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { readSuzhouCheckpoint } from './suzhou-checkpoint.mjs'

// Only the exact approved checkpoint may skip a recursive producer replay.
// Newly recorded ancestors still require their full native chain.
export async function readBaiheParent(engine, from, { id, entry, read, end, accepted }) {
  const report = resolve(from),
    bytes = await readFile(report),
    r = JSON.parse(bytes)
  assert.equal(r.dependencies.definition.entry, `scripts/e2e/${entry}.mjs`)
  assert.deepEqual(
    [
      r.engine,
      r.fragment,
      r.profile,
      r.status,
      r.checks.terminalRestore,
      r.persistence.freshContext,
      r.checkpointWorld,
    ],
    [engine, id, 'verify', 'passed', 'passed', true, { ...end, controlReturned: true }],
  )
  const reportSha256 = sha256(bytes),
    rebuilt = reportSha256 !== accepted?.[engine]
  if (rebuilt) {
    const prior = await read(engine, r.predecessor.report)
    assert.deepEqual(r.predecessor, prior.predecessor)
  }
  const predecessor = {
    report,
    reportSha256,
    sha256: r.checkpoint.sha256,
    rebuilt,
  }
  return { predecessor, original: await readSuzhouCheckpoint(predecessor, engine, id) }
}
