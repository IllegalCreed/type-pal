import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'

export const subtitle = (s) => s?.replace(/[\s"“”]/gu, '') ?? ''
export const speaker = (s) => s?.replace(/^spk\./u, '').replace(/∶$/u, '') ?? null
export function checkDialogue(spec, source, events, before, after, game) {
  const expected = (commands) =>
    commands
      .filter(({ op, text }) => op === 'showDialog' && !text.endsWith('∶'))
      .map(({ text }) => subtitle(text))
  const painted = (start, end) => {
    const pages = new Map()
    for (const event of events) {
      const box = event.box
      if (
        event.kind !== 'paint' ||
        event.order <= start ||
        event.order >= end ||
        !box?.text ||
        (!box.phase.startsWith('waiting') && box.phase !== 'auto-advance')
      )
        continue
      pages.set(JSON.stringify([box.at, box.id, box.page]), box)
    }
    return [...pages.values()].map(({ text, speaker: heading }) => ({
      text,
      speaker: speaker(heading),
    }))
  }
  const [beforeText, afterText] = [source.pre, source.post].map(expected)
  const pre = painted(before.trigger, before.battle)
  const post = painted(after.won, after.control)
  if (game && spec.disk.reward) {
    const notes = events.filter(
      ({ kind, order }) =>
        kind === 'reward-note-drawn' && order > after.won && order < after.control,
    )
    assert.equal(notes.length, 1, 'native victory reward line')
    post.unshift({ text: notes[0].text, speaker: null })
  }
  for (const [pages, texts, label] of [
    [pre, beforeText, 'before battle'],
    [post, afterText, 'after victory'],
  ]) {
    const displayed = subtitle(pages.map(({ text }) => text).join(''))
    assert.equal(displayed, texts.join(''), `native drawn dialogue ${label}`)
  }
  return { pre, post }
}

export function expectedDialoguePages(commands, initialSlot) {
  const pages = []
  let slot = initialSlot
  let portrait = null
  let name = null
  let lines = []
  const finish = () => {
    if (lines.length) pages.push({ slot, portrait, speaker: name, lines })
    lines = []
  }
  for (const command of commands) {
    if (command.op.startsWith('setDialogStyle')) {
      finish()
      slot = command.op.slice('setDialogStyle'.length).toLowerCase()
      portrait = command.arg0 || null
      name = null
    } else if (command.op === 'showDialog') {
      if (command.text.endsWith('∶')) {
        finish()
        name = speaker(command.text)
      } else lines.push(subtitle(command.text.replace(/~\d+$/u, '')))
    } else finish()
  }
  finish()
  return pages
}

export function checkOutsideDialogue(spec, source, draws, { trigger, launch, menu, won, control }) {
  const pairs = [
    { from: trigger, to: launch, commands: source.pre },
    { from: launch, to: menu, commands: source.turnStart },
    { from: won, to: control, commands: source.post },
  ]
  return pairs.flatMap(({ from, to, commands }) => {
    let lastAt = from.atMs
    const candidates = draws
      .filter(({ atMs, scene }) => scene === spec.scene && atMs >= lastAt && atMs < to.atMs)
      .flatMap(({ atMs, slots }) => slots.map((slot) => ({ ...slot, atMs })))
    return expectedDialoguePages(commands).map((page) => {
      const drawn = candidates.find(
        (slot) =>
          slot.atMs >= lastAt &&
          slot.slot === page.slot &&
          slot.portrait === page.portrait &&
          slot.portraitLayout === (page.portrait !== null) &&
          speaker(slot.speaker) === page.speaker &&
          isDeepStrictEqual(slot.lines.map(subtitle), page.lines),
      )
      assert(drawn, `missing draw of original dialogue ${JSON.stringify(page)}`)
      lastAt = drawn.atMs
      return { ...page, atMs: lastAt }
    })
  })
}
