import assert from 'node:assert/strict'
import { dialogueCursorIssue } from './rendered-dialogue-comparison.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { ALARM_BEATS } from './suzhou-alarm-route.mjs'
import { checkInteractiveWaits, checkTyping } from './suzhou-dialogue-ink.mjs'

// The four windows start on entry into a different interaction. Between pages,
// 0x05 draws an empty beat, 0x8e replaces the body without a wipe, and a
// second speaker may use the other half of the screen without erasing the first.
const starts = new Set([0, 9, 26, 27])
const camera = (i) =>
  i < 9 ? [896, 528] : i < 26 ? [1248, 336] : i === 26 ? [1328, 632] : [960, 1152]
export function checkAlarmDialogue({ r, rows, story, steps, issue }, { groups, commands, locale }) {
  const game = r.engine === 'game'
  const keys = presses(r, steps.delivered, 'confirm the fully drawn story page')
  assert.deepEqual(
    [keys.length, r.pages.length, groups.length, ALARM_BEATS.length],
    [42, 42, 42, 42],
  )
  const pages = inspectStoryDialogue(rows, r.pages, groups, commands, keys, r.engine, locale, issue)
  const drawn = checkTyping(rows, groups, keys, commands, game, [35])
  assert.equal(drawn.length, 42)
  const witnesses = []
  for (const frame of rows) assert.equal(dialogueCursorIssue(frame, frame.marks), null)
  for (const [i, p] of pages.entries()) {
    assert(Number.isInteger(p.frame) && (!i || p.frame > pages[i - 1].frame))
    if (r.profile === 'capture') assert(keys[i].atMs - r.markers.start.atMs >= ALARM_BEATS[i] * 100)
    witnesses.push({ id: `page-${p.ids[0]}`, frame: p.frame })
    const first = drawn[i]
    for (const f of rows) {
      if (f.id < first.id || f.atMs >= keys[i].atMs) continue
      assert.deepEqual(
        [f.world.scene, f.world.camera],
        [groups[i].scene, camera(i)],
        `viewport page ${i + 1} frame ${f.id}`,
      )
    }
    if (starts.has(i)) continue
    const gap = rows.filter((f) => f.atMs >= keys[i - 1].atMs && f.id < first.id)
    if (i === 35) {
      // L_8712 holds Lin Zhong's last line under the outgoing palette.
      assert(gap.some((f) => f.black) && gap.some((f) => f.effects.held && f.slots.length === 1))
      assert(
        gap
          .filter((f) => !f.black && !f.effects.held)
          .every((f) => !f.slots.length && !f.marks.length),
      )
      continue
    }
    const ops = commands.slice(groups[i - 1].rows.at(-1).ip + 1, groups[i].rows[0].ip)
    const beats = ops.reduce(
      (sum, c) => sum + (c.opcode === 5 ? 1 : c.opcode === 9 ? c.operands[0] : 0),
      0,
    )
    if (!beats) {
      assert(
        gap.every((f) => f.slots.length && !f.fading),
        `unexpected clear before page ${i + 1}`,
      )
      continue
    }
    assert(
      gap.length && gap.every((f) => !f.slots.length && !f.marks.length && f.lit && !f.fading),
      `missing clear before page ${i + 1}`,
    )
    const elapsed = first.atMs - gap[0].atMs
    assert(Math.abs(elapsed - beats * 100) < 50, `pause before page ${i + 1}: ${elapsed}`)
    witnesses.push({ id: `clear-before-${p.ids[0]}`, frame: gap[0].id })
  }
  if (!game)
    checkInteractiveWaits(story, [
      [steps.starts[4], Array(5).fill(1)],
      [steps.starts[7], Array(12).fill(1)],
      [steps.starts[11], Array(11).fill(1)],
    ])
  return { pages, witnesses }
}
