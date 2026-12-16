import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { patrolMotionReceipts, readPatrolCycles } from './patrol-counter-input.mjs'
import { verifyRestoredAutomaticActivations } from './restored-automatic-cycle.mjs'

// Opt-in diagnostic on immutable real recordings. This never publishes acceptance.
const [path, ...extra] = process.argv.slice(2)
assert(path && !extra.length, 'usage: restored-cursor-provenance-counter.mjs 005_ACCEPTANCE')
const { game, reforge, bindings } = await readPatrolCycles(path)
const binding = bindings.find((b) => b.scene === 's004' && b.entity === 'e91')
assert(binding, 'actual restored e91 binding required')
const receipts = patrolMotionReceipts(reforge, binding)
const positive = verifyRestoredAutomaticActivations(game, reforge, binding, receipts)
const replaceCause = (trace, cause, fields) => ({
  ...trace,
  causes: trace.causes.with(trace.causes.indexOf(cause), { ...cause, ...fields }),
})
const sourceCall = binding.sourceCalls[0]
for (const order of [sourceCall.from, sourceCall.to]) {
  const row = game.causes.find((e) => e.order === order)
  assert(row, 'counter needs the actual source invocation pair')
  for (const key of ['sceneVisit', 'actor', 'batchId']) {
    assert(Number.isSafeInteger(row[key]))
    const invalid = replaceCause(game, row, { [key]: row[key] + 1 })
    assert.throws(
      () => verifyRestoredAutomaticActivations(invalid, reforge, binding, receipts),
      /restored source pair differs from its actor, visit or batch/,
    )
  }
}
// End may be observed after entering the next scene. The original
// invocation still owns it, independently of the current view.
const end = reforge.causes.find((e) => e.phase === 'run-ended' && e.runId === binding.runs[0].runId)
assert(end, 'counter needs the actual prior cancellation')
for (const key of ['runnerId', 'activityId']) {
  assert(Number.isSafeInteger(end[key]))
  const unrelated = replaceCause(reforge, end, { [key]: end[key] + 1 })
  assert.throws(
    () => verifyRestoredAutomaticActivations(game, unrelated, binding, receipts),
    /loop control receipt changed invocation identity/,
  )
}
const run = reforge.causes.find(
  (e) => e.phase === 'run-started' && e.runId === positive.restorations[0].runId,
)
const capture = reforge.causes.find(
  (e) => e.phase === 'runtime-captured' && e.order === positive.restorations[0].capture,
)
const cursor = capture.saved.automatic.e91.cursor
assert(same(cursor.resume, run.resume), 'counter does not use actual restoration')
const changed = structuredClone(cursor)
changed.resume.frames[1].index -= 1
assert(changed.resume.frames[1].index >= 0, 'actual loop has no alternate occurrence')
const pathFor = (value) => [
  value.at.stage,
  ...value.resume.frames.flatMap((frame, index, frames) =>
    index < frames.length - 1 ? [frame.index, 'body'] : [frame.index],
  ),
]
const oldPath = pathFor(cursor)
const newPath = pathFor(changed)
// Change every carried snapshot/cursor/resume/path consistently, while retaining
// the independent source actor and the capture's own live pose observation.
const replace = (value) => {
  if (!value || typeof value !== 'object') return value
  if (value.behavior && value.at && value.resume && same(value, cursor)) return changed
  if (value.digest && value.frames && same(value, cursor.resume)) return changed.resume
  if (Array.isArray(value)) return value.map(replace)
  return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, replace(child)]))
}
const variant = {
  ...reforge,
  causes: reforge.causes.map((event) => {
    if (event.order < capture.order) return event
    const altered = replace(event)
    if (event.runId === run.runId && same(event.occurrence?.path, oldPath))
      altered.occurrence.path = newPath
    return event === capture ? { ...altered, poses: event.poses } : altered
  }),
  events: reforge.events.map((event) => (event.order > capture.order ? replace(event) : event)),
}
const carried = patrolMotionReceipts(variant, binding)
assert.throws(
  () => verifyRestoredAutomaticActivations(game, variant, binding, carried),
  /saved cursor differs from its latest source actor observation/,
)
console.log(
  JSON.stringify({
    kind: 'restored-cursor-provenance-counter',
    scope: 'diagnostic only; immutable archived raw; no acceptance',
    positive: positive.restorations,
    mutation: { capture: capture.order, oldPath, newPath, digest: cursor.resume.digest },
    handoffs: 'proved',
    result: 'rejected-by-independent-source-cursor',
  }),
)
