import assert from 'node:assert/strict'
import { bough } from './miao-bough.mjs'
import { ride } from './miao-flight.mjs'
import { canopyRange } from './miao-treetops.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { branch, point } from './yangzhou-visits.mjs'

// The second perch is already in range on release from the branch.
// Let both native scans run. No extra input or checkpoint at [97,26].
const scene = 's192'
const spec = branch(bough, {
  fragment: '169',
  name: 'miao-second-flight',
  endEvent: 'left-e3299',
  track: 70,
  ranges: [canopyRange],
  visits: [],
  legs: [['cross-3271', 'D7 L9 D8 R3 D6 L1 D5 L6 U5', [54, -15], 3271]],
  end: point(scene, 54, -15, 'right'),
  step: ['R1', [55, -15], 'right'],
})
spec.contacts[0].push(3299)
spec.walks[0].cameraCheckpoint = { scene, x: 944, y: 552 }
export const secondLift = { ...spec, bird: 3299 }
if (directStoryCommand(import.meta.url)) {
  const [id, ...args] = process.argv.slice(2)
  assert.equal(id, secondLift.fragment)
  await ride(secondLift, args)
}
