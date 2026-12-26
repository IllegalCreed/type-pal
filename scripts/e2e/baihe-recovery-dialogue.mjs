import assert from 'node:assert/strict'
import { RECOVERY_BEATS } from './baihe-recovery-route.mjs'
import { dialogueCursorIssue } from './rendered-dialogue-comparison.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { verifyStoryWorkIO } from './story-hold-schedule.mjs'
import { sprite } from './story-world-frames.mjs'
import { checkInteractiveWaits, checkTyping, visibleLines } from './suzhou-dialogue-ink.mjs'
import { changeRows, directions } from './suzhou-world-draws.mjs'

const empty = (f) => !f.slots.length && !f.marks.length && !f.dialogueWait
const notice = (f) => f.slots.some((slot) => slot.slot === 'narration')
const location = [1264, 488]
function scroll(rows, commands, game, cut) {
  const { text, messageIndex } = commands[10459]
  const id = `dlg.${messageIndex}`
  const frames = rows.filter(notice),
    first = frames[0]
  assert(first, 'missing timed medicine scroll')
  const ms = rows[cut.from].atMs - first.atMs
  assert(Math.abs(ms - 1400) < 100, 'medicine scroll must expire without confirmation')
  const box = {
    slot: 'narration',
    speaker: null,
    portrait: null,
    portraitLayout: false,
    lines: [text],
    ...(!game && { ids: [id] }),
  }
  for (const [i, f] of frames.entries()) {
    assert.equal(f.id, first.id + i)
    assert.deepEqual(
      [f.world.camera, f.slots, f.dialogueWait, f.marks],
      [location, [box], null, [['text', text, 168 - 8 * Array.from(text).length, 50]]],
    )
    assert(f.id < rows[cut.from].id ? f.lit && !f.fading : f.effects.held)
  }
  assert(frames.at(-1).id >= rows[cut.firstBlack].id - 1 && frames.at(-1).id <= rows[cut.end].id)
  return { id, frame: first.id, ms, text }
}

const crew = ['party', 'party-member-1', 'party-member-2', 'e905', 'e908']
const point = [
  [1424, 600],
  [1408, 608],
  [1392, 616],
  [1392, 584],
  [1456, 616],
]
const expectedAssets = [2, 3, 7, 91, 138]
function checkTrio(f, pose, game) {
  assert.deepEqual(f.world.camera, location)
  assert.equal(f.cast.length, 5)
  for (const [i, id] of crew.entries()) {
    const a = sprite(f, id)
    const facing = i === 0 && game ? pose.global : pose.slots[i]
    assert.deepEqual(
      [a?.position, a?.asset, a?.frame, a?.facing],
      [point[i], expectedAssets[i], pose.slots[i] * 3, directions[facing]],
      `${id} frame ${f.id}`,
    )
  }
}

// 0x15 changes the addressed slot and Game's global direction. 0x16
// addresses an event by one-based number. Each redraw must be observable,
// even if the next operation turns the same actor again.
function intervening(commands, from, to, pose) {
  const timeline = []
  for (let ip = from; ip < to; ip++) {
    const { opcode, operands } = commands[ip]
    if (opcode === 0x15) {
      const [dir, gesture, slot] = operands
      assert.equal(gesture, 0)
      pose.slots[slot] = dir
      pose.global = dir
    } else if (opcode === 0x16) {
      const [address, dir, gesture] = operands
      const slot = crew.indexOf(`e${address - 1}`)
      assert(slot >= 3 && gesture === 0)
      pose.slots[slot] = dir
    } else if (opcode === 5 || opcode === 9) {
      const ticks = opcode === 5 ? 1 : Math.max(operands[0], 1)
      timeline.push({ ip, ticks, pose: structuredClone(pose) })
    }
  }
  return timeline
}

// The third confirmation removes the arrow before setParty can load Ling'er's
// sprite. A slow load can paint the same picture more than once. Prove each
// repeat against its own IO window. The ordinary typing check still times the
// first cursorless paint from the actual key and compares it to the held fade.
export function verifyRecoveryLoad(frames, story, key) {
  const start = frames.findIndex((f) => f.atMs >= key.atMs)
  const held = frames.findIndex((f, i) => i >= start && f.effects.held)
  if (start < 0 || held <= start + 1) return frames
  const first = frames[start]
  const fade = frames[held]
  const events = story.causes.filter(
    (e) => e.atMs >= key.atMs && e.atMs <= fade.atMs && e.occurrence?.self?.entity === 'e904',
  )
  const io = events.filter((e) => e.occurrence.command.command?.kind === 'setParty')
  const edges = io.filter((e) => e.phase.startsWith('work-io-'))
  const [begin, end] = edges
  assert.deepEqual(
    edges.map((e) => e.phase),
    ['work-io-start', 'work-io-end'],
  )
  assert.deepEqual(begin.occurrence.command.command.members, [
    'li-xiaoyao',
    'zhao-linger',
    'lin-yueru',
  ])
  assert.equal(begin.occurrence.self.scene, 's053')
  assert(
    verifyStoryWorkIO(story).completed.some((w) => w.start === begin.order && w.end === end.order),
  )
  const next = events.find((e) => e.phase === 'presentation-start' && e.runId === begin.runId)
  assert.equal(next?.occurrence.command.command?.kind, 'fade')
  assert(end.order < next.order && end.atMs <= next.atMs && fade.atMs - end.atMs < 50)
  assert(fade.atMs - key.atMs < 250, 'delayed recovery fade')
  const picture = (f) => [f.world, f.image, f.slots, f.marks, f.effects, f.dialogueWait]
  for (let i = start; i < held; i++) {
    const f = frames[i]
    assert(f.painted && f.lit && !f.fading && !f.dialogueWait && !f.backdropBlack)
    assert(begin.atMs <= f.atMs && f.atMs <= end.atMs, 'paint outside party load')
    assert.deepEqual(picture(f), picture(first), `changed picture during party load at ${f.id}`)
  }
  return [...frames.slice(0, start + 1), ...frames.slice(held)]
}

export function recoveryDialogue(
  { r, story, rows, steps, issue },
  { commands, groups, locale },
  cuts,
  witnesses,
) {
  const game = r.engine === 'game'
  const keys = presses(r, steps.delivered, 'confirm the fully drawn story page')
  assert.deepEqual(
    [keys.length, r.pages.length, groups.length, RECOVERY_BEATS.length, r.battlePages],
    [28, 28, 28, 28, []],
  )
  assert(r.pages.every((p) => p.id === 'recovery'))
  for (const f of rows) assert.equal(dialogueCursorIssue(f, f.marks), null)
  const message = scroll(rows, commands, game, cuts[1])
  witnesses.push({ id: `notice-${message.id}`, frame: message.frame })
  const manual = rows.filter((f) => !notice(f))
  const pages = inspectStoryDialogue(
    manual,
    r.pages,
    groups,
    commands,
    keys,
    r.engine,
    locale,
    issue,
  )
  const typing = game ? manual : verifyRecoveryLoad(manual, story, keys[2])
  const first = checkTyping(typing, groups, keys, commands, game, [3])
  assert.equal(first.length, 28)
  assert.equal(first[0].id, rows[cuts[1].to + 1].id)
  const schedule = [1]
  const pose = { global: 2, slots: [2, 2, 2, 2, 1] }
  const turns = []
  for (const [i, p] of pages.entries()) {
    const id = p.ids[0]
    assert(Number.isInteger(p.frame) && (!i || p.frame > pages[i - 1].frame), id)
    witnesses.push({ id: `page-${id}`, frame: p.frame })
    if (r.profile === 'capture')
      assert(keys[i].atMs - r.markers.start.atMs >= RECOVERY_BEATS[i] * 100)
    if (i >= 3) {
      const start = i === 3 ? rows[cuts[2].end + 1].id : first[i - 1].id
      const threshold = i === 3 ? -1 : keys[i - 1].atMs
      for (const f of rows) {
        if (f.id < start || f.atMs < threshold || f.id >= first[i].id) continue
        if (i === 3) checkTrio(f, { global: 0, slots: [0, 1, 2, 3, 1] }, game)
        else if (f.slots.length) checkTrio(f, pose, game)
      }
    }
    if (i) {
      const sceneChange = i === 3
      const gap = rows.filter(
        (f) =>
          f.atMs >= keys[i - 1].atMs &&
          f.id < first[i].id &&
          (!sceneChange || f.id > rows[cuts[2].to].id),
      )
      const changes = intervening(
        commands,
        groups[i - 1].rows.at(-1).ip + 1,
        groups[i].rows[0].ip,
        pose,
      )
      if (!changes.length) {
        assert(
          gap.every((f) => f.lit && !f.fading && f.slots.length),
          `unexpected wipe before ${id}`,
        )
      } else {
        assert(
          gap.length && gap.every((f) => empty(f) && f.lit && !f.fading),
          `uncleared page before ${id}`,
        )
        const shape = (f) => f.cast.map((a) => [a.id, a.position, a.asset, a.frame, a.facing])
        const edges = changeRows(gap, shape)
        assert.equal(edges.length, changes.length, `missing redraw before ${id}`)
        for (const [j, { ip, ticks, pose: s }] of changes.entries()) {
          schedule.push(ticks)
          const prior = edges[j],
            next = edges[j + 1] ?? first[i]
          const ms = next.atMs - prior.atMs
          assert(Math.abs(ms - 100 * ticks) < 50, `L${ip} redraw lasted ${ms}`)
          if (i >= 3)
            for (const f of gap) if (f.id >= prior.id && f.id < next.id) checkTrio(f, s, game)
          if (changes.length > 1) {
            turns.push({ ip, frame: prior.id, ms, slots: s.slots })
            witnesses.push({ id: `turn-L${ip}`, frame: prior.id })
          }
        }
      }
    }
    for (const f of rows) {
      if (f.id < first[i].id || f.atMs >= keys[i].atMs) continue
      assert.deepEqual([f.world.scene, f.world.camera], ['s053', location], id)
      if (i >= 3) checkTrio(f, pose, game)
    }
  }
  const tail = rows.filter((f) => f.atMs >= keys.at(-1).atMs)
  assert(tail.length && tail.every(empty))
  for (const f of tail) checkTrio(f, pose, game)
  if (!game) checkInteractiveWaits(story, [[steps.runs.at(-1), schedule]])
  return {
    pages,
    message,
    turns,
    dialogues: pages.map(({ ids, slot, ink }) => [ids, slot, visibleLines(ink)]),
  }
}
