import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inspectPaintedSuzhouRide } from './suzhou-arrival-compare.mjs'

const source = {
  3501: { operands: [39, 75, 0] },
  3510: { opcode: 0x3f, operands: [30, 66, 0] },
}

function beat(index) {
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

function verify(mutate = () => {}) {
  const rows = Array.from({ length: 72 }, (_, index) => beat(index))
  const native = new Map(rows.map((row) => [row.id, { renderId: row.id + 1, order: row.id + 2 }]))
  const findings = []
  mutate(rows, native)
  const ride = inspectPaintedSuzhouRide(rows, native, source, (issue) => findings.push(issue))
  return { findings, ride }
}

test('the visible voyage ends one beat before the committed source landing', () => {
  const { findings, ride } = verify()
  assert.deepEqual(findings, [])
  assert.deepEqual(ride.points.at(-1).position, [964, 1058])
  assert.deepEqual(ride.goal, [960, 1056])
  const added = verify((rows, native) => {
    rows.push(beat(72))
    native.set(72, { renderId: 73, order: 74 })
  })
  assert(added.findings.includes('missing-or-wrong-painted-suzhou-boat-steps'))
})

test('an individual rendered beat needs its original time, actor seat and native submission', () => {
  const individualPose = verify((rows) => {
    rows[30].world.cast[0].position = [1120, 1140]
    rows[50].atMs += 60
  })
  assert(individualPose.findings.includes('wrong-painted-suzhou-boat-seat-or-world'))
  assert(individualPose.findings.includes('wrong-painted-suzhou-boat-cadence'))
  const detached = verify((_rows, native) => native.delete(25))
  assert(detached.findings.includes('missing-or-wrong-painted-suzhou-boat-steps'))
})
