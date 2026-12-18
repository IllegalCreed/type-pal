import { expect, test } from 'vitest'
import { areEntityPositionsNear, interactionRank } from './entity-proximity.js'

const origin = { col: 1, row: 1, height: 0 }
test.each([
  [0, 0, true],
  [0.499, 0, true],
  [-0.499, 0.499, true],
  [0.5, 0, false],
  [0, -0.5, false],
  [-0.5, 0.5, false],
  [0.501, 0, false],
] as const)('planar distance (%s,%s) preserves the strict half-grid boundary', (col, row, expected) => {
  const target = { col: origin.col + col, row: origin.row + row, height: 100 }
  expect(areEntityPositionsNear(origin, target, 0.5)).toBe(expected)
})
test('missing entities and zero radius fail without using a visibility or height fallback', () => {
  expect(areEntityPositionsNear(undefined, origin, 1)).toBe(false)
  expect(areEntityPositionsNear(origin, undefined, 1)).toBe(false)
  expect(areEntityPositionsNear(origin, origin, 0)).toBe(false)
})

test('manual search looks past a bystander to the stall and reaches across the counter', () => {
  const player = { col: 96, row: 12, height: 0 }
  const stall = { col: 98, row: 12, height: 0 }
  const neighbour = { col: 96, row: 11, height: 0 }
  expect(interactionRank(player, 'right', stall, 2)).toBe(4)
  expect(interactionRank(player, 'right', neighbour, 2)).toBe(Infinity)
  expect(interactionRank(player, 'left', stall, 2)).toBe(Infinity)
  const counter = { col: 67, row: 8, height: 0 }
  const seller = { ...counter, row: 4 }
  expect(interactionRank(counter, 'up', seller, 3)).toBe(10)
  expect(interactionRank(counter, 'up', seller, 2)).toBe(Infinity)
})

test('front, vertical flank, horizontal flank and the next row have distinct precedence', () => {
  const rank = (col: number, row: number, range = 2) =>
    interactionRank(origin, 'down', { col, row, height: 0 }, range)
  expect([rank(1, 2), rank(2, 2), rank(0, 2), rank(1, 3)]).toEqual([1, 2, 3, 4])
  expect(rank(0, 2, 1)).toBe(Infinity)
  expect(rank(2, 2, 1)).toBe(2)
  expect(rank(1.25, 2)).toBe(1)
})
