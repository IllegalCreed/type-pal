import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inspectDealerLanding } from './suzhou-arrival-compare.mjs'

function verifyDealerLanding(change = () => {}) {
  const input = {
    commit: { order: 4, atMs: 100, tick: 10, sceneVisit: 2 },
    turn: { order: 8, atMs: 198, tick: 11, sceneVisit: 2 },
    keydown: { order: 2 },
  }
  const row = {
    id: 101,
    atMs: 104,
    painted: true,
    darkBackdrop: false,
    darkImage: false,
    effects: { held: false, blackHold: false },
    slots: [],
    ink: [],
    world: {
      scene: 's005',
      camera: [960, 1120],
      cast: [
        { id: 'party', asset: 2, position: [1120, 1232], facing: 'up', frame: 6 },
        { id: 'party-member-1', asset: 3, position: [1072, 1256], facing: 'up', frame: 6 },
        { id: 'e125', asset: 40, position: [1168, 1208], facing: 'right', frame: 3 },
      ],
    },
  }
  const draw = { order: 6, tick: 10, sceneVisit: 2 }
  const rows = [row]
  change({ input, row, draw, rows })
  const findings = []
  const receipt = inspectDealerLanding(rows, new Map([[row.id, draw]]), input, (issue) =>
    findings.push(issue),
  )
  return { findings, receipt }
}

test('the dock retains the same original dealer pose in a native landing frame before the next world tick', () => {
  const { findings, receipt } = verifyDealerLanding()
  assert.deepEqual(findings, [])
  assert.deepEqual(receipt.frames, [{ frame: 101, atMs: 104, drawOrder: 6 }])
})

test('the dealer approach rejects skipping the landing, turning too early, or delaying the turn two ticks', () => {
  for (const mutate of [
    ({ rows }) => rows.pop(),
    ({ row }) => Object.assign(row.world.cast[2], { facing: 'down', frame: 0 }),
    ({ input }) => {
      input.turn.tick = 10
    },
    ({ input }) => {
      input.turn.tick = 12
    },
    ({ draw }) => {
      // Even one extra old pose after the beat advanced is wrong, regardless of wall time.
      draw.tick = 11
    },
  ]) {
    assert.deepEqual(verifyDealerLanding(mutate).findings, [
      'missing-or-wrong-dealer-landing-before-turn',
    ])
  }
})

test('the dealer approach rejects a misplaced, obscured, or unbound dealer landing submission', () => {
  for (const mutate of [
    ({ row }) => {
      row.world.cast[0].position = [1104, 1240]
    },
    ({ row }) => {
      row.world.camera = [944, 1128]
    },
    ({ row }) => {
      row.world.cast[1].frame = 7
    },
    ({ row }) => {
      row.effects.blackHold = true
    },
    ({ row }) => {
      row.slots = [{ slot: 'top' }]
    },
    ({ draw }) => {
      draw.sceneVisit = 1
    },
    ({ draw }) => {
      draw.order = 3
    },
    ({ input }) => {
      input.keydown = null
    },
  ]) {
    assert.deepEqual(verifyDealerLanding(mutate).findings, [
      'missing-or-wrong-dealer-landing-before-turn',
    ])
  }
})
