import assert from 'node:assert/strict'
import { comparePatrol, readPatrolPair } from './patrol-counter-input.mjs'
import { substitutePatrolFrame } from './patrol-draw-counterexample.mjs'

// A legal resource frame is not evidence of the effect that selected it.
// This opt-in raw mutation never writes a recording or publishes acceptance.
const [path, ...extra] = process.argv.slice(2)
assert(path && !extra.length, 'usage: automatic-draw-counter.mjs 005_ACCEPTANCE')
const { game, reforge } = await readPatrolPair(path)
const { comparison: baseline } = await comparePatrol(game, reforge.trace, reforge.rawTrace)
assert.equal(baseline.storyTiming.status, 'passed')
assert.deepEqual(
  baseline.findings.filter((e) => e.id === 'e93'),
  [],
)
assert(
  baseline.acceptedDifferences.some(
    (e) => e.id === 'e93' && e.type === 'causal-automatic-language-progress',
  ),
  'baseline never exercised the causal automatic language certificate',
)
const {
  draw,
  replacement,
  trace: scoped,
  rawTrace: variant,
} = substitutePatrolFrame(reforge, 'e93')
const { comparison: rejected, resourceProof } = await comparePatrol(game, scoped, variant)
assert(
  rejected.storyTiming.errors.some((error) =>
    error.includes('e93: incorrect actual rendered frame'),
  ),
  `counter must fail the independent drawn-frame oracle: ${JSON.stringify(rejected.storyTiming.errors)}`,
)
const findings = rejected.findings.filter((e) => e.id === 'e93')
assert(findings.length, 'wrong actual draw was accepted')
assert(
  !rejected.acceptedDifferences.some(
    (e) => e.id === 'e93' && e.type === 'causal-automatic-language-progress',
  ),
  'wrong draw acquired a causal language certificate',
)
console.log(
  JSON.stringify({
    kind: 'automatic-draw-counter',
    scope: 'diagnostic only; immutable archived raw; no acceptance',
    baseline: { storyTiming: baseline.storyTiming.status, entityFindings: 0 },
    mutation: {
      order: draw.order,
      renderId: draw.renderId,
      from: draw.state.frame,
      to: replacement.state.frame,
    },
    resourceProof,
    result: 'rejected',
    causalErrors: rejected.storyTiming.errors,
    findings: findings.map(({ type, id, field }) => ({ type, id, field })),
  }),
)
