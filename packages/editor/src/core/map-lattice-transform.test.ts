import { latticeCenter } from '@type-pal/reforge'
import { describe, expect, test } from 'vitest'
import {
  nudgeIsometricLattice,
  relativeLatticeOffset,
  resolveRelativeLatticeOffset,
} from './map-lattice-transform.js'

describe('isometric lattice displacement', () => {
  test.each([
    ['left', { row: 2, col: 3 }, { row: 1, col: 2 }, { x: -16, y: -8 }],
    ['up', { row: 2, col: 3 }, { row: 1, col: 3 }, { x: 16, y: -8 }],
    ['down', { row: 2, col: 3 }, { row: 3, col: 2 }, { x: -16, y: 8 }],
    ['right', { row: 2, col: 3 }, { row: 3, col: 3 }, { x: 16, y: 8 }],
    ['left', { row: 3, col: 3 }, { row: 2, col: 3 }, { x: -16, y: -8 }],
    ['up', { row: 3, col: 3 }, { row: 2, col: 4 }, { x: 16, y: -8 }],
    ['down', { row: 3, col: 3 }, { row: 4, col: 3 }, { x: -16, y: 8 }],
    ['right', { row: 3, col: 3 }, { row: 4, col: 4 }, { x: 16, y: 8 }],
  ] as const)('沿 %s 从 %j 移动到相邻菱形格', (direction, anchor, expected, pixelDelta) => {
    const actual = nudgeIsometricLattice(anchor, direction)
    expect(actual).toEqual(expected)
    const from = latticeCenter(anchor)
    const to = latticeCenter(actual)
    expect({ x: to.x - from.x, y: to.y - from.y }).toEqual(pixelDelta)
  })

  test.each([
    [
      { row: 0, col: 0 },
      { row: 1, col: 0 },
      { row: 3, col: 2 },
      { row: 4, col: 3 },
    ],
    [
      { row: 1, col: 1 },
      { row: 2, col: 1 },
      { row: 4, col: 3 },
      { row: 5, col: 2 },
    ],
  ])('将 %j 到 %j 的位移移到 %j 后保持像素差', (anchor, point, target, expected) => {
    const offset = relativeLatticeOffset(point, anchor)
    const resolved = resolveRelativeLatticeOffset(target, offset)
    expect(resolved).toEqual(expected)
    const original = latticeCenter(point)
    const sourceOrigin = latticeCenter(anchor)
    const destination = latticeCenter(resolved)
    const targetOrigin = latticeCenter(target)
    expect({
      x: destination.x - targetOrigin.x,
      y: destination.y - targetOrigin.y,
    }).toEqual({ x: original.x - sourceOrigin.x, y: original.y - sourceOrigin.y })
  })
})
