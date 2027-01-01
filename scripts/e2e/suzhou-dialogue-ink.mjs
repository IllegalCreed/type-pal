import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { verifyReforgeTimerRegistration } from './runtime-wait-history.mjs'
import { expectedRetained } from './story-dialogue-paint.mjs'
import { hasInk } from './story-world-frames.mjs'

// Original portrait PNG sizes, independent of the submitted draw rectangles.
const sizes = {
  1: [78, 91],
  2: [78, 91],
  3: [78, 91],
  4: [78, 91],
  5: [78, 91],
  6: [78, 91],
  7: [78, 91],
  8: [78, 91],
  9: [78, 91],
  10: [78, 91],
  11: [83, 94],
  12: [83, 94],
  13: [70, 84],
  14: [83, 94],
  15: [83, 94],
  16: [83, 94],
  17: [83, 94],
  18: [83, 94],
  19: [84, 94],
  21: [78, 111],
  22: [78, 111],
  23: [78, 111],
  24: [78, 111],
  25: [78, 111],
  26: [78, 108],
  27: [89, 101],
  28: [89, 100],
  29: [89, 100],
  30: [89, 98],
  31: [89, 98],
  32: [89, 98],
  33: [63, 90],
  34: [62, 90],
  35: [63, 90],
  36: [93, 95],
  37: [93, 100],
  38: [77, 88],
  39: [89, 100],
  40: [78, 95],
  41: [75, 107],
  42: [73, 115],
  43: [86, 98],
  44: [68, 101],
  45: [71, 107],
  46: [76, 97],
  47: [89, 95],
  48: [67, 126],
  49: [67, 126],
  50: [62, 104],
  51: [62, 104],
  52: [60, 126],
  53: [84, 109],
  54: [84, 84],
  55: [85, 99],
  56: [93, 103],
  57: [73, 92],
  58: [78, 93],
  59: [78, 102],
  60: [73, 95],
  61: [89, 85],
  62: [96, 95],
  63: [97, 104],
  64: [92, 103],
  65: [75, 98],
  66: [71, 101],
  67: [59, 88],
  68: [52, 91],
  69: [68, 67],
  70: [68, 69],
  71: [70, 79],
  72: [95, 131],
  73: [109, 111],
  74: [61, 94],
  75: [95, 88],
  76: [73, 99],
  77: [84, 84],
  80: [76, 83],
  81: [78, 83],
  82: [98, 118],
  83: [85, 96],
  84: [135, 98],
  85: [55, 77],
  86: [60, 70],
  87: [56, 74],
  88: [79, 90],
  89: [79, 90],
  90: [74, 87],
  91: [68, 99],
}

// Check typing as well as the input prompt. Only the active slot can
// contain a prefix. Every retained line and its portrait must be complete.
export function checkSlotInk(row, groups, game) {
  assert(!row.black && (row.effects.battle || (row.lit && !row.fading && !row.backdropBlack)))
  assert.equal(row.slots.length, groups.length, `slot count at ${row.id}`)
  const expected = []
  for (const [i, g] of groups.entries()) {
    const s = row.slots.find((x) => x.slot === g.slot)
    assert(s, `missing ${g.slot} at ${row.id}`)
    const center = g.slot === 'center'
    const top = g.slot === 'top',
      y = center ? 40 : top ? 26 : 126
    const title = g.speaker && g.speaker + (game ? '∶' : '：')
    assert.deepEqual(
      [s.speaker, s.portrait, s.portraitLayout],
      [
        g.speaker && !game ? (g.speakerKey ?? `spk.${g.speaker}`) : title,
        g.portrait,
        g.portraitLayout,
      ],
    )
    if (!game)
      assert.deepEqual(
        s.ids,
        g.rows.map((x) => x.id),
      )
    if (g.portrait) {
      assert(sizes[g.portrait], `unknown source portrait ${g.portrait}`)
      const [w, h] = sizes[g.portrait]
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
      expected.push([
        'text',
        t,
        center ? 80 : g.portraitLayout ? (top ? 96 : 20) : 44,
        y + 18 * line,
      ])
    }
  }
  const actual = row.marks.filter((m) => m[0] !== 'cursor')
  assert.deepEqual(actual.sort(), expected.sort(), `paint at ${row.id}`)
  if (row.dialogueWait) assert.equal(row.dialogueWait, groups.at(-1).slot)
}

// Between two prompts a retained speaker may remain, but cannot reappear
// after being wiped. A fade must carry the full outgoing picture.
export function checkTyping(frames, groups, keys, commands, game, heldAfter, nextNotice) {
  const retained = expectedRetained(groups, commands)
  const held = new Set()
  const firstDraws = []
  let i = 0,
    entered = false,
    prior = '',
    last
  for (const [index, frame] of frames.entries()) {
    if (i < keys.length && frame.atMs >= keys[i].atMs) {
      assert(entered, `no draw before key ${i + 1}`)
      entered = false
      prior = ''
      i++
    }
    if (frame.fading && hasInk(frame)) {
      assert(heldAfter.includes(i) && frame.effects.held && last, 'unexpected held dialogue')
      assert.deepEqual(
        [frame.slots, frame.marks],
        [last.slots, last.marks],
        `broken outgoing page ${frame.id}`,
      )
      held.add(i)
      continue
    }
    // Reforge may submit the exact confirmed picture without its prompt
    // immediately before freezing it. Only the planned outgoing page may do so.
    if (
      !game &&
      !entered &&
      last &&
      heldAfter.includes(i) &&
      frames[index + 1]?.effects.held &&
      equal(frame.slots, last.slots) &&
      !frame.dialogueWait
    ) {
      assert(frame.atMs - keys[i - 1].atMs < 50 && last.dialogueWait === groups[i - 1].slot)
      assert.deepEqual(
        frame.marks,
        last.marks.filter((m) => m[0] !== 'cursor'),
      )
      checkSlotInk(frame, [...retained[i - 1], groups[i - 1]], game)
      last = frame
      continue
    }
    // During the battle the key closes the prompt synchronously. The running
    // script can retain that complete, now cursorless page until its next draw.
    if (frame.effects.battle && !entered && last && equal(frame.slots, last.slots)) {
      assert(frame.atMs - keys[i - 1].atMs < 50 && !frame.dialogueWait)
      checkSlotInk(frame, [...retained[i - 1], groups[i - 1]], game)
      continue
    }
    if (!frame.slots.length) {
      last = undefined
      assert(
        !frame.marks.length && !frame.dialogueWait && !entered,
        `interrupted page at ${frame.id}`,
      )
      continue
    }
    assert(i < groups.length, `old text after release at ${frame.id}`)
    const group = groups[i],
      saved = retained[i]
    const slot = frame.slots.find((s) => s.slot === group.slot)
    if (!entered && !slot && saved.length) {
      checkSlotInk(frame, saved, game)
      assert(!frame.dialogueWait)
      continue
    }
    checkSlotInk(frame, [...saved, group], game)
    const text = slot.lines.join('')
    assert(text.startsWith(prior), `regressing text at ${frame.id}`)
    if (!entered) firstDraws.push(frame)
    entered = true
    prior = text
    last = frame
  }
  if (nextNotice && entered) {
    // The confirmation may replace this prompt directly with a separately
    // validated timed notice. There must be no intervening unexamined draw.
    const end = frames.at(-1)
    assert.equal(i, keys.length - 1)
    assert.equal(last, end)
    assert.equal(end.dialogueWait, groups[i].slot)
    assert.equal(nextNotice.id, end.id + 1)
    assert.deepEqual(
      nextNotice.slots.map((s) => s.slot),
      ['narration'],
    )
    assert(end.atMs < keys[i].atMs && keys[i].atMs <= nextNotice.atMs)
  } else if (frames.at(-1).effects.battle) {
    const end = frames.at(-1)
    const field = frames.at(-2)
    const at = keys.at(-1).atMs
    if (field && !field.effects.battle && end.atMs >= at) {
      // Game can replace the confirmed field dialogue with the very first
      // battle draw. No page, portrait, cursor or unobserved draw may persist.
      assert.equal(i, keys.length)
      assert(field.atMs < at && field.dialogueWait === groups.at(-1).slot)
      assert.equal(end.id, field.id + 1)
      assert(!end.slots.length && !hasInk(end) && !end.dialogueWait)
    } else {
      assert(entered && end.atMs <= at)
      assert.equal(i, keys.length - 1)
    }
  } else assert.equal(i, keys.length)
  assert.deepEqual([...held], heldAfter)
  return firstDraws
}

export function checkInteractiveWaits(story, expected) {
  const clocks = story.causes.filter((c) => c.phase === 'clock')
  const timers = story.causes.filter(
    (c) =>
      c.phase === 'wait-start' &&
      c.occurrence?.timing === 'interactive' &&
      c.occurrence.command?.command?.kind === 'wait',
  )
  assert.deepEqual(
    timers.map((c) => [c.runId, c.occurrence.command.command.ms]),
    expected.flatMap(([run, beats]) => beats.map((n) => [run.runId, n * 100])),
    'unexpected interactive wait schedule',
  )
  const ends = story.causes.filter((c) => c.phase === 'wait-end')
  const unique = new Set()
  for (const t of timers) {
    verifyReforgeTimerRegistration(t, clocks[0])
    assert(!unique.has(t.waitId))
    unique.add(t.waitId)
    const [end, duplicate] = ends.filter((e) => e.waitId === t.waitId)
    const due = clocks.find((e) => e.order > t.order && e.now >= t.deadline)
    assert(end && !duplicate && due && end.order > due.order, 'missing timer expiry')
    assert.deepEqual(
      [end.reason, end.runId, end.occurrence.id, end.now, end.clock.frameId],
      ['deadline', t.runId, t.occurrence.id, due.now, due.clock.frameId],
      'late or early timer',
    )
  }
  return timers.length
}

// Game paints the retained page first. Reforge can submit the lower slot first.
// Preserve the native order within each slot, and compare separate screen bands
// only after checking that the painted glyphs cannot cover one another.
export function visibleLines(ink) {
  const text = ink.filter(([kind]) => kind === 'text').map((m) => m.slice(1))
  const top = text.filter(([, , y]) => y < 100)
  const bottom = text.filter(([, , y]) => y >= 100)
  for (const band of [top, bottom]) {
    for (const [i, [, , y]] of band.entries()) {
      assert.equal(y, (band === top ? 26 : 126) + 18 * i, 'text row missing or reordered')
      assert(y + 17 <= (band === top ? 100 : 200), 'overlapping dialogue bands')
    }
  }
  return [...top, ...bottom]
}
