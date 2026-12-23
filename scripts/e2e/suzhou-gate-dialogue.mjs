import assert from 'node:assert/strict'
import { dialogueCursorIssue } from './rendered-dialogue-comparison.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { checkTyping, visibleLines } from './suzhou-dialogue-ink.mjs'
import { gateLights } from './suzhou-gate-lights.mjs'
import { GATE_BEATS } from './suzhou-gate-route.mjs'
import { gateScript } from './suzhou-gate-script.mjs'

const confirm = 'confirm the fully drawn story page'
const empty = (f) => !f.slots.length && !f.marks.length && !f.dialogueWait
const camera = (i) =>
  i < 2 ? [1040, 184] : i < 4 ? [464, 744] : i === 4 ? [320, 880] : [304, 1560]

export function gateDialogue(ctx, source) {
  const { r, rows, steps, issue } = ctx
  const { groups, commands, locale } = source
  const game = r.engine === 'game'
  const keys = presses(r, steps.delivered, confirm)
  assert.deepEqual(
    [keys.length, r.pages.length, groups.length, GATE_BEATS.length, r.battlePages],
    [11, 11, 11, 11, []],
  )
  assert.deepEqual(
    r.pages.map((p) => p.id),
    r.actions.filter((a) => a.reason === confirm).map((a) => a.phase),
  )
  const pages = inspectStoryDialogue(rows, r.pages, groups, commands, keys, r.engine, locale, issue)
  const first = checkTyping(rows, groups, keys, commands, game, [])
  assert.equal(first.length, pages.length)
  const witnesses = []
  for (const row of rows) assert.equal(dialogueCursorIssue(row, row.marks), null)
  for (const [i, p] of pages.entries()) {
    assert(Number.isInteger(p.frame) && (!i || p.frame > pages[i - 1].frame))
    if (r.profile === 'capture') assert(keys[i].atMs - r.markers.start.atMs >= GATE_BEATS[i] * 100)
    const id = p.ids[0]
    witnesses.push({ id: `page-${id}`, frame: p.frame })
    for (const f of rows) {
      if (f.id < first[i].id || f.atMs >= keys[i].atMs) continue
      assert.deepEqual(
        [f.world.scene, f.world.camera],
        [groups[i].scene, camera(i)],
        `wrong viewport on ${id}`,
      )
    }
    if (!i) continue
    const gap = rows.filter((f) => f.atMs >= keys[i - 1].atMs && f.id < first[i].id)
    // L_9455 replaces Xiaoyu's body. L_10744 keeps Yueru above Xiaoyao.
    if (i === 3 || i === 10) {
      assert(
        gap.every((f) => f.slots.length && !f.fading),
        `false wipe before ${id}`,
      )
      continue
    }
    assert(gap.length && gap.every(empty), `text retained before ${id}`)
    if (i === 2 || i === 4 || i === 5 || i === 8) continue
    const ops = commands.slice(groups[i - 1].rows.at(-1).ip + 1, groups[i].rows[0].ip)
    assert(ops.some((op) => op.opcode === 5))
    assert(gap.every((f) => f.lit && !f.fading))
    assert(Math.abs(first[i].atMs - gap[0].atMs - 100) < 50, `wrong clear duration before ${id}`)
    witnesses.push({ id: `clear-before-${id}`, frame: gap[0].id })
  }
  const tail = rows.filter((f) => f.atMs >= keys.at(-1).atMs)
  assert(tail.length && tail.every(empty), 'L_10747 did not clear both speakers')
  witnesses.push({ id: 'gate-last-clear', frame: tail[0].id })
  witnesses.push({ id: 'open-gate-recheck', frame: gateScript(ctx, source, keys) })
  const fades = gateLights(ctx, commands, keys, first, witnesses)
  const dialogues = pages.map(({ ids, slot, ink }) => [
    ids,
    slot,
    slot === 'center' ? ink.map((m) => m.slice(1)) : visibleLines(ink),
  ])
  return { pages, dialogues, witnesses, fades }
}
