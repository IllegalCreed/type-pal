import type { EntityAddress, RuntimeCommand, RuntimeSceneDef } from '@type-pal/content'
import { targetDefinition } from './checkpoint-captions.js'

type Actor = RuntimeSceneDef['entities'][number]
const wait = (ms: number): RuntimeCommand => ({ kind: 'wait', ms })
const loop = (...body: RuntimeCommand[]): RuntimeCommand => ({
  kind: 'loop',
  mode: 'forever',
  body,
})
const branch = (percent: number, ...then: RuntimeCommand[]): RuntimeCommand => ({
  kind: 'branch',
  cond: { kind: 'chance', percent },
  then,
})
function exact(left: unknown, right: unknown) {
  return JSON.stringify(left) === JSON.stringify(right)
}

// A pose occupies two ticks. The first roll returns immediately to the opening pose
// unless the idle pose is selected. The second roll can only extend that idle pose.
// Match both entire loops, including the self addresses and both probability gates.
function restoreIdle(body: RuntimeCommand[], target: EntityAddress) {
  const face: RuntimeCommand = { kind: 'setEntityFacing', target, facing: 'down' }
  const pose = (frame: number): RuntimeCommand => ({ kind: 'setEntityFrame', target, frame })
  const stop: RuntimeCommand = { kind: 'breakLoop' }
  const idle = loop(branch(7, wait(200), stop), wait(100))
  if (
    !exact(body, [
      loop(
        face,
        pose(7),
        wait(200),
        face,
        pose(6),
        wait(200),
        branch(19, wait(100), face, pose(0), wait(100), idle),
      ),
    ])
  )
    return false
  // The imported commands have a different property order in the archived program.
  const split = (frame: number, ms: number): RuntimeCommand[] => [
    { facing: 'down', kind: 'setEntityFacing', target },
    wait(100),
    { frame, kind: 'setEntityFrame', target },
    wait(ms),
  ]
  body.splice(
    0,
    1,
    loop(
      ...split(7, 140),
      ...split(6, 140),
      loop(
        branch(81, ...split(7, 100)),
        wait(100),
        ...split(0, 100),
        branch(93, wait(40), { kind: 'continueLoop' }),
        wait(100),
        stop,
      ),
      wait(40),
    ),
  )
  return true
}

function redraw(body: RuntimeCommand[], index: number) {
  if (!exact(body[index], { kind: 'clearDialog' }) || !exact(body[index + 1], wait(100)))
    return false
  body.splice(index + 1, 1)
  return true
}

// Only the first recipient leaves. Its ordinary second page also has a redraw
// followed by four world ticks. Do not drop a wait anywhere else in its greeting.
function restoreDeparture(body: RuntimeCommand[], reply: RuntimeCommand[], target: EntityAddress) {
  const disable = body[10]
  if (
    body.length !== 57 ||
    reply.length !== 7 ||
    reply[0]?.kind !== 'dialog' ||
    reply[6]?.kind !== 'dialog' ||
    reply[3]?.kind !== 'setEntityFacing' ||
    reply[4]?.kind !== 'setEntityFrame' ||
    !exact(reply[5], wait(400)) ||
    !redraw(reply, 1) ||
    !exact(body[1], { kind: 'takeEntity', target }) ||
    !disable ||
    !exact(disable, {
      kind: 'selectEntityBehavior',
      target,
      channel: 'auto',
      selection: { kind: 'disabled' },
    }) ||
    body[4]?.kind !== 'dialog' ||
    body[5]?.kind !== 'setEntityFacing' ||
    body[6]?.kind !== 'setEntityFrame' ||
    body[9]?.kind !== 'dialog'
  )
    return false
  reply[4] = wait(160)
  // Preserve every frame and displacement. The new party turns already
  // precede the redraw, so insert the old hold before any such turn.
  let steps = 0
  for (let i = body.length - 1; i >= 14; i--) {
    const move = body[i]
    if (move?.kind !== 'nudgeEntity') continue
    const after = body[i + 1]?.kind === 'setPartyFacing' ? i + 2 : i + 1
    if (!exact(move.target, target) || !redraw(body, after)) return false
    body.splice(i + 1, 0, wait(100))
    steps++
  }
  if (steps !== 8 || !redraw(body, 7) || !redraw(body, 2)) return false
  // The automatic runner used to be disabled before the first held pose.
  body.splice(8, 1)
  body.splice(4, 0, disable)
  body.splice(1, 1)
  return true
}

export function sameRecipientCadence(
  original: string,
  actor: Actor,
  target: EntityAddress,
  selected: string,
  first: boolean,
) {
  const copy = structuredClone(actor)
  const page = copy.pages?.[0]
  if (
    !page ||
    copy.pages?.length !== 1 ||
    page.id !== copy.initialPage ||
    page.triggerActivation?.on !== 'interact' ||
    !page.auto ||
    !page.trigger ||
    page.trigger === selected
  )
    return false
  const idle = copy.behaviors?.auto?.[page.auto]?.flow
  const greeting = copy.behaviors?.trigger?.[page.trigger]?.flow
  const gift = copy.behaviors?.trigger?.[selected]?.flow
  const pose = idle?.stages[0],
    action = gift?.stages[0]
  if (
    !idle ||
    !pose ||
    idle.initial !== pose.id ||
    idle.stages.length !== 1 ||
    pose.next !== undefined ||
    !gift ||
    !action ||
    gift.initial !== action.id ||
    gift.stages.length !== 1 ||
    action.next !== undefined ||
    !greeting ||
    greeting.initial !== greeting.stages[0]?.id ||
    !exact(action.body[0], {
      kind: 'setEntityTriggerActivation',
      target,
      selection: { kind: 'disabled' },
    }) ||
    !restoreIdle(pose.body, target)
  )
    return false
  if (first) {
    // Confirm clears the page before the first alternating gesture.
    const opening = greeting.stages[0]?.body
    if (
      opening?.length !== 4 ||
      opening[1]?.kind !== 'dialog' ||
      !exact(opening[2], { kind: 'clearDialog' }) ||
      opening[3]?.kind !== 'repeat'
    )
      return false
    opening.splice(2, 1)
    const reply = greeting.stages[1]
    if (
      !reply ||
      greeting.stages.length !== 3 ||
      !restoreDeparture(action.body, reply.body, target)
    )
      return false
  } else {
    // The clear between the two spoken pages is a restore, not a redraw.
    const b = action.body
    if (
      greeting.stages.length !== 1 ||
      b.length !== 43 ||
      b[17]?.kind !== 'dialog' ||
      !exact(b[18], { kind: 'clearDialog' }) ||
      b[9]?.kind !== 'dialog' ||
      !exact(b[10], { kind: 'clearDialog' }) ||
      b[11]?.kind !== 'dialog' ||
      !redraw(b, 15) ||
      !redraw(b, 6) ||
      !redraw(b, 3)
    )
      return false
    b.splice(15, 1)
    // No dialogue style precedes this one-line cry. Only the implicit
    // default of this final notice may become an explicit upper slot.
    const hello = greeting.stages[0]?.body
    const line = hello?.[3]
    if (
      hello?.length !== 4 ||
      hello[0]?.kind !== 'selectEntityBehavior' ||
      hello[1]?.kind !== 'setEntityFacing' ||
      hello[2]?.kind !== 'setEntityFrame' ||
      line?.kind !== 'dialog' ||
      line.cue.rows.length !== 1 ||
      line.cue.speaker ||
      line.cue.portrait ||
      line.cue.slot !== 'top'
    )
      return false
    delete line.cue.slot
  }
  return targetDefinition(copy, true) === original
}
