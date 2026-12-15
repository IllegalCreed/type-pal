import assert from 'node:assert/strict'

export function continuousJourneyBudget(fragments, hold = false) {
  assert(
    Number.isInteger(fragments) && fragments > 0 && fragments <= 24,
    'invalid chapter fragment count',
  )
  return hold ? 12 * 60 * 60 * 1000 : fragments * 240_000
}
