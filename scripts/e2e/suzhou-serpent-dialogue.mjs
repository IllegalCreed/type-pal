import assert from 'node:assert/strict'
import { dialogueCursorIssue } from './rendered-dialogue-comparison.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { hasInk } from './story-world-frames.mjs'
import { checkInteractiveWaits, checkTyping } from './suzhou-dialogue-ink.mjs'
import { SERPENT_BEATS } from './suzhou-serpent-route.mjs'

// Original 0x6e keeps the party centered in the garden. In the broken room,
// eight matching 0x7f pans offset each step as Xiaoyao walks off screen.
function camera(i) {
  if (i < 2) return [576, 624]
  if (i < 4) return [560, 632]
  if (i < 7) return [432, 696]
  return i < 27 ? [896, 576] : [608, 800]
}

function pause(commands, left, right) {
  const run = commands.slice(left.rows.at(-1).ip + 1, right.rows[0].ip)
  let beats = 0
  for (const { opcode, operands } of run) {
    if (opcode === 5) beats++
    if (opcode === 9) beats += operands[0] || 1
    if (opcode === 0x7f) beats += operands[2] || 1
  }
  return beats
}

const blank = (f) => !hasInk(f) && !f.slots.length && !f.dialogueWait
// L8852 starts the battle; L41071 is the automatic escape caption.
// Game holds the final battle raster for a single display submission.
// Every world draw including the first in s037 must be clean.
function handoff(rows, keys, game, commands) {
  const battle = rows.filter((f) => f.effects.battle)
  const entry = battle[0],
    end = battle.at(-1)
  assert(entry && end && entry.atMs > keys[6].atMs && end.atMs < keys[7].atMs)
  const before = rows.filter((f) => f.atMs >= keys[6].atMs && f.id < entry.id)
  assert(before.every(blank) && blank(entry), 'world dialogue on battle entry')
  assert(
    battle.every((f) => !f.effects.battleEntry || blank(f)),
    'stale world dialogue during battle entry',
  )
  const west = before.find((f) => f.lit && f.world.scene === 's036')
  const broken = rows.find((f) => f.id > end.id && f.world)
  assert(
    west && broken?.world.scene === 's037' && broken.lit && blank(broken),
    'escape caption on the first room draw',
  )
  const tail = rows.filter((f) => f.id > end.id && f.id < broken.id)
  assert(
    tail.every((f) => f.effects.held && !f.dialogueWait),
    'unexpected frame after escape',
  )
  if (game) {
    assert.equal(tail.length, 1)
    assert.deepEqual(
      end.slots.map((s) => [s.slot, s.lines]),
      [['narration', [commands[41071].text]]],
    )
    assert.deepEqual([tail[0].slots, tail[0].marks], [end.slots, end.marks])
  } else assert(blank(end) && tail.every(blank), 'unreleased escape caption')
  assert(
    rows.filter((f) => f.id >= entry.id && f.id <= end.id).every((f) => f.effects.battle),
    'world draw in battle',
  )
  const world = rows.filter((f) => !f.effects.battle && !tail.includes(f))
  const witnesses = [
    { id: 'west-clear', frame: west.id },
    { id: 'broken-room-clear', frame: broken.id },
  ]
  return { world, witnesses, broken }
}

export function checkSerpentDialogue(
  { r, rows, story, steps, issue },
  { groups, commands, locale },
) {
  const game = r.engine === 'game'
  const actions = r.actions.filter((a) => a.phase !== 'serpent-flight')
  const keys = presses({ ...r, actions }, steps.delivered, 'confirm the fully drawn story page')
  assert.deepEqual([keys.length, r.pages.length, groups.length], [42, 42, 42])
  assert.deepEqual(
    r.pages.map((p) => p.id),
    actions.filter((a) => a.reason === 'confirm the fully drawn story page').map((a) => a.phase),
  )
  if (r.profile === 'capture') assert.equal(SERPENT_BEATS.length, 45)
  const { world, witnesses, broken } = handoff(rows, keys, game, commands)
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
  const first = checkTyping(world, groups, keys, commands, game, [27])
  assert.equal(first.length, 42)
  // L8861 waits 16 ticks, L8863 spans 32 ticks then yields, L8864 waits six.
  const greeting = first[7].atMs - broken.atMs
  const greetingBeats = commands[8861].operands[0] + 32 + 1 + commands[8864].operands[0]
  assert(Math.abs(greeting - greetingBeats * 100) < 50, `first broken-room title after ${greeting}`)

  for (const frame of world) assert.equal(dialogueCursorIssue(frame, frame.marks), null)
  for (const [i, p] of pages.entries()) {
    assert(Number.isInteger(p.frame) && (!i || p.frame > pages[i - 1].frame))
    if (r.profile === 'capture')
      assert(keys[i].atMs - r.markers.start.atMs >= SERPENT_BEATS[i + (i >= 7 ? 3 : 0)] * 100)
    witnesses.push({ id: `page-${p.ids[0]}`, frame: p.frame })
    for (const f of world) {
      if (f.id < first[i].id || f.atMs >= keys[i].atMs) continue
      assert.deepEqual(
        [f.world.scene, f.world.camera],
        [groups[i].scene, camera(i)],
        `wrong camera at ${f.id}`,
      )
    }
    if (!i || i === 7) continue
    const gap = world.filter((f) => f.atMs >= keys[i - 1].atMs && f.id < first[i].id)
    if (i === 27) {
      const dark = gap.findIndex((f) => f.black)
      assert(
        dark > 0 && gap.slice(0, dark).every((f) => f.effects.held && f.slots.length === 1),
        'outgoing room dialogue lost during fade',
      )
      assert(
        gap.every((f) => f.effects.held || blank(f)),
        'retained Lin Tiannan text after leaving the room',
      )
      continue
    }
    const beats = pause(commands, groups[i - 1], groups[i])
    if (!beats) {
      assert(
        gap.every((f) => f.slots.length && !f.fading),
        `unexpected break before ${p.ids[0]}`,
      )
      continue
    }
    assert(
      gap.length && gap.every((f) => blank(f) && f.lit && !f.fading),
      `uncleared text before ${p.ids[0]}`,
    )
    const elapsed = first[i].atMs - gap[0].atMs
    assert(Math.abs(elapsed - beats * 100) < 50, `pause before ${p.ids[0]} was ${elapsed}`)
    witnesses.push({ id: `clear-before-${p.ids[0]}`, frame: gap[0].id })
  }
  if (!game)
    checkInteractiveWaits(story, [
      [steps.starts[2], Array(5).fill(1)],
      [steps.starts[6], [5, 1, 2, 1, 2, 3, ...Array(10).fill(1), 6, 1, 1]],
      [steps.starts[8], Array(11).fill(1)],
    ])
  return { pages, witnesses }
}
