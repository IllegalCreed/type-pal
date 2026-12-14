import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import test from 'node:test'
import {
  encodeEvidenceArtifact,
  readCheckpointInput,
  readEvidenceArtifact,
  writeEvidenceArtifact,
} from './evidence-artifact.mjs'
import { writeLongEvidenceArtifact } from './long-evidence.mjs'
import { readNpcTrace } from './npc-transition-contract.mjs'

async function evidenceDirectory(t) {
  const directory = await mkdtemp(join(tmpdir(), 'pal-evidence-binding-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  return directory
}

test('actual artifact writer and NPC reader bind raw bytes before projecting story scope', async (t) => {
  const directory = await evidenceDirectory(t)
  const value = { causes: [], events: [], pages: [], errors: [], overflow: false }
  const reference = await writeLongEvidenceArtifact(directory, 'trace.json', value)
  const reportPath = join(directory, 'report.json')
  await writeFile(reportPath, JSON.stringify({ fragment: '006', contextTraces: [reference] }))
  const first = await readNpcTrace(reportPath)
  assert.equal(first.artifactBinding.status, 'verified')
  assert.deepEqual(first.rawTrace, value)
  assert.equal(first.trace.storyScopeMissing, true, 'binding does not manufacture story evidence')
  const before = await readFile(join(directory, reference.path))
  await assert.rejects(writeEvidenceArtifact(directory, reference.path, { changed: true }), {
    code: 'EEXIST',
  })
  assert.deepEqual(await readFile(join(directory, reference.path)), before)
  await assert.rejects(
    readEvidenceArtifact(directory, { ...reference, byteLength: reference.byteLength + 1 }),
    /byte count differs/,
  )
  // Same-length changed bytes cannot keep an earlier report's acceptance.
  await writeFile(join(directory, reference.path), before.toString().replace('false', 'true '))
  await assert.rejects(readNpcTrace(reportPath), /recorded hash/)
  const unbound = await readEvidenceArtifact(directory, { path: reference.path })
  assert.deepEqual(unbound.binding, { status: 'unknown', missing: ['sha256', 'byteLength'] })
})

test('checkpoint handoff rejects a changed predecessor report even when the save is identical', async (t) => {
  const directory = await evidenceDirectory(t)
  // This reader binds opaque JSON. The Reforge loader separately checks the full save.
  const payload = {
    position: { sceneId: 's014', pos: { col: 74, height: 0, row: 27 }, facing: 'down' },
  }
  const checkpoint = await writeEvidenceArtifact(directory, '006.end.save.json', payload)
  const report = join(directory, 'report.json')
  const bytes = JSON.stringify({ engine: 'reforge', status: 'passed', fragment: '006', checkpoint })
  await writeFile(report, bytes)
  const reference = { report, sha256: checkpoint.sha256 }
  const original = { ...reference, reportSha256: createHash('sha256').update(bytes).digest('hex') }
  const handoff = await readCheckpointInput(original, 'reforge', '006')
  assert.deepEqual(handoff.payload, payload)
  await writeFile(report, `${bytes}\n`)
  await assert.rejects(readCheckpointInput(original, 'reforge', '006'), /recorded hash/)
  const historical = await readCheckpointInput(reference, 'reforge', '006')
  assert.equal(historical.artifacts[0].binding.status, 'unknown')
  assert.equal(historical.artifacts[1].binding.status, 'verified')
})

test('evidence stays under the report directory for reads and for new files', async (t) => {
  const directory = await evidenceDirectory(t)
  const outside = await evidenceDirectory(t)
  await writeFile(join(outside, 'external.json'), '{}')
  const sibling = relative(directory, outside)
  await assert.rejects(
    readEvidenceArtifact(directory, { path: join(sibling, 'external.json') }),
    /path escapes/,
  )
  await assert.rejects(
    writeEvidenceArtifact(directory, join(sibling, 'new.json'), {}),
    /path escapes/,
  )
  await symlink(outside, join(directory, 'outside'))
  await assert.rejects(
    readEvidenceArtifact(directory, { path: 'outside/external.json' }),
    /symlink escapes/,
  )
  await assert.rejects(writeEvidenceArtifact(directory, 'outside/new.json', {}), /symlink escapes/)
  await assert.rejects(readFile(join(outside, 'new.json')), { code: 'ENOENT' })
})

test('the artifact budget counts UTF-8 bytes including the final newline', () => {
  const encoded = encodeEvidenceArtifact({ text: '你好' })
  assert.equal(encoded.bytes, '{"text":"你好"}\n')
  assert.equal(encoded.byteLength, 18)
  assert.throws(
    () => encodeEvidenceArtifact({ text: '你好' }, encoded.byteLength - 1),
    /byte budget/,
  )
})

test('an absent export cannot leave a non-JSON artifact that blocks a retry', async (t) => {
  const directory = await evidenceDirectory(t)
  await assert.rejects(writeEvidenceArtifact(directory, 'trace.json', undefined), /JSON/)
  const written = await writeEvidenceArtifact(directory, 'trace.json', null)
  assert.equal((await readEvidenceArtifact(directory, written)).value, null)
})
