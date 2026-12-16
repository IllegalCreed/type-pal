import assert from 'node:assert/strict'
import { scopeNpcStoryTrace } from './npc-story-scope.mjs'
import { comparePatrol, readPatrolPair } from './patrol-counter-input.mjs'

// Perturb one observation per actor, keeping the patrol commands, draws and
// clocks intact. Only the in-memory trace changes, never the recording.
const [path, ...extra] = process.argv.slice(2)
assert(path && !extra.length, 'usage: automatic-state-counter.mjs 005_ACCEPTANCE')
const { game, reforge } = await readPatrolPair(path)
const { comparison: baseline } = await comparePatrol(game, reforge.trace, reforge.rawTrace)
assert.deepEqual(baseline.findings, [])
const changes = [
  { id: 'e85', field: 'state', before: 2, after: 1 },
  { id: 'e86', field: 'sprite', before: 49, after: 51 },
  { id: 'e89', field: 'visible', before: true, after: false },
]
const replacements = new Map()
const { afterOrder, throughOrder } = reforge.trace.renderScope
for (const { id, field, before, after } of changes) {
  assert(
    baseline.acceptedDifferences.some(
      (receipt) => receipt.id === id && receipt.type === 'causal-automatic-language-progress',
    ),
    `no patrol progress receipt for ${id}`,
  )
  const event = reforge.rawTrace.events.find(
    (row) =>
      row.kind === 'actor' &&
      row.id === id &&
      row.scene === 's004' &&
      row.source === 'commit:refreshRuntimeProjection' &&
      row.order > afterOrder &&
      row.order < throughOrder,
  )
  assert(event, `missing projection for ${id}`)
  assert.equal(event.state[field], before)
  replacements.set(event, { ...event, state: { ...event.state, [field]: after } })
}
const variant = {
  ...reforge.rawTrace,
  events: reforge.rawTrace.events.map((event) => replacements.get(event) ?? event),
}
const scoped = scopeNpcStoryTrace(variant, reforge.report.storyScope)
const { comparison, resourceProof } = await comparePatrol(game, scoped, variant)
assert.equal(comparison.storyTiming.status, 'passed', 'only actor observations should change')
for (const { id, field, before, after } of changes) {
  assert.deepEqual(comparison.game.actors[id].fields[field], [before])
  assert.deepEqual(comparison.reforge.actors[id].fields[field], [before, after, before])
}
const rejected = comparison.findings
  .filter((row) => row.type === 'actor-field')
  .map(({ id, field }) => `${id}.${field}`)
  .sort()
assert.deepEqual(rejected, ['e85.state', 'e86.sprite', 'e89.visible'])
console.log(
  JSON.stringify({
    kind: 'automatic-state-counter',
    scope: 'diagnostic only',
    traces: [game.traceSha256, reforge.traceSha256],
    orders: [...replacements.keys()].map((event) => event.order),
    resourceProof,
    rejected,
  }),
)
