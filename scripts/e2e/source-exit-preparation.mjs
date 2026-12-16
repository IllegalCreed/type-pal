import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { isNextWorldDraw } from './scene-draw-boundary.mjs'

export function oneExitReceipt(rows, message) {
  assert.equal(rows.length, 1, message)
  return rows[0]
}

// The source runner can end after the destination has become current.
// Callers separately check which visit each phase must belong to.
export function sameExitCommand(row, command) {
  return (
    row.runId === command.runId &&
    row.activityId === command.activityId &&
    row.runnerId === command.runnerId &&
    equal(row.occurrence, command.occurrence)
  )
}

export function sourceFrameCadence(from, through, events, draws, inSource) {
  const first = from.clock.frameId
  const last = through.clock.frameId
  assert(Number.isSafeInteger(first) && Number.isSafeInteger(last) && last >= first)
  const inWindow = (row) => row.clock?.frameId >= first && row.clock?.frameId <= last
  const clocks = events.filter((row) => row.phase === 'clock' && inWindow(row))
  const beats = events.filter((row) => row.phase === 'cadence' && inWindow(row))
  assert.equal(clocks.length, last - first + 1, 'source preparation lacks native frame clocks')
  assert.equal(beats.length, clocks.length, 'source preparation lacks native world cadence')
  const paints = draws.filter(
    (draw) =>
      draw.causalFrame?.frameId >= first &&
      draw.causalFrame?.frameId <= last &&
      draw.order < through.order,
  )
  const expected = paints.at(-1)?.causalFrame.frameId === last ? beats.length : beats.length - 1
  assert.equal(paints.length, expected, 'source preparation is missing an old-world paint')
  for (const [i, beat] of beats.entries()) {
    const clock = clocks[i]
    const paint = paints[i]
    assert(
      inSource(clock) &&
        inSource(beat) &&
        clock.order < beat.order &&
        beat.clock.frameId === first + i &&
        equal(clock.clock, beat.clock) &&
        beat.clock.engine === 'reforge' &&
        !beat.clock.frozen &&
        !beat.clock.stepping,
      'source preparation cadence was detached from its native clock or visit',
    )
    if (paint) {
      assert(
        inSource(paint) && beat.order < paint.order && equal(paint.causalFrame, beat.clock),
        'source preparation borrowed a different source paint',
      )
      assert.equal(
        paint.tick,
        beat.after?.tick,
        'source preparation draw used a different world beat',
      )
      if (i)
        assert(
          isNextWorldDraw(paints[i - 1], paint),
          'source preparation lost an intervening paint',
        )
    }
  }
  assert.deepEqual(
    beats[0].clock,
    from.clock,
    'source preparation start is detached from the clock',
  )
  assert.deepEqual(
    beats.at(-1).clock,
    through.clock,
    'source preparation end is detached from the clock',
  )
  return beats
}

export function sourceResourceIO(command, begin, events, inSource) {
  assert(sameExitCommand(command, begin), 'source fade changed its actual command owner')
  const related = events.filter(
    (event) =>
      event.runId === command.runId &&
      event.occurrence?.id === command.occurrence.id &&
      event.phase.startsWith('work-io-'),
  )
  const io = oneExitReceipt(
    related.filter((event) => event.phase === 'work-io-start'),
    'source exit lacks actual resource preparation',
  )
  const loaded = oneExitReceipt(
    events.filter((event) => event.phase === 'work-io-end' && event.workId === io.workId),
    'source exit resource preparation lacks one matched settlement',
  )
  assert(
    Number.isSafeInteger(io.workId) &&
      related.length === 2 &&
      [io, loaded].every(
        (row) => sameExitCommand(row, command) && inSource(row) && row.aborted === false,
      ) &&
      command.order < io.order &&
      io.order < loaded.order &&
      loaded.order < begin.order,
    'source exit resource preparation changed its native command, visit or lifetime',
  )
  assert.deepEqual(
    command.clock,
    io.clock,
    'source exit resource preparation missed its command frame',
  )
  assert.deepEqual(
    loaded.clock,
    begin.clock,
    'source fade missed the actual resource settlement frame',
  )
  return { io, loaded }
}
