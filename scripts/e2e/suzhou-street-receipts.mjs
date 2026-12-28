import assert from 'node:assert/strict'
import { verifyMotionSlotLifetimes } from './motion-slot-contract.mjs'
import { readPageLoop } from './page-loop-receipt.mjs'
import { suzhouPrevious } from './suzhou-stage-entry.mjs'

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

function readAction(entry, take, counters, advances, script) {
  const { entity } = entry
  const override = entry.override ? script : undefined
  const slot = override ? 'override' : 'base'
  const pair = readPageLoop(entry, take, override)
  if (!pair) return entry
  const { begin, end } = pair
  assert.equal(begin.advanceId, ++counters.advance, 'action advance identity')
  if (!advances.has(entity)) advances.set(entity, [])
  advances.get(entity).push(pair)
  override?.advance(pair)
  return { ...entry, [slot]: { ...entry[slot], state: end.state } }
}

// Default routes have page loops only. A scripted loop must prove its
// installation, owner, holds and steps independently. replaceScene installs the
// target while the observer may still name the source. Bind to the player
// and the installed tracks, then use the visit of the actual advance.
function readFrame(events, start, previous, counters, advances, scriptFrame) {
  const frame = events[start]
  assert.equal(frame.phase, 'action-frame-start', 'orphan action receipt')
  assert.equal(frame.actionFrameId, ++counters.frame, 'action frame identity')
  assert(
    previous && Number.isSafeInteger(frame.playerId) && frame.playerId === previous.playerId,
    'action player changed',
  )
  const script = scriptFrame?.(frame, previous)
  assert.deepEqual(
    frame.installed,
    script?.installed ?? previous.installed,
    'action frame lost preceding state',
  )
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
    frame.dtMs ? readAction(entry, take, counters, advances, script) : entry,
  )
  const end = take('action-frame-end')
  assert.equal(end.actionFrameId, frame.actionFrameId, 'action frame completion identity')
  assert.equal(end.playerId, frame.playerId, 'action frame changed player')
  assert.equal(end.failed, false, 'failed action frame')
  assert.deepEqual(end.installed, installed, 'wrong final action state')
  return cursor
}

// Action IDs belong to the browser, not to a room. Empty rooms can
// separate two action players by any number of fragment boundaries.
// Retain two counters only. Previous events are still used to validate
// the player, clock, installed tracks and outstanding motion slots.
const starts = new WeakMap()
export function chapterActionIds(trace, prior) {
  const initial = prior ?? { frame: 0, advance: 0 }
  starts.set(trace, initial)
  let { frame, advance } = initial
  let drawing = false,
    stepping = false
  for (const c of trace.causes) {
    switch (c.phase) {
      case 'action-frame-start':
        assert(!drawing && c.actionFrameId === ++frame, 'chapter action frame identity')
        drawing = true
        break
      case 'action-advance-start':
        assert(drawing && !stepping && c.advanceId === ++advance, 'chapter action advance identity')
        stepping = true
        break
      case 'action-advance-end':
        assert(
          stepping && !c.failed && c.advanceId === advance,
          'chapter action advance completion',
        )
        stepping = false
        break
      case 'action-frame-end':
        assert(
          drawing && !stepping && !c.failed && c.actionFrameId === frame,
          'chapter action frame completion',
        )
        drawing = false
        break
    }
  }
  assert(!drawing && !stepping, 'incomplete action at handoff')
  return { frame, advance }
}

// A single-room segment can have no animated tracks at all. Prove this
// from the actual installation before it, never from absent receipts alone.
function precedingPlayer(prior, trace) {
  const last = (t) =>
    t.causes.findLast((e) => e.phase === 'action-installed' || e.phase === 'action-frame-end')
  const player = last(prior)
  if (player) return player
  const before = suzhouPrevious(prior)
  const empty = before && last(before)
  assert(empty?.phase === 'action-installed', 'missing preceding action player')
  assert(
    ['syncBases', 'replaceScene', 'restored'].includes(empty.reason) &&
      Number.isSafeInteger(empty.playerId),
    'missing action installation after clear',
  )
  assert.deepEqual(empty.installed, [], 'unobserved action tracks')
  assert(!prior.causes.some((e) => e.phase.startsWith('action-')), 'incomplete action history')
  const scene = empty.lifecycle.scene
  assert.deepEqual(
    prior.events.filter((e) => e.kind === 'scene').map((e) => e.scene),
    [scene],
    'missing action installation on scene change',
  )
  for (const [left, right] of [
    [before, prior],
    [prior, trace],
  ]) {
    const end = left.causes.findLast((e) => e.phase === 'clock')
    const start = right.causes.find((e) => e.phase === 'clock')
    assert.equal(left.final.scene, scene)
    assert.deepEqual(
      [start.scene, start.clock.frameId, start.now],
      [scene, end.clock.frameId + 1, end.now],
      'action gap across live boundary',
    )
  }
  const next = trace.causes.find((e) => e.phase.startsWith('action-'))
  if (next) assert.equal(next.playerId, empty.playerId, 'action player changed across empty room')
  return empty
}

function carry(trace) {
  const prior = suzhouPrevious(trace)
  if (!prior) return { counters: { frame: 0, advance: 0 }, history: trace.runtimeHistory }
  assert(starts.has(trace), 'missing chapter action identity')
  const counters = { ...starts.get(trace) }
  const old = prior.causes
  const clock = old.findLast((e) => e.phase === 'clock')
  const previous = precedingPlayer(prior, trace)
  assert(previous && clock, 'missing preceding action player')
  // Only a slot registered on the previous side and still in progress
  // may settle in this one. Shift the prior order axis below zero without
  // changing a tick, slot identity, command, owner or ordering relationship.
  const slots = old.filter((e) => e.phase.startsWith('motion-slot-') && e.slotId !== null)
  const live = new Set()
  const ids = new Set()
  for (const e of slots) {
    if (e.phase === 'motion-slot-registered') {
      assert(!ids.has(e.slotId), 'reused motion slot registration')
      ids.add(e.slotId)
      live.add(e.slotId)
    } else if (e.phase === 'motion-slot-settled' || e.phase === 'motion-slot-cancelled')
      live.delete(e.slotId)
  }
  for (const e of trace.causes)
    if (e.phase === 'motion-slot-registered')
      assert(!ids.has(e.slotId), 'motion slot reused after handoff')
  const offset = old.at(-1).order + 1
  const history = slots
    .filter((e) => live.has(e.slotId))
    .map((e) => ({ ...e, order: e.order - offset }))
  return { counters, history, clock, previous }
}

export function verifyStreetReceipts(trace, scriptFrame) {
  const inherited = carry(trace)
  verifyMotionSlotLifetimes(trace.causes, inherited.history)
  const events = trace.causes.filter(
    (e) =>
      e.phase === 'clock' ||
      e.phase === 'action-installed' ||
      e.phase === 'action-gate' ||
      e.phase.startsWith('action-frame-') ||
      e.phase.startsWith('action-advance-'),
  )
  const advances = new Map()
  const { counters } = inherited
  let { previous, clock } = inherited
  let dt
  for (let i = 0; i < events.length; i++) {
    const e = events[i]
    if (e.phase === 'clock') {
      dt = clock ? e.now - clock.now : 0
      clock = e
    } else if (e.phase === 'action-installed') previous = e
    else {
      assert.deepEqual(e.clock, clock?.clock, 'street action clock')
      assert(Math.abs(e.dtMs - dt) < 1e-6, 'wrong street action duration')
      i = readFrame(events, i, previous, counters, advances, scriptFrame)
      previous = events[i]
    }
  }
  return advances
}
