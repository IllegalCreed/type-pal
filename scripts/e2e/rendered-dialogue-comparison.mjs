import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { parseBdf } from '../../packages/pal-extract/src/font/bdf-to-json.ts'
import { sourceDialogueText } from './causal-recording-contract.mjs'

const styles = {
  setDialogStyleTop: 'top',
  setDialogStyleBottom: 'bottom',
  setDialogStyleCenter: 'center',
  setDialogStyleNarration: 'narration',
}
const normalize = (text) => text.replace(/\s/gu, '')
const heading = (text) => (text ? text.replace(/[∶：:]$/u, '').trim() : null)

// Draws can carry a literal label or its locale ID. A nameless slot has no lookup key.
export function renderedLabel(locale, value) {
  return typeof value === 'string' && Object.hasOwn(locale, value) ? locale[value] : value
}

// Both engines use Unifont. Some non-ASCII characters (e.g. ·) are half-width.
let widths
export function dialogueLineWidth(line) {
  if (!widths) {
    const font = new URL('../../data/raw/unifont-cn.bdf', import.meta.url)
    const glyphs = parseBdf(readFileSync(font, 'utf8'))
    assert(glyphs.length, 'empty PAL dialogue font')
    widths = new Map(glyphs.map(({ codepoint, width }) => [codepoint, width]))
  }
  return [...line].reduce((px, char) => px + (widths.get(char.codePointAt(0)) ?? 16), 0)
}

// Count the entire composite before selecting a slot. Old text and faces
// may stay visible, but the only prompt belongs to the current input receiver.
export function dialogueCursorIssue(frame, marks) {
  const cursors = marks.filter(([kind]) => kind === 'cursor')
  if (cursors.length > 1) return { issue: 'multiple-dialogue-cursors', cursors }
  const slot = frame.dialogueWait
  if (![null, 'top', 'bottom', 'center', 'narration', 'item-box'].includes(slot))
    return { issue: 'missing-dialogue-wait-evidence', cursors }
  if (slot !== 'top' && slot !== 'bottom')
    return cursors.length ? { issue: 'unexpected-dialogue-cursor', slot, cursors } : null

  const last = marks.findLast(([kind, , , y]) => kind === 'text' && y < 100 === (slot === 'top'))
  if (!last) return { issue: 'missing-dialogue-cursor-line', slot, cursors }
  const [, line, x, y] = last
  const end = x + dialogueLineWidth(line)
  if (cursors.length !== 1 || cursors[0][2] !== end || cursors[0][3] !== y)
    return { issue: 'wrong-dialogue-cursor', slot, expected: [end, y], cursors }
  return null
}

/** Validate every submission, including typing, battle and held frames, before page sampling. */
export function assertDialogueCursors({ engine, frames, ink }) {
  for (const frame of frames) {
    const marks = frame.ink == null ? [] : ink[frame.ink]
    assert(Array.isArray(marks), `unbound ${engine} dialogue ink at frame ${frame.id}`)
    if (!marks.length && frame.dialogue == null && frame.dialogueWait == null) continue
    const finding = dialogueCursorIssue(frame, marks)
    if (finding) assert.fail(`${engine} frame ${frame.id}: ${JSON.stringify(finding)}`)
  }
}

export function inspectClearedDialogueFrames(draws, frames, scene) {
  const timeline = draws.filter((draw) => draw.scene === scene)
  let cursor = 0
  let painted
  for (const frame of frames) {
    while (cursor < timeline.length && timeline[cursor].atMs <= frame.atMs)
      painted = timeline[cursor++]
    if (painted?.slots.length !== 0)
      return { checked: frames.length, issue: { frame, painted: painted ?? null } }
  }
  return { checked: frames.length, issue: frames.length ? null : { frame: null, painted: null } }
}

/** Source windows must be a verified, linear execution path in the original script. */
export function sourceDialogueGroups(commands, windows) {
  const groups = []
  for (const { scene, first, last, initialSlot } of windows) {
    let slot = initialSlot
    let speaker = null
    let portrait = null
    let portraitLayout = false
    let rows = []
    const finish = (keepIdentity = false) => {
      if (rows.length) {
        assert(slot, 'source dialogue window must name its initial slot')
        groups.push({ scene, slot, speaker, portrait, portraitLayout, rows })
      }
      rows = []
      if (!keepIdentity) {
        speaker = null
        portrait = null
      }
    }
    for (let ip = first; ip <= last; ip++) {
      const { op, arg0, opcode, text, messageIndex } = commands[ip]
      if (Object.hasOwn(styles, op)) {
        finish()
        slot = styles[op]
        portrait = ['top', 'bottom'].includes(slot) && arg0 > 0 ? arg0 : null
        portraitLayout = portrait !== null
      } else if (op === 'showDialog') {
        const visible = sourceDialogueText(text)
        // Only the first line of a non-centred box can supply a title.
        // A body row can itself introduce a quotation (e.g. L20048).
        if (!rows.length && slot !== 'center' && /[∶：:]$/u.test(visible))
          speaker = heading(visible)
        else {
          // PAL_ShowDialogText continues a top or bottom box after four body rows.
          if (rows.length === 4 && (slot === 'top' || slot === 'bottom')) finish(true)
          rows.push({ id: `dlg.${messageIndex}`, ip, text: visible })
        }
      } else if (op === 'raw' && opcode === 0x8e) {
        finish(true)
      } else if (op === 'end' || (op === 'raw' && [0x05, 0x09, 0x50].includes(opcode))) {
        finish()
      }
    }
    finish()
  }
  return groups
}

export function compareRenderedDialogue(draws, groups, locale = {}) {
  if (!draws?.length) return { status: 'rejected', findings: [{ issue: 'missing-dialogue-draws' }] }
  const expected = groups.map((group) => ({
    ...group,
    text: normalize(group.rows.map(({ text }) => text).join('')),
    identity: {
      slot: group.slot,
      speaker: group.speaker,
      portrait: group.portrait,
      portraitLayout: group.portraitLayout,
    },
  }))
  const seen = new Map()
  const findings = new Map()
  const record = (key, finding) => {
    if (!findings.has(key)) findings.set(key, finding)
  }
  // Game has no text IDs. A repeated line must disappear or change before
  // its next occurrence can consume another source page. A held upper box
  // can survive hundreds of draws while the lower one is being typed.
  let prior = new Set()
  for (const { scene, atMs, slots } of draws) {
    const current = new Set()
    for (const slot of slots) {
      const missing = ['slot', 'lines', 'speaker', 'portrait', 'portraitLayout'].filter(
        (field) => !Object.hasOwn(slot, field),
      )
      if (missing.length) {
        record(`${scene}:missing:${missing.join(',')}`, {
          issue: 'incomplete-drawn-dialogue-record',
          scene,
          atMs,
          missing,
          actual: slot,
        })
        continue
      }
      const visible = normalize(slot.lines.join(''))
      if (!visible && !slot.ids?.length) continue
      const candidates = expected.filter(
        (group) =>
          group.scene === scene &&
          group.text.startsWith(visible) &&
          (!slot.ids ||
            isDeepStrictEqual(
              group.rows.map(({ id }) => id),
              slot.ids,
            )),
      )
      if (candidates.length === 0) {
        record(`${scene}:${slot.ids?.join(',') ?? visible}`, {
          issue: 'unexpected-drawn-dialogue',
          scene,
          atMs,
          actual: slot,
        })
        continue
      }
      const actual = {
        slot: slot.slot,
        speaker: heading(renderedLabel(locale, slot.speaker)),
        portrait: slot.portrait,
        portraitLayout: slot.portraitLayout,
      }
      const compatible = candidates.filter(({ identity }) => isDeepStrictEqual(identity, actual))
      if (compatible.length === 0) {
        const { rows, identity } = candidates[0]
        record(rows[0].id, {
          issue: 'wrong-drawn-dialogue-identity',
          scene,
          atMs,
          rows,
          expected: identity,
          actual,
        })
        continue
      }
      const full = compatible.filter(({ text }) => text === visible)
      const group =
        full.find((entry) => prior.has(entry) || current.has(entry)) ??
        full.find((entry) => !seen.has(entry))
      if (!group) continue
      current.add(group)
      if (!seen.has(group)) seen.set(group, { atMs, ...actual })
    }
    prior = current
  }
  for (const group of expected) {
    if (!seen.has(group))
      record(group.rows[0].id, {
        issue: 'missing-complete-dialogue-draw',
        scene: group.scene,
        rows: group.rows,
      })
  }
  const observedOrder = [...seen.keys()].map(({ rows }) => rows[0].id)
  if (
    seen.size === expected.length &&
    !isDeepStrictEqual(
      observedOrder,
      expected.map(({ rows }) => rows[0].id),
    )
  )
    record('order', { issue: 'wrong-dialogue-order', observedOrder })
  return {
    status: findings.size ? 'rejected' : 'passed',
    findings: [...findings.values()],
    checked: expected.map((group) => ({
      scene: group.scene,
      rows: group.rows,
      expected: group.identity,
      firstComplete: seen.get(group) ?? null,
    })),
  }
}
