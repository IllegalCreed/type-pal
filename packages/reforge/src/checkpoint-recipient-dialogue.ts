import type { EntityAddress, RuntimeCommand, RuntimeSceneDef } from '@type-pal/content'

type Command = RuntimeCommand | undefined
function same(a: EntityAddress | 'self', b: EntityAddress) {
  return a !== 'self' && a.scene === b.scene && a.entity === b.entity
}

function faces(c: Command, self: EntityAddress) {
  return (
    c?.kind === 'faceEntityToParty' &&
    Object.keys(c).length === 2 &&
    Object.keys(c.target).length === 2 &&
    same(c.target, self)
  )
}

function clear(c: Command) {
  return c?.kind === 'clearDialog' && Object.keys(c).length === 1
}

function wait(c: Command, ms: number) {
  return c?.kind === 'wait' && c.ms === ms && Object.keys(c).length === 2
}

function top(c: Command) {
  if (c?.kind === 'dialog' && c.cue.slot === 'top' && c.cue.speaker && !c.cue.portrait) return c.cue
}

function receipt(c: Command) {
  if (
    c?.kind === 'dialog' &&
    c.cue.slot === 'narration' &&
    !c.cue.speaker &&
    !c.cue.portrait &&
    c.cue.autoAdvance === 1400
  )
    return c.cue
}

// Only the ordinary interaction and a terminal repeat after delivery can
// acquire a turn and move one or two named lines from the default slot.
function greeting(body: RuntimeCommand[], self: EntityAddress) {
  const first = top(body[1])
  if (!first || !faces(body[0], self)) return
  if (body.length === 4) {
    const second = top(body[3])
    if (!clear(body[2]) || !second || first.speaker !== second.speaker) return
    delete second.slot
  } else if (body.length !== 2) return
  delete first.slot
  body.shift()
}

// A request to take an item. Refusal must still return to this question.
// Acceptance pauses after clearing the reply, before giving the item.
function request(body: RuntimeCommand[], self: EntityAddress) {
  const [face, ask, choice, reset, yes, close, pause, give, scroll, redraw, end] = body
  if (
    body.length !== 11 ||
    !faces(face, self) ||
    choice?.kind !== 'confirm' ||
    choice.onYes.length ||
    choice.onNo.length !== 3 ||
    !clear(choice.onNo[0]) ||
    !clear(reset) ||
    !clear(close) ||
    !wait(pause, 100) ||
    give?.kind !== 'giveItem' ||
    !clear(redraw)
  )
    return
  const stop = choice.onNo[2]
  const question = top(ask),
    accept = top(yes),
    refuse = top(choice.onNo[1]),
    notice = receipt(scroll)
  if (
    stop?.kind !== 'finishStep' ||
    stop.next.kind !== 'stay' ||
    question?.autoAdvance !== 0 ||
    !accept ||
    !refuse ||
    !notice ||
    question.speaker !== accept.speaker ||
    question.speaker !== refuse.speaker ||
    question.speaker !== top(end)?.speaker
  )
    return
  delete question.autoAdvance
  delete question.slot
  delete accept.slot
  delete refuse.slot
  delete notice.autoAdvance
  body.splice(6, 1)
  body.shift()
}

function turn(
  body: RuntimeCommand[],
  index: number,
  self: EntityAddress,
  direction: 'down' | 'left',
) {
  const face = body[index]
  const pose = body[index + 1]
  return (
    face?.kind === 'setEntityFacing' &&
    face.facing === direction &&
    same(face.target, self) &&
    pose?.kind === 'setEntityFrame' &&
    pose.frame === 0 &&
    same(pose.target, self) &&
    clear(body[index + 2])
  )
}

// A two-tick turn, followed by one scroll before an item and one before
// a skill. Recover both original redraw boundaries and the old 40 ms ticks.
// No other delay or clear is discarded, even in this same interaction.
function handover(body: RuntimeCommand[], self: EntityAddress) {
  const [face, activate, first] = body
  const speaker = top(first)?.speaker
  if (
    !faces(face, self) ||
    activate?.kind !== 'setEntityTriggerActivation' ||
    !same(activate.target, self) ||
    !speaker
  )
    return
  const waits = body.flatMap((c, i) => (c.kind === 'wait' ? [i] : []))
  const [time, item, skill] = waits
  if (waits.length !== 3 || time === undefined || item === undefined || skill === undefined) return
  const pause = body[time]
  const gift = receipt(body[item + 1]),
    lesson = receipt(body[skill + 1])
  if (
    body[time - 2]?.kind !== 'dialog' ||
    !clear(body[time - 1]) ||
    pause?.kind !== 'wait' ||
    !wait(pause, 200) ||
    !turn(body, time + 1, self, 'down') ||
    top(body[time + 4])?.speaker !== speaker ||
    !clear(body[time + 5]) ||
    !turn(body, time + 6, self, 'left') ||
    top(body[time + 9])?.speaker !== speaker ||
    !clear(body[item - 1]) ||
    !wait(body[item], 100) ||
    !gift ||
    body[item + 2]?.kind !== 'giveItem' ||
    !clear(body[skill - 1]) ||
    !wait(body[skill], 100) ||
    !lesson ||
    body[skill + 2]?.kind !== 'learnSkill' ||
    skill + 3 !== body.length
  )
    return
  delete gift.autoAdvance
  delete lesson.autoAdvance
  pause.ms = 80
  body.splice(skill, 1)
  body.splice(item, 1)
  body.splice(time + 5, 1)
  body.splice(time - 1, 1)
  body.shift()
}

// Operate on a private copy. The caller still compares the complete actor,
// including every command, text key, target, item, page and stage edge.
export function restoreRecipientDialogue(
  actor: RuntimeSceneDef['entities'][number],
  self: EntityAddress,
  selected: string,
) {
  const active = actor.pages?.find(
    (page) => page.id === actor.initialPage && page.triggerActivation?.on === 'interact',
  )?.trigger
  if (!active) return
  for (const key of [active, selected]) {
    const flow = actor.behaviors?.trigger?.[key]?.flow
    const first = flow?.stages[0]
    if (!flow || !first || first.id !== flow.initial) continue
    const reply = flow.stages[1]
    if (flow.stages.length === 1 && key === active) greeting(first.body, self)
    if (flow.stages.length !== 2 || !reply || reply.next !== undefined || first.next !== reply.id)
      continue
    if (key === active) request(first.body, self)
    else {
      // A portrait question can hand off directly to a choice while its
      // full page remains visible. Keep both original arms and all rows.
      const question = first.body[4]
      if (
        first.body.length === 13 &&
        question?.kind === 'dialog' &&
        question.cue.slot === 'top' &&
        question.cue.speaker &&
        question.cue.portrait &&
        question.cue.autoAdvance === 0 &&
        clear(first.body[3]) &&
        first.body[5]?.kind === 'confirm' &&
        clear(first.body[6]) &&
        first.body[12]?.kind === 'giveItem'
      )
        delete question.cue.autoAdvance
      else handover(first.body, self)
    }
    greeting(reply.body, self)
  }
}
