import assert from 'node:assert/strict'
import test from 'node:test'
import { guardedEvidenceReader } from './evidence-diagnostics.mjs'

test('a failed full export still allows status collection without replacing the original error', async () => {
  const primary = new Error('archive transport failed'),
    diagnostics = []
  const page = { isClosed: () => false }
  let reads = 0,
    diagnosticCalls = 0
  const reader = guardedEvidenceReader({
    page: () => page,
    read: async () => {
      reads++
      throw primary
    },
    diagnostics,
  })
  await assert.rejects(
    async () => {
      try {
        await reader.read()
      } finally {
        await reader.diagnose(async () => {
          diagnosticCalls++
          await reader.read()
        })
        await reader.diagnoseStatus(() => Promise.reject(null))
      }
    },
    (error) => error === primary,
  )
  assert.equal(reads, 1)
  assert.equal(diagnosticCalls, 0)
  assert.deepEqual(diagnostics, [
    { label: 'failure evidence', skipped: 'export already failed' },
    { label: 'failure status', error: 'null' },
  ])
  let retainedStatus
  await reader.diagnoseStatus(() => {
    retainedStatus = { overflow: true, bytes: 96 }
  })
  assert.deepEqual(
    retainedStatus,
    { overflow: true, bytes: 96 },
    'small failure status remains readable after a failed full export',
  )
  assert.equal(reads, 1)
  await reader.diagnoseStatus(() => {
    throw new Error('status unavailable')
  })
  assert.match(diagnostics.at(-1).error, /status unavailable/)
})

test('only the page with a failed export loses access to full diagnostics', async () => {
  const diagnostics = []
  let page
  const reader = guardedEvidenceReader({
    page: () => page,
    read: async (source) => source.export(),
    diagnostics,
  })
  const snapshots = []
  const collect = () =>
    reader.diagnose(async () => {
      snapshots.push(await reader.read())
    })
  await collect()
  assert.equal(diagnostics.at(-1).skipped, 'no page')
  page = { isClosed: () => true }
  await collect()
  assert.equal(diagnostics.at(-1).skipped, 'page closed')
  page = {
    isClosed: () => false,
    export() {
      throw new Error('diagnostic snapshot failed')
    },
  }
  await collect()
  assert.match(diagnostics.at(-1).error, /diagnostic snapshot failed/)
  await collect()
  assert.equal(diagnostics.at(-1).skipped, 'export already failed')
  page = { isClosed: () => false, export: () => ({ events: [42] }) }
  await collect()
  assert.deepEqual(snapshots, [{ events: [42] }])
})

test('a failed diagnostic operation alone does not mark the export as failed', async () => {
  const diagnostics = []
  const page = { isClosed: () => false }
  const reader = guardedEvidenceReader({
    page: () => page,
    read: () => ({ events: [23] }),
    diagnostics,
  })
  await reader.diagnose(() => {
    throw new Error('snapshot write failed')
  })
  assert.match(diagnostics.at(-1).error, /snapshot write failed/)
  let recovered
  await reader.diagnose(async () => {
    recovered = await reader.read()
  })
  assert.deepEqual(recovered, { events: [23] })
})
