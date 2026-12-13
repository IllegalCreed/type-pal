import assert from 'node:assert/strict'

/** Bind local order to the actual browser's continuous causal sequence.
 * Keep this projection out of local scene, movement and frame comparisons.
 */
export function extendContinuousCausalWindow(prefix, report, raw, bridge) {
  const { causalRange: range, fragment, engine, first } = report
  assert.equal(range?.fragment, fragment, 'causal interval belongs to a different fragment')
  assert(Number.isSafeInteger(range?.first) && Number.isSafeInteger(range?.last))
  assert.equal(
    raw.causes.length,
    range.last - range.first + 1,
    'raw causal interval length differs',
  )
  const check = (events, offset) => {
    for (const [i, event] of events.entries()) {
      assert.equal(event.engine, engine, 'causal event belongs to a different engine')
      assert.equal(event.chapterCauseOrder, offset + i, 'causal interval order skipped or repeated')
      assert(Number.isFinite(event.atMs), 'causal event lacks native time')
      if (i) assert(event.atMs >= events[i - 1].atMs, 'causal native time went backwards')
    }
  }
  check(raw.causes, range.first)
  const cut = report.storyScope
    ? raw.causes.findLastIndex((event) => event.order <= report.storyScope.end.afterOrder)
    : raw.causes.length - 1
  assert(cut >= 0, 'fragment lacks in-scope causes')
  if (!prefix) {
    assert.deepEqual(
      [fragment, range.first, bridge],
      ['001', 0, undefined],
      'missing start of continuous causal run',
    )
    return {
      fragment,
      engine,
      document: first.document,
      address: first.address,
      observations: raw.causes,
      throughOrdinal: range.last,
      storyThroughOrdinal: raw.causes[cut].chapterCauseOrder,
    }
  }
  assert.deepEqual(
    [engine, first.document, first.address],
    [prefix.engine, prefix.document, prefix.address],
    'causal prefix is from another browser run',
  )
  assert.deepEqual(
    [bridge?.document, bridge?.from, bridge?.to, bridge?.afterOrdinal, bridge?.throughOrdinal],
    [first.document, prefix.fragment, fragment, prefix.throughOrdinal, range.first - 1],
    'causal bridge does not join the two actual fragments',
  )
  const tail = bridge.causes
  assert(Array.isArray(tail), 'missing explicit causal bridge rows')
  assert.equal(tail.length, range.first - prefix.throughOrdinal - 1, 'causal bridge length differs')
  check(tail, prefix.throughOrdinal + 1)
  const previousTime = prefix.observations.at(-1).atMs
  const nextTime = raw.causes[0].atMs
  assert(previousTime <= (tail[0]?.atMs ?? nextTime), 'causal bridge precedes previous raw')
  assert((tail.at(-1)?.atMs ?? previousTime) <= nextTime, 'causal bridge crossed next raw')
  return {
    ...prefix,
    fragment,
    observations: [...prefix.observations, ...tail, ...raw.causes],
    throughOrdinal: range.last,
    storyThroughOrdinal: raw.causes[cut].chapterCauseOrder,
  }
}

/** The existing state machines use `order`, while the source rows keep local order. */
export function continuousCausalOwnerTrace(window) {
  return {
    causes: window.observations.slice(0, window.storyThroughOrdinal + 1).map((event) => ({
      ...event,
      sourceOrder: event.order,
      order: event.chapterCauseOrder,
    })),
  }
}

/** Earlier native records retain their identity without competing with local draw orders. */
export function continuousRuntimeHistory(window, raw, previous) {
  const first = raw.causes[0].chapterCauseOrder
  assert(first > 0 && window.observations[first] === raw.causes[0])
  assert(
    previous?.raw.causes.every((event) => window.observations[event.chapterCauseOrder] === event),
  )
  return {
    previous,
    document: window.document,
    address: window.address,
    causes: window.observations.slice(0, first).map((event, index) => ({
      ...event,
      order: index - first,
    })),
  }
}
