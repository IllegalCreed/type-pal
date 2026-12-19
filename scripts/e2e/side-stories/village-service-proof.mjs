import { isDeepStrictEqual as equal } from 'node:util'
import { hasFenceRejections } from './fence-collision.mjs'

const fence = { scene: 's004', entity: 'e112', actor: 112, entry: 'L_3332' }
const smith = { scene: 's012', entity: 'e197', actor: 197, entry: 'L_3356' }
const leaf = ({ occurrence }) => occurrence?.command?.command
const between = (atMs, first, last) => atMs >= first && atMs <= last
const assetNumber = (asset) => Number(String(asset).split('.').at(-1))
const speakerName = (speaker) => speaker?.replace(/^spk\./u, '').replace(/[∶：:]$/u, '')

function paintedIn(rendered, scene) {
  return rendered.frames.flatMap(({ id, atMs, painted, world, dialogue }) => {
    const view = rendered.worlds[world]
    return painted && view?.scene === scene
      ? [{ id, atMs, cast: view.cast, slots: rendered.dialogues[dialogue] }]
      : []
  })
}

function pose(frame, entity) {
  const actor = frame?.cast.find(({ id }) => id === entity)
  return (
    actor && {
      asset: assetNumber(actor.asset),
      position: actor.position,
      facing: actor.facing,
      frame: actor.frame,
    }
  )
}

function nativeRun(engine, trace, site) {
  const start = trace.causes.find((event) => {
    if (event.scene !== site.scene) return false
    if (engine === 'game')
      return (
        event.phase === 'command' &&
        event.actor === site.actor &&
        event.command?.label === site.entry
      )
    const { author } = event
    return (
      event.phase === 'run-started' &&
      event.stage === 'initial' &&
      author?.kind === 'entity-behavior' &&
      author.entity === site.entity &&
      author.channel === 'trigger' &&
      author.behavior === 'default'
    )
  })
  if (!start) return null
  const events = trace.causes.filter(
    (event) => event.runId === start.runId && event.sceneVisit === start.sceneVisit,
  )
  return { start, events, commands: events.filter(({ phase }) => phase === 'command') }
}

function dialogueWindow(frames, start, endAtMs) {
  const visible = frames.filter(
    ({ atMs, slots }) => between(atMs, start.atMs, endAtMs) && slots.length,
  )
  if (!visible.length) return null
  const first = visible[0]
  const last = visible.at(-1)
  return {
    first,
    last,
    active: frames.filter(({ atMs }) => between(atMs, first.atMs, last.atMs)),
  }
}

// The report uses wall time, while the native trace uses performance.now().
// Bind the two holds by phase and key, and compare times only within a clock.
const beforeTalk = 'westward-step-is-blocked-before-speaking'
const afterTalk = 'westward-step-is-blocked-after-speaking'
const talk = 'speak-to-lin-repairing-the-fence'

function matchesFenceActions(actions) {
  const sequence = actions.filter((a) => [beforeTalk, talk, afterTalk].includes(a.phase))
  if (!sequence.every((a) => a.scene === fence.scene && a.scope === 'story')) return false
  // Open the conversation, then confirm both pages before testing the fence again.
  return equal(
    sequence.map((a) => [a.phase, a.kind, a.key]),
    [
      [beforeTalk, 'down', 'ArrowLeft'],
      [beforeTalk, 'up', 'ArrowLeft'],
      [talk, 'press', 'Enter'],
      [talk, 'press', 'Enter'],
      [talk, 'press', 'Enter'],
      [afterTalk, 'down', 'ArrowLeft'],
      [afterTalk, 'up', 'ArrowLeft'],
    ],
  )
}

function matchesFenceWorld(sample, trace, visit) {
  const world = trace.worldRenders.findLast((r) => r.order <= sample.order)
  return world?.scene === fence.scene && world.sceneVisit === visit && equal(sample.world, world)
}

function carpenterPresent(engine, { collider }) {
  return engine === 'game'
    ? collider?.id === 112 && collider.state === 2 && equal(collider.point, [352, 1440])
    : collider?.id === 'e112' &&
        collider.hidden === false &&
        collider.collide === true &&
        equal(collider.point, [101, 79, 0])
}

function inspectFenceInputs(record, trace, frames, window, start, fail) {
  const { engine, report } = record
  const receipts = report.fence
  if (receipts?.length !== 2) {
    fail('fence-needs-two-native-blocked-holds', { actual: receipts?.length ?? 0 })
    return
  }
  if (!matchesFenceActions(report.actions)) fail('fence-input-sequence', {})
  for (const [index, { input, from, to, attemptRows, stillInControl }] of receipts.entries()) {
    if (!from || !to) {
      fail('fence-blocked-hold-is-not-bound-to-native-input', { index, input })
      continue
    }
    const keyEvents = trace.inputs.filter(({ order }) => order > from.order && order <= to.order)
    const expectedKeys = [
      ['keydown', 'ArrowLeft'],
      ['keyup', 'ArrowLeft'],
    ]
    const hasRealKey = equal(
      keyEvents.map(({ type, key }) => [type, key]),
      expectedKeys,
    )
    const native =
      input?.phase === (index === 0 ? beforeTalk : afterTalk) &&
      input.scope === 'story' &&
      input.scene === fence.scene &&
      input.key === 'ArrowLeft' &&
      stillInControl === true &&
      matchesFenceWorld(from, trace, start.sceneVisit) &&
      matchesFenceWorld(to, trace, start.sceneVisit) &&
      carpenterPresent(engine, from) &&
      carpenterPresent(engine, to) &&
      hasRealKey &&
      hasFenceRejections(engine, attemptRows) &&
      attemptRows.every(({ atMs }) => between(atMs, keyEvents[0].atMs, keyEvents[1].atMs))
    if (!native) {
      fail('fence-blocked-hold-is-not-bound-to-native-input', {
        index,
        input,
        keyEvents,
        attemptRows,
      })
      continue
    }
    const moved = trace.events.find(
      (event) =>
        event.order > from.order &&
        event.order <= to.order &&
        event.id === 'party' &&
        event.kind === 'actor' &&
        event.before &&
        !equal(event.before.position, event.state.position),
    )
    const painted = frames.filter(({ atMs }) => between(atMs, from.atMs, to.atMs))
    if (moved || !painted.length || painted.some(({ slots }) => slots.length))
      fail('fence-blocked-hold-moved-or-opened-dialogue', { index, moved: moved?.order ?? null })
  }
  const [before, after] = receipts
  if (!(before.to?.order < start.order && after.from?.atMs > window.last.atMs))
    fail('fence-blocked-holds-do-not-bracket-the-conversation', {
      start: start.order,
      last: window.last.id,
    })
  const clear = frames.find(
    ({ atMs, slots }) => atMs > window.last.atMs && atMs <= after.from?.atMs && slots.length === 0,
  )
  if (!clear) fail('fence-dialogue-not-cleared-before-control', { last: window.last.id })
}

function targets(command, site) {
  const dest = command?.target
  return dest === 'self' || (dest?.scene === site.scene && dest.entity === site.entity)
}

function inspectFenceRelease(run, fail) {
  const { commands, events } = run
  const take = commands.find(
    (event) => leaf(event)?.kind === 'takeEntity' && targets(leaf(event), fence),
  )
  const say = commands.filter((event) => leaf(event)?.kind === 'dialog')
  const clear = commands.find(
    (event) => leaf(event)?.kind === 'clearDialog' && event.order > say.at(-1)?.order,
  )
  const release = commands.find(
    (event) => leaf(event)?.kind === 'releaseEntity' && targets(leaf(event), fence),
  )
  const close = events.find(
    (event) =>
      event.phase === 'dialogue' &&
      event.source === 'close' &&
      event.order > clear?.order &&
      event.order < release?.order &&
      event.afterSlots?.length === 0 &&
      event.beforeSlots?.length === 2,
  )
  if (!(say.length === 2 && take && take.order < say[0].order && clear && close && release))
    fail('fence-carpenter-released-without-clearing-both-slots', {
      take: take?.order,
      dialogue: say.map(({ order }) => order),
      clear: clear?.order,
      close: close?.order,
      release: release?.order,
    })
}

function inspectFence(record, trace, frames, window, run, fail) {
  const before = frames.findLast(({ atMs }) => atMs <= run.start.atMs)
  const expected = pose(before, fence.entity)
  const meetings = record.report.actorMeetings?.filter(({ id }) => id === fence.actor) ?? []
  const [lastPose, firstPose] = meetings
  const lastDraw = lastPose && frames.findLast(({ atMs }) => atMs <= lastPose.atMs)
  const firstDraw = firstPose && frames.findLast(({ atMs }) => atMs <= firstPose.atMs)
  const enter = firstPose && trace.inputs.find(({ atMs }) => atMs >= firstPose.atMs)
  if (
    meetings.length !== 2 ||
    lastPose.frame !== 5 ||
    firstPose.frame !== 4 ||
    lastPose.atMs >= firstPose.atMs ||
    pose(lastDraw, fence.entity)?.frame !== 5 ||
    pose(firstDraw, fence.entity)?.frame !== 4 ||
    enter?.type !== 'keydown' ||
    enter.key !== 'Enter' ||
    enter.order >= run.start.order
  )
    fail('fence-interaction-not-timed-to-the-next-carpenter-pose', {
      meetings,
      painted: [lastDraw?.id, firstDraw?.id],
      enter,
      start: run.start.order,
    })
  if (
    before?.slots.length !== 0 ||
    expected?.asset !== 163 ||
    expected.facing !== 'down' ||
    !equal(expected.position, [352, 1440]) ||
    expected.frame !== 4
  ) {
    fail('fence-missing-pre-dialogue-carpenter-pose', { frame: before?.id, actual: expected })
  } else {
    const divergence = window.active.find((frame) => !equal(pose(frame, fence.entity), expected))
    if (divergence)
      fail('fence-carpenter-pose-changed-during-dialogue', {
        before: before.id,
        frame: divergence.id,
        expected,
        actual: pose(divergence, fence.entity),
      })
  }
  const original = record.dialogue.checked?.find(({ rows }) => rows[0]?.id === 'dlg.1210')
  const firstLine = original?.rows.map(({ text }) => text)
  const replies = window.active.filter(({ slots }) =>
    slots.some(({ speaker }) => speakerName(speaker) === '李逍遥'),
  )
  const missing = replies.find(
    ({ slots }) =>
      !slots.some(
        (slot) =>
          slot.slot === 'top' &&
          speakerName(slot.speaker) === '林木匠' &&
          equal(slot.lines, firstLine),
      ),
  )
  if (!firstLine || !replies.length || missing)
    fail('fence-first-box-not-retained-during-reply', {
      frame: missing?.id,
      replyFrames: replies.length,
    })
  const gap = window.active.find(({ slots }) => slots.length === 0)
  if (gap) fail('fence-first-box-cleared-before-reply-ended', { frame: gap.id })
  inspectFenceInputs(record, trace, frames, window, run.start, fail)
  if (record.engine === 'reforge') inspectFenceRelease(run, fail)
}

function inspectSmith(record, trace, frames, window, run, fail) {
  const expected = { asset: 96, position: [880, 568], facing: 'down', frame: 0 }
  const divergence = window.active.find((frame) => !equal(pose(frame, smith.entity), expected))
  if (divergence)
    fail('blacksmith-pose-is-not-frame-zero-during-dialogue', {
      frame: divergence.id,
      expected,
      actual: pose(divergence, smith.entity),
    })
  const game = record.engine === 'game'
  const open = run.commands.find((event) =>
    game
      ? event.command?.opcode === 0x26 && event.command.operands[0] === 2
      : leaf(event)?.kind === 'openShop' && leaf(event).shop === 2,
  )
  const shop = record.report.shop
  const closeKey = trace.inputs.find(
    ({ type, key, order, atMs }) =>
      type === 'keydown' && key === 'Escape' && order > open?.order && atMs >= shop?.atMs,
  )
  const close = run.events.find(
    (event) =>
      event.order > closeKey?.order &&
      (game
        ? event.phase === 'command' && event.ip === 3361
        : event.phase === 'leaf-completed' &&
          open?.occurrence?.id &&
          event.occurrence?.id === open.occurrence.id),
  )
  if (!(open && shop?.mode === 'buy' && closeKey && close && open.atMs <= shop.atMs)) {
    fail('blacksmith-shop-window-not-bound-to-native-close', {
      open: open?.order,
      paintedAtMs: shop?.atMs,
      escape: closeKey?.order,
      close: close?.order,
    })
    return
  }
  const visible = frames.filter(({ atMs }) => between(atMs, shop.atMs, close.atMs))
  const stale = visible.find(({ slots }) => slots.length > 0)
  if (!visible.length || stale || window.last.atMs >= shop.atMs)
    fail('blacksmith-shop-kept-dialogue-on-screen', {
      frame: stale?.id,
      slots: stale?.slots,
      lastDialogue: window.last.id,
      shopFrames: visible.length,
    })
}

/** Local animation and presentation obligations for the two supervised village interactions. */
export function inspectVillageService(record, trace) {
  const isFence = record.report.fragment === '005-fence-day'
  if (!isFence && record.report.fragment !== '005-blacksmith') return []
  const site = isFence ? fence : smith
  const findings = []
  const fail = (issue, detail) => findings.push({ engine: record.engine, issue, ...detail })
  const run = nativeRun(record.engine, trace, site)
  const phase = record.report.phases.find(
    ({ scene, owner }) => scene === site.scene && owner === site.actor,
  )
  const frames = paintedIn(record.rendered, site.scene)
  const window = run && phase && dialogueWindow(frames, run.start, phase.endedAt)
  if (!window)
    fail('village-service-dialogue-window-missing', { scene: site.scene, entity: site.entity })
  else if (isFence) inspectFence(record, trace, frames, window, run, fail)
  else inspectSmith(record, trace, frames, window, run, fail)
  return findings
}
