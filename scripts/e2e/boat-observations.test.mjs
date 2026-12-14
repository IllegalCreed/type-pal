import assert from 'node:assert/strict'
import test from 'node:test'
import { compareBoatObservations, summarizeBoatMotion } from './boat-observations.mjs'

const sample = (dx, dy, facing = 'up') => ({
  position: [1472 + dx, 1200 + dy],
  e116: [1440 + dx, 1248 + dy],
  e117: [1372 + dx, 1250 + dy],
  facing,
})

const gameRide = () => [sample(0, 0), sample(16, -8), sample(32, -16), sample(48, -24)]
// Independent map-space observations; no second implementation of the coordinate transform.
const gridRide = () =>
  [0, 1, 2, 3].map((step) => ({
    position: [121, 29 - step, 0],
    e116: [123, 33 - step, 0],
    e117: [121, 35.25 - step, 0],
    facing: 'up',
  }))

test('boat observations normalize both coordinate models and expose every relative drift', () => {
  const game = gameRide()
  const reforge = gridRide()
  const expected = {
    samples: 3,
    start: [123, 33],
    end: [123, 30],
    partyOffsets: [[-2, -4]],
    rowerOffsets: [[-2, 2.25]],
    facings: ['up'],
  }
  assert.deepEqual(summarizeBoatMotion(game), expected)
  assert.deepEqual(summarizeBoatMotion(reforge), expected)
  reforge[2].e117[0] += 1
  assert.deepEqual(summarizeBoatMotion(reforge).rowerOffsets, [
    [-2, 2.25],
    [-1, 2.25],
    [-2, 2.25],
  ])
  assert.throws(
    () => summarizeBoatMotion([sample(0, 0), sample(0, 0), sample(0, 0)]),
    /never moved/,
  )
  assert.throws(() => summarizeBoatMotion(game.map((s) => ({ ...s, e117: null }))), /missing e117/)
})

test('independent pass labels cannot hide missing counsel, rower drift or wrong ride facing', () => {
  const left = {
    rows: ['dlg.342', 'dlg.366', 'dlg.546'],
    arrivalScene: 's014',
    motion: summarizeBoatMotion(gameRide()),
  }
  const right = {
    rows: ['dlg.342', 'dlg.366', 'dlg.546'],
    arrivalScene: 's014',
    motion: summarizeBoatMotion(gridRide()),
  }
  assert.equal(compareBoatObservations(left, right).status, 'passed')
  right.rows.splice(1, 1)
  right.motion.rowerOffsets.push([0, 0])
  right.motion.facings = ['down']
  assert.deepEqual(
    compareBoatObservations(left, right).findings.map((f) => f.id),
    ['dialogue.sequence', 'boat.rower-relative-offset', 'boat.ride-facing'],
  )
})

test('a wrong boat endpoint fails even when every rider offset and facing matches', () => {
  const observed = (samples) => ({
    rows: ['dlg.546'],
    arrivalScene: 's014',
    motion: summarizeBoatMotion(samples),
  })
  const game = observed(gameRide())
  const candidate = observed([sample(0, 0), sample(16, -8), sample(32, -16), sample(48, -32)])
  assert.deepEqual(candidate.motion.partyOffsets, game.motion.partyOffsets)
  assert.deepEqual(candidate.motion.rowerOffsets, game.motion.rowerOffsets)
  assert.deepEqual(candidate.motion.facings, game.motion.facings)
  assert.deepEqual(
    compareBoatObservations(game, candidate).findings.map((f) => f.id),
    ['boat.route-end'],
  )
})
