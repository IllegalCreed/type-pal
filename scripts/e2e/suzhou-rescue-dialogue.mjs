import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { compareRenderedDialogue, sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { bindBattleMenu } from './story-battle-menu.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { witness } from './story-world-frames.mjs'
import { RESCUE_BEATS } from './suzhou-rescue-route.mjs'

const hasInk = (row) =>
  row.marks.length > 0 || row.slots.some((s) => s.speaker || s.portrait || s.lines.some(Boolean))
const textOf = (group) => group.rows.map((row) => row.text).join('\n')
const idsOf = (group) => group.rows.map((row) => row.id)

export function rescueDialogueGroups(commands) {
  const window = (first, last) => ({ scene: 's021', first, last, initialSlot: 'top' })
  // The player's detour through L5818 occurs between the two visits to L5844's zone.
  const groups = [
    [window(5844, 5893), window(5818, 5840), window(5894, 5947), window(5948, 5949)],
    [window(41267, 41280)],
    [window(5951, 5980), window(5981, 6175)],
  ].map((windows) => sourceDialogueGroups(commands, windows))
  assert.deepEqual(
    groups.map((s) => s.length),
    [18, 4, 26],
  )
  return groups
}

// Scrolls and the timed invocation never request a confirm key. Validate actual
// time on the composite and page removal, separately from interactive text.
function caption(group, segment, page, key, engine, issue) {
  const ids = idsOf(group),
    id = ids[0]
  const text = textOf(group)
  const center = group.slot === 'center'
  // The cries use the narration strip, centered on x=168. The spell and
  // fainting message occupy the separate fixed center box.
  const ink = center
    ? [['text', text, 80, 40]]
    : [['text', text, 168 - Array.from(text).length * 8, 50]]
  const painted = segment.filter((row) =>
    row.slots.some((slot) => slot.slot === group.slot && slot.lines.join('\n') === text),
  )
  assert(painted.length, `missing complete caption ${id}`)
  const first = painted[0],
    last = painted.at(-1)
  assert.equal(last.id - first.id + 1, painted.length, 'caption interrupted')
  const active = painted.find((row) => row.id === page?.sampledFrame) ?? first
  for (const row of painted) {
    if (
      row.slots.length !== 1 ||
      row.slots[0].speaker ||
      row.slots[0].portrait ||
      (engine === 'reforge' && !equal(row.slots[0].ids, ids)) ||
      !equal(row.marks, ink) ||
      (!row.fading && (!row.lit || row.backdropBlack))
    )
      issue('wrong-caption-composite', row, { id })
  }
  const next = segment.find((row) => row.id > last.id)
  assert(next, 'missing caption removal')
  const duration = next.atMs - first.atMs
  if (page) {
    assert(key && page.text === text && page.scene === 's021' && page.sampledFrame === active.id)
    if (engine === 'reforge') assert.deepEqual(page.ids, ids)
    const ready = painted.find((row) => row.id === page.readyFrame)
    assert(ready && page.atMs - ready.atMs >= 5 && page.atMs - active.atMs >= 3)
    assert(key.atMs >= page.atMs && key.atMs < next.atMs)
    assert.equal(active.dialogueWait, 'center')
  } else {
    assert.equal(key, undefined)
    assert(painted.every((r) => r.dialogueWait === null))
    const expected = center ? 571 : 1400
    if (duration < expected - 40 || duration > expected + (center ? 220 : 120))
      issue('wrong-caption-clock', first, { id, duration })
  }
  return {
    ...witness(active),
    ids,
    slot: group.slot,
    ink: active.marks,
    confirmedAtMs: key?.atMs,
    duration,
  }
}

export function inspectRescueDialogue(report, rows, source, delivered, menu, won, issue) {
  const { engine, pages, battlePages } = report
  const {
    commands,
    locale,
    groups: [before, opener, after],
  } = source
  const confirms = presses(report, delivered, 'confirm the fully drawn story page')
  const battle = presses(report, delivered, 'confirm a fully presented battle page')
  assert.deepEqual(
    [pages.length, confirms.length, battlePages.length, battle.length],
    [41, 41, 4, 4],
  )
  const fight = rows.filter((r) => r.effects.battle)
  const firstMenu = bindBattleMenu(menu, fight).frame
  const entryLeak = fight.find((r) => r.effects.battleEntry && hasInk(r))
  if (entryLeak) issue('field-ink-in-battle-entry-target', entryLeak)
  const late = fight.find((r) => r.id >= firstMenu.id && hasInk(r))
  if (late) issue('battle-dialogue-at-command-or-later', late)
  const opening = inspectStoryDialogue(
    fight.filter((r) => r.id < firstMenu.id),
    battlePages,
    opener,
    commands,
    battle,
    engine,
    locale,
    issue,
  )
  const early = rows.filter((r) => r.id < fight[0].id),
    aftermath = rows.filter((r) => !r.effects.battle && r.atMs >= won.atMs)
  const field = [...early, ...aftermath]
  const content = compareRenderedDialogue(
    field.map((row) => ({ scene: row.world?.scene, atMs: row.atMs, slots: row.slots })),
    [...before, ...after],
    locale,
  )
  for (const finding of content.findings)
    issue(
      finding.issue,
      field.find((r) => r.atMs === finding.atMs),
      { finding },
    )
  const manual = (window, groups, offset) => {
    const n = groups.length
    // Sampling a readable page does not dismiss it. Keep every repaint before
    // the actual confirm with this group, including the two retained slots.
    const lower = confirms[offset - 1]?.atMs ?? -1
    const upper = confirms[offset + n - 1].atMs
    return inspectStoryDialogue(
      window.filter(
        (r) =>
          r.atMs >= lower &&
          r.atMs < upper &&
          r.slots.every((s) => s.slot === 'top' || s.slot === 'bottom'),
      ),
      pages.slice(offset, offset + n),
      groups,
      commands,
      confirms.slice(offset, offset + n),
      engine,
      locale,
      issue,
    )
  }
  const story = [
    caption(before[0], early, null, undefined, engine, issue),
    ...manual(early, before.slice(1, 6), 0),
    ...manual(early, before.slice(6, 11), 5),
    caption(before[11], early, null, undefined, engine, issue),
    ...manual(early, before.slice(12), 10),
    ...manual(aftermath, after.slice(0, 11), 16),
    caption(after[11], aftermath, null, undefined, engine, issue),
    caption(after[12], aftermath, pages[27], confirms[27], engine, issue),
    ...manual(aftermath, after.slice(13), 28),
  ]
  const blanks = []
  const groups = [...before, ...after]
  for (const [i, page] of story.entries()) {
    if (!Number.isInteger(page.frame)) continue
    const prior = story[i - 1]
    if (!prior || !Number.isInteger(prior.frame)) continue
    assert(page.frame > prior.frame, 'out-of-order field page')
    const from = groups[i - 1].rows.at(-1).ip + 1,
      to = groups[i].rows[0].ip
    if (i === before.length) continue
    const reset =
      from > to ||
      commands.slice(from, to).some((c) => [5, 9, 80].includes(c.opcode) || c.op === 'end')
    if (!reset) continue
    const blank = field.find(
      (row) => row.lit && row.id > prior.frame && row.id < page.frame && !hasInk(row),
    )
    if (!blank) issue('missing-visible-clear', null, { from, to })
    else blanks.push({ id: `clear-before-${page.ids[0]}`, frame: blank.id })
  }
  const edges = [...confirms.slice(0, 16), ...battle, ...confirms.slice(16)]
  assert.equal(edges.length, RESCUE_BEATS.length)
  for (const [i, edge] of edges.entries()) {
    assert(!i || edge.atMs > edges[i - 1].atMs)
    if (report.profile === 'capture')
      assert(edge.atMs - report.markers.start.atMs >= RESCUE_BEATS[i] * 100)
  }
  return { pages: story, opening, blanks }
}
