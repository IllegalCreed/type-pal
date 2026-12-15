import assert from 'node:assert/strict'
import test from 'node:test'
import { finalizeJourneyEvidence } from './journey-finalization.mjs'

test('journey finalization never repeats successful export or masks the primary failure with diagnostic errors', async () => {
  const primary = new Error('final archive failed'),
    secondary = [],
    calls = []
  const options = {
    diagnose: async () => {
      calls.push('trace')
      throw new Error('diagnostic trace failed')
    },
    verifySources: async () => {
      calls.push('sources')
      throw new Error('sources changed')
    },
    secondary: (value) => secondary.push(value),
  }
  await assert.rejects(
    async () => {
      try {
        throw primary
      } finally {
        await finalizeJourneyEvidence({ ...options, failure: primary })
      }
    },
    (error) => error === primary,
  )
  assert.deepEqual(calls, ['trace', 'sources'])
  assert.deepEqual(
    secondary.map((value) => value.label),
    ['failure trace', 'source stability'],
  )
  calls.length = 0
  await assert.rejects(finalizeJourneyEvidence(options), /sources changed/)
  assert.deepEqual(calls, ['sources'])
  calls.length = 0
  await finalizeJourneyEvidence({ ...options, verifySources: async () => calls.push('sources') })
  assert.deepEqual(calls, ['sources'])
})

test('journey finalization preserves a null rejection even if both the trace and source check fail', async () => {
  const diagnostics = []
  await assert.rejects(
    async () => {
      try {
        throw null
      } finally {
        await finalizeJourneyEvidence({
          failure: null,
          diagnose: async () => {
            throw null
          },
          verifySources: async () => {
            throw new Error('sources changed')
          },
          secondary: (entry) => diagnostics.push(entry),
        })
      }
    },
    (error) => error === null,
  )
  assert.deepEqual(
    diagnostics.map(({ label }) => label),
    ['failure trace', 'source stability'],
  )
  assert.equal(diagnostics[0].error, 'null')
  assert.match(diagnostics[1].error, /sources changed/)
})
