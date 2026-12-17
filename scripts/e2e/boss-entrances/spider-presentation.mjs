import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import { speaker } from './dialogue.mjs'

export function checkSpiderForeground(spec, events, trigger, cue, launch) {
  const paint = events.filter(
    ({ kind, order, surface }) =>
      kind === 'paint' && surface === 'world' && order > trigger.order && order < launch.order,
  )
  const warning = paint.find(
    ({ box }) => box?.text === '月如～小心！' && box.phase.startsWith('waiting'),
  )
  assert(warning && warning.order < cue.order, 'the warning was painted before 182 started')
  const [col, row, height] = spec.contact
  const movement = [0.5, 1, 1.5, 2].map((delta) => {
    const frame = paint.find(
      (event) =>
        event.order > cue.order && isDeepStrictEqual(event.position, [col + delta, row, height]),
    )
    assert(frame, `missing painted spider nudge ${delta} cells from contact`)
    return frame
  })
  const speech = paint.find(
    ({ box, order }) => order > movement.at(-1).order && speaker(box?.speaker) === '黑蜘蛛',
  )
  assert(speech, 'missing the spider dialogue after the fourth nudge')
  const observed = [cue, ...movement, speech]
  assert(observed.slice(1).every((event, i) => event.order > observed[i].order))
  const intervals = observed.slice(1).map((event, i) => event.atMs - observed[i].atMs)
  const expected = [400, 100, 100, 100, 200]
  const samplingTolerance = [90, 44, 44, 44, 60]
  for (const [i, duration] of intervals.entries()) {
    assert(
      Math.abs(duration - expected[i]) <= samplingTolerance[i],
      `Black Spider foreground beat ${i + 1}: ${duration.toFixed(1)} ms, original ${expected[i]} ms`,
    )
  }
  const spiderPosition = ({ actors }) =>
    actors.find(({ id, state }) => id === 'e2347' && state === 1)?.position
  const spiderSteps = []
  for (const frame of paint) {
    if (frame.order <= cue.order || frame.order > speech.order) continue
    const position = spiderPosition(frame)
    if (position && !isDeepStrictEqual(spiderSteps.at(-1)?.position, position))
      spiderSteps.push({ atMs: frame.atMs, position })
  }
  const originalSpiderPath = [
    [61.125, 25.125, 0],
    [61.375, 25.375, 0],
    [61.875, 25.875, 0],
    [62.625, 26.625, 0],
    [63.625, 27.625, 0],
    [64.75, 28.75, 0],
    [65.875, 29.875, 0],
    [67, 31, 0],
  ]
  assert.deepEqual(
    movement.map(spiderPosition),
    originalSpiderPath.slice(3, 7),
    'Black Spider pose drawn in the same frame as each party nudge',
  )
  assert.deepEqual(
    spiderSteps.map(({ position }) => position),
    originalSpiderPath,
  )
  assert.deepEqual(spiderPosition(speech), originalSpiderPath.at(-1))
  const firstSpiderStep = spiderSteps[0].atMs - cue.atMs
  assert(
    Math.abs(firstSpiderStep - 100) <= 50,
    `Black Spider starts moving after the first world tick: ${firstSpiderStep.toFixed(1)} ms`,
  )
  return {
    intervalsMs: intervals,
    soundAtMs: cue.atMs,
    spiderSteps,
    movement: movement.map((frame) => ({
      atMs: frame.atMs,
      position: frame.position,
      spiderPosition: spiderPosition(frame),
    })),
    speechAtMs: speech.atMs,
    speechSpiderPosition: spiderPosition(speech),
  }
}
