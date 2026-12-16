import assert from 'node:assert/strict'
import { verifyCommandOrigin } from './script-command-origin.mjs'

const leaf = (row) => row.occurrence?.command?.command
const poseChange = (command) =>
  command.kind === 'nudgeParty' ||
  (command.kind === 'setPartyFacing' && !command.member && command.gesture !== undefined)

// Only the historical preflight may project a screen from older dialogue
// receipts. A new recording must have the host snapshot on each dispatch.
export function partyPoseScreens(events, { historical = false } = {}) {
  const screens = new Map()
  const legacy = historical && !events.some((event) => Object.hasOwn(event, 'poseContext'))
  let visible
  for (const event of events) {
    if (event.phase === 'dialogue' && Array.isArray(event.afterSlots))
      visible = event.afterSlots.length > 0
    if (event.phase === 'dialogue-presentation' && Array.isArray(event.slots))
      visible = event.slots.length > 0
    if (event.phase !== 'command' || event.occurrence?.timing !== 'interactive' || !leaf(event))
      continue
    if (legacy) {
      screens.set(event, {
        foreground: true,
        battle: false,
        dialogVisible: visible ?? false,
        heldDialog: false,
        uncovered: true,
      })
      continue
    }
    const screen = event.poseContext
    for (const flag of ['foreground', 'battle', 'dialogVisible', 'heldDialog', 'uncovered'])
      assert.equal(
        typeof screen?.[flag],
        'boolean',
        `command ${event.order} missing pose context ${flag}`,
      )
    if (visible !== undefined)
      assert.equal(
        screen.dialogVisible,
        visible,
        `dialogue slots contradict command ${event.order}`,
      )
    screens.set(event, screen)
  }
  return screens
}

// A late wake can shorten the next visible hold, but even after a stall
// at least half a beat must remain.
function planHold(request) {
  const { event, scheduled, pose, previous } = request
  const { ms } = leaf(event)
  const now = event.clock.now
  const deadline = scheduled ? Math.max((previous?.deadline ?? now) + ms, now + ms / 2) : now + ms
  return {
    pose: pose.order,
    scheduled,
    ms: scheduled ? deadline - now : ms,
    deadline,
    prior: previous?.waitId,
  }
}

// Only completed poses arm a wait. Keep the authored deadline separate from
// the observed wake: a late frame must not move every subsequent pose.
export function partyPoseTimers(events, screens = partyPoseScreens(events)) {
  const plans = new Map()
  let previous, pose, request, pending, poseCommand
  for (const event of events) {
    if (event.occurrence?.timing !== 'interactive') continue
    const command = leaf(event)
    if (!command) continue
    const { runId, sceneVisit, clock, occurrence } = event
    if (event.phase === 'command') {
      assert(!request && !pending, 'next foreground command before pose settlement')
      const screen = screens.get(event)
      const scheduled = Boolean(
        clock?.now &&
          screen.foreground &&
          screen.uncovered &&
          !screen.battle &&
          !screen.dialogVisible &&
          !screen.heldDialog,
      )
      if (
        !scheduled ||
        !previous ||
        previous.runId !== runId ||
        previous.sceneVisit !== sceneVisit ||
        previous.frame !== clock.frameId
      )
        previous = undefined
      if (command.kind === 'clearDialog') {
        if (pose && !scheduled) pose.scheduled = false
        continue
      }
      if (command.kind === 'wait' && pose && !command.alignWorldCadence && command.ms > 0) {
        if (pose.runId === runId && pose.sceneVisit === sceneVisit && pose.frame === clock?.frameId)
          request = { event, pose, previous, scheduled: scheduled && pose.scheduled }
      } else if (!poseChange(command)) previous = undefined
      if (poseChange(command)) {
        assert(!poseCommand, 'pose command replaced before completion')
        poseCommand = { event, scheduled }
      }
      pose = undefined
    } else if (event.phase === 'leaf-completed' && poseChange(command)) {
      assert(poseCommand, 'pose lost its owning command')
      verifyCommandOrigin(poseCommand.event, event)
      assert(poseCommand.event.order < event.order, 'pose completed before its command')
      if (clock && poseCommand.event.clock?.frameId === clock.frameId)
        pose = {
          runId,
          sceneVisit,
          frame: clock.frameId,
          order: event.order,
          scheduled: poseCommand.scheduled,
        }
      poseCommand = undefined
    } else if (
      event.phase === 'wait-start' &&
      request &&
      request.event.occurrence.id === occurrence.id
    ) {
      verifyCommandOrigin(request.event, event)
      assert(request.event.order < event.order, 'party timer registered before its wait')
      assert.equal(clock?.frameId, request.pose.frame, 'party timer left its pose frame')
      assert.equal(event.now, request.event.clock.now, 'party timer changed command time')
      assert.equal(clock.now, event.now, 'party timer start clock differs')
      const plan = planHold(request)
      plans.set(event, plan)
      pending = { event, plan }
      previous = undefined
      request = undefined
    } else if (event.phase === 'wait-end' && pending && event.waitId === pending.event.waitId) {
      verifyCommandOrigin(pending.event, event)
      assert(pending.event.order < event.order, 'pose timer settled before registration')
      assert.equal(event.reason, 'deadline', 'pose timer was cancelled')
      assert.equal(event.now, clock?.now, 'pose timer end clock differs')
      const { deadline, scheduled } = pending.plan
      assert(event.now >= deadline, 'pose ended before its scheduled deadline')
      if (scheduled)
        previous = { runId, sceneVisit, deadline, waitId: event.waitId, frame: clock.frameId }
      pending = undefined
    }
  }
  assert(!request && !pending, 'missing party pose timer registration or settlement')
  assert(!poseCommand, 'missing party pose completion')
  return plans
}

export function verifyPartyPoseTimer(start, plans) {
  const plan = plans.get(start)
  if (!plan) {
    assert.equal(start.ms, leaf(start).ms, 'declared wait differs from actual timer')
    return
  }
  assert.equal(start.ms, plan.ms, `party pose at ${plan.pose}: timer duration differs`)
  assert.equal(start.deadline, plan.deadline, `party pose at ${plan.pose}: deadline differs`)
}
