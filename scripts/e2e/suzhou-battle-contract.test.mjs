import assert from 'node:assert/strict'
import { test } from 'node:test'
import { verifyEntryBands } from './suzhou-battle-contract.mjs'

test('each of the six reveal bands belongs to the transition before the command menu', () => {
  const source = { order: 1, atMs: 10, pixels: [10, 11, 12, 13, 14, 15] }
  const end = { order: 9, atMs: 500, pixels: [20, 21, 22, 23, 24, 25] }
  const menu = { order: 10, atMs: 510 }
  // Per-lane digests stand in for the native observer. Each row is the
  // complete submitted picture at one step, including the unchanged lanes.
  const rows = [
    [10, 11, 12, 13, 14, 15],
    [20, 11, 12, 13, 14, 15],
    [20, 11, 12, 23, 14, 15],
    [20, 21, 12, 23, 14, 15],
    [20, 21, 12, 23, 14, 25],
    [20, 21, 22, 23, 14, 25],
    [20, 21, 22, 23, 24, 25],
  ].map((pixels, band) => ({ band, pixels, order: 2 + band, atMs: 20 + 60 * band }))
  const check = (bands, complete = end) =>
    verifyEntryBands(
      (kind) => (kind === 'entry-band' ? bands : []),
      (kind) => ({ 'entry-source': source, 'entry-complete': complete })[kind],
      menu,
    )
  assert.equal(check(rows), source)
  assert.throws(() => check(rows.with(6, { ...rows[6], order: 11 })), /battle reveal order/)
  assert.throws(() => check(rows.with(4, { ...rows[4], atMs: 199 })), /battle reveal order/)
  assert.throws(() => check(rows, { ...end, pixels: [...end.pixels, 26] }), /six lanes/)
  assert.throws(() => check(rows.with(2, { ...rows[2], pixels: rows[1].pixels })), /reveal band 2/)
})
