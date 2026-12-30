import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { expectedRetained } from './story-dialogue-paint.mjs'
import { hasInk } from './story-world-frames.mjs'
import { checkSlotInk } from './suzhou-dialogue-ink.mjs'

const first = (g) => g.rows[0].ip
const slot = (q, g) => q.slots.find((s) => s.slot === g.slot)
const lines = (g) => g.rows.map((r) => r.text)

// A slot can start with a portrait and a title, before the first glyph.
// Work backwards from the verified complete frame, never across its predecessor.
function begins(q, g) {
  const s = slot(q, g)
  return (
    s &&
    s.portrait === g.portrait &&
    s.portraitLayout === g.portraitLayout &&
    (!s.ids ||
      same(
        s.ids,
        g.rows.map((r) => r.id),
      )) &&
    s.lines.every((text, i) => g.rows[i]?.text.startsWith(text))
  )
}

function narration(q, g, game) {
  const [line] = g.rows
  const s = {
    slot: 'narration',
    speaker: null,
    portrait: null,
    portraitLayout: false,
    lines: [line.text],
  }
  if (!game) s.ids = [line.id]
  assert(!q.black && !q.dialogueWait)
  assert.deepEqual(q.slots, [s])
  assert.deepEqual(q.marks, [['text', line.text, 168 - 8 * Array.from(line.text).length, 50]])
}

function paint(q, previous, active, g, game) {
  if (q.effects.held) {
    assert(previous)
    assert.deepEqual([q.slots, q.marks], [previous.slots, previous.marks], `broken hold at ${q.id}`)
  } else if (g.slot === 'narration') narration(q, g, game)
  else checkSlotInk(q, active, game)
}

// Reconcile every submission with the expected PAL composite, including
// automatic pages, the casualty exchange and the reward. A narrator owns
// the whole screen. The two speakers on either side of L43414 do not.
export function mingRelease(ctx, source, planned, drawn, field) {
  const { rows, r } = ctx
  const game = r.engine === 'game'
  const { battleGroups, commands } = source
  assert.equal(planned.length, drawn.length)
  const offset = rows[0].id
  const retained = expectedRetained(planned, commands)
  const spans = planned.map((g, i) => {
    const full = drawn[i].id - offset
    const floor = i ? drawn[i - 1].id - offset + 1 : 0
    const active = g.slot === 'narration' ? [g] : [...retained[i], g]
    assert(full >= floor && same(slot(rows[full], g)?.lines, lines(g)), `missing page L${first(g)}`)
    let start = full
    while (start > floor && begins(rows[start - 1], g)) start--
    return { g, start, full, active }
  })

  let typing = 0,
    held = 0,
    manual = 0
  const releases = []
  const residue = []
  function clear(q) {
    assert(!hasInk(q) && !q.dialogueWait && !q.slots.length, `unaccounted dialogue at ${q.id}`)
  }
  for (const q of rows.slice(0, spans[0].start)) clear(q)
  for (const [i, { g, start, full, active }] of spans.entries()) {
    const next = spans[i + 1]
    const end = next?.start ?? rows.length
    const inBattle = battleGroups.includes(g)
    function check(q, previous) {
      if (!inBattle) assert.equal(q.world?.scene, g.scene)
      else if (g !== battleGroups.at(-1)) assert(q.effects.battle)
      paint(q, previous, active, g, game)
    }
    let prior = ''
    for (let j = start; j <= full; j++) {
      const q = rows[j]
      assert(!q.effects.held, `frozen typing at ${q.id}`)
      check(q, rows[j - 1])
      const text = slot(q, g).lines.join('')
      assert(text.startsWith(prior), `regressing text at ${q.id}`)
      prior = text
      typing++
    }

    const key = !g.pause && !inBattle ? field[manual++] : null
    const sameScene = next && next.g.scene === g.scene && !battleGroups.includes(next.g)
    const keep = next?.active.includes(g)
    // The transition to battle and L24614's outgoing fade have independent
    // contracts. A same-scene redraw must release ink on the very first draw.
    if (key) {
      assert(
        rows[full].atMs < key.atMs && key.atMs <= (rows[end] ?? rows.at(-1)).atMs,
        `misplaced confirmation L${first(g)}`,
      )
      if (sameScene) releases.push([first(g), first(next.g), keep, rows[end].id])
    }
    let cleared = false
    let stale
    for (let j = full + 1; j < end; j++) {
      const q = rows[j]
      if (key && sameScene && !keep && q.atMs >= key.atMs && hasInk(q)) {
        stale ??= { ip: first(g), first: q.id, last: q.id, frames: 0 }
        stale.last = q.id
        stale.frames++
      }
      if (!same(slot(q, g)?.lines, lines(g))) {
        clear(q)
        assert(!key || q.atMs >= key.atMs, `cleared before key at ${q.id}`)
        assert(!keep, `lost retained page L${first(g)} at ${q.id}`)
        cleared = true
      } else {
        assert(!cleared, `reappearing dialogue L${first(g)} at ${q.id}`)
        check(q, rows[j - 1])
        held++
      }
    }
    if (stale) residue.push(stale)
  }
  assert.equal(manual, field.length)
  assert.deepEqual(residue, [], 'old dialogue after confirmation')
  return { typing, held, manual, releases }
}
