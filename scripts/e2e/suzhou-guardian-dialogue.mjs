import assert from 'node:assert/strict'
import { compareRenderedDialogue } from './rendered-dialogue-comparison.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { witness } from './story-world-frames.mjs'
import {
  checkInteractiveWaits,
  checkSlotInk,
  checkTyping,
  visibleLines,
} from './suzhou-dialogue-ink.mjs'

// This page has no confirmation edge. Bind it to the complete interval of
// battle ink, the native close and the next cast, independently of r.pages.
function taunt({ r, story, recording }, fight, { taunt: group, commands, locale }) {
  const game = r.engine === 'game'
  const blank = (row) => !row.slots.length && !row.marks.length && !row.dialogueWait
  const start = fight.findIndex((row) => !blank(row))
  const end = fight.findIndex((row, i) => i > start && blank(row))
  assert(start > 0 && end > start && !fight[start].effects.battleEntry, 'missing guardian line')
  assert(fight.slice(end).every(blank), 'repeated or stale battle dialogue')
  const shown = fight.slice(start, end),
    clear = fight[end]
  const draws = shown.map(({ slots, atMs }) => ({ slots, atMs, scene: group.scene }))
  assert.deepEqual(compareRenderedDialogue(draws, [group], locale).findings, [])
  let prior = ''
  for (const row of shown) {
    assert(!row.dialogueWait && !row.effects.battleEntry)
    checkSlotInk(row, [group], game)
    const current = row.slots[0].lines.join('')
    assert(current.startsWith(prior), 'regressing taunt')
    prior = current
  }
  const [line] = group.rows
  assert.equal(prior, line.text)
  const full = shown.find((row) => row.slots[0].lines.join('') === prior)
  const holdMs = clear.atMs - full.atMs
  assert.equal(commands[line.ip].text, `${line.text}~45`)
  // ~45 is 45 * 80 / 7 ms, plus the native update and presentation ticks.
  assert(holdMs >= 514 && holdMs < 600, 'timed guardian dialogue')
  const { events } = recording
  const hit = events.find(
    (e) => e.kind === 'action' && Number(game ? e.action.actionId : e.action.skillId) === 338,
  )
  const cast = events.find((e) => e.kind === 'sfx-start' && e.atMs >= shown[0].atMs)
  assert(hit.turn === 6 && hit.atMs > clear.atMs && cast.atMs > clear.atMs && cast.asset === 485)
  const earlier = events.filter((e) => e.kind === 'action' && e.atMs < shown[0].atMs)
  assert.equal(earlier.filter((e) => e.turn === 6).length, 2)
  if (game) {
    const close = events.find(
      (e) => e.kind === 'paint' && e.surface === 'battle' && !e.box && e.atMs > shown[0].atMs,
    )
    assert(close.atMs >= clear.atMs && close.atMs < fight[end + 1].atMs, 'wrong Game close')
  } else {
    const close = story.causes.filter(
      (c) => c.phase === 'dialogue' && c.source === 'close' && c.atMs > shown[0].atMs,
    )
    assert.equal(close.length, 1)
    assert(close[0].atMs > shown.at(-1).atMs && close[0].atMs <= clear.atMs, 'wrong Reforge close')
    assert.deepEqual(
      close[0].beforeSlots.map((s) => s.pageTextIds),
      [[line.id]],
    )
    assert.deepEqual(close[0].afterSlots, [])
  }
  return {
    ...witness(full),
    ids: [line.id],
    slot: group.slot,
    ink: full.marks,
    first: shown[0].id,
    holdMs,
    clear: clear.id,
  }
}

export function guardianDialogue(ctx, source) {
  const {
    r,
    rows,
    story,
    issue,
    steps: { delivered },
  } = ctx
  const { commands, groups, locale } = source
  const game = r.engine === 'game'
  const keys = presses(r, delivered, 'confirm the fully drawn story page')
  assert.deepEqual([groups.length, r.pages.length, keys.length, r.battlePages], [4, 4, 4, []])
  if (!game) checkInteractiveWaits(story, [])
  const world = rows.filter((row) => !row.effects.battle)
  const fight = rows.filter((row) => row.effects.battle)
  const pages = inspectStoryDialogue(
    world,
    r.pages,
    groups,
    commands,
    keys,
    r.engine,
    locale,
    issue,
  )
  checkTyping(world, groups, keys, commands, game, [])
  const auto = taunt(ctx, fight, source)
  const dialogues = [...pages, auto].map(({ ids, slot, ink }) => [ids, slot, visibleLines(ink)])
  return { pages, auto, dialogues }
}
