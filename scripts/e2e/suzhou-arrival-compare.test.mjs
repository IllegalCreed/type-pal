import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizeInk } from './suzhou-arrival/world-paint.mjs'
import { inspectPaintedSuzhouRide } from './suzhou-arrival-compare.mjs'

const source = {
  3501: { operands: [39, 75, 0] },
  3510: { opcode: 0x3f, operands: [30, 66, 0] },
}

function voyageFrame(index) {
  const position = [1248 - index * 4, 1200 - index * 2]
  return {
    id: index,
    atMs: index === 0 ? 0 : 300 + 100 * index,
    painted: true,
    darkBackdrop: false,
    darkImage: false,
    effects: { held: false, blackHold: false },
    ink: [],
    slots: [],
    world: {
      scene: 's005',
      camera: [position[0] - 160, position[1] - 112],
      cast: [
        { id: 'e126', asset: 231, position, frame: 0, facing: 'down' },
        {
          id: 'party',
          asset: 232,
          position: [...position],
          frame: 0,
          facing: index ? 'left' : 'down',
        },
      ],
    },
  }
}

function inspectVoyage(mutate = () => {}) {
  const rows = Array.from({ length: 72 }, (_, index) => voyageFrame(index))
  const native = new Map(rows.map((row) => [row.id, { renderId: row.id + 1, order: row.id + 2 }]))
  const findings = []
  mutate(rows, native)
  const ride = inspectPaintedSuzhouRide(rows, native, source, (issue) => findings.push(issue))
  return { findings, ride }
}

test('the visible voyage ends one beat before the committed source landing', () => {
  const { findings, ride } = inspectVoyage()
  assert.deepEqual(findings, [])
  assert.deepEqual(ride.points.at(-1).position, [964, 1058])
  assert.deepEqual(ride.goal, [960, 1056])
  const added = inspectVoyage((rows, native) => {
    rows.push(voyageFrame(72))
    native.set(72, { renderId: 73, order: 74 })
  })
  assert.deepEqual(added.findings, [
    'missing-or-wrong-painted-suzhou-boat-steps',
    'wrong-painted-suzhou-boat-cadence',
  ])
})

test('an individual rendered beat needs its original time, actor seat and native submission', () => {
  const misplaced = inspectVoyage((rows) => {
    rows[30].world.cast[0].position = [1120, 1140]
  })
  assert.deepEqual(misplaced.findings, ['wrong-painted-suzhou-boat-seat-or-world'])
  const delayed = inspectVoyage((rows) => {
    rows[50].atMs += 60
  })
  assert.deepEqual(delayed.findings, ['wrong-painted-suzhou-boat-cadence'])
  const detached = inspectVoyage((_rows, native) => native.delete(25))
  assert.deepEqual(detached.findings, ['missing-or-wrong-painted-suzhou-boat-steps'])
})

test('dialogue ink distinguishes literal speaker names from registered translations', () => {
  const title = [['title', 'constructor', 36, 8]]
  assert.deepEqual(normalizeInk(title, {}), [['title', 'constructor', 36, 8]])
  assert.deepEqual(normalizeInk(title, { constructor: '船家：' }), [['title', '船家', 36, 8]])
})
