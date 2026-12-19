import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { readCarriedActionBase } from '../continuous-action-origin.mjs'
import { readPageLoop } from '../page-loop-receipt.mjs'
import { assetId, visibleWorld, worldPx } from './world-paint.mjs'

// Track preparation can precede the scene change. Bind each action to the
// installed frame, not to the visit number of the preparation event.
function harborAdvances(causes, track, steps) {
  const events = causes.filter(
    (event) =>
      event.trackId === track.trackId &&
      (event.phase === 'action-gate' || event.phase.startsWith('action-advance-')),
  )
  const ends = [0]
  for (const step of steps) ends.push(ends.at(-1) + step.durationMs)
  const clock = (state) => ends[state.stepIndex] + state.elapsedInStepMs
  const completions = []
  let cursor = 0
  let prior = track.state
  let lastAdvance = 0
  let lastFrame = -1
  for (const frame of causes) {
    if (frame.phase !== 'action-frame-start') continue
    const entry = frame.installed.find((e) => e.base?.trackId === track.trackId)
    if (!entry) continue
    assert.equal(entry.entity, 'e116', 'harbor track moved to another entity')
    assert.deepEqual(entry.base.state, prior, 'harbor frame lost its previous phase')
    assert(frame.clock.frameId > lastFrame, 'harbor action frame repeated')
    lastFrame = frame.clock.frameId
    assert(frame.dtMs >= 0 && frame.dtMs <= 100, 'harbor frame time range')
    if (!frame.dtMs) continue
    let order = frame.order
    const pair = readPageLoop(entry, (phase) => {
      const event = events[cursor++]
      assert.equal(event?.phase, phase, 'harbor action receipt sequence')
      assert(event.order > order, 'harbor action receipt order')
      order = event.order
      assert.equal(event.scene, frame.scene)
      assert.equal(event.sceneVisit, frame.sceneVisit)
      assert.deepEqual(event.clock, frame.clock, 'harbor action clock')
      assert.equal(event.dtMs, frame.dtMs, 'harbor action duration')
      return event
    })
    if (!pair) continue
    const { end } = pair
    assert(
      Number.isSafeInteger(end.advanceId) && end.advanceId > lastAdvance,
      'harbor advance identity',
    )
    lastAdvance = end.advanceId
    const elapsed = (clock(prior) + end.dtMs) % ends.at(-1)
    assert(Math.abs(clock(end.state) - elapsed) < 0.0001, 'harbor loop phase')
    completions.push(end)
    prior = end.state
  }
  assert.equal(cursor, events.length, 'unbound harbor action receipts')
  return completions
}

export function inspectAmbientBoat(
  rows,
  draws,
  trace,
  predecessor,
  engine,
  contract,
  issue,
  precedingTraces,
) {
  const { source, harbor, sprites } = contract
  const object = harbor.entities.find(({ id }) => id === 'e116')
  const binding = object.pages.find(({ id }) => id === object.initialPage).animation
  const { steps, loopFrom } = sprites.find(({ id }) => id === binding.sprite).poses[binding.action]
  assert(binding.loop && loopFrom === 0)
  const [x, y] = worldPx([object.pos.col, object.pos.row])
  const evidence = rows.flatMap((row) => {
    const actor = row.world?.cast.find(({ id }) => id === 'e116')
    return visibleWorld(row) && row.world.scene === 's005' && actor
      ? [{ row, actor, order: draws.get(row.id)?.order }]
      : []
  })
  const frames = []
  let passed =
    evidence.length > 0 &&
    evidence.every(
      ({ actor, order }) =>
        Number.isInteger(order) &&
        equal([assetId(actor.asset), actor.position, actor.facing], [196, [x, y], 'down']),
    )
  let origin
  let handoff
  let frameAt
  if (engine === 'game') {
    origin = predecessor.gs.allEventObjects.find(({ id }) => id === 116)
    const ticks = trace.causes.filter(
      (event) => event.scene === 's005' && event.actor === 116 && event.phase === 'auto-step',
    )
    const native = trace.events.filter(
      (event) => event.scene === 's005' && event.id === 'e116' && event.kind === 'actor',
    )
    const changes = native.filter(
      ({ state }, index) => !index || state.frame !== native[index - 1].state.frame,
    )
    const commands = source.slice(36140, 36145)
    assert.deepEqual(
      commands.map(({ opcode, operands }) => [opcode, operands[0]]),
      [
        [9, 6],
        [9, 6],
        [20, 1],
        [9, 9],
        [20, 0],
      ],
    )
    const expectedTicks = { 0: 14, 1: 10 }
    passed &&=
      !!origin &&
      ticks.length > 24 &&
      changes.length >= 3 &&
      equal(
        [ticks[0].before.ip, ticks[0].before.idle, ticks[0].before.frame],
        [origin.autoCursor.ip, origin.autoCursor.idleFrameCount, origin.scriptedFrame],
      ) &&
      changes.slice(2).every((event, index) => {
        const prior = changes[index + 1]
        return (
          [0, 1].includes(event.state.frame) &&
          event.state.frame !== prior.state.frame &&
          ticks.filter(({ order }) => order >= prior.order && order < event.order).length ===
            expectedTicks[prior.state.frame]
        )
      })
    frameAt = (order) => native.findLast((event) => event.order < order)?.state.frame
  } else {
    const track = trace.causes.findLast(
      (event) =>
        event.phase === 'action-track' &&
        event.origin?.kind === 'restored' &&
        event.origin.entity === 'e116' &&
        event.origin.preparation?.scene === 's005' &&
        event.atMs <= evidence[0]?.row.atMs,
    )
    if (precedingTraces) {
      handoff = readCarriedActionBase(precedingTraces, trace, track)
      origin = handoff?.base
    } else
      origin = predecessor.sceneRuntime?.s005?.actions.find(({ entity }) => entity === 'e116')?.base
    const completions = track ? harborAdvances(trace.causes, track, steps) : []
    passed &&=
      !!origin &&
      !!track &&
      equal(track.origin.input, origin) &&
      equal(track.definition.steps, steps) &&
      completions.length > 40
    frameAt = (order) =>
      steps[
        (completions.findLast((event) => event.order < order)?.state ?? track?.state)?.stepIndex
      ]?.frame
  }
  for (const { row, actor, order } of evidence) {
    const expected = frameAt(order)
    if (actor.frame !== expected) passed = false
    if (frames.at(-1)?.frame !== actor.frame)
      frames.push({ canvas: row.id, frame: actor.frame, expected, drawOrder: order })
  }
  if (!passed)
    issue('ambient-boat-cycle-not-proved-from-its-original-clock-and-draw', { origin, frames })
  return { passed, origin, frames, ...(handoff && { handoff }) }
}
