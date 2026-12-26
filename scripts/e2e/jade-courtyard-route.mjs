import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { sha256 } from './browser-journey.mjs'
import { JADE_END, readGateStart } from './jade-gate-route.mjs'
import { readSuzhouCheckpoint } from './suzhou-checkpoint.mjs'

// Only the accepted 041 verify reports carry the temple gate checkpoint. The
// separate capture and the fresh-context probe must never advance this chain.
const accepted = {
  game: '6f6e85f2476373503c3879cec0fc6a7a0f14b14e84d209722974968b7589264a',
  reforge: 'f72fbf5e39b9ccaf6d59ff48d3f6f7956bf8bfb11bc0955c3bd6eebbe6d9fc4c',
}
export async function readCourtyardStart(engine, from) {
  const report = resolve(from)
  const bytes = await readFile(report)
  const reportSha256 = sha256(bytes)
  const rebuilt = reportSha256 !== accepted[engine]
  const r = JSON.parse(bytes)
  if (rebuilt) {
    assert.equal(engine, 'reforge')
    assert.equal(r.dependencies.definition.entry, 'scripts/e2e/jade-gate.mjs')
    const prior = await readGateStart(engine, r.predecessor.report)
    assert.deepEqual(r.predecessor, prior.predecessor)
  }
  assert.deepEqual(
    [
      r.engine,
      r.fragment,
      r.profile,
      r.status,
      r.checks.terminalRestore,
      r.persistence.freshContext,
      r.checkpointWorld,
    ],
    [engine, '041', 'verify', 'passed', 'passed', true, { ...JADE_END, controlReturned: true }],
  )
  const predecessor = { report, reportSha256, sha256: r.checkpoint.sha256, rebuilt }
  return { predecessor, original: await readSuzhouCheckpoint(predecessor, engine, '041') }
}
const keys = { U: 'ArrowUp', D: 'ArrowDown', L: 'ArrowLeft', R: 'ArrowRight' }
const leg = (id, scene, start, moves, dest, position, mode = 'ready') => ({
  id,
  scene,
  start,
  holds: moves.split(' ').map((s) => [keys[s[0]], Number(s.slice(1))]),
  completion: { scene: dest, position, mode },
})

export const COURTYARD_SCENES = ['s056', 's058']
export const HALL_END = { scene: 's058', position: [84, 42], facing: 'left' }
export const HALL_LEGS = [
  leg('reach-quarrel', 's056', JADE_END.position, 'U12 L4 U13', 's056', [99, 13], 'dialogue'),
  leg('ask-zhizhang', 's056', [97, 7], 'U1', 's056', [97, 6]),
  leg('ask-guard', 's056', [97, 6], 'R6 U5', 's056', [103, 1]),
  leg('enter-hall', 's056', [103, 1], 'L7 D2 L28', 's058', [131, 44]),
  leg('ask-disciple', 's058', [131, 44], 'L24 D10 R4', 's058', [111, 54]),
  leg('approach-zhize', 's058', [111, 54], 'L5 U12 L18', 's058', [88, 42], 'dialogue'),
  leg('stand-before-abbot', 's058', [88, 42], 'L4', 's058', HALL_END.position),
]
export const HALL_FRESH = leg('hall-readback', 's058', HALL_END.position, 'D1', 's058', [84, 43])
export const HALL_BEATS = [
  95, 119, 138, 185, 233, 251, 268, 296, 314, 369, 386, 445, 461, 494, 512, 529, 584, 602, 647, 676,
  705, 813, 831, 855, 914,
]
