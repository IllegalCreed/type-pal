import assert from 'node:assert/strict'
import { hike, runHike } from './guiyin-hike.mjs'
import { mountainFights } from './mountain-hike.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { exitGate } from './yangzhou-exit-gate.mjs'

assert.deepEqual(exitGate.end, { scene: 's105', position: [74, 60], facing: 'up' })
// L15455 and L21288 change the field track. No combatant on the road.
// Start checking the first s102 automatic actions on its initial reveal.
export const northRoad = {
  ...hike(exitGate, {
    fragment: '082',
    name: 'yangzhou-north-road',
    endEvent: 'reach-toad-mountain',
    music: 8,
    ranges: [
      ['s105', 1964, 1967, 'map-095'],
      ['s102', 1879, 1903, 'map-097'],
    ],
    legs: [['north-road', 'U21 R2 U14 L6 U3 L12 U13 R20 U3 R3 U8 R8 U12 R9', 's102', [104, 68]]],
    step: ['right', 'R1', [105, 68], 'right'],
    fights: { ...mountainFights(102), encounters: [], triggerOwners: [] },
  }),
  traceConfig: 'scripts/e2e/yangzhou.config.mts',
  visits: [],
  crossing: {
    gates: [[1964, 15479]],
    entries: [21287],
    lengths: [134],
    tracks: [8, 35],
    contacts: [[]],
  },
}
export function runNorthRoad(args = process.argv.slice(2), live) {
  return runHike(northRoad, args, live)
}
if (directStoryCommand(import.meta.url)) await runNorthRoad()
