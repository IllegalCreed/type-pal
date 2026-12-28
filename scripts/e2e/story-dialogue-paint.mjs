import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { compareRenderedDialogue } from './rendered-dialogue-comparison.mjs'
import { asset, caption, sorted, witness } from './story-world-frames.mjs'

const normalized = (value) =>
  String(value ?? '')
    .replace(/\s/gu, '')
    .replace(/[∶：:]/gu, '：')
function groupText(group) {
  return normalized(group.rows.map(({ text }) => text).join(''))
}

function sameSlot(slot, group, locale) {
  return (
    slot.slot === group.slot &&
    slot.portrait === group.portrait &&
    slot.portraitLayout === group.portraitLayout &&
    normalized(locale[slot.speaker] ?? slot.speaker).replace(/：$/u, '') ===
      normalized(group.speaker) &&
    normalized(slot.lines.join('')) === groupText(group)
  )
}

export function expectedRetained(groups, commands) {
  let visible = []
  return groups.map((group, i) => {
    const previous = groups[i - 1]
    const resets =
      !previous ||
      previous.scene !== group.scene ||
      previous.visit !== group.visit ||
      previous.rows.at(-1).ip >= group.rows[0].ip ||
      commands
        .slice(previous.rows.at(-1).ip + 1, group.rows[0].ip)
        // Changing automatic behaviour or walking the party redraws the scene.
        .some(({ opcode }) => [0x05, 0x09, 0x24, 0x50, 0x70, 0x7a, 0x7b].includes(opcode))
    if (resets) visible = []
    visible = visible.filter(({ slot }) => slot !== group.slot)
    const retained = visible
    visible = [...visible, group]
    return retained
  })
}

function inspectInk(row, active, groups, engine, locale, issue) {
  const expected = groups.flatMap(({ slot, portraitLayout, speaker, rows }) => {
    if (slot === 'center') {
      assert(!speaker && !portraitLayout, 'center box cannot carry a portrait or speaker')
      return rows.map(({ text }, i) => ['text', normalized(text), 80, 40 + 18 * i])
    }
    const top = slot === 'top'
    const x = portraitLayout ? (top ? 96 : 20) : 44
    const y = top ? 26 : 126
    return [
      ...(speaker ? [['title', `${speaker}：`, portraitLayout ? (top ? 80 : 4) : 12, y - 18]] : []),
      ...rows.map(({ text }, index) => ['text', normalized(text), x, y + 18 * index]),
    ]
  })
  const actual = row.marks
    .filter(([kind]) => kind === 'title' || kind === 'text')
    .map(([kind, value, x, y]) => {
      const text = locale[value] ?? value
      // Full-width spacing inside a name (彩　依) is painted. Preserve
      // it on both sides and compare the complete title, including punctuation.
      return [kind, kind === 'title' ? text.replace(/[∶:]$/u, '：') : normalized(text), x, y]
    })
  const portraits = row.marks.filter(([kind]) => kind === 'portrait')
  const selected = groups.filter(({ portrait }) => portrait !== null)
  const positioned = selected.every(({ slot, portrait }) =>
    portraits.some(([, value, x, y, w, h]) => {
      const [cx, cy] = slot === 'top' ? [48, 55] : [270, 144]
      const half = engine === 'game' ? (size) => Math.floor(size / 2) : (size) => size / 2
      return asset(value) === portrait && x === cx - half(w) && y === cy - half(h)
    }),
  )
  const cursorY = (active.slot === 'top' ? 26 : 126) + 18 * (active.rows.length - 1)
  const cursors = row.marks.filter(([kind]) => kind === 'cursor')
  if (
    !equal(sorted(actual), sorted(expected)) ||
    !positioned ||
    portraits.length !== selected.length ||
    (active.slot === 'center'
      ? cursors.length !== 0
      : cursors.length !== 1 || cursors[0][3] !== cursorY) ||
    row.dialogueWait !== active.slot
  )
    issue('wrong-painted-dialogue-layout', row, {
      id: active.rows[0].id,
      expected,
      actual: row.marks,
    })
}

function retainedInk(row, group) {
  const top = group.slot === 'top'
  const y = top ? 26 : 126
  return (
    group.rows.every(({ text }, i) =>
      row.marks.some(
        ([kind, value, , rowY]) =>
          kind === 'text' && rowY === y + 18 * i && normalized(value) === normalized(text),
      ),
    ) &&
    (group.portrait === null ||
      row.marks.some(
        ([kind, value, , rowY]) =>
          kind === 'portrait' && asset(value) === group.portrait && (top ? rowY < 80 : rowY >= 80),
      ))
  )
}

export function inspectStoryDialogue(
  rows,
  pages,
  groups,
  commands,
  confirmations,
  engine,
  locale,
  issue,
) {
  const authoritative = compareRenderedDialogue(
    rows.map((row) => ({
      scene: row.world?.scene ?? groups[0].scene,
      atMs: row.atMs,
      slots: row.slots,
    })),
    groups,
    locale,
  )
  for (const finding of authoritative.findings)
    issue(
      finding.issue,
      rows.find(({ atMs }) => atMs === finding.atMs),
      { id: finding.rows?.[0]?.id, finding },
    )
  if (pages.length !== groups.length)
    issue('wrong-native-dialogue-page-count', null, {
      id: groups[0].rows[0].id,
      expected: groups.length,
      actual: pages.length,
    })
  const retained = expectedRetained(groups, commands)
  return groups.map((group, i) => {
    const ids = group.rows.map(({ id }) => id)
    const page = pages[i]
    const window = rows.filter(
      ({ atMs, world }) =>
        atMs > (pages[i - 1]?.atMs ?? -1) &&
        atMs <= page?.atMs &&
        (world?.scene ?? groups[0].scene) === group.scene,
    )
    const row = window.findLast(
      (candidate) =>
        !candidate.black && candidate.slots.some((slot) => sameSlot(slot, group, locale)),
    )
    const keydown = confirmations[i]
    if (
      !row ||
      normalized(page?.text) !== groupText(group) ||
      (page.scene !== undefined && page.scene !== group.scene) ||
      (engine === 'reforge' && !equal(page.ids, ids))
    ) {
      issue('dialogue-page-not-bound-to-real-draw', row, { id: ids[0], expected: group, page })
      return { ids }
    }
    // The page sample, physical edge and composites share the same browser clock.
    const ready = window.find((candidate) => candidate.id === page.readyFrame)
    const confirmed = rows.filter(
      (candidate) => candidate.atMs >= ready?.atMs && candidate.atMs < keydown?.atMs,
    )
    const changed = confirmed.find(
      (candidate) =>
        candidate.black || !candidate.slots.some((slot) => sameSlot(slot, group, locale)),
    )
    if (
      !keydown ||
      !ready ||
      page.atMs - ready.atMs < 5 ||
      (engine === 'reforge' && !row.effects.battle && ready.id === row.id) ||
      page.sampledFrame !== row.id ||
      page.sampledFrame !== window.at(-1)?.id ||
      page.atMs - row.atMs < 3 ||
      changed ||
      keydown.atMs < page.atMs ||
      keydown.atMs >= (pages[i + 1]?.atMs ?? Infinity)
    )
      issue('dialogue-page-not-confirmed-once', changed ?? row, {
        id: ids[0],
        keydown,
        sampledFrame: page.sampledFrame,
      })
    const visible = [...retained[i], group]
    const active = window.findIndex((entry) =>
      entry.slots.some((slot) => slot.slot === group.slot && caption(slot)),
    )
    const gap =
      active >= 0 &&
      window
        .slice(active)
        .find((entry) =>
          retained[i].some(
            (expected) =>
              !entry.slots.some((slot) => sameSlot(slot, expected, locale)) ||
              !retainedInk(entry, expected),
          ),
        )
    if (gap)
      issue('wrong-retained-dialogue-slots', gap, {
        id: ids[0],
        expected: visible,
        actual: gap.slots,
      })
    for (const draw of confirmed) {
      if (
        !gap &&
        (draw.slots.filter(caption).length !== visible.length ||
          visible.some((expected) => !draw.slots.some((slot) => sameSlot(slot, expected, locale))))
      )
        issue('wrong-retained-dialogue-slots', draw, {
          id: ids[0],
          expected: visible,
          actual: draw.slots,
        })
      if (draw.world && draw.backdropBlack !== false)
        issue('missing-live-background-under-dialogue', draw, { id: ids[0] })
      inspectInk(draw, group, visible, engine, locale, issue)
    }
    return { ...witness(row), ids, slot: group.slot, confirmedAtMs: keydown?.atMs, ink: row.marks }
  })
}

export function presses(report, delivered, reason) {
  const confirm = report.engine === 'game' ? 'Space' : 'Enter'
  return report.actions
    .filter((action) => action.reason === reason)
    .map((action) => {
      assert.equal(action.key, confirm)
      const edge = delivered.get(action)
      assert(edge, 'confirmation lacks an observed press')
      return { key: confirm, atMs: edge.atMs }
    })
}
