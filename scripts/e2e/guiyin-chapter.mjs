import assert from 'node:assert/strict'
import { approach, runApproach } from './guiyin-approach.mjs'
import { crossing, runCrossing } from './guiyin-crossing.mjs'
import { elder, runElder } from './guiyin-elder.mjs'
import { fork, runGuiyinFork } from './guiyin-fork.mjs'
import { gate, runGate } from './guiyin-gate.mjs'
import { hall, runHall } from './guiyin-hall.mjs'
import { hillside, runHillside } from './guiyin-hillside.mjs'
import { maze, runMaze } from './guiyin-maze.mjs'
import { outpost, runOutpost } from './guiyin-outpost.mjs'
import { outskirts, runOutskirts } from './guiyin-outskirts.mjs'
import { rescue, runGuiyinRescue } from './guiyin-rescue.mjs'
import { ridge, runRidge } from './guiyin-ridge.mjs'
import { runTunnel, tunnel } from './guiyin-tunnel.mjs'

// One ordered list binds each real driver and its existing standalone check.
// Reaching the foot of the hill is still a prefix, even on map 078.
export const guiyinMain = [
  [rescue, runGuiyinRescue, 'rescue'],
  [fork, runGuiyinFork, 'hike'],
  [outpost, runOutpost, 'outpost'],
  [approach, runApproach, 'hike'],
  [crossing, runCrossing, 'hike'],
  [ridge, runRidge, 'hike'],
  [gate, runGate, 'hike'],
  [maze, runMaze, 'hike'],
  [hall, runHall, 'hike'],
  [elder, runElder, 'elder'],
  [tunnel, runTunnel, 'hike'],
  [hillside, runHillside, 'hike'],
  [outskirts, runOutskirts, 'hike'],
]
export const guiyinEntry = guiyinMain[0][0]
export const guiyinDrivers = new Map()
for (const [index, [spec, driver]] of guiyinMain.entries()) {
  assert.equal(spec.fragment, String(53 + index).padStart(3, '0'))
  assert.equal(typeof driver, 'function')
  if (index) assert.deepEqual(spec.start, guiyinMain[index - 1][0].end)
  if (index) assert.equal(spec.startEvent, guiyinMain[index - 1][0].endEvent)
  assert(!Object.hasOwn(spec.maps, 's079'), 'city outside this chapter')
  guiyinDrivers.set(spec.fragment, driver)
}

export function outskirtsGoal(spec) {
  if (spec.endEvent !== 'outside-yangzhou') return
  assert.deepEqual(spec.end, { scene: 's083', position: [101, -7], facing: 'up' })
  const { end, freshStep: step, freshFacing, maps } = spec
  assert.deepEqual([maps.s083, step.scene, step.start], ['map-078', 's083', end.position])
  assert.deepEqual([step.completion.scene, step.completion.mode], ['s083', 'ready'])
  assert.notDeepEqual(step.completion.position, end.position)
  assert(['left', 'right', 'up', 'down'].includes(freshFacing))
  return spec
}

export const guiyinGoal = outskirtsGoal(guiyinMain.at(-1)[0])
assert.equal(guiyinGoal, outskirts)
export function guiyinPlan(last = guiyinGoal.fragment) {
  const keys = [...guiyinDrivers.keys()]
  assert(guiyinDrivers.has(last), 'unregistered Guiyin terminal')
  return keys.slice(0, keys.indexOf(last) + 1)
}

// e1571 runs L12958. The step after restoring the endpoint is also required
// to stay outside the city, even if a transition would otherwise return.
export function verifyOutskirts(trace, game) {
  assert.deepEqual(
    [trace.final.control, trace.final.routeReady, trace.final.routeDialogue, trace.final.scene],
    [true, true, false, 's083'],
  )
  assert(
    trace.worldRenders.some(({ scene }) => scene === 's083'),
    'missing outskirts paint',
  )
  assert(!trace.worldRenders.some(({ scene }) => scene === 's079'), 'city painted')
  assert(
    !trace.causes.some((e) =>
      game
        ? e.phase === 'command' && e.channel === 'trigger' && (e.actor === 1571 || e.ip === 12958)
        : e.phase === 'run-started' && e.author?.entity === 'e1571',
    ),
    'city entrance triggered',
  )
}
