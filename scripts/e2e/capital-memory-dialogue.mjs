import assert from 'node:assert/strict'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { expectedRetained } from './story-dialogue-paint.mjs'
import { checkSlotInk } from './suzhou-dialogue-ink.mjs'

// Each memory is an independent trigger. $NN changes the rest of
// that trigger's typing speed. ~NN consumes time, never a confirmation.
function notices(commands) {
  const groups = sourceDialogueGroups(commands, [
    { scene: 's141', first: 22223, last: 22263 },
    { scene: 's143', first: 22298, last: 22337 },
  ])
  assert.deepEqual(
    groups.map((g) => g.rows.at(-1).ip),
    [22231, 22236, 22238, 22253, 22301, 22313, 22324, 22329, 22333, 22336],
  )
  const retained = expectedRetained(groups, commands)
  let speed
  return groups.map((group, i) => {
    if (group.scene !== groups[i - 1]?.scene) speed = 24
    const first = group.rows[0].ip
    const raw = commands[first].text
    const pace = /^\$(\d\d)/u.exec(raw)
    if (pace) speed = 8 * Math.floor((Number(pace[1]) * 10) / 7)
    const end = commands[group.rows.at(-1).ip].text
    const pause = /~(\d\d)$/u.exec(end)
    assert(pause, `missing automatic lifetime at ${first}`)
    const ip = commands[first - 1].op === 'showDialog' ? first - 1 : first
    return {
      group,
      ip,
      speed,
      hold: Math.floor((Number(pause[1]) * 80) / 7),
      ids: group.rows.map((q) => q.id),
      retained: retained[i],
      frames: [],
    }
  })
}

function originalClock(events, page) {
  const { frames, group, speed, hold } = page
  const calls = group.rows.map((r) =>
    events.find((e) => e.phase === 'command' && e.channel === 'trigger' && e.ip === r.ip),
  )
  for (const { row, draw } of frames) {
    const time = draw.clock.now
    const active = calls.findLastIndex((e) => e.order < draw.order)
    let shown = ''
    if (active >= 0) {
      const elapsed = time - calls[active].clock.now
      const text = group.rows[active].text
      const length = elapsed === 0 ? 0 : Math.floor(elapsed / speed) + 1
      shown =
        group.rows
          .slice(0, active)
          .map((r) => r.text)
          .join('') + text.slice(0, length)
    }
    assert.equal(
      row.slots.find((s) => s.slot === group.slot).lines.join(''),
      shown,
      `Game typing at ${row.id}`,
    )
  }
  const due = calls.at(-1).clock.now + group.rows.at(-1).text.length * speed + hold
  const last = frames.at(-1).draw
  assert(
    last.clock.now >= due && frames.at(-2).draw.clock.now < due,
    `Game missed expiry at ${page.ip}`,
  )
  assert.equal(last.slots.find((s) => s.active).phase, 'line-done')
}

function projectedClock(events, page) {
  const { ids, frames, group, speed, hold } = page
  const slot = frames[0].draw.slots.find((s) => s.slot === group.slot)
  const { occurrence, runId } = slot.owner
  const lifecycle = events.filter(
    (e) => e.phase === 'dialogue' && e.runId === runId && e.occurrence?.id === occurrence.id,
  )
  const opened = lifecycle.filter((e) => e.source === 'open')
  assert.equal(opened.length, 1)
  assert.equal(opened[0].after.pageCount, 1)
  assert.deepEqual(opened[0].after.pageTextIds, ids)
  assert(opened[0].order < frames[0].draw.order)
  const started = opened[0].after.pageStartedAtMs
  const { cue } = occurrence.command.command
  assert.deepEqual(
    cue.rows.map((r) => [r.text, r.speed ?? 24]),
    ids.map((id) => [id, speed]),
  )
  assert.equal(cue.autoAdvance, hold)
  assert(!lifecycle.some((e) => e.source === 'advance'))
  const closed = lifecycle.filter((e) => e.source === 'render' && !e.after)
  assert.equal(closed.length, 1)
  assert.equal(closed[0].before.phase, 'auto-advance')
  const updates = lifecycle.filter((e) => e.source === 'update')
  assert.equal(updates.length, 1)
  const [expiry] = updates
  const last = frames.at(-1).draw
  assert(last.order < expiry.order && expiry.order < closed[0].order)
  assert.equal(expiry.clock.frameId, last.clock.frameId)
  assert.equal(closed[0].clock.frameId, last.clock.frameId)
  assert.deepEqual(expiry.before, closed[0].before)
  assert.equal(expiry.after, null)
  const length = group.rows.reduce((n, r) => n + r.text.length, 0)
  const due = started + speed * length + hold
  for (const { row, draw, pass } of frames) {
    const text = row.slots.find((s) => s.slot === group.slot).lines.join('')
    const low = started + text.length * speed
    assert(
      draw.atMs >= low && (text.length === length || pass.atMs < low + speed),
      `Reforge typing at ${row.id}`,
    )
  }
  // Actual render time is bracketed by the world submission and slot tap.
  assert(
    frames.at(-2).pass.atMs < due && frames.at(-1).draw.atMs >= due,
    `Reforge missed expiry at ${page.ip}`,
  )
}

function shownPage(pages, view, draw, game) {
  const q = view.row,
    key = `timed dialogue at ${q.id}`
  assert(draw && draw.source === 'draw', key)
  const last = draw.slots.find((s) => s.active)
  const page = pages.find((p) =>
    game ? p.ip === last?.owner?.occurrence?.ip : p.ids[0] === last?.pageTextIds[0],
  )
  assert(page && page.group.scene === q.world.scene, key)
  checkSlotInk(q, [...page.retained, page.group], game)
  assert.equal(draw.slots.length, q.slots.length, key)
  for (const s of q.slots) {
    const ink = draw.slots.find((a) => a.slot === s.slot)
    assert.equal(ink.visibleText.split('\n').join(''), s.lines.join(''), key)
    assert.equal(ink.active, s.slot === page.group.slot, key)
  }
  const previous = page.frames.at(-1)
  if (previous) assert.equal(previous.row.id + 1, q.id, key)
  page.frames.push({ ...view, draw })
}

export function memoryDialogue(ctx, source, rooms) {
  const game = ctx.r.engine === 'game'
  const pages = notices(source.commands)
  const events = ctx.story.causes.filter((e) => e.scene === 's141' || e.scene === 's143')
  const prints = new Map(
    events.filter((e) => e.phase === 'dialogue-presentation').map((e) => [e.renderId, e]),
  )
  const start = rooms[1][0].row.atMs,
    end = rooms[5][0].row.atMs
  for (const e of ctx.steps.delivered.values())
    assert(e.atMs < start || e.atMs > end, 'input inside a timed memory')
  for (const room of [rooms[1], rooms[4]]) {
    for (const v of room) {
      const q = v.row
      assert(
        q.dialogueWait === null && !q.marks.some((m) => m[0] === 'cursor'),
        `unexpected input at ${q.id}`,
      )
      if (!q.slots.length) assert.equal(q.marks.length, 0)
      else shownPage(pages, v, prints.get(v.pass.renderId), game)
    }
  }
  for (const [i, page] of pages.entries()) {
    const { frames, group } = page
    assert(frames.length > 1, `missing timed page ${page.ip}`)
    if (i) assert(pages[i - 1].frames.at(-1).row.id < frames[0].row.id)
    assert.deepEqual(
      frames.at(-1).row.slots.find((s) => s.slot === group.slot).lines,
      group.rows.map((r) => r.text),
    )
    if (game) originalClock(events, page)
    else projectedClock(events, page)
  }
  const final = pages.at(-1).frames.at(-1).row
  const held = ctx.rows.filter(
    (q) => q.world?.scene === 's143' && q.id > final.id && q.fading && !q.black,
  )
  assert(held.length)
  for (const q of held) {
    assert(q.effects.held && !q.dialogueWait)
    assert.deepEqual([q.slots, q.marks], [final.slots, final.marks], `bedside farewell at ${q.id}`)
  }
  return pages.map((q) => q.ids)
}
