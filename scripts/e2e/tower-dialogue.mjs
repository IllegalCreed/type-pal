import assert from 'node:assert/strict'
import { dirname } from 'node:path'
import { sideSource } from './baihe-side-evidence.mjs'
import { assertExchangeChoice } from './capital-exchange-pages.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { confirm, notice } from './mountain-dialogue.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { assertPromptFrames } from './side-stories/city-prompt.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { cameraAt, foot, hasInk, sprite, witness } from './story-world-frames.mjs'
import { checkSlotInk, checkTyping } from './suzhou-dialogue-ink.mjs'
import { blackoutWindows } from './suzhou-world-draws.mjs'
import { towerEntry } from './tower-handoff.mjs'
import { askKey } from './yangzhou-visits.mjs'

// The disk uses double quotes as colour controls. The corresponding locale
// entries retain the original text and carry an authored colour suffix.
const localized = {
  23344: 'dlg.8606.v-c9dbdc5d',
  23605: 'dlg.8733.v-cd81cb9e',
  23888: 'dlg.8894.v-b1b04ba3',
  23911: 'dlg.8903.v-7df59dc5',
}
const expiries = { 23348: 457, 23394: 800, 23315: 571 }
const first = (g) => g.rows[0].ip
function ascent(row) {
  if (row.world.scene !== 's164') {
    const member = sprite(row)
    return !!member && cameraAt(member.position).every((n, i) => n === row.world.camera[i])
  }
  const [x, y] = row.world.camera
  return x === 896 && y >= 32 && y <= 1792 && y % 4 === 0
}
export async function towerSource(spec, contacts) {
  const configured = {
    ...spec,
    projectEntryFrames: towerEntry,
    ...(spec.owner === 2705 && { cameraOk: ascent }),
  }
  const src = await sideSource(configured, spec.scenePages)
  const scene = [],
    timed = [],
    questions = {},
    combat = []
  for (const g of src.groups) {
    for (const row of g.rows) {
      row.id = localized[row.ip] ?? row.id
      assert.equal(src.locale[row.id]?.replace(/<\/?yellow>/gu, ''), row.text, `L${row.ip}`)
    }
    const ip = first(g)
    if (g.slot === 'narration' || expiries[ip]) timed.push(g)
    else if (ip === 23517) questions[23518] = g
    else if (ip === 23536) combat.push({ ...g, visit: 'entry' })
    else scene.push(g)
  }
  if (spec.owner === 2433) {
    for (const g of sourceDialogueGroups(src.commands, [
      { first: 42208, last: 42235, scene: 's148', initialSlot: 'top' },
    ])) {
      combat.push({ ...g, visit: first(g) === 42234 ? 'end' : 'turn' })
    }
  }
  assert.deepEqual([scene.length, combat.length], [spec.pages, spec.battlePages])
  return { ...src, manual: scene, timed, questions, combat, contacts }
}

const glyphDelay = { 23348: 24, 23394: 64, 23315: 80 }

// A tilde ends the printed line. Game consumes the last glyph's delay,
// the pause and one line-done draw, all on the field clock. Reforge
// starts its auto-advance at the end of printing on the display clock.
export function towerExpiry(ctx, g, full, end) {
  const { story, r } = ctx
  const ip = first(g),
    pause = expiries[ip],
    tail = g.rows.at(-1)
  const game = r.engine === 'game'
  const commands = story.causes.filter((q) => q.phase === 'command')
  const op = commands.find((q) =>
    game ? q.ip === tail.ip : q.occurrence?.command?.command?.cue?.rows?.at(-1)?.text === tail.id,
  )
  assert(op && op.atMs <= full.atMs, 'missing timed command')
  const next = commands.find((q) => q.runId === op.runId && q.order > op.order)
  assert(next && full.atMs < next.atMs && next.atMs <= end.atMs, 'missing timed advance')
  if (!game) {
    const cue = op.occurrence.command.command.cue
    assert.equal(cue.autoAdvance, pause)
    assert.equal(cue.rows.at(-1).speed ?? 24, glyphDelay[ip])
    assert(
      Math.abs(end.atMs - full.atMs - pause) < 100,
      `timer L${ip} held ${end.atMs - full.atMs}`,
    )
    return
  }
  const due = op.clock.now + tail.text.length * glyphDelay[ip] + pause
  const ticks = story.causes.filter(
    (q) => q.phase === 'clock' && q.order > op.order && q.order < next.order,
  )
  assert(ticks.length > 1 && next.ip === tail.ip + 1)
  for (const [i, tick] of ticks.entries()) {
    assert.equal(tick.tick, op.tick + i + 1)
    assert.equal(tick.waiting, 'dialog')
    assert.equal(tick.dialogue?.text, tail.text)
    assert.equal(tick.dialogue.phase, i === ticks.length - 1 ? 'line-done' : 'typing')
    assert.equal(tick.now >= due, i >= ticks.length - 2, `expiry L${ip} tick ${tick.tick}`)
  }
  assert.equal(ticks.at(-1).tick, next.tick)
  assert.equal(next.dialogue?.instance, ticks[0].dialogue.instance)
  assert(full.atMs < ticks.at(-2).atMs)
}

// The ninth hit also runs the party member's native dying hook. Its
// timed cry must finish before the enemy script yields to the next prompt.
function injuryLine({ r, rows, story, recording }, { commands, locale }) {
  const [g] = sourceDialogueGroups(commands, [
    { first: 43406, last: 43408, scene: 's148', initialSlot: 'bottom' },
  ])
  const [line] = g.rows
  assert.equal(line.id, 'dlg.13483')
  assert.equal(line.text, locale[line.id])
  const last = recording.events.filter((e) => e.kind === 'action').at(-1)
  assert.equal(last.turn, 9)
  assert.equal(last.party[1].hp, 20)
  const draws = rows.filter((q) => q.slots.some((s) => s.portrait === g.portrait))
  const start = draws[0]
  const end = rows[rows.indexOf(draws.at(-1)) + 1]
  assert(start.atMs > last.atMs && end.id <= r.battlePages.at(-1).readyFrame)
  assert.equal(draws.length, end.id - start.id)
  let prior = '',
    full
  for (const frame of draws) {
    assert(frame.effects.battle && !frame.dialogueWait)
    checkSlotInk(frame, [g], r.engine === 'game')
    const text = frame.slots[0].lines.join('')
    assert(text.startsWith(prior))
    if (text === line.text) full ??= frame
    prior = text
  }
  assert(full && !hasInk(end))
  assert(
    !story.inputs.some((a) => a.type === 'keydown' && a.atMs >= last.atMs && a.atMs < end.atMs),
  )
  const ms = end.atMs - start.atMs
  // 12 glyphs at 24 ms, then ~60 (685 ms), observed at display cadence.
  assert(Math.abs(ms - (24 * line.text.length + 685)) < 100)
  return { ...witness(full), ids: [line.id], from: start.id, clear: end.id, ms }
}

// Check the boss drop across the *entire* drawing interval, including the
// retained victory background after Reforge relinquishes combat authority.
// The two native script/notice orders are checked by defeatedNotices.
export function towerDrop({ rows, recording, r, story }, command) {
  const game = r.engine === 'game'
  const message = command.text
  const events = recording.events
  const [note, extra] = events.filter((q) => q.kind === 'defeated-note-drawn')
  assert(note && !extra && note.text === message)
  const stop = events.find(
    (q) => q.order > note.order && q.kind === (game ? 'battle-finished' : 'defeated-script-end'),
  )
  assert(stop && Math.abs(stop.atMs - note.atMs - 1400) < 100)
  const index = rows.findIndex(
    (q) => q.atMs >= note.atMs && q.slots.some((s) => s.lines.join('') === message),
  )
  assert(index > 0 && rows[index - 1].effects.battle && !hasInk(rows[index - 1]))
  const start = rows[index]
  assert(start.atMs - note.atMs < 60)
  const after = rows.find((q) => q.id > start.id && q.atMs >= stop.atMs)
  assert(after?.lit && !after.effects.battle && !after.black && after.atMs - stop.atMs < 100)
  assert(!after.slots.some((s) => s.slot === 'narration'))
  assert(
    !story.inputs.some((e) => e.type === 'keydown' && e.atMs >= start.atMs && e.atMs <= stop.atMs),
  )
  const group = rows.slice(index, rows.indexOf(after))
  for (const [i, q] of group.entries()) {
    assert.equal(q.id, start.id + i)
    assert(!q.lit && !q.black && !q.fading && !q.dialogueWait && q.effects.battle === game)
    assert.deepEqual(q.marks, [['text', message, 120, 50]])
    assert.deepEqual(q.slots, [
      {
        slot: 'narration',
        portrait: null,
        portraitLayout: false,
        speaker: null,
        lines: [message],
        ...(!game && { ids: [`dlg.${command.messageIndex}`] }),
      },
    ])
  }
  return group
}

function timedPage(ctx, g) {
  if (g.slot === 'narration') return notice(ctx, g)
  const { r, rows, story } = ctx
  const text = g.rows.map((t) => t.text).join('')
  const full = rows.find((q) => q.slots.some((s) => s.slot === g.slot && s.lines.join('') === text))
  assert(full, `missing timed text L${first(g)}`)
  const owns = (q) => q?.slots.some((s) => s.slot === g.slot && text.startsWith(s.lines.join('')))
  let i = rows.indexOf(full)
  while (owns(rows[i - 1])) i--
  const start = rows[i]
  let typed = ''
  while (owns(rows[i])) {
    const q = rows[i++]
    checkSlotInk(q, [g], r.engine === 'game')
    const next = q.slots[0].lines.join('')
    assert(next.startsWith(typed) && !q.dialogueWait)
    typed = next
  }
  const end = rows[i]
  assert(end && typed === text)
  assert(
    !story.inputs.some((e) => e.type === 'keydown' && e.atMs >= start.atMs && e.atMs < end.atMs),
  )
  const ms = end.atMs - full.atMs
  towerExpiry(ctx, g, full, end)
  return { ...witness(full), ids: g.rows.map((v) => v.id), from: start.id, ms, clear: end.id }
}

// L23518 hands the selected Yes picture (including the question) to
// L23519. The modal renderer holds pixels after the field stops painting.
// Check the entire outgoing surface before removing these frames from typing.
function questionFade(rows, prompts, skipped, accept, after, game) {
  const previous = rows.findLast((q) => prompts.has(q))
  assert(previous)
  const frames = rows.slice(rows.indexOf(previous) + 1).filter((q) => q.atMs < after.atMs)
  const start = frames.findIndex((q) => q.fading)
  assert(start >= 0 && frames[start].atMs >= accept.atMs)
  for (const frame of frames.slice(0, start)) {
    assert.deepEqual(frame.image.luma, previous.image.luma)
    assert(!frame.black && !frame.effects.battle)
  }
  const held = []
  for (const q of frames.slice(start)) {
    if (!q.effects.held) break
    held.push(q)
  }
  const base = previous.image.luma
  const sum = (data) => data.reduce((a, b) => a + b, 0)
  const total = sum(base)
  assert(total > 0 && held.length > 1 && held.at(-1).black)
  let ratio = 1
  for (const frame of held) {
    assert(frame.fading && !frame.effects.battle)
    assert.deepEqual([frame.slots, frame.marks], [previous.slots, previous.marks])
    const samples = frame.image.luma
    assert.equal(samples.length, base.length)
    const level = sum(samples) / total
    assert(level <= ratio && (frame !== held[0] || level > 0.8))
    // Integer palette multiplication and luma conversion can each round.
    for (const [i, v] of samples.entries())
      assert(Math.abs(v - level * base[i]) <= 2, `wrong fade at ${frame.id} sample ${i}`)
    ratio = level
    skipped.add(frame)
  }
  // Game can finalize L23519 and begin L23524 on a single render tick.
  // The first submission using the new camera must then be the missing
  // zero sample. Never count a near-black image or a later frame.
  if (game && ratio !== 0) {
    const last = held.at(-1)
    const first = frames[start + held.length]
    assert.equal(last.effects.caller, 23519)
    assert.equal(last.effects.paletteFade, 'out')
    assert.equal(first.id, last.id + 1)
    assert(first.painted && first.black && !first.effects.held && !hasInk(first))
    assert.deepEqual([first.effects.caller, first.effects.paletteFade], [23524, 'in'])
    assert.deepEqual([first.world.scene, first.world.camera], ['s148', cameraAt(foot([121, 62]))])
    assert.equal(first.image.luma.length, base.length)
    ratio = sum(first.image.luma) / total
  }
  assert.equal(ratio, 0)
  assert.equal(Boolean(previous.slots.length), game)
  const [cut, other] = blackoutWindows(rows)
  assert(cut && !other && rows[cut.from] === held[0])
  const { from, firstBlack, end, to } = cut
  assert(Math.abs(rows[firstBlack].atMs - rows[from].atMs - 600) < 100)
  assert(Math.abs(rows[to].atMs - rows[end].atMs - 600) < 110)
  assert(rows[end].atMs - rows[firstBlack].atMs < 250)
  const prior = rows.findLast((q) => q.atMs < previous.atMs && q.lit)
  assert.deepEqual(prior.world.camera, cameraAt(foot([117, 62])))
  assert.equal(sprite(prior, 'e2433').frame, 0)
  for (const q of rows) {
    if (q.black || q.fading) assert(q.id >= held[0].id && q.id <= rows[to].id)
  }
  const incoming = rows.slice(end + 1, to + 2)
  for (const [i, q] of incoming.entries()) {
    assert(q.lit && !q.effects.held && (i === incoming.length - 1 || !hasInk(q)))
    assert.deepEqual([q.world.scene, q.world.camera], ['s148', cameraAt(foot([121, 62]))])
    for (const [id, x, y, frame] of [
      ['party', 944, 1464, 3],
      ['party-member-1', 960, 1456, 0],
      ['e2433', 864, 1440, 1],
      ['e2432', 896, 1440, 9],
    ]) {
      const a = sprite(q, id)
      assert.deepEqual([a.position, a.frame], [[x, y], frame], `arrival ${id} at ${q.id}`)
    }
    if (i === incoming.length - 1) continue
    if (game) assert.equal(q.effects.paletteFade, 'in')
    else assert(q.effects.paletteFade < (incoming[i - 1]?.effects.paletteFade ?? 1))
  }
  return [previous.id, held[0].id, held.at(-1).id, incoming[0].id, incoming.at(-1).id]
}

async function question(ctx, source, overlay, skipped) {
  const { r, steps, rows, side } = ctx
  const [answer] = r.choices
  assert.equal(r.choices.length, 1)
  assertExchangeChoice(ctx, answer, 23518, 0)
  const entries = [...steps.delivered]
  const at = entries.findIndex(([a]) => a.reason === 'select Yes')
  assert(at >= 1)
  const [prior, arrow, accept, after] = entries.slice(at - 1, at + 3).map(([, down]) => down)
  assert.deepEqual([arrow.key, accept.key], ['ArrowRight', 'Enter'])
  assert(
    prior.atMs < answer.default.atMs &&
      answer.default.atMs <= arrow.atMs &&
      arrow.atMs <= answer.selected.atMs &&
      answer.selected.atMs <= answer.atMs &&
      answer.atMs <= accept.atMs &&
      accept.atMs < after.atMs,
  )
  const log = await readEvidenceArtifact(dirname(side.report), r.presentation)
  assert.equal(log.binding.status, 'verified')
  const prompts = new Set()
  const game = r.engine === 'game'
  const phase = { ...answer, startedAt: prior.atMs, endedAt: after.atMs }
  assertPromptFrames({ engine: r.engine, rendered: log.value }, phase, answer, [
    source.questions[23518],
  ])
  const command = ctx.story.causes.findLast(
    (a) =>
      a.atMs <= answer.default.atMs &&
      a.phase === 'command' &&
      (game ? a.ip === 23518 : a.occurrence?.command.kind === 'confirm'),
  )
  assert(command && command.atMs >= prior.atMs)
  const resume = ctx.story.causes.find(
    (a) => a.order > command.order && a.runId === command.runId && a.phase === 'command',
  )
  assert(resume && resume.atMs >= accept.atMs && resume.atMs <= after.atMs)
  if (game) assert.equal(resume.ip, 23519)
  else assert.deepEqual(resume.occurrence.command.command, { kind: 'fade', dir: 'out', ms: 600 })
  const selected = rows.find((q) => q.atMs >= answer.selected.atMs)
  assert(selected && selected.atMs < answer.atMs)
  const first = rows.find((q) => q.atMs >= resume.atMs)
  assert(first.effects.held && first.fading)
  const base = rows.findLast((q) => q.atMs <= answer.default.atMs && q.painted)
  assert(base && base.atMs >= prior.atMs)
  for (const frame of rows) {
    if (frame.atMs < prior.atMs || frame.atMs >= resume.atMs) continue
    prompts.add(frame)
    if (frame.atMs >= accept.atMs) {
      assert.deepEqual(frame.image.luma, selected.image.luma)
      assert.deepEqual([frame.slots, frame.marks], [selected.slots, selected.marks])
    }
    if (game || frame.id <= base.id) continue
    assert(!frame.painted && !frame.world && !frame.black && !frame.fading && !hasInk(frame))
    overlay.add(frame)
  }
  const last = rows.findLast((q) => prompts.has(q) && q.slots.length)
  assert(last)
  checkSlotInk(last, [source.questions[23518]], r.engine === 'game')
  for (const q of prompts) skipped.add(q)
  const fade = questionFade(rows, prompts, skipped, accept, after, r.engine === 'game')
  const carried = source.combat[0]
  const words = carried.rows.map((x) => x.text).join('')
  const entry = rows.find((q) => q.effects.battle)
  assert(entry)
  const read = rows.filter(
    (q) =>
      q.atMs > presses(r, steps.delivered, confirm)[2].atMs && q.id < entry.id && q.slots.length,
  )
  let printed = ''
  for (const q of read) {
    checkSlotInk(q, [carried], r.engine === 'game')
    const text = q.slots[0].lines.join('')
    assert(words.startsWith(text) && text.startsWith(printed) && !q.dialogueWait)
    printed = text
    skipped.add(q)
  }
  const firstPrompt = verifyHandoff(ctx, read.at(-1), entry, carried, printed, words)
  return {
    ids: source.questions[23518].rows.map((x) => x.id),
    frame: last.id,
    fade,
    carry: read.at(-1).id,
    firstPrompt,
  }
}

// This page is typed in the field but confirmed in battle. Game may paint
// the tail on the first battle frame. Reforge freezes the completed canvas,
// so a missing slot observation during its wipe still requires pixel proof.
function verifyHandoff({ r, rows, recording }, field, entry, carried, printed, words) {
  const game = r.engine === 'game'
  assert.equal(field.id + 1, entry.id)
  const stop = rows.find((q) => q.id >= entry.id && q.dialogueWait)
  assert(stop && stop.id > entry.id)
  const frames = rows.filter((q) => q.id >= entry.id && q.id <= stop.id)
  assert.equal(frames.length, stop.id - entry.id + 1)
  for (const q of frames) {
    assert(q.effects.battle && !q.black)
    if (game || q.slots.length || q === stop) {
      checkSlotInk(q, [carried], game)
      assert.equal(q.slots[0].lines.join(''), words)
    } else assert.equal(q.marks.length, 0)
  }
  if (game) {
    const ink = recording.events.filter((a) => a.kind === 'entry-ink')
    assert.equal(ink.length, 1)
    const changed = ink[0].changed
    assert.equal(changed.length === 0, printed === words)
    const prefix = carried.rows[0].text
    assert(printed.startsWith(prefix))
    // Width 16 per full-width glyph and one shadow pixel.
    const left = 96 + 16 * [...printed.slice(prefix.length)].length
    const right = 96 + 16 * [...words.slice(prefix.length)].length
    for (const pos of changed) {
      const x = pos % 320,
        y = Math.floor(pos / 320)
      assert(x >= left && x <= right && y >= 44 && y <= 60, 'entry ink outside final text')
    }
  } else assert.equal(printed, words)
  // Follow every stable sample inside the portrait, title and both lines
  // from the fully typed endpoint to the prompt, including intermediate holds.
  for (const [x, y, w, h, minimum] of [
    [2, 2, 12, 17, 152],
    [16, 2, 10, 2, 6],
    [19, 5, 26, 3, 22],
    [19, 9, 27, 3, 20],
  ]) {
    let count = 0
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++) {
        const k = 64 * j + i
        const value = stop.image.luma[k]
        if (value <= 28 || entry.image.luma[k] !== value) continue
        count++
        for (const q of frames)
          assert.equal(q.image.luma[k], value, `lost carried dialogue at ${q.id} pixel ${i},${j}`)
        if (j < 9 || i < 49 || printed === words) assert.equal(field.image.luma[k], value)
      }
    assert(count >= minimum, 'incomplete battle entry page')
  }
  return stop.id
}

function keys(ctx, spec) {
  const { r, steps } = ctx
  const key = askKey(r.engine)
  const expected = []
  const add = (phase, button, reason) => expected.push([phase, button, reason])
  const id = spec.walks[0].id
  const many = (phase, n) => {
    for (let k = 0; k < n; k++) add(phase, key, confirm)
  }
  for (const fight of r.encounters ?? [])
    for (const _ of fight.screens) add(id, 'Enter', 'confirm the displayed cave victory settlement')
  if (spec.how === 'ask') add(id, key, `ask e${spec.owner}`)
  if (spec.owner === 2407) {
    many('discovered-sword', 7)
    for (const _ of r.settlement) add('story-battle', key, 'confirm drawn boss settlement')
    many('meet-waner', 19)
  } else if (spec.owner === 2433) {
    many('voice-in-urn', 1)
    add('voice-in-urn', 'ArrowRight', 'select Yes')
    add('voice-in-urn', 'Enter', 'answer free-king')
    many('ghost-king-offer', 2)
    const battle = 'confirm a fully presented battle page'
    for (let j = 0; j < 3; j++) add('story-battle', key, battle)
    for (let turn = 1; turn <= 9; turn++) {
      for (const slot of [0, 1]) {
        const right = 'ArrowRight'
        const open = ['ArrowLeft', key]
        const cast =
          r.engine === 'game'
            ? [...open, right, ...(slot ? [key, right] : [right, key]), key]
            : [...open, ...Array(slot ? 5 : 12).fill(right), key, key]
        for (const button of [4, 6, 8].includes(turn) ? cast : ['KeyD'])
          add('story-battle', button, 'select the planned action through the native menu')
      }
    }
    add('story-battle', key, battle)
    many('ghost-king-debt', 15)
  } else many(id, spec.pages)
  if (ctx.fresh && r.engine === 'game') {
    const terminals = [...steps.delivered.keys()].filter((a) => a.phase === 'terminal-save')
    assert.deepEqual(
      terminals.map((a) => a.key),
      ['F5'],
    )
  }
  const actual = [...steps.delivered].filter(([a]) => a.phase !== 'terminal-save')
  assert.deepEqual(
    actual.map(([a, k]) => [a.phase, a.key, a.reason, k.key]),
    expected.map((v) => [...v, v[1]]),
  )
  assert.deepEqual(
    r.pages.map((p) => [p.id, p.scene]),
    expected.filter((a) => a[2] === confirm).map((a) => [a[0], spec.start.scene]),
  )
}

export async function towerDialogue(ctx, source) {
  const { r, steps, rows, issue } = ctx
  const { spec, commands, locale, manual, combat } = source
  keys(ctx, spec)
  const overlay = new Set(),
    skipped = new Set()
  if (spec.owner === 2407) for (const row of towerDrop(ctx, commands[42422])) skipped.add(row)
  const ask = spec.owner === 2433 ? await question(ctx, source, overlay, skipped) : undefined
  const timed = source.timed.map((g) => timedPage(ctx, g))
  const injury = ask ? injuryLine(ctx, source) : undefined
  if (injury) timed.push(injury)
  const ordinary = rows.filter(
    (q) =>
      !q.effects.battle &&
      !overlay.has(q) &&
      !skipped.has(q) &&
      !timed.some((t) => q.id >= (t.from ?? t.frame) && q.id < t.clear),
  )
  function verify(frames, groups, reported, reason) {
    const down = presses(r, steps.delivered, reason)
    assert.deepEqual([reported.length, down.length], [groups.length, groups.length])
    if (!groups.length) {
      assert(!frames.some(hasInk), 'unexpected dialogue')
      return []
    }
    const pages = inspectStoryDialogue(
      frames,
      reported,
      groups,
      commands,
      down,
      r.engine,
      locale,
      issue,
    )
    assert(pages.every((p) => Number.isInteger(p.frame)))
    // The entry was typed in the field. verifyHandoff owns all the
    // intervening draws, including the retained canvas during the reveal.
    const typed =
      groups === combat
        ? frames.filter((q) => q.id >= ask.firstPrompt && q.atMs <= down.at(-1).atMs)
        : frames
    const holds =
      groups === manual && spec.owner === 2645 && typed.some((q) => q.effects.held && hasInk(q))
        ? [1]
        : []
    assert.equal(
      checkTyping(typed, groups, down, commands, r.engine === 'game', holds).length,
      groups.length,
    )
    return pages
  }
  const pages = verify(ordinary, manual, r.pages, confirm)
  const battle = combat.length
    ? verify(
        rows.filter(
          (q) => q.effects.battle && (!injury || q.id < injury.from || q.id >= injury.clear),
        ),
        combat,
        r.battlePages,
        'confirm a fully presented battle page',
      )
    : []
  return { pages, battle, timed, ask, overlay }
}
