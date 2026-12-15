import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { continueLiveStory } from './continuous-live-story.mjs'

async function failedOpening(t, cause, occupied = false) {
  const out = await mkdtemp(join(tmpdir(), 'failed-opening-'))
  t.after(() => rm(out, { recursive: true, force: true }))
  const path = join(out, 'continuous-001-live.json')
  if (occupied) await writeFile(path, 'earlier receipt', { flag: 'wx' })
  const page = {
    isClosed: () => true,
    evaluate: async () => ({
      document: 1,
      address: 'http://localhost:1234/',
      gameRestores: 0,
      restoreCommits: 0,
      saveCaptures: 0,
      saveCompletions: 0,
      sceneAutosaves: 0,
      overflow: false,
      errors: [],
    }),
  }
  const arrivals = []
  const execution = continueLiveStory({
    page,
    out,
    plan: ['001'],
    engine: 'game',
    health() {
      throw cause
    },
    arrive: (report) => arrivals.push(report.fragment),
  })
  await assert.rejects(execution, (error) => error === cause)
  assert.deepEqual(arrivals, [])
  return { path, bytes: await readFile(path, 'utf8') }
}

test('a null rejection still leaves a failed opening receipt and never reaches the pair gate', async (t) => {
  const { bytes } = await failedOpening(t, null)
  const report = JSON.parse(bytes)
  assert.deepEqual([report.fragment, report.status, report.failure], ['001', 'failed', 'null'])
})

test('a publication collision preserves the old bytes and original rejection, and discloses the write failure', async (t) => {
  const errors = []
  t.mock.method(console, 'error', (...args) => errors.push(args))
  const { path, bytes } = await failedOpening(t, new Error('lost browser'), true)
  assert.equal(bytes, 'earlier receipt')
  assert.equal(errors.length, 1)
  const [[label, failure]] = errors
  assert.match(label, /001/u)
  assert.equal(failure.code, 'EEXIST')
  assert.equal(failure.path, path)
})
