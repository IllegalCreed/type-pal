import assert from 'node:assert/strict'
import test from 'node:test'
import { continuousJourneyBudget } from './continuous-action-policy.mjs'

test('the chapter driver budgets four minutes per fragment or twelve hours for a held run', () => {
  assert.equal(continuousJourneyBudget(1), 240000)
  assert.equal(continuousJourneyBudget(6), 1440000)
  assert.equal(continuousJourneyBudget(24), 5760000)
  assert.equal(continuousJourneyBudget(1, true), 43200000)
  for (const count of [0, 1.5, 25])
    assert.throws(() => continuousJourneyBudget(count, true), /invalid chapter fragment count/)
})
