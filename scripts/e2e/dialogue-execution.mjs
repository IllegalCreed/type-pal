import assert from 'node:assert/strict'
import { verifyDialoguePresentation } from './dialogue-presentation-contract.mjs'
import { verifyFiniteScriptRuns } from './script-execution-contract.mjs'
import { authoredTerminalCursor, verifyScriptTerminalReceipt } from './script-terminal-intent.mjs'
import { requireTrace } from './trace-refinement.mjs'

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const leaf = (event) => event.occurrence?.command?.command

/** A cold portrait load can span frames; only the actual matching IO lifetime permits it. */
export function verifyDialoguePreparation(command, opened, events, draws) {
  const context = (e) => [e.engine, e.scene, e.sceneVisit]
  assert.deepEqual(context(opened), context(command), 'dialogue opened in another scene/visit')
  const pending = draws.filter((draw) => draw.order > command.order && draw.order < opened.order)
  const io = events.filter(
    (event) =>
      ['io-start', 'io-wake', 'io-end'].includes(event.phase) &&
      event.runId === command.runId &&
      event.occurrence?.id === command.occurrence?.id,
  )
  if (!io.length) {
    assert.equal(
      opened.clock.frameId,
      command.clock.frameId,
      'dialogue opening delayed without IO evidence',
    )
    assert.equal(pending.length, 0, 'cached dialogue opening has unexplained frames')
    return { draws: pending.map((draw) => draw.order), io: null }
  }
  assert.deepEqual(
    io.map((event) => event.phase),
    ['io-start', 'io-wake', 'io-end'],
    'dialogue IO receipt incomplete/repeated',
  )
  const [start, wake, end] = io
  for (const event of io)
    assert.deepEqual(context(event), context(command), 'dialogue IO scene/visit changed')
  assert.deepEqual(
    start.io,
    { kind: 'dialog-portrait', asset: leaf(command).cue.portrait?.asset },
    'dialogue IO is for another resource',
  )
  assert.deepEqual(end.io, start.io, 'dialogue IO resource changed')
  assert.deepEqual(wake.io, start.io, 'dialogue IO wake belongs to another resource')
  assert(
    command.order < start.order &&
      start.order < wake.order &&
      wake.order < end.order &&
      end.order < opened.order,
    'dialogue IO lifetime differs',
  )
  assert.equal(start.clock.frameId, command.clock.frameId, 'dialogue IO started late')
  assert.equal(
    wake.clock.frameId,
    opened.clock.frameId,
    'ready dialogue missed first available frame',
  )
  assert(
    pending.every((draw) => draw.order > start.order && draw.order < wake.order),
    'ready dialogue missed first available draw',
  )
  return {
    draws: pending.map((draw) => draw.order),
    io: { start: start.order, wake: wake.order, end: end.order, asset: start.io.asset },
  }
}

/** Dialogue dwell is controlled by actual typing/consumption, never by total wall duration. */
export function verifyOpeningDialogue(
  events,
  worldRenders,
  pages,
  terminalSpecifications = [],
  sceneEvents = [],
) {
  const commands = events.filter(
    (event) => event.phase === 'command' && leaf(event)?.kind === 'dialog',
  )
  assert(commands.length > 0, 'missing dialogue command receipts')
  assert(pages?.length > 0, 'missing rendered dialogue pages')
  const observations = [],
    consumedPages = new Set()
  let finiteRuns
  for (const command of commands) {
    const phases = events.filter(
      (event) =>
        event.phase === 'dialogue' &&
        event.runId === command.runId &&
        event.occurrence?.id === command.occurrence.id,
    )
    const opened = phases.find((event) => event.source === 'open' && event.after)
    assert(opened, 'dialogue never opened')
    const preparation = verifyDialoguePreparation(command, opened, events, worldRenders)
    assert.equal(opened.after.pageIndex, 0, 'dialogue did not start from first page')
    assert.deepEqual(
      opened.after.rowTextIds,
      leaf(command).cue.rows.map((row) => row.text),
      'dialogue command/page mismatch',
    )
    let current = opened.after
    let closed
    let automatic
    for (const event of phases) {
      if (event.order <= opened.order || !['advance', 'render'].includes(event.source)) continue
      assert.deepEqual(event.before, current, 'dialogue phase chain missing a transition')
      current = event.after
      if (event.source === 'render' && event.after === null) {
        const cue = leaf(command).cue
        assert(
          cue.slot === 'narration' &&
            Number.isFinite(cue.autoAdvance) &&
            cue.autoAdvance >= 0 &&
            event.before?.phase === 'auto-advance' &&
            event.before.pageCount === 1,
          'unclassified render-driven dialogue ending',
        )
        const deadline = event.before.pageStartedAtMs + cue.autoAdvance
        const [previous, due] = worldRenders
          .filter((draw) => draw.order > opened.order && draw.order < event.order)
          .slice(-2)
        const update = phases.filter(
          (e) => e.source === 'update' && same(e.before, event.before) && e.after === null,
        )
        assert.equal(update.length, 1, 'automatic narration lacks unique actual update')
        assert(
          previous &&
            due &&
            previous.renderId + 1 === due.renderId &&
            previous.causalFrame?.frameId + 1 === due.causalFrame?.frameId &&
            due.causalFrame?.frameId === event.clock?.frameId &&
            due.order < update[0].order &&
            update[0].order < event.order &&
            update[0].clock?.frameId === event.clock?.frameId,
          'automatic narration ended outside its consecutive rendering updates',
        )
        const activeSlot = event.beforeSlots?.find(
          ({ active, slot }) => active && slot === 'narration',
        )
        const paints = [previous, due].map((draw, index) => {
          const receipts = events.filter(
            (paint) =>
              paint.phase === 'dialogue-presentation' &&
              paint.source === 'draw' &&
              paint.renderId === draw.renderId &&
              paint.scene === event.scene &&
              paint.sceneVisit === event.sceneVisit &&
              paint.order > draw.order &&
              paint.order < (index === 0 ? due.order : update[0].order),
          )
          assert.equal(receipts.length, 1, 'automatic narration lacks a unique overlay paint')
          const [paint] = receipts
          assert(
            draw.scene === paint.scene &&
              draw.sceneVisit === paint.sceneVisit &&
              same(paint.clock, draw.causalFrame) &&
              Number.isFinite(draw.atMs) &&
              Number.isFinite(paint.atMs) &&
              draw.atMs <= paint.atMs &&
              activeSlot &&
              paint.slots.some(
                (slot) =>
                  slot.active &&
                  slot.slot === 'narration' &&
                  slot.presentationId === activeSlot.presentationId &&
                  slot.pageStartedAtMs === event.before.pageStartedAtMs &&
                  slot.visibleText === event.before.pageText &&
                  slot.owner?.runId === command.runId &&
                  slot.owner.occurrence?.id === command.occurrence.id,
              ),
            'automatic narration overlay does not belong to its world frame/owner',
          )
          return paint
        })
        const clocks = paints.map(({ dialogueNowMs }) => dialogueNowMs)
        // The native argument is sampled after the world and before the overlay witness.
        // Earlier records can prove only the bracket whose two bounds straddle the deadline.
        const legacy = clocks.every((time) => time === undefined)
        const bracket = legacy
          ? paints[0].atMs < deadline && deadline <= due.atMs
          : clocks.every(
              (time, index) =>
                Number.isFinite(time) &&
                time >= [previous, due][index].atMs &&
                time <= paints[index].atMs,
            ) &&
            clocks[0] < deadline &&
            deadline <= clocks[1]
        requireTrace(
          bracket,
          'automatic-narration-deadline-frame',
          'first actual narration update crossing the authored deadline',
          {
            deadline,
            closingFrame: event.clock?.frameId,
            paints: paints.map(({ order }) => order),
            clocks,
          },
          'unknown',
        )
        const rendered = pages.find(
          (page) =>
            page.order > opened.order && page.order < event.order && same(page.page, event.before),
        )
        assert(
          rendered && !consumedPages.has(rendered.order),
          'automatic narration lacks unique full-page witness',
        )
        consumedPages.add(rendered.order)
        automatic = {
          deadline,
          previousFrame: previous.order,
          dueFrame: due.order,
          update: update[0].order,
        }
        closed = event
      }
      if (event.source !== 'advance') continue
      assert(event.before, 'input without an active dialogue')
      if (event.before.phase === 'typing') {
        assert(
          event.after && same(event.before.pageTextIds, event.after.pageTextIds),
          'skip-typing falsely consumed a page/dialogue end',
        )
      } else {
        assert.equal(event.before.phase, 'waiting-input', 'non-input dialogue ended through input')
        const rendered = pages.find(
          (page) =>
            page.order > opened.order && page.order < event.order && same(page.page, event.before),
        )
        assert(rendered, 'page consumption lacks a rendered full page')
        assert(!consumedPages.has(rendered.order), 'page consumed twice')
        consumedPages.add(rendered.order)
        if (event.before.pageIndex + 1 < event.before.pageCount) {
          assert(
            event.after &&
              event.after.pageIndex === event.before.pageIndex + 1 &&
              event.after.phase === 'typing',
            'page consumption skipped a page or ended early',
          )
        } else {
          assert.equal(event.after, null, 'last page did not end the dialogue')
          closed = event
        }
      }
    }
    assert(closed, 'dialogue lacks an actual input or authored automatic ending')
    const full = phases.find(
      (event) =>
        event.order < closed.order &&
        event.after?.phase === (automatic ? 'auto-advance' : 'waiting-input'),
    )
    assert(full, 'dialogue did not reach a rendered/consumed full-text state')
    const next = events.find(
      (event) =>
        event.phase === 'command' && event.runId === command.runId && event.order > closed.order,
    )
    const draw = worldRenders.find((event) => event.order > closed.order)
    let terminal
    if (!next) {
      finiteRuns ??= verifyFiniteScriptRuns(events, terminalSpecifications, sceneEvents)
      const run = finiteRuns.find(
        (run) => run.runId === command.runId && run.command.order === command.order,
      )
      assert(run, 'terminal dialogue lacks complete canonical author execution')
      terminal = verifyScriptTerminalReceipt(command, events, worldRenders, {
        ready: closed,
        cursor: authoredTerminalCursor(run.stage),
        decision: 'continue',
      })
    }
    assert(
      draw && (next?.order ?? terminal?.ended) < draw.order,
      'dialogue continuation missed first available draw',
    )
    observations.push({
      command: command.order,
      opened: opened.order,
      full: full.order,
      closed: closed.order,
      resumed: next?.order ?? terminal.ended,
      ...(terminal ? { terminal } : {}),
      preparation,
      ...(automatic ? { automatic } : {}),
      rows: leaf(command).cue.rows.map((row) => row.text),
    })
  }
  assert.equal(
    consumedPages.size,
    pages.length,
    'rendered page has no dialogue command/consumption receipt',
  )
  // Historical recordings keep their old, narrower scope. New all-slot recordings must
  // pass the visible-lifetime gate as well; active=null alone never proves clearing.
  if (
    events.some(
      (event) =>
        event.dialoguePresentationVersion === 1 ||
        event.phase === 'dialogue-presentation' ||
        event.afterSlots,
    )
  )
    verifyDialoguePresentation(events, worldRenders)
  return observations
}

/** Check each actual Game confirmation against its own input-dispatch interval. */
export function verifyOpeningGameDialogue(events) {
  const inputs = events.filter((event) => event.phase === 'dialog-input')
  const consumed = new Set()
  for (const before of events.filter(
    (event) =>
      event.phase === 'event-before' &&
      event.waiting === 'dialog' &&
      event.dialogue &&
      (event.dialogue.phase === 'typing'
        ? event.pressed.some((key) => ['Confirm', 'Menu'].includes(key))
        : event.pressed.length > 0),
  )) {
    const after = events.find(
      (event) => event.phase === 'event-after' && event.order > before.order,
    )
    assert(after, 'Game dialogue input lacks its dispatch completion')
    const actual = inputs.filter((event) => event.order > before.order && event.order < after.order)
    assert.equal(actual.length, 1, 'Game dialogue input missing/duplicate consumption')
    const input = actual[0]
    assert.equal(input.runId, before.runId, 'Game dialogue input changed owner')
    assert.equal(
      input.clock.frameId,
      before.clock.frameId,
      'Game dialogue input left its dispatch frame',
    )
    const expected = { 'waiting-page-key': 'page-advance', 'waiting-end-key': 'dialog-end' }[
      before.dialogue.phase
    ]
    if (expected) assert.equal(input.result, expected, 'Game dialogue consumed wrong phase')
    else
      assert(
        ['skip-typing', 'noop', 'page-advance', 'dialog-end'].includes(input.result),
        'unknown Game dialogue result',
      )
    consumed.add(input.order)
  }
  assert(inputs.length > 0 && consumed.size === inputs.length, 'Game dialogue input is unpaired')
  return inputs.map(({ order, result }) => ({ order, result }))
}
