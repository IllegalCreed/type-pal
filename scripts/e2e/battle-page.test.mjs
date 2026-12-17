import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { recordBattleCase, recordBattlePage } from './battle-page.mjs'

test('navigation, final trace and close failures remain visible in the journey report', async () => {
  const navigation = new Error('battle navigation interrupted')
  const read = new Error('page gone during trace')
  const close = new Error('close refused')
  const page = {
    evaluate: async () => {
      throw read
    },
    close: async () => {
      throw close
    },
  }
  await assert.rejects(
    recordBattlePage({ page, runId: 'herb-settlement-1', result: {} }, async () => {
      throw navigation
    }),
    (error) => {
      assert.equal(error.cause, navigation)
      assert.deepEqual(error.errors, [navigation, read, close])
      // runBrowserJourney persists the stack, not the error object itself.
      for (const failure of error.errors) assert(error.stack.includes(failure.message))
      return true
    },
  )
})

test('a failed equipment trace write never retries export or overwrites the first file', async (t) => {
  const out = await mkdtemp(join(tmpdir(), 'battle-page-'))
  t.after(() => rm(out, { recursive: true, force: true }))
  const runId = 'equipped-spell-260'
  const path = join(out, `${runId}-trace.json`)
  await writeFile(path, 'original\n')
  const result = {}
  const operations = []
  const page = {
    evaluate: async () => {
      operations.push('read')
      return { actions: [] }
    },
    close: async () => {
      operations.push('close')
    },
  }
  await assert.rejects(
    recordBattlePage({ page, out, runId, result }, async (saveTrace) => saveTrace()),
    { code: 'EEXIST' },
  )
  assert.deepEqual(operations, ['read', 'close'])
  assert.equal(await readFile(path, 'utf8'), 'original\n')
  assert.equal(result.trace, undefined)
})

test('successful input without an installed observer cannot pass a battle recording', async () => {
  let closed = false
  const page = {
    evaluate: async () => undefined,
    close: async () => {
      closed = true
    },
  }
  await assert.rejects(
    recordBattlePage({ page, runId: 'trial-1', result: {} }, async () => {}),
    /trial-1: missing battle trace/,
  )
  assert(closed)
})

test('a world equipment recording cannot substitute a battle trace when export fails', async (t) => {
  const out = await mkdtemp(join(tmpdir(), 'world-equipment-'))
  t.after(() => rm(out, { recursive: true, force: true }))
  const result = {}
  const events = []
  const page = {
    evaluate: async () => ({ actions: [] }),
    close: async () => events.push('close'),
  }
  const readTrace = async () => {
    events.push('read')
    throw new Error('world equip final export unavailable')
  }
  await assert.rejects(
    recordBattlePage({ page, out, runId: 'world-equip-1', result, readTrace }, async () => {
      events.push('equipped')
    }),
    /world equip final export unavailable/,
  )
  assert.deepEqual(events, ['equipped', 'read', 'close'])
  assert.equal(result.trace, undefined)
})

test('an interrupted case retains its partial trace and records a failed screenshot separately', async (t) => {
  const out = await mkdtemp(join(tmpdir(), 'battle-case-'))
  t.after(() => rm(out, { recursive: true, force: true }))
  const result = {}
  const failures = []
  const partial = { actions: [], errors: ['interrupted'] }
  const page = {
    screenshot: async () => {
      throw new Error('no image')
    },
    evaluate: async () => partial,
    close: async () => {},
  }
  const trace = await recordBattleCase(
    { page, out, runId: 'team-228-1', result },
    failures,
    async () => {
      throw new Error('unexpected menu')
    },
  )
  assert.deepEqual(trace, partial)
  assert.deepEqual(JSON.parse(await readFile(join(out, result.trace.path), 'utf8')), partial)
  assert.deepEqual(failures, ['team-228-1: Error: unexpected menu'])
  assert.equal(result.failure, 'Error: unexpected menu')
  assert.equal(result.screenshotFailure, 'Error: no image')
})
