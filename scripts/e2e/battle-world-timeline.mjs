import assert from 'node:assert/strict'

// One page owns one recorder. seq counts entries within an individual list,
// order counts every append across all the lists on that page.
export function assertWorldTimeline(trace, lists) {
  assert(Number.isFinite(trace.timeOrigin) && trace.timeOrigin > 0, 'missing page time origin')
  assert.deepEqual(trace.errors, [])
  assert.equal(trace.overflow, false)
  const events = []
  for (const name of lists) {
    const entries = trace[name]
    for (const [index, entry] of entries.entries()) {
      assert(
        entry.seq === index && (!index || entry.order > entries[index - 1].order),
        `invalid native ${name} order`,
      )
      events.push(entry)
    }
  }
  events.sort((a, b) => a.order - b.order)
  let previous = 0
  for (const [index, { order, atMs }] of events.entries()) {
    assert.equal(order, index, 'incomplete native event order')
    assert(Number.isFinite(atMs) && atMs >= previous, 'invalid native time order')
    previous = atMs
  }
}
