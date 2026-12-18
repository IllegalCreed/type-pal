import assert from 'node:assert/strict'
import test from 'node:test'
import { hasFenceRejections } from './side-stories/fence-collision.mjs'

// At s004 (102,79) a left step reaches the carpenter on an otherwise walkable cell.
function gameStep(tick) {
  return {
    atMs: tick * 100,
    tick,
    scene: 4,
    facing: 'left',
    from: [368, 1448],
    to: [352, 1440],
    accepted: false,
    terrainOpen: true,
    occupiedBy: [{ id: 112, x: 352, y: 1440, sState: 2 }],
  }
}

test('Game requires a complete hold with distinct ticks and walkable terrain', () => {
  const rows = [gameStep(11), gameStep(12), gameStep(13)]
  assert.equal(hasFenceRejections('game', rows), true)
  assert.equal(hasFenceRejections('game', [rows[0], rows[0], rows[2]]), false)
  assert.equal(
    hasFenceRejections('game', [...rows, { ...gameStep(14), terrainOpen: false }]),
    false,
  )
  rows.length = 4 // A sparse tail is skipped by Array.every.
  assert.equal(hasFenceRejections('game', rows), false)
})

test('a null step in a JSON receipt is a rejected hold', () => {
  assert.equal(hasFenceRejections('game', [gameStep(11), null, gameStep(13)]), false)
})

test('Reforge must report the same blocking actor on every attempt, including the last', () => {
  const cell = { col: 102, row: 79, height: 0 }
  const rows = [11, 12, 13].map((worldTick) => ({
    atMs: worldTick * 100,
    worldTick,
    scene: 's004',
    actor: '0:party',
    source: 'player',
    outcome: 'blocked',
    blockReason: 'actor:1:e112',
    from: cell,
    to: cell,
    proposed: { ...cell, col: 101 },
  }))
  assert.equal(hasFenceRejections('reforge', rows), true)
  rows[2].blockReason = 'actor:1:e113'
  assert.equal(hasFenceRejections('reforge', rows), false)
})
