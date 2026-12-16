import assert from 'node:assert/strict'
import { scopeNpcStoryTrace } from './npc-story-scope.mjs'
import { comparePatrol, readPatrolPair } from './patrol-counter-input.mjs'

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
// Borrow a different, already drawn frame from the same sprite and visit.
// Keep the actual dimensions so that resource validation alone cannot reject it.
function sameSizeFramePair(trace, scope) {
  const previous = new Map()
  for (const event of trace.events) {
    if (
      event.kind !== 'actor-render' ||
      event.id !== 'e93' ||
      event.scene !== 's004' ||
      event.source !== 'render:world' ||
      event.state.drawStatus !== 'drawn' ||
      event.order <= scope.afterOrder ||
      event.order > scope.throughOrder
    )
      continue
    const { resourceAssetId, geometry, frame, frameResourceId } = event.state
    if (!Number.isSafeInteger(frameResourceId) || !Number.isSafeInteger(frame)) continue
    const key = JSON.stringify([event.sceneVisit, resourceAssetId, geometry.worldRect.slice(2)])
    const earlier = previous.get(key)
    if (
      earlier &&
      earlier.state.frame !== frame &&
      earlier.order < event.order &&
      earlier.state.frameResourceId < event.order
    )
      return { draw: event, replacement: earlier }
    previous.set(key, event)
  }
  assert.fail('need two differently indexed, equally sized e93 draws in one visit')
}
const { draw, replacement } = sameSizeFramePair(reforge.rawTrace, reforge.trace.renderScope)
const variant = {
  ...reforge.rawTrace,
  events: reforge.rawTrace.events.map((event) =>
    event === draw
      ? {
          ...event,
          state: {
            ...event.state,
            frame: replacement.state.frame,
            frameResourceId: replacement.state.frameResourceId,
          },
        }
      : event,
  ),
}
const scoped = scopeNpcStoryTrace(variant, reforge.report.storyScope)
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
