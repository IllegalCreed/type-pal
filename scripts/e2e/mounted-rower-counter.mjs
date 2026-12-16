import assert from 'node:assert/strict'
import { verifyMountedRowerDraws } from './mounted-rower-contract.mjs'
import { scopeNpcStoryTrace } from './npc-story-scope.mjs'
import {
  compareNpcStateTraces,
  movementFrameParity,
  readNpcTrace,
  renderedPoseEvidence,
} from './npc-transition-contract.mjs'
import { checkSpriteResources } from './sprite-resource-contract.mjs'

const paths = process.argv.slice(2)
assert.equal(paths.length, 2, 'usage: mounted-rower-counter.mjs GAME_006 REFORGE_006')
const [game, reforge] = await Promise.all(paths.map(readNpcTrace))
assert.equal(game.report.fragment, '006')
assert.equal(reforge.report.fragment, '006')
const resources = await checkSpriteResources(reforge.trace, 'reforge', process.cwd())
assert.equal(resources.status, 'proved')
const compare = (trace, raw) =>
  compareNpcStateTraces(game.trace, trace, '006', {
    rawGame: game.rawTrace,
    rawReforge: raw,
    frameCounts: resources.frameCounts,
  })
const baseline = compare(reforge.trace, reforge.rawTrace)
assert.equal(baseline.storyTiming.status, 'passed')
assert.deepEqual(baseline.findings, [])
// The stroke proof runs even when all first draws agree. Only unequal
// progress produces an accepted difference in the full comparison.
const rower = baseline.storyTiming.mountedRower
assert.equal(rower?.status, 'proved', 'actual mounted frame proof was never exercised')
assert.equal(rower.entity, 'e117')
const frames = movementFrameParity(game.trace, reforge.trace, rower.entity, rower.scene, false)
assert.equal(frames.missing, false)
assert.equal(frames.reforge.length, rower.terminal.steps.length - 1)
const differences = baseline.acceptedDifferences.filter(
  (proof) => proof.id === rower.entity && proof.type === 'causal-mounted-rower-frame-progress',
)
assert.deepEqual(
  differences.map(({ evidence }) => evidence),
  frames.equal ? [] : [rower],
)
console.log(
  JSON.stringify({
    kind: 'mounted-rower-counter',
    positive: 'full actual comparison: zero findings',
    movements: frames.reforge.length,
    equalFrames: frames.equal,
    scope: 'diagnostic only; no acceptance',
  }),
)
const draws = reforge.rawTrace.events.filter(
  (event) =>
    event.kind === 'actor-render' &&
    event.scene === rower.scene &&
    event.sceneVisit === rower.terminal.sceneVisit &&
    event.id === rower.entity,
)
const replacement = draws.find((event) => event.state.frame === 1)
assert(replacement, 'missing the first drawn stroke')
const draw = draws.find(
  (event) =>
    event.order > replacement.order &&
    event.state.frame === 0 &&
    frames.reforge.some((step) => step.draw?.renderId === event.renderId),
)
assert(draw, 'counter requires a later first draw of a movement')
assert.deepEqual(
  draw.state.geometry.worldRect.slice(2),
  replacement.state.geometry.worldRect.slice(2),
  'counter must keep real draw dimensions',
)
const variant = {
  ...reforge.rawTrace,
  events: reforge.rawTrace.events.map((event) =>
    event === draw
      ? {
          ...event,
          state: { ...event.state, frame: 1, frameResourceId: replacement.state.frameResourceId },
        }
      : event,
  ),
}
const scoped = scopeNpcStoryTrace(variant, reforge.report.storyScope)
const legal = await checkSpriteResources(scoped, 'reforge', process.cwd())
assert.equal(legal.status, 'proved')
assert.throws(
  () => verifyMountedRowerDraws(scoped, renderedPoseEvidence),
  /actual draw differs from latest same-visit actor frame/,
)
const rejected = compare(scoped, variant)
assert.equal(rejected.storyTiming.status, 'needs-review')
assert(
  !rejected.acceptedDifferences.some(
    (proof) => proof.type === 'causal-mounted-rower-frame-progress',
  ),
)
assert(
  rejected.findings.some((finding) => finding.id === 'e117' && finding.field === 'movement-frame'),
)
console.log(
  JSON.stringify({
    kind: 'mounted-rower-counter',
    scope: 'diagnostic only; no acceptance',
    reports: [game, reforge].map((value) => ({
      report: value.reportSha256,
      raw: value.traceSha256,
    })),
    mutation: { order: draw.order, from: 0, to: 1, render: draw.renderId },
    retained: [
      'actual legal frame resource',
      'draw geometry',
      'every actor/effect/run/slot/wait',
      'all movement endpoints',
    ],
    errors: rejected.storyTiming.errors,
    result: 'rejected',
  }),
)
