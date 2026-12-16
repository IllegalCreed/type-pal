import assert from 'node:assert/strict'
import { readPatrolCycles } from './patrol-counter-input.mjs'
import { verifyMultiVisitStationaryCycle } from './stationary-automatic-cycle.mjs'

// Cross-visit controls need the complete recording, including restarts in
// the same visit. The first-visit diagnostic deliberately cuts these off.
const [path, ...extra] = process.argv.slice(2)
assert(path && !extra.length, 'usage: stationary-visit-counter.mjs 005_ACCEPTANCE')
const { game, reforge, bindings } = await readPatrolCycles(path)
const verify = (binding, trace = reforge) => verifyMultiVisitStationaryCycle(game, trace, binding)
const proved = ['e85', 'e86', 'e87', 'e88', 'e89', 'e90'].map((entity) => {
  const binding = bindings.find((b) => b.entity === entity && b.scene === 's004')
  assert(binding, 'missing multi-visit stationary recording')
  const receipt = verify(binding)
  assert(new Set(receipt.visits).size > 1, 'expected a return to the scene')
  return receipt
})
const binding = bindings.find((b) => b.entity === 'e85' && b.scene === 's004')
const start = reforge.causes.find(
  (e) => e.phase === 'run-started' && e.runId === binding.runs[0].runId,
)
const seed = reforge.events.find((e) => e.order === start.poses[binding.entity].commitOrder)
const next = reforge.events.find(
  (e) =>
    e.kind === 'actor' &&
    e.sceneVisit === start.sceneVisit &&
    e.id === binding.entity &&
    e.order > start.order,
)
assert(seed?.kind === 'actor' && next, 'expected separate seed and live observation')
const rejected = []
function reject(label, cause, check) {
  assert.throws(check, cause, label)
  rejected.push(label)
}
function changeProof(label, cause, mutate) {
  const altered = structuredClone(binding)
  mutate(altered)
  reject(label, cause, () => verify(altered))
}
function changeActor(label, cause, original, change) {
  const event = structuredClone(original)
  change(event)
  const variant = {
    ...reforge,
    events: reforge.events.with(reforge.events.indexOf(original), event),
  }
  reject(label, cause, () => verify(binding, variant))
}
changeProof('different run', /stationary run binding changed/, (b) => {
  b.runs[0].runId++
})
changeProof('missing run', /stationary run count differs/, (b) => {
  b.runs.pop()
})
changeProof('borrowed visit', /stationary run binding changed/, (b) => {
  b.runs[0].sceneVisit++
})
changeProof('different leaf', /stationary authored proof detached from actual leaf/, (b) => {
  b.runs[0].leaves[0].occurrence++
})
changeProof('missing source call', /stationary source call omitted/, (b) => {
  b.sourceCalls.shift()
})
changeProof('wrong source return', /stationary source call detached/, (b) => {
  b.sourceCalls[0].to++
})
changeProof('wrong authored render', /stationary draw proof detached/, (b) => {
  b.draws[0].renderId++
})
changeProof('wrong source order', /stationary draw proof detached/, (b) => {
  b.gameDraws[0].order++
})
changeProof('duplicated render', /stationary draw proof repeats/, (b) => {
  b.draws[1] = b.draws[0]
})
changeActor('seed from another scene', /stationary activation borrowed a pose/, seed, (e) => {
  e.scene = 's003'
})
changeActor('unexplained displacement', /multi-visit stationary actor changed/, next, (e) => {
  e.state.position[0]++
})
console.log(JSON.stringify({ scope: '005 diagnostic only', proved, rejected }))
