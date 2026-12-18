import assert from 'node:assert/strict'
import { inspectInnAmbushDialogue, presses } from './inn-ambush-compare.mjs'
import { dialogueCursorIssue } from './rendered-dialogue-comparison.mjs'
import { ARENA_BEATS } from './suzhou-arena-route.mjs'

const blank = (f) => !f.slots.length && !f.marks.length && !f.dialogueWait
const targets = [
  ['s026', 's025', [432, 376], [976, 520]],
  ['s025', 's023', [832, 720], [992, 720]],
  ['s023', 's032', [576, 352], [1216, 752]],
]

function transitions(rows, witnesses) {
  const cuts = rows.flatMap((f, i) => (f.black && !rows[i - 1]?.black ? [i] : []))
  assert.equal(cuts.length, targets.length, 'unexpected blackout')
  const covered = new Set()
  const fades = cuts.map((i, n) => {
    let from = i,
      end = i
    while (rows[from - 1]?.fading) from--
    while (rows[end + 1]?.black) end++
    let to = end
    while (rows[to + 1]?.fading) to++
    const source = rows[from - 1],
      dest = rows[to + 1]
    const [a, b, start, finish] = targets[n]
    for (const f of rows.slice(from - 1, to + 2)) {
      assert(f.world && f.world.ambience === 'day')
      if (f !== source && f !== dest) {
        covered.add(f)
        assert(blank(f), `caption leaked into fade ${f.id}`)
      }
      if (f.black) continue
      assert(f.lit || (f.id < rows[i].id && f.effects.held && f.fading))
      const outgoing = f.id < rows[i].id
      assert.deepEqual(
        [f.world.scene, f.world.camera],
        outgoing ? [a, start] : [b, finish],
        `wrong fade viewport at ${f.id}`,
      )
    }
    const outMs = rows[i].atMs - rows[from].atMs,
      inMs = rows[to].atMs - rows[end].atMs
    assert(
      Math.abs(outMs - 600) < 100 && Math.abs(inMs - 600) < 110,
      `fade duration ${[outMs, inMs]}`,
    )
    witnesses.push(
      { id: `fade-${n}-out`, frame: rows[Math.floor((from + i) / 2)].id },
      { id: `fade-${n}-in`, frame: rows[Math.floor((end + to) / 2)].id },
    )
    return {
      from: source.id,
      firstBlack: rows[i].id,
      firstLight: rows[end + 1].id,
      end: dest.id,
      outMs,
      inMs,
    }
  })
  for (const f of rows) {
    assert(!f.effects.battle && !f.cinematic)
    if (!covered.has(f)) assert(f.lit && !f.fading && !f.backdropBlack, `unplanned dimming ${f.id}`)
  }
  return fades
}

// Validate typing and dismissal too. The prompt belongs only to the active slot.
// A second slot survives only for "人家还要睡" and the portrait-only "好呀".
function ink(row, groups, game) {
  assert(row.lit && !row.fading && !row.backdropBlack)
  assert.equal(row.slots.length, groups.length, `slot count at ${row.id}`)
  const expected = []
  for (const [i, g] of groups.entries()) {
    const s = row.slots.find((x) => x.slot === g.slot)
    assert(s, `missing ${g.slot} at ${row.id}`)
    const top = g.slot === 'top',
      y = top ? 26 : 126
    const title = g.speaker && g.speaker + (game ? '∶' : '：')
    assert.deepEqual(
      [s.speaker, s.portrait, s.portraitLayout],
      [g.speaker && !game ? `spk.${g.speaker}` : title, g.portrait, g.portraitLayout],
    )
    if (!game)
      assert.deepEqual(
        s.ids,
        g.rows.map((x) => x.id),
      )
    if (g.portrait) {
      const [w, h] = { 1: [78, 91], 11: [83, 94], 12: [83, 94] }[g.portrait]
      const half = (v) => (game ? Math.floor(v / 2) : v / 2)
      expected.push([
        'portrait',
        game ? g.portrait : `portrait.pal.${String(g.portrait).padStart(3, '0')}`,
        (top ? 48 : 270) - half(w),
        (top ? 55 : 144) - half(h),
        w,
        h,
      ])
    }
    if (title) expected.push(['title', title, g.portraitLayout ? (top ? 80 : 4) : 12, y - 18])
    assert(s.lines.length <= g.rows.length)
    const text = s.lines.join(''),
      source = g.rows.map((x) => x.text).join('')
    assert(
      i === groups.length - 1 ? source.startsWith(text) : source === text,
      `bad prefix or retained line ${row.id}`,
    )
    for (const [line, t] of s.lines.entries()) {
      if (!t) continue
      assert(g.rows[line].text.startsWith(t))
      expected.push(['text', t, g.portraitLayout ? (top ? 96 : 20) : 44, y + 18 * line])
    }
  }
  const actual = row.marks.filter((m) => m[0] !== 'cursor')
  assert.deepEqual(actual.sort(), expected.sort(), `paint at ${row.id}`)
  if (row.dialogueWait) assert.equal(row.dialogueWait, groups.at(-1).slot)
}

// 0x8e continues the same speaker. L6935 clears the old page immediately.
// The other refreshes have at least one visible background-only presentation.
const pauses = [
  null,
  0,
  800,
  100,
  null,
  700,
  100,
  100,
  100,
  100,
  100,
  0,
  600,
  0,
  0,
  100,
  300,
  100,
  0,
]

export function inspectArenaDialogue({ r, rows, issue, steps: { delivered } }, source) {
  const { groups, commands, locale } = source
  const confirms = presses(r, delivered, 'confirm the fully drawn story page')
  assert.deepEqual([confirms.length, r.pages.length, groups.length], [19, 19, 19])
  const pages = inspectInnAmbushDialogue(
    rows,
    r.pages,
    groups,
    commands,
    confirms,
    r.engine,
    locale,
    issue,
  )
  const witnesses = []
  const fades = transitions(rows, witnesses)
  let i = 0,
    entered = false,
    firstBlank,
    previous = ''
  for (const f of rows) {
    assert.equal(dialogueCursorIssue(f, f.marks), null)
    if (i < pages.length && f.atMs >= confirms[i].atMs) {
      assert(entered)
      entered = false
      previous = ''
      firstBlank = undefined
      i++
    }
    if (blank(f)) {
      assert(!entered, `dialogue dropped at ${f.id}`)
      firstBlank ??= f
      continue
    }
    assert(i < pages.length, 'dialogue after release')
    const group = groups[i]
    const dual = i === 1 || i === 11
    if (!entered && dual && f.slots.length === 1) {
      ink(f, [groups[i - 1]], r.engine === 'game')
      assert(!f.dialogueWait)
      continue
    }
    if (!entered) {
      const pause = pauses[i]
      if (pause === 0) assert(!firstBlank, `unexpected intervening wipe ${i}`)
      else {
        assert(firstBlank, `missing wipe ${i}`)
        if (pause !== null) {
          const elapsed = f.atMs - firstBlank.atMs
          // A one-frame clear cannot stand in for a 100 ms refresh.
          assert(Math.abs(elapsed - pause) < 50, `wait before page ${i} was ${elapsed}`)
          witnesses.push({ id: `clear-before-${pages[i].ids[0]}`, frame: firstBlank.id })
        }
      }
      entered = true
    }
    assert.deepEqual(
      [f.world.scene, f.world.camera],
      [group.scene, i < 4 ? [480, 224] : i < 16 ? [992, 720] : [1008, 728]],
    )
    ink(f, dual ? [groups[i - 1], group] : [group], r.engine === 'game')
    const text = f.slots.find((s) => s.slot === group.slot).lines.join('')
    assert(text.startsWith(previous), `regressing text ${f.id}`)
    previous = text
  }
  assert.equal(i, 19)
  for (const [j, p] of pages.entries()) {
    assert(Number.isInteger(p.frame) && (!j || pages[j - 1].frame < p.frame))
    if (r.profile === 'capture')
      assert(confirms[j].atMs - r.markers.start.atMs >= ARENA_BEATS[j] * 100)
    witnesses.push({ id: `page-${p.ids[0]}`, frame: p.frame })
  }
  return { pages, witnesses, fades }
}
