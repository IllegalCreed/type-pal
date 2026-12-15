import assert from 'node:assert/strict'

/** Associate each actual draw with the real frame that produced it. */
export function verifyOpeningDrawClocks(events, worldRenders) {
  const clocks = events.filter((event) => event.phase === 'clock')
  let index = -1
  for (const draw of worldRenders) {
    while (index + 1 < clocks.length && clocks[index + 1].order < draw.order) index++
    assert(index >= 0 && draw.causalFrame, 'world draw lacks a causal frame')
    assert.deepEqual(
      draw.causalFrame,
      clocks[index].clock,
      'world draw belongs to a different causal frame',
    )
  }
}

/** Explain delivery jitter only across complete visible world paints in real time. */
export function verifyReforgeWorldPaintInterval(trace, first, last) {
  assert(first && last && first.order < last.order, 'missing native interval endpoints')
  const interval = trace.worldRenders.filter(
    (draw) => draw.order >= first.order && draw.order <= last.order,
  )
  assert.equal(interval[0], first, 'native interval start is detached')
  assert.equal(interval.at(-1), last, 'native interval end is detached')
  verifyOpeningDrawClocks(trace.causes, interval)
  for (const [index, draw] of interval.entries()) {
    const clock = draw.causalFrame
    assert.equal(draw.scene, first.scene, 'native interval crossed scenes')
    assert.equal(draw.sceneVisit, first.sceneVisit, 'native interval crossed scene visits')
    assert.equal(clock.engine, 'reforge')
    assert(!clock.frozen && !clock.stepping, 'native interval stopped normal time')
    assert(
      Number.isFinite(clock.now) &&
        Number.isFinite(clock.realNow) &&
        Number.isFinite(draw.atMs) &&
        draw.atMs >= clock.realNow,
      'native paint lacks its real and gameplay clocks',
    )
    if (!index) continue
    const previous = interval[index - 1]
    const step = clock.realNow - previous.causalFrame.realNow
    const elapsed = clock.now - previous.causalFrame.now
    assert.equal(clock.frameId, previous.causalFrame.frameId + 1, 'missing intervening world paint')
    // Reforge caps GameplayClock at 100ms. A lost real update or a frame still not
    // drawn after one native beat is visible, regardless of the active script clock.
    assert(step > 0 && step <= 100 && Math.abs(step - elapsed) < 0.000001, 'native frame stalled')
    assert(draw.atMs >= previous.atMs, 'world paint clock moved backwards')
    assert(draw.atMs - previous.atMs <= 100, 'world paint stalled')
  }
  return {
    activeMs: last.causalFrame.now - first.causalFrame.now,
    drawMs: last.atMs - first.atMs,
    frames: interval.length,
  }
}

/** Check real movement eligibility against gameplay time, then require each owed step.
 * This does not compare browser draw counts or introduce an elapsed-time tolerance.
 */
export function verifyOpeningMotionCadence(
  events,
  worldRenders,
  movement,
  fromOrder,
  throughOrder,
) {
  const cadence = events.filter(
    (e) => e.phase === 'cadence' && e.order > fromOrder && e.order <= throughOrder,
  )
  assert(cadence.length > 0, 'missing real movement cadence')
  const clocks = events.filter((e) => e.phase === 'clock')
  const draws = worldRenders.filter((e) => e.order > fromOrder && e.order <= throughOrder)
  for (const draw of draws) {
    const inFrame = cadence.filter((e) => e.clock.frameId === draw.causalFrame.frameId)
    // The starting command can run after this frame's world batch. All later frames must be observed.
    if (
      draw.causalFrame.frameId ===
      events.findLast((e) => e.phase === 'clock' && e.order < fromOrder)?.clock.frameId
    )
      continue
    assert.equal(inFrame.length, 1, 'movement frame lacks its cadence receipt')
  }
  const due = []
  for (const [index, event] of cadence.entries()) {
    const frameIndex = clocks.findIndex((e) => e.clock.frameId === event.clock.frameId)
    assert(frameIndex > 0, 'movement cadence lacks its preceding frame')
    assert.deepEqual(
      event.clock,
      clocks[frameIndex].clock,
      'movement cadence clock differs from frame',
    )
    const previous = clocks[frameIndex - 1].clock
    assert.equal(event.frozen, false, 'unclassified movement freeze')
    assert.equal(event.clock.stepping, false, 'debug stepping is not normal movement')
    assert.equal(
      event.clock.now,
      previous.now + event.dt,
      'movement elapsed time differs from actual frame delta',
    )
    assert.equal(
      event.dt,
      Math.min(Math.max(0, event.clock.realNow - previous.realNow), 100),
      'movement frame delta differs from real clock',
    )
    assert.equal(event.stepMs, 100, 'opening movement cadence changed')
    if (index)
      assert.deepEqual(event.before, cadence[index - 1].after, 'movement cadence continuity lost')
    const sum = event.before.accumulator + event.dt
    const owesStep = sum >= 100
    assert.equal(
      event.after.tick,
      event.before.tick + Number(owesStep),
      'movement world step skipped/added',
    )
    assert.equal(
      event.after.accumulator,
      owesStep ? (sum - 100 > 100 ? 0 : sum - 100) : sum,
      'movement clock accumulator changed',
    )
    if (owesStep) due.push(event)
  }
  const commits = movement.filter((e) => e.order > fromOrder && e.order <= throughOrder)
  assert.equal(commits.length, due.length, 'active movement skipped/added an eligible step')
  for (const [index, commit] of commits.entries()) {
    const step = due[index]
    const draw = worldRenders.find((e) => e.order > commit.order)
    assert.equal(commit.tick, step.after.tick, 'movement commit belongs to the wrong world step')
    assert(
      commit.order > step.order && draw?.causalFrame.frameId === step.clock.frameId,
      'movement missed its eligible presentation frame',
    )
  }
  return { fromOrder, throughOrder, steps: commits.length, frames: cadence.length }
}
