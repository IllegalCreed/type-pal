import { describe, expect, test } from 'vitest'
import { foot, pos } from './__tests__/motion-plan-fixture.js'
import {
  COLLISION_EPSILON,
  motionFootprintsOverlap,
  motionSweepsConflict,
  motionTerrainSweepBlocked,
} from './motion-geometry.js'

describe('entity motion continuous geometry', () => {
  test('footprint uses L-infinity distance, ignores height, and allows exact adjacency', () => {
    expect(motionFootprintsOverlap(pos(0), pos(1, 0, 99))).toBe(false)
    expect(motionFootprintsOverlap(pos(0), pos(1 - COLLISION_EPSILON))).toBe(false)
    expect(motionFootprintsOverlap(pos(0), pos(1 - COLLISION_EPSILON * 2, 0, 99))).toBe(true)
    expect(motionFootprintsOverlap(pos(0), pos(0, 0, 99))).toBe(true)
    expect(motionFootprintsOverlap(pos(0), pos(0.5, 1))).toBe(false)
    expect(motionFootprintsOverlap(pos(0), pos(0.5, 0.75, 99))).toBe(true)
  })

  test('exact swept check catches swap and perpendicular crossing', () => {
    expect(motionSweepsConflict(pos(0), pos(1), foot, pos(1), pos(0), foot)).toBe(true)
    expect(motionSweepsConflict(pos(-1), pos(1), foot, pos(0, -1), pos(0, 1), foot)).toBe(true)
  })

  test('same-speed convoy at exact one-grid spacing stays valid', () => {
    expect(motionSweepsConflict(pos(0), pos(0.375), foot, pos(1), pos(1.375), foot)).toBe(false)
  })

  test('different-speed pursuit that closes below one grid is rejected', () => {
    expect(motionSweepsConflict(pos(0), pos(1), foot, pos(1.5), pos(1.75), foot)).toBe(true)
  })

  test('terrain sweep samples run/snap segments at no more than 0.25 grid', () => {
    const visited: number[] = []
    const blocked = motionTerrainSweepBlocked(pos(0), pos(1), foot, (point) => {
      visited.push(point.col)
      return point.col === 0.5
    })
    expect(blocked).toBe(true)
    expect(visited).toEqual([0.25, 0.5])
  })

  test.each([
    0.25, 0.375,
  ])('pre-existing full overlap can escape monotonically by %s', (quantum) => {
    expect(motionSweepsConflict(pos(0), pos(quantum), foot, pos(0), pos(0), foot)).toBe(false)
  })

  test('partial overlap can move outward, but not hold distance or dip inward first', () => {
    expect(motionSweepsConflict(pos(0), pos(-0.25), foot, pos(0.5), pos(0.5), foot)).toBe(false)
    expect(motionSweepsConflict(pos(0), pos(0.25), foot, pos(0.5), pos(0.5), foot)).toBe(true)
    expect(motionSweepsConflict(pos(0), pos(0.25), foot, pos(0.5), pos(0.75), foot)).toBe(true)
    // It ends farther away, but first travels through the blocker.
    expect(motionSweepsConflict(pos(0), pos(1.5), foot, pos(0.5), pos(0.5), foot)).toBe(true)
  })

  test('compound footprints ignore their internal overlap and block on any external member', () => {
    const cluster = [
      { dcol: 0, drow: 0 },
      { dcol: 0.5, drow: 0 },
    ]
    expect(motionSweepsConflict(pos(0), pos(0), cluster, pos(1.5), pos(1.5), foot)).toBe(false)
    expect(motionSweepsConflict(pos(0), pos(0.25), cluster, pos(1.5), pos(1.5), foot)).toBe(true)
  })

  test('compound escape allows one old overlap to improve while another holds steady', () => {
    const cluster = [
      { dcol: 0, drow: 0 },
      { dcol: 0, drow: 1 },
    ]
    expect(
      motionSweepsConflict(pos(0, 0), pos(0, -0.25), cluster, pos(0.5, 0.5), pos(0.5, 0.5), foot),
    ).toBe(false)
  })
})
