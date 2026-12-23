import assert from 'node:assert/strict'
import { dialogueCursorIssue } from './rendered-dialogue-comparison.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { checkInteractiveWaits, checkTyping } from './suzhou-dialogue-ink.mjs'
import { XIAOHUI_BEATS } from './suzhou-xiaohui-route.mjs'

const empty = (f) => !f.slots.length && !f.marks.length && !f.dialogueWait
const ready = (f) => empty(f) && f.lit && !f.fading
const confirm = 'confirm the fully drawn story page'

function cleared(rows, next, label, witnesses) {
  const start = rows[0]
  assert(start && rows.every(ready), `uncleared page before ${label}`)
  const elapsed = next.atMs - start.atMs
  assert(Math.abs(elapsed - 100) < 50, `pause before ${label} was ${elapsed}`)
  witnesses.push({ id: `clear-before-${label}`, frame: start.id })
}

export function checkXiaohuiDialogue(
  { r, rows, story, steps, issue },
  { groups, commands, locale },
) {
  const game = r.engine === 'game'
  const keys = presses(r, steps.delivered, confirm)
  assert.deepEqual(
    [keys.length, r.pages.length, groups.length, XIAOHUI_BEATS.length],
    [16, 16, 16, 16],
  )
  assert.deepEqual(
    r.pages.map((p) => p.id),
    r.actions.filter((a) => a.reason === confirm).map((a) => a.phase),
  )
  const pages = inspectStoryDialogue(rows, r.pages, groups, commands, keys, r.engine, locale, issue)
  const first = checkTyping(rows, groups, keys, commands, game, [])
  assert.equal(first.length, 16)
  const witnesses = []
  for (const f of rows) assert.equal(dialogueCursorIssue(f, f.marks), null)
  const waits = [[], [], [], []]
  for (const [i, page] of pages.entries()) {
    assert(Number.isInteger(page.frame) && (!i || page.frame > pages[i - 1].frame))
    if (r.profile === 'capture')
      assert(keys[i].atMs - r.markers.start.atMs >= XIAOHUI_BEATS[i] * 100)
    const id = page.ids[0]
    witnesses.push({ id: `page-${id}`, frame: page.frame })
    // Zhang's three conversations and the exchange outside the cave each have a fixed camera.
    const camera = i < 8 ? [608, 496] : [256, 592]
    for (const f of rows) {
      if (f.id < first[i].id || f.atMs >= keys[i].atMs) continue
      assert.deepEqual(
        [f.world.scene, f.world.camera],
        [groups[i].scene, camera],
        `wrong camera at ${f.id}`,
      )
    }
    if (!i) continue
    const gap = rows.filter((f) => f.atMs >= keys[i - 1].atMs && f.id < first[i].id)
    if (i === 3 || i === 7 || i === 8) {
      // The elder yields control twice. Only a distinct interaction starts another page.
      assert(gap.length && gap.every(empty), 'stale text between interactions')
      if (i !== 8) assert(gap.every(ready), 'lost elder between conversations')
      witnesses.push({ id: `release-before-${id}`, frame: gap[0].id })
      continue
    }
    const ops = commands.slice(groups[i - 1].rows.at(-1).ip + 1, groups[i].rows[0].ip)
    if (ops.some((op) => op.opcode === 5)) {
      cleared(gap, first[i], id, witnesses)
      waits[i < 3 ? 0 : i < 7 ? 1 : 3].push(1)
    } else {
      // L_9307 continues Zhang's page. L_9151 opens the upper slot over Xiaoyao's reply.
      assert(i === 6 || i === 11)
      assert(
        gap.every((f) => f.slots.length && !f.fading),
        `unexpected clear before ${id}`,
      )
    }
  }
  // The final turn and L_9174 clear happen before the cave transition.
  const tail = rows.filter((f) => f.atMs >= keys.at(-1).atMs)
  assert(tail.every(empty), 'dialogue retained at cave entrance')
  const cut = tail.findIndex((f) => f.fading)
  assert(cut > 0 && commands[9174].opcode === 5)
  cleared(tail.slice(0, cut), tail[cut], 'cave', witnesses)
  waits[3].push(1)
  if (!game) {
    const conversations = steps.starts.filter((s) => ['e696', 'e687'].includes(s.author?.entity))
    assert.equal(conversations.length, waits.length)
    checkInteractiveWaits(
      story,
      conversations.map((run, i) => [run, waits[i]]),
    )
  }
  return { pages, witnesses }
}
