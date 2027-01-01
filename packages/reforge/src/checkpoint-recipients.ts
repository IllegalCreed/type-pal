import type {
  EntityAddress,
  RuntimeCommand,
  RuntimeSceneDef,
  RuntimeStage,
} from '@type-pal/content'
import { record, targetDefinition } from './checkpoint-captions.js'
import { sameRecipientCadence } from './checkpoint-recipient-cadence.js'
import { restoreRecipientDialogue } from './checkpoint-recipient-dialogue.js'

type Actor = RuntimeSceneDef['entities'][number]
interface Delivery {
  target: EntityAddress
  selected: string
  addresses: EntityAddress[]
  sameRoom: boolean
  paidSide?: 'first' | 'second'
}

// An item can have a second recipient only on the failure edge of the
// first facing test. Reject a fallthrough, a different cost, any other
// operation, or a call that would escape the target of its own guard.
function guardedCall(body: readonly RuntimeCommand[], itemId: string) {
  const [guard, select, ...rest] = body
  const run = rest.at(-1)
  if (
    guard?.kind !== 'branch' ||
    guard.cond.kind !== 'not' ||
    guard.cond.cond.kind !== 'facingEntity' ||
    guard.else?.length ||
    guard.then.at(-1)?.kind !== 'returnScript' ||
    select?.kind !== 'selectEntityBehavior' ||
    select.channel !== 'trigger' ||
    select.selection.kind !== 'use' ||
    run?.kind !== 'runEntityTrigger' ||
    rest.length > 2 ||
    !rest
      .slice(0, -1)
      .every(
        (c) =>
          c.kind === 'loseItem' && c.itemId === itemId && (c.count === undefined || c.count === 1),
      )
  )
    return
  const target = guard.cond.cond.target
  const addresses = [target, select.target, run.target]
  if (!addresses.every((a) => a.scene === target.scene && a.entity === target.entity)) return
  return {
    delivery: { target, selected: select.selection.value, addresses },
    paid: rest.length === 2 && guard.cond.cond.range === 1 && guard.else === undefined,
    miss: guard.then.slice(0, -1),
  }
}

export function pairedRecipients(
  body: readonly RuntimeCommand[],
  itemId: string,
): Delivery[] | undefined {
  const first = guardedCall(body, itemId)
  if (!first) return
  const second = guardedCall(first.miss, itemId)
  if (!second) return
  const a = first.delivery
  const b = second.delivery
  const sameRoom = a.target.scene === b.target.scene
  if (sameRoom && a.target.entity === b.target.entity) return
  // In the letter script, inspecting it away from either recipient redraws
  // before showing its contents. Do not exempt any further operation.
  const miss = second.miss
  const clear = miss[0]
  const lines =
    sameRoom && clear?.kind === 'clearDialog' && Object.keys(clear).length === 1
      ? miss.slice(1)
      : miss
  if ((sameRoom && !lines.length) || !lines.every((c) => c.kind === 'dialog')) return
  if (sameRoom && first.paid && second.paid && miss.length === 1 && clear?.kind === 'dialog')
    return [
      { ...a, sameRoom, paidSide: 'first' },
      { ...b, sameRoom, paidSide: 'second' },
    ]
  return [a, b].map((delivery) => ({ ...delivery, sameRoom }))
}

// A standalone second page in a two-stage greeting can drop the repeated
// speaker. Reconstruct it only from the still-named opening of that exact
// loop. The whole original (including text, order and edges) must then match.
function loopSpeaker(stages: readonly RuntimeStage[], speaker: unknown) {
  const [opening, reply] = stages
  const first = opening?.body.at(-1)
  if (
    stages.length === 2 &&
    opening &&
    reply &&
    opening.next === reply.id &&
    reply.next === opening.id &&
    first?.kind === 'dialog' &&
    first.cue.speaker &&
    !first.cue.portrait &&
    first.cue.speaker === speaker
  )
    return first.cue.speaker
}

// The original auto interpreter yields once for hiding the parcel and
// once per advancing stop. Reconstruct the imported loop
// only when it used to repeat after hiding its own actor. Match the full
// original moves, targets, waits and item effects, including the dead tail.
function restoreDeparturePause(actor: Actor, body: RuntimeCommand[], target: EntityAddress) {
  for (const [index, select] of body.entries()) {
    if (
      select.kind !== 'selectEntityBehavior' ||
      select.channel !== 'auto' ||
      select.selection.kind !== 'use' ||
      select.target.scene !== target.scene ||
      select.target.entity !== target.entity
    )
      continue
    const name = select.selection.value
    if (actor.pages?.some((page) => page.auto === name)) continue
    const stages = actor.behaviors?.auto?.[name]?.flow.stages
    if (!stages || stages.length !== 1) continue
    const commands = stages[0]?.body ?? []
    const [move, hold, hide, pause, exit, delay, vanish, stop] = commands
    const tick = body[index + 1]
    if (
      commands.length === 8 &&
      tick?.kind === 'wait' &&
      tick.alignWorldCadence === true &&
      Object.keys(tick).length === 3 &&
      move?.kind === 'moveEntity' &&
      hold?.kind === 'wait' &&
      hold.ms === 100 &&
      hide?.kind === 'setEntityState' &&
      hide.state === 0 &&
      hide.target.scene === target.scene &&
      hide.target.entity !== target.entity &&
      pause?.kind === 'wait' &&
      pause.ms === 200 &&
      Object.keys(pause).length === 2 &&
      exit?.kind === 'moveEntity' &&
      exit.target.scene === target.scene &&
      exit.target.entity === target.entity &&
      delay?.kind === 'wait' &&
      delay.ms === 100 &&
      vanish?.kind === 'setEntityState' &&
      vanish.state === 0 &&
      vanish.target.scene === target.scene &&
      vanish.target.entity === target.entity &&
      stop?.kind === 'finishStep' &&
      stop.next.kind === 'complete' &&
      Object.keys(stop).length === 2 &&
      Object.keys(stop.next).length === 1
    ) {
      delete tick.alignWorldCadence
      pause.ms = 180
      commands.splice(4, 4, {
        kind: 'loop',
        mode: 'forever',
        body: [exit, delay, vanish, { kind: 'wait', ms: 140 }],
      })
      return true
    }
  }
  return false
}

// Compare the whole original definition after reconstructing only local
// presentation edits. The selected action has no page entry and may
// adopt 100 ms source ticks in place of 40 ms imported ticks. The normal
// greeting may turn just its own speaker toward the party before a top line.
export function sameRecipient(
  prior: unknown,
  actor: Actor,
  { selected, target, sameRoom, paidSide }: Delivery,
) {
  if (actor.pages?.some((page) => page.trigger === selected)) return false
  const copy = structuredClone(actor)
  const actions = copy.behaviors?.trigger
  const stages = actions?.[selected]?.flow.stages
  const body = stages?.[0]?.body
  if (!actions || !body || !stages) return false
  const original = targetDefinition(prior, true)
  if (!original) return false
  if (sameRoom || stages.length !== 1) {
    if (targetDefinition(copy, true) === original) return true
    if (
      paidSide &&
      sameRoom &&
      sameRecipientCadence(original, actor, target, selected, paidSide === 'first')
    )
      return true
    restoreRecipientDialogue(copy, target, selected)
    return targetDefinition(copy, true) === original
  }
  function matches() {
    if (targetDefinition(copy, true) === original) return true
    const greeting = structuredClone(copy)
    if (!record(prior) || !record(prior.behaviors) || !record(prior.behaviors.trigger)) return false
    for (const [key, variant] of Object.entries(greeting.behaviors?.trigger ?? {})) {
      if (key === selected) continue
      const before = prior.behaviors.trigger[key]
      if (!record(before) || !record(before.flow) || !Array.isArray(before.flow.stages))
        return false
      for (const [i, stage] of variant.flow.stages.entries()) {
        const old: unknown = before.flow.stages[i]
        if (!record(old) || !Array.isArray(old.body) || old.body.length !== 1) continue
        const first: unknown = old.body[0]
        if (!record(first) || first.kind !== 'dialog' || !record(first.cue)) continue
        const line = stage.body.at(-1)
        if (line?.kind !== 'dialog' || line.cue.slot !== 'top' || line.cue.portrait) continue
        if (!line.cue.speaker) {
          if (
            i !== 1 ||
            first.cue.slot !== 'top' ||
            variant.flow.initial !== variant.flow.stages[0]?.id
          )
            continue
          const speaker = loopSpeaker(variant.flow.stages, first.cue.speaker)
          if (!speaker) continue
          line.cue = { speaker, ...line.cue }
        }
        const turn = stage.body[0]
        if (
          stage.body.length === 2 &&
          turn?.kind === 'faceEntityToParty' &&
          Object.keys(turn).length === 2 &&
          Object.keys(turn.target).length === 2 &&
          turn.target.entity === target.entity &&
          turn.target.scene === target.scene
        )
          stage.body.shift()
        if (stage.body.length === 1 && first.cue.slot === undefined) delete line.cue.slot
      }
    }
    return targetDefinition(greeting, true) === original
  }
  if (matches()) return true
  restoreDeparturePause(copy, body, target)
  let ticks = 0
  for (let i = body.length - 1; i >= 0; i--) {
    const cmd = body[i]
    if (cmd?.kind === 'wait') {
      if (
        !Number.isSafeInteger(cmd.ms) ||
        cmd.ms <= 0 ||
        cmd.ms % 100 !== 0 ||
        Object.keys(cmd).length !== 2
      )
        return false
      cmd.ms = (cmd.ms / 100) * 40
      ticks++
    }
    if (
      cmd?.kind === 'clearDialog' &&
      Object.keys(cmd).length === 1 &&
      body[i - 1]?.kind === 'dialog' &&
      (body[i + 1]?.kind === 'selectEntityBehavior' || body[i + 1]?.kind === 'setEntityFacing')
    )
      body.splice(i, 1)
  }
  return ticks > 0 && matches()
}
