import assert from 'node:assert/strict'
import test from 'node:test'
import { assertSaveProvider } from './save-handoff.mjs'

test('separate saves provider requires the accepted story engine, entry and complete producer evidence', () => {
  const hashes = { 'engine.ts': 'a'.repeat(64), 'observer.mjs': 'b'.repeat(64) }
  const story = {
    fragment: '004',
    engine: 'game',
    case: 'story',
    revision: 'c'.repeat(40),
    predecessor: { report: '/003.json', sha256: 'd'.repeat(64) },
    hashes,
    dependencies: {
      hashes: { ...hashes },
      groups: { runtime: ['engine.ts'], recording: ['observer.mjs'] },
    },
    core: { sourceHashes: { ...hashes } },
  }
  const provider = { ...structuredClone(story), case: 'saves', kind: 'verify', status: 'passed' }
  assertSaveProvider(provider, story)
  const reject = (change, reason) => {
    const copy = structuredClone(provider)
    change(copy)
    assert.throws(() => assertSaveProvider(copy, story), reason)
  }
  reject((p) => {
    p.engine = 'reforge'
  }, /engine differs/)
  reject((p) => {
    p.fragment = '005'
  }, /fragment differs/)
  reject((p) => {
    p.case = 'story'
  }, /must be a saves run/)
  reject(
    (p) => {
      p.status = 'failed'
    },
    { actual: 'failed', expected: 'passed' },
  )
  reject((p) => {
    p.revision = 'e'.repeat(40)
  }, /revision differs/)
  reject((p) => {
    p.predecessor.sha256 = 'e'.repeat(64)
  }, /entry differs/)
  reject((p) => {
    delete p.dependencies.hashes['observer.mjs']
  }, /dependencies differ/)
  reject((p) => {
    p.hashes['engine.ts'] = 'e'.repeat(64)
  }, /source bytes differ/)
  reject(
    (p) => {
      p.core.sourceHashes['engine.ts'] = 'f'.repeat(64)
    },
    { actual: { ...hashes, 'engine.ts': 'f'.repeat(64) }, expected: hashes },
  )
})
