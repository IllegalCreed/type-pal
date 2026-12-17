import assert from 'node:assert/strict'
import {
  assertWorldTimeline,
  assertWorldTimes,
  orderedWorldEvents,
} from './battle-world-timeline.mjs'

const gameLists = [
  'restores',
  'moves',
  'rng',
  'slots',
  'frames',
  'commands',
  'handoff',
  'inputs',
  'music',
  'ambient',
]

function checkGameVictory(trace) {
  const { moves, restores, errors, overflow, native } = trace
  const events = orderedWorldEvents({ ...native, moves, restores, errors, overflow }, gameLists)
  // The winning frame keeps its draw time. Game appends it as the frozen source
  // only on the next draw, possibly after the victory music has already stopped.
  const sources = native.handoff.filter(({ stage }) => stage === 'battle-source')
  assert.equal(sources.length, 1, 'one frozen battle source draw')
  const [source] = sources
  const next = native.handoff[source.seq + 1]
  assert(
    next?.stage === 'fade-out' && source.draw + 1 === next.draw,
    'battle source draw must immediately precede the transition',
  )
  assertWorldTimes(native.handoff)
  assertWorldTimes(events.filter((row) => row !== source))
}

export function assertBeeVictoryTrace(trace, engine, actions) {
  if (engine === 'game') checkGameVictory(trace)
  else assertWorldTimeline(trace, ['events', 'handoff', 'inputs'])

  const { inputs, timeOrigin } = engine === 'game' ? trace.native : trace
  const edges = actions
    .filter(({ scope }) => scope === 'story')
    .flatMap((key) => (key.kind === 'press' ? key.execution.dispatches : [key]))
  assert.equal(inputs.length, edges.length, 'native bee input edge count')
  for (const [index, input] of inputs.entries()) {
    const edge = edges[index]
    assert.deepEqual([input.kind, input.code], [edge.kind, edge.key], 'native bee input edge')
    assert(
      Number.isFinite(input.eventTimeStamp) &&
        input.eventTimeStamp >= 0 &&
        input.eventTimeStamp <= input.atMs,
      'invalid native key event time',
    )
    // Host receipts use integer wall time. Browser times are relative to the page.
    const received = timeOrigin + input.atMs
    assert(
      received >= edge.atMs - 2 && received <= edge.execution.completedAtMs + 2,
      'native input edge outside dispatch',
    )
  }
}
