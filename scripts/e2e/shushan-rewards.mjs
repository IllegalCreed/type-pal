import assert from 'node:assert/strict'
import { hasInk, witness } from './story-world-frames.mjs'

// The scrolls contain a half-width space except L25050. PAL uses an 8px
// half cell and offsets the text by 4px on odd widths, including spaces.
function noticeX(text) {
  let units = 0
  for (const ch of text) units += ch.codePointAt(0) < 128 ? 1 : 2
  return 168 - 8 * Math.floor(units / 2)
}

export function notices(ctx, src) {
  const { story, rows, r } = ctx
  const pages = []
  const shown = new Set()
  for (const [i, g] of src.groups.entries()) {
    const { owner, first, item, text } = src.spec.visits[i]
    const [{ id }] = g.rows
    assert.deepEqual([g.rows.length, g.rows[0].ip, g.rows[0].text], [1, first + 3, text])
    const effect = src.commands[first + 1]
    assert.deepEqual([effect.op, effect.itemId, effect.count], ['giveItem', item, 0])
    const gone = story.events.filter(
      (e) => e.kind === 'actor' && e.id === `e${owner}` && e.before?.visible && !e.state.visible,
    )
    assert.equal(gone.length, 1)
    const start = rows.find((q) => q.slots[0]?.lines[0] === text)
    assert(start && start.id > (pages.at(-1)?.clear ?? 0))
    const end = rows.find((q) => q.id > start.id && !hasInk(q))
    assert(end && gone[0].atMs <= start.atMs)
    const ms = end.atMs - start.atMs
    assert(Math.abs(ms - 1400) < 100, `notice at L${first} took ${ms} ms`)
    assert(
      !story.inputs.some((q) => q.type === 'keydown' && start.atMs <= q.atMs && q.atMs < end.atMs),
    )
    const slot = {
      slot: 'narration',
      speaker: null,
      portrait: null,
      portraitLayout: false,
      lines: [text],
      ...(r.engine === 'reforge' && { ids: [id] }),
    }
    for (const q of rows) {
      if (q.id < start.id || q.id >= end.id) continue
      assert(q.lit && !q.fading && q.world.scene === g.scene)
      assert.deepEqual(
        [q.slots, q.marks, q.dialogueWait],
        [[slot], [['text', text, noticeX(text), 50]], null],
      )
      shown.add(q)
    }
    pages.push({ ...witness(start), ids: [id], ms, clear: end.id })
  }
  for (const q of rows) if (!shown.has(q)) assert(!hasInk(q), `unexpected scroll at ${q.id}`)
  return pages
}

// Reconstruct the acquisition and party commands directly from SSS. A
// matching terminal kit cannot cover an extra grant or a missing solo scene.
export function rewards(commands, game, source, first, last) {
  const expected = []
  for (let ip = first; ip <= last; ip++) {
    const c = source[ip]
    if (c.op === 'giveItem') expected.push(['giveItem', String(c.itemId), c.count || 1])
    if (c.opcode === 0x55) expected.push(['learnSkill', String(c.operands[0]), c.operands[1] - 1])
    if (c.opcode === 0x75) {
      const roles = { 1: 'li-xiaoyao', 3: 'lin-yueru' }
      expected.push(['setParty', ...c.operands.filter(Boolean).map((i) => roles[i])])
    }
  }
  if (game) return expected
  const actual = []
  for (const { occurrence } of commands) {
    const leaf = occurrence.command.command
    if (leaf?.kind === 'giveItem') actual.push([leaf.kind, leaf.itemId, leaf.count ?? 1])
    if (leaf?.kind === 'learnSkill') actual.push([leaf.kind, leaf.skill, leaf.role])
    if (leaf?.kind === 'setParty') actual.push([leaf.kind, ...leaf.members])
  }
  assert.deepEqual(actual, expected, `grants at L${first}`)
  return actual
}
