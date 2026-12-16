import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { scopeNpcStoryTrace } from './npc-story-scope.mjs'
import { movementTransitions } from './npc-transition-contract.mjs'
import { comparePatrol, readPatrolPair } from './patrol-counter-input.mjs'

const [path, ...extra] = process.argv.slice(2)
assert(path && !extra.length, 'usage: authored-route-counter.mjs 005_ACCEPTANCE')
const { game, reforge } = await readPatrolPair(path)
const { comparison: baseline } = await comparePatrol(game, reforge.trace, reforge.rawTrace)
assert.equal(baseline.storyTiming.status, 'passed')
assert(
  baseline.acceptedDifferences.some(
    (proof) => proof.id === 'e84' && proof.type === 'causal-authored-route-progress',
  ),
  'positive actual route never exercised certificate',
)
assert.deepEqual(
  baseline.findings.filter((finding) => finding.id === 'e84'),
  [],
)
const moves = movementTransitions(reforge.trace, 'e84', 's004')
// Shift just the shared point between two adjacent quarter steps. A new
// recording can have a different number of approach steps before this leg.
const index = moves.findIndex((move, i) => {
  const next = moves[i + 1]
  return (
    next &&
    next.sceneVisit === move.sceneVisit &&
    same(move.to, next.from) &&
    same(move.delta, [0, 0.25]) &&
    same(next.delta, [0, 0.25])
  )
})
assert(index >= 0, 'need adjacent quarter steps on the same patrol leg')
const move = moves[index],
  next = moves[index + 1]
const actor = reforge.rawTrace.events.find((event) => event.order === move.order)
assert(actor?.kind === 'actor' && actor.id === 'e84')
const variant = {
  ...reforge.rawTrace,
  events: reforge.rawTrace.events.map((event) => {
    if (
      event.kind !== 'actor' ||
      event.id !== 'e84' ||
      event.sceneVisit !== actor.sceneVisit ||
      event.order < actor.order ||
      event.order > next.order
    )
      return event
    const result = structuredClone(event)
    for (const field of ['state', 'before']) {
      if (same(result[field]?.position, actor.state.position)) result[field].position[1] += 0.125
    }
    return result
  }),
}
const scoped = scopeNpcStoryTrace(variant, reforge.report.storyScope)
const changed = movementTransitions(scoped, 'e84', 's004')
const stride = changed.slice(index, index + 2).map((step) => step.delta[1])
assert.deepEqual(stride, [0.375, 0.125])
assert.deepEqual(changed[index].to, changed[index + 1].from)
assert.deepEqual(changed[index].from, move.from)
assert.deepEqual(changed[index + 1].to, next.to)
const directions = (steps) => steps.map((event) => event.delta.map(Math.sign))
assert.deepEqual(directions(changed), directions(moves))
assert.deepEqual(changed[0].from, moves[0].from)
assert.deepEqual(changed.at(-1).to, moves.at(-1).to)
assert.deepEqual(
  variant.events.filter((event) => event.kind === 'actor-render'),
  reforge.rawTrace.events.filter((event) => event.kind === 'actor-render'),
)
const { comparison: rejected } = await comparePatrol(game, scoped, variant)
assert(
  rejected.storyTiming.errors.some((error) =>
    error.includes('motion differs from exact authored stride'),
  ),
  JSON.stringify(rejected.storyTiming.errors),
)
assert(
  !rejected.acceptedDifferences.some(
    (proof) => proof.id === 'e84' && proof.type === 'causal-authored-route-progress',
  ),
)
assert(
  rejected.findings.some(
    (finding) => finding.id === 'e84' && finding.field === 'movement-leg-alignment',
  ),
)
console.log(
  JSON.stringify({
    kind: 'authored-route-counter',
    scope: 'diagnostic archived raw only; no acceptance',
    baseline: { entity: 'e84', findings: 0 },
    mutation: { order: actor.order, stride },
    retained: [
      'compact directions',
      'initial/terminal position',
      'every actual draw and legal resource',
    ],
    errors: rejected.storyTiming.errors,
    result: 'rejected',
  }),
)
