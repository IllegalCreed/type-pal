import assert from 'node:assert/strict'
import { verifyMotionSlotLifetimes } from './motion-slot-contract.mjs'
import { readPageLoop } from './page-loop-receipt.mjs'

// Both recorders emit a boolean when control changes. Check it before
// looking for an interaction, so a corrupt edge cannot borrow a later one.
function streetControls(story) {
  const changes = story.events.filter((e) => e.kind === 'control')
  for (const e of changes)
    assert.equal(typeof e.state, 'boolean', `invalid control state at ${e.order}`)
  return changes
}

// Game emits one trigger command per instruction. Reforge emits a single
// interactive run start. A market walk starts outside the street, so scope
// the commands before choosing the first one for each run.
export function* streetTriggers(story, game, scene) {
  const seen = new Set()
  for (const c of story.causes) {
    if (scene && c.scene !== scene) continue
    const triggered = game
      ? c.phase === 'command' && c.channel === 'trigger'
      : c.phase === 'run-started' && c.timing === 'interactive' && c.author?.channel === 'trigger'
    if (!triggered || seen.has(c.runId)) continue
    seen.add(c.runId)
    yield { trigger: c, id: game ? `e${c.actor}` : c.author.entity }
  }
}

// Reforge can finish the run before handing control back. Retain both
// boundaries: only frames during the run belong to the greeting.
export function interactionClock(story, game) {
  const controls = streetControls(story)
  return (trigger, id) => {
    const { scene, order, runId } = trigger
    const start = game
      ? controls.findLast((e) => e.order < order && e.scene === scene && !e.state)
      : trigger
    const stop = controls.find((e) => e.order > order && e.scene === scene && e.state)
    const end = game ? stop : story.causes.find((v) => v.phase === 'run-ended' && v.runId === runId)
    assert(start, `missing control lock for ${id}`)
    assert(end && stop && end.order <= stop.order, `${id} did not return control`)
    return { start, stop, end }
  }
}

function readBase(entry, take, counters, advances) {
  const { entity, base } = entry
  const pair = readPageLoop(entry, take)
  if (!pair) return entry
  const { begin, end } = pair
  assert.equal(begin.advanceId, ++counters.advance, 'action advance identity')
  if (!advances.has(entity)) advances.set(entity, [])
  advances.get(entity).push(pair)
  return { ...entry, base: { ...base, state: end.state } }
}

// These routes have looping page actions only. replaceScene installs the
// target while the observer may still name the source. Bind to the player
// and the installed tracks, then use the visit of the actual advance.
function readFrame(events, start, previous, counters, advances) {
  const frame = events[start]
  assert.equal(frame.phase, 'action-frame-start', 'orphan action receipt')
  assert.equal(frame.actionFrameId, ++counters.frame, 'action frame identity')
  assert(
    previous && Number.isSafeInteger(frame.playerId) && frame.playerId === previous.playerId,
    'action player changed',
  )
  assert.deepEqual(frame.installed, previous.installed, 'action frame lost preceding state')
  assert(Number.isFinite(frame.dtMs) && frame.dtMs >= 0 && frame.dtMs <= 100, 'action time range')
  let cursor = start
  function take(phase) {
    const event = events[++cursor]
    assert.equal(event?.phase, phase, `missing ${phase} in action frame ${frame.actionFrameId}`)
    assert(event.order > events[cursor - 1].order, 'action receipt order')
    assert.equal(event.scene, frame.scene, 'action changed scene')
    assert.equal(event.sceneVisit, frame.sceneVisit, 'action changed visit')
    assert.deepEqual(event.clock, frame.clock, 'stale action clock')
    assert.equal(event.dtMs, frame.dtMs, 'action duration changed')
    return event
  }
  const installed = frame.installed.map((entry) =>
    frame.dtMs ? readBase(entry, take, counters, advances) : entry,
  )
  const end = take('action-frame-end')
  assert.equal(end.actionFrameId, frame.actionFrameId, 'action frame completion identity')
  assert.equal(end.playerId, frame.playerId, 'action frame changed player')
  assert.equal(end.failed, false, 'failed action frame')
  assert.deepEqual(end.installed, installed, 'wrong final action state')
  return cursor
}

// Each recorder numbers frames and advances from one. A checkpoint restore
// starts a fresh stream, with its own action player and motion slots.
export function verifyStreetReceipts(trace) {
  verifyMotionSlotLifetimes(trace.causes, trace.runtimeHistory)
  const events = trace.causes.filter(
    (e) =>
      e.phase === 'clock' ||
      e.phase === 'action-installed' ||
      e.phase === 'action-gate' ||
      e.phase.startsWith('action-frame-') ||
      e.phase.startsWith('action-advance-'),
  )
  const advances = new Map()
  const counters = { frame: 0, advance: 0 }
  let previous, clock, dt
  for (let i = 0; i < events.length; i++) {
    const e = events[i]
    if (e.phase === 'clock') {
      dt = clock ? e.now - clock.now : 0
      clock = e
    } else if (e.phase === 'action-installed') previous = e
    else {
      assert.deepEqual(e.clock, clock?.clock, 'street action clock')
      assert(Math.abs(e.dtMs - dt) < 1e-6, 'wrong street action duration')
      i = readFrame(events, i, previous, counters, advances)
      previous = events[i]
    }
  }
  return advances
}
