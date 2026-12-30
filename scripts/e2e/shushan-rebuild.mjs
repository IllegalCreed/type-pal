import assert from 'node:assert/strict'
import { basename, dirname, resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { playEncounter } from './capital-encounter.mjs'
import { performSacrifice, sacrifice, verifySacrifice } from './capital-sacrifice.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { directStoryCommand } from './story-journey.mjs'

// Only the accepted 119 from the final continuous recording predates the
// first s155 visit AND includes the final s126 choreography. The two pins
// are the predecessor and before fields of the approved 120 readback.
export async function readSpiderExit(engine, from) {
  assert.equal(engine, 'reforge')
  const report = resolve(from)
  const { value: r, sha256: reportSha256 } = await readEvidenceArtifact(dirname(report), {
    path: basename(report),
    sha256: '4dd26520140dfd9931ec370d7470a80b525c658e865dd5b6e3429df7d64f3402',
    byteLength: 795996,
  })
  const { payload, status, document } = r.diagnosticHandoff
  assert.deepEqual(
    [r.engine, r.fragment, r.mode, r.profile, r.status, status, document],
    [engine, '119', 'continuous', 'capture', 'passed', 'captured', r.last.document],
  )
  assert.deepEqual(r.endWorld, { ...sacrifice.start, controlReturned: true })
  assert.deepEqual(payload.position, {
    sceneId: 's139',
    pos: { col: 71, row: 31, height: 0 },
    facing: 'left',
  })
  assert(!Object.hasOwn(payload.sceneRuntime, 's155'))
  const original = Buffer.from(JSON.stringify(payload))
  const digest = sha256(original)
  assert.equal(digest, 'd2f863e71673bb1549a8a9fc355db05c578a36f959c87e0ccfc2376f215843d0')
  return { predecessor: { report, reportSha256, sha256: digest, rebuilt: false }, original }
}

export const rebuiltSummit = { ...sacrifice, entry: 'shushan-rebuild', readStart: readSpiderExit }

if (directStoryCommand(import.meta.url))
  await playEncounter(
    rebuiltSummit,
    process.argv.slice(2),
    undefined,
    performSacrifice,
    verifySacrifice,
  )
