import assert from 'node:assert/strict'
import { RED_KING_BEATS } from './baihe-red-king-route.mjs'
import { expectedRetained, inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { compact, hasInk } from './story-world-frames.mjs'
import { checkTyping } from './suzhou-dialogue-ink.mjs'

function inspectOrb(ctx, keys, text) {
  const { r, rows, story } = ctx
  const notice = rows.filter((f) => f.slots.some((s) => s.slot === 'narration'))
  assert.equal(text, '得到一颗土灵珠')
  assert(notice.length)
  const first = notice[0]
  const prior = rows.findLast((f) => f.id < first.id)
  const clear = rows.find((f) => f.id > notice.at(-1).id)
  assert(prior.effects.battle && !hasInk(prior))
  assert(!hasInk(clear) && !clear.effects.battle)
  assert(keys[5].atMs < first.atMs && clear.atMs < keys[6].atMs)
  assert(
    !story.inputs.some((e) => e.type === 'keydown' && e.atMs >= first.atMs && e.atMs < clear.atMs),
  )
  for (const [i, f] of notice.entries()) {
    assert.equal(f.id, first.id + i)
    assert(!f.effects.battle && !f.black && !f.fading)
    assert.deepEqual(f.slots, [
      {
        slot: 'narration',
        speaker: null,
        portrait: null,
        portraitLayout: false,
        lines: [text],
        ...(r.engine === 'reforge' && { ids: ['dlg.4375'] }),
      },
    ])
    assert.deepEqual(f.marks, [['text', text, 112, 50]])
    assert.equal(f.dialogueWait, null)
  }
  const holdMs = clear.atMs - first.atMs
  assert(Math.abs(holdMs - 1400) <= 45, `earth orb hold ${holdMs}`)
  return { frame: first.id, holdMs, clear: clear.id }
}

// Compare the final submitted bands, including retained frames in each
// dither step. Reading only the script's quake counter misses a no-op blit.
function quake(rows, notice, game) {
  const output = rows.filter((f) => f.effects.dither != null)
  assert.deepEqual(
    compact(output.map((f) => f.effects.dither)),
    Array.from({ length: 73 }, (_, i) => i),
  )
  const start = output[0]
  assert(start.id >= notice.clear)
  for (const [j, f] of output.entries()) {
    const fx = f.effects,
      n = fx.dither,
      shift = n ? (n % 2 ? 4 : -4) : 0
    assert.equal(f.id, start.id + j)
    assert(!hasInk(f) && !f.black && !fx.battle)
    assert.deepEqual(
      [fx.fieldMotion.shift, fx.shake, !!fx.blackStrip],
      [shift, game ? 72 - n : Math.abs(shift), !!shift],
      `dither phase ${n}`,
    )
    if (!n) assert(fx.scrollPixels < 64)
    assert(Math.abs(f.atMs - start.atMs - n * 60) <= 75, `dither clock ${n}`)
  }
  for (const f of rows)
    if (f.effects.dither == null && !f.effects.battle)
      assert.deepEqual([f.effects.fieldMotion?.shift ?? 0, f.effects.shake], [0, 0])
  const clear = rows.find((f) => f.id > output.at(-1).id)
  assert(clear && !clear.effects.battle && clear.lit)
  return {
    start: start.id,
    last: output.at(-1).id,
    clear: clear.id,
    elapsed: clear.atMs - start.atMs,
    steps: 72,
  }
}

export function kingPages(ctx, { commands, groups, locale }) {
  const { r, rows } = ctx
  const game = r.engine === 'game'
  const keys = presses(r, ctx.steps.delivered, 'confirm the fully drawn story page')
  const actual = groups.filter((g) => g.slot !== 'narration')
  assert.deepEqual(
    [keys.length, r.pages.length, groups.length, actual.length, groups[6].rows[0].id],
    [17, 17, 18, 17, 'dlg.4375'],
  )
  const notice = inspectOrb(ctx, keys, commands[12410].text)
  const shake = quake(rows, notice, game)
  const retained = expectedRetained(actual, commands)
  assert.deepEqual(
    retained.flat().map((q) => q.rows[0].ip),
    [12437, 12453],
  )
  const ordinary = rows.filter(
    (q) => !q.effects.battle && !q.slots.some((s) => s.slot === 'narration'),
  )
  const issues = []
  const pages = inspectStoryDialogue(
    ordinary,
    r.pages,
    actual,
    commands,
    keys,
    r.engine,
    locale,
    (kind, row, detail) => issues.push([kind, row?.id, detail?.id]),
  )
  assert.equal(issues.length, 0, JSON.stringify(issues.slice(0, 8)))
  const first = checkTyping(ordinary, actual, keys, commands, game, [])
  assert.equal(first.length, 17)
  for (const [i, g] of actual.entries()) {
    const row = ordinary.find((f) => f.id === r.pages[i].readyFrame)
    const lines = [...retained[i], g]
    assert.deepEqual(
      new Map(row.slots.map((s) => [s.slot, s.lines])),
      new Map(lines.map((z) => [z.slot, z.rows.map((t) => t.text)])),
      `fully drawn page ${i + 1}`,
    )
    if (r.profile === 'capture')
      assert(keys[i].atMs - r.markers.start.atMs >= RED_KING_BEATS[i] * 100)
  }
  assert(rows.filter((q) => q.effects.battle).every((q) => !hasInk(q)))
  return { pages, notice, shake }
}
