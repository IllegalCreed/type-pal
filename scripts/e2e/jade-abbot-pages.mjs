import assert from 'node:assert/strict'
import { ABBOT_BEATS } from './jade-abbot-route.mjs'
import { expectedRetained, inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { hasInk } from './story-world-frames.mjs'
import { checkTyping } from './suzhou-dialogue-ink.mjs'

function inkFrames(rows, keys, raw) {
  const start = rows.findIndex((f) => f.atMs > keys[49].atMs)
  const end = rows.findIndex((f) => f.atMs > keys[50].atMs)
  assert(start > 0 && end > start)
  const title = raw[11713].text
  assert.equal(title, '李逍遥:')
  // The PAL source uses an ASCII colon on this one name. Check both native
  // layers literally before using the common regular title layout routine.
  return rows.map((row, i) => {
    if (i < start || i >= end || !row.slots.length) return row
    assert.equal(row.slots.length, 1)
    assert.equal(row.slots[0].speaker, title)
    const labels = row.marks.filter((m) => m[0] === 'title')
    assert.deepEqual(labels, [['title', title, 80, 8]])
    const commonTitle = `${title.slice(0, -1)}∶`
    return {
      ...row,
      slots: [{ ...row.slots[0], speaker: commonTitle }],
      marks: row.marks.map((m) => (m === labels[0] ? ['title', commonTitle, 80, 8] : m)),
    }
  })
}
export function verifyAbbotPages(ctx, { commands: raw, groups: allPages, locale }) {
  const groups = allPages.filter((g) => g.slot !== 'narration')
  assert.equal(groups.length, 56)
  assert.equal(allPages[49].rows[0].id, 'dlg.4313')
  assert.deepEqual(expectedRetained(groups, raw).flat(), [])
  const { r, story, rows } = ctx
  const game = r.engine === 'game'
  const keys = presses(r, ctx.steps.delivered, 'confirm the fully drawn story page')
  assert.deepEqual([keys.length, r.pages.length, r.battlePages], [56, 56, []])
  const worlds = rows.filter((f) => !f.effects.battle)
  const notices = rows.filter((f) => f.slots.some((q) => q.slot === 'narration'))
  const robe = notices.filter((f) => f.atMs > keys[23].atMs && f.atMs < keys[24].atMs)
  const narration = notices.filter((f) => f.atMs > keys[48].atMs && f.atMs < keys[49].atMs)
  assert.equal(robe.length + narration.length, notices.length)
  assert(robe.length)
  const prior = rows.findLast((f) => f.id < robe[0].id),
    back = rows.find((f) => f.id > robe.at(-1).id)
  const robeMs = back.atMs - robe[0].atMs
  assert(
    prior.effects.battle &&
      !hasInk(prior) &&
      back.lit &&
      !hasInk(back) &&
      back.world.scene === 's058',
  )
  assert(robeMs >= 1350 && robeMs < 1500, `robe lifetime ${robeMs}`)
  assert(
    !story.inputs.some((q) => q.type === 'keydown' && q.atMs >= robe[0].atMs && q.atMs < back.atMs),
  )
  for (const f of robe) {
    assert(!f.world && !f.black && !f.fading)
    assert.equal(f.pixels, robe[0].pixels)
    assert.deepEqual(f.slots, [
      {
        slot: 'narration',
        speaker: null,
        portrait: null,
        portraitLayout: false,
        lines: [raw[42418].text],
        ...(!game && { ids: ['dlg.13333'] }),
      },
    ])
    assert.deepEqual(f.marks, [['text', '得到罗汉袍', 128, 50]])
    assert.equal(f.dialogueWait, null)
  }
  assert(
    narration.length && narration.every((f) => f.atMs > keys[48].atMs && f.atMs < keys[49].atMs),
  )
  const clear = worlds.find((f) => f.id > narration.at(-1).id)
  const text = raw[11684].text
  assert.equal(text, '得到玉佛珠')
  for (const f of narration) {
    assert(f.lit && !f.black && !f.fading && !f.backdropBlack && f.world.scene === 's058')
    assert.deepEqual(f.slots, [
      {
        slot: 'narration',
        speaker: null,
        portrait: null,
        portraitLayout: false,
        lines: [text],
        ...(!game && { ids: ['dlg.4313'] }),
      },
    ])
    assert.deepEqual(f.marks, [['text', text, 128, 50]])
    assert.equal(f.dialogueWait, null)
  }
  const holdMs = clear.atMs - narration[0].atMs
  assert(
    holdMs >= 1350 && holdMs < 1500 && !hasInk(clear),
    `jade bead automatic dismissal ${holdMs}`,
  )
  assert(
    !story.inputs.some(
      (q) => q.type === 'keydown' && q.atMs >= narration[0].atMs && q.atMs < clear.atMs,
    ),
  )
  const ordinary = worlds.filter((f) => !f.slots.some((s) => s.slot === 'narration'))
  const issues = []
  const pages = inspectStoryDialogue(
    ordinary,
    r.pages,
    groups,
    raw,
    keys,
    r.engine,
    locale,
    (kind, row, info) => issues.push({ kind, frame: row?.id, detail: info?.id }),
  )
  assert.equal(issues.length, 0, JSON.stringify(issues.slice(0, 10)))
  const first = checkTyping(
    game ? inkFrames(ordinary, keys, raw) : ordinary,
    groups,
    keys,
    raw,
    game,
    [],
  )
  assert.equal(first.length, 56)
  for (const [i, g] of groups.entries()) {
    const row = ordinary.find((q) => q.id === r.pages[i].readyFrame)
    const lines = g.rows.map((t) => t.text)
    assert.deepEqual(
      row.slots.map((z) => z.lines),
      [lines],
      `exact source lines page ${i + 1}`,
    )
    if (r.profile === 'capture') assert(keys[i].atMs - r.markers.start.atMs >= ABBOT_BEATS[i] * 100)
  }
  return {
    first,
    pages,
    keys,
    robe: {
      frame: robe[0].id,
      holdMs: robeMs,
      clear: back.id,
      raw: robe[0].image.luma.toString('base64'),
    },
    notice: { frame: narration[0].id, holdMs, clear: clear.id },
  }
}
