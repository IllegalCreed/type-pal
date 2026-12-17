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

  checkKeyEdges(engine === 'game' ? trace.native : trace, actions)
}

function checkKeyEdges({ inputs, timeOrigin }, actions) {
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

function checkCooldown({ samples, secondContact, afterExpiry = [] }) {
  assert.deepEqual(
    samples.map(({ remaining }) => remaining),
    Array.from({ length: 16 }, (_, i) => 15 - i),
    'escape cooldown steps',
  )
  const observations = [...samples, ...afterExpiry]
  if (secondContact) observations.push(secondContact)
  for (const [i, event] of observations.entries()) {
    assert(
      Number.isFinite(event.atMs) &&
        event.atMs >= 0 &&
        Number.isSafeInteger(event.tick) &&
        event.tick >= 0,
      'invalid cooldown clock',
    )
    if (!i) continue
    const previous = observations[i - 1]
    // Fleeing and returning to the menu may advance Game's frame counter before
    // the first decrement. Thereafter every world tick has one witness.
    assert(event.atMs > previous.atMs, 'cooldown time order')
    assert(
      i === 1 ? event.tick > previous.tick : event.tick === previous.tick + 1,
      'cooldown tick sequence',
    )
  }
}

export function assertBeeEscapeTrace(trace, engine, actions, row) {
  const game = engine === 'game'
  const { moves, restores, errors, overflow, native, cooldown } = trace
  if (game)
    assertWorldTimeline({ ...native, moves, restores, errors, overflow }, [
      ...gameLists,
      'escapeRolls',
      'escapeLabels',
      'escapeSound',
    ])
  else assertWorldTimeline(trace, ['events', 'handoff', 'inputs'])
  const raw = game ? native : trace
  checkKeyEdges(raw, actions)
  assert.deepEqual(
    row.attemptedMenus,
    Array.from({ length: row.attempts }, (_, i) => `${i + 1}:0`),
    'party escape menu turns',
  )
  const departure = row.exitKey
    ? [
        [row.exitKey, 'down', 'world-escape-departure'],
        [row.exitKey, 'up', 'world-escape-departure'],
      ]
    : [
        ['Escape', 'press', 'world-control'],
        ['Escape', 'press', 'world-control'],
      ]
  assert.deepEqual(
    actions
      .filter(({ scope }) => scope === 'story')
      .map(({ key, kind, phase }) => [key, kind, phase]),
    [
      ['ArrowRight', 'down', 'world-approach'],
      ['ArrowRight', 'up', 'world-approach'],
      ...Array.from({ length: row.attempts }, () => ['KeyQ', 'press', 'battle-escape']),
      ...departure,
    ],
    'escape input sequence',
  )
  const sounds = game
    ? native.escapeSound
    : trace.events.filter(({ kind }) => kind === 'escape-sound')
  assert.deepEqual(
    sounds.map(({ track, audioContextState, seconds }) => [
      track,
      audioContextState,
      Number.isFinite(seconds) && seconds > 0,
    ]),
    [[45, 'running', true]],
    'playable escape sound',
  )
  checkCooldown(cooldown)
}
