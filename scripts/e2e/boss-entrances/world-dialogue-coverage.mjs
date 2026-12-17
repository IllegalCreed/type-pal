import { isDeepStrictEqual } from 'node:util'
import { compareRenderedDialogue } from '../rendered-dialogue-comparison.mjs'
import { bindPresentedWorld } from './presented-world.mjs'

const text = (lines) => lines.join('').replace(/\s/gu, '')
const hasDialogue = (slots) =>
  slots.some(({ portrait, speaker, lines }) => portrait || speaker || text(lines))

function cueFrames(draws, row) {
  const full = text(row.rows.map(({ text: line }) => line))
  const start = draws.findIndex(({ atMs }) => atMs === row.firstComplete?.atMs)
  if (start < 0) return null
  const end = draws.findIndex(
    ({ slots }, index) => index > start && !slots.some((slot) => text(slot.lines) === full),
  )
  return {
    from: draws[start],
    until: draws[end],
  }
}

function castAt(frame, actors) {
  const [left, top] = frame.camera
  return Object.fromEntries(
    actors.map((id) => {
      const actor = frame.actors[id]
      if (!actor) return [id, null]
      const [x, y, w, h] = actor.rect
      if (x + w <= left || y + h <= top || x >= left + 320 || y >= top + 200) return [id, null]
      return [id, [actor.asset, actor.position, actor.facing, actor.frame]]
    }),
  )
}

function readCues(proof, draws, actors, frames) {
  return (proof.checked ?? []).map((row) => {
    const time = cueFrames(draws, row)
    const views = []
    if (time && actors.length) {
      const { from, until } = time
      for (const frame of frames) {
        if (!(frame.renderId >= from.renderId && frame.renderId < (until?.renderId ?? Infinity)))
          continue
        const cast = castAt(frame, actors)
        const view = { leader: frame.leader, camera: frame.camera, cast }
        if (!isDeepStrictEqual(view, views.at(-1)?.view))
          views.push({
            order: frame.order,
            atMs: frame.atMs,
            renderId: frame.renderId,
            view,
          })
      }
    }
    return {
      cue: row.rows[0].id,
      source: row.rows.map(({ ip }) => ip),
      firstComplete: row.firstComplete,
      views,
    }
  })
}

function dialogueSpans(draws, endAtMs) {
  const spans = []
  let start
  for (const draw of draws) {
    if (hasDialogue(draw.slots)) start ??= draw.atMs
    else if (start !== undefined) {
      spans.push({ startAtMs: start, endAtMs: draw.atMs })
      start = undefined
    }
  }
  if (start !== undefined) spans.push({ startAtMs: start, endAtMs })
  return spans
}

function inspectWorldFrames(frames, bindings, draws, end) {
  const spans = dialogueSpans(draws, end)

  const issues = []
  if (!frames.length)
    return { issues: [{ issue: 'missing-continuous-world-frames' }], spans, checkedFrames: 0 }
  const gap = frames.find((frame, i) => i > 0 && frame.renderId !== frames[i - 1].renderId + 1)
  if (gap) issues.push({ issue: 'missing-submitted-world-frame', at: gap })
  const dialogue = frames.filter((frame) => frame.dialogue)
  if (!dialogue.length) issues.push({ issue: 'missing-dialogue-on-submitted-world-frames' })
  for (const span of spans) {
    if (!dialogue.some(({ atMs }) => atMs >= span.startAtMs && atMs < span.endAtMs))
      issues.push({ issue: 'missing-native-dialogue-span', ...span })
  }
  const frameIds = new Set(dialogue.map(({ renderId }) => renderId))
  const missingDraw = draws.find(
    ({ renderId, slots }) => hasDialogue(slots) && !frameIds.has(renderId),
  )
  if (missingDraw) issues.push({ issue: 'unbound-dialogue-draw', at: missingDraw })
  const firstBad = dialogue.find((frame) => !frame.backdrop || !bindings.has(frame))
  if (firstBad) issues.push({ issue: 'missing-painted-dialogue-background', at: firstBad })
  const hidden = dialogue.find(({ backdrop }) => backdrop && (backdrop.dark || !backdrop.textured))
  if (hidden) issues.push({ issue: 'dialogue-background-hidden', at: hidden })
  const renderedSpans = []
  let previous
  for (const frame of frames) {
    if (frame.dialogue) {
      if (!previous?.dialogue)
        renderedSpans.push({ startAtMs: frame.atMs, endAtMs: frame.atMs + 1 })
      else renderedSpans.at(-1).endAtMs = frame.atMs + 1
    }
    previous = frame
  }
  return { issues, spans: renderedSpans, checkedFrames: dialogue.length }
}

/** Source cue groups are the denominator. Only submitted dialogue frames witness poses. */
export function inspectWorldDialogueCoverage({
  phase,
  scene,
  start,
  end,
  expected,
  actors = [],
  events,
  draws,
  locale,
  background,
}) {
  const inWindow = (row) => row.scene === scene && row.atMs >= start && row.atMs < end
  const dialogue = draws.filter(inWindow)
  const proof = compareRenderedDialogue(dialogue, expected, locale)
  const issues = [...proof.findings]
  const frames = background
    ? events.filter((event) => event.kind === 'world-render' && inWindow(event))
    : []
  const bindings = bindPresentedWorld(background ? events : [])
  const visibleFrames = frames.flatMap((frame) => {
    const { backdrop, renderId, atMs, dialogue } = frame
    const drawing = bindings.get(frame)
    return dialogue && drawing && backdrop?.textured && !backdrop.dark
      ? [{ ...drawing, renderId, atMs }]
      : []
  })
  const cues = readCues(proof, dialogue, actors, visibleFrames)
  for (const cue of cues)
    if (actors.length && cue.firstComplete && !cue.views.length)
      issues.push({ issue: 'missing-key-actor-draw', cue: cue.cue })
  let backdrop
  if (background) {
    backdrop = inspectWorldFrames(frames, bindings, dialogue, end)
    issues.push(...backdrop.issues)
  }
  return {
    phase,
    scene,
    expectedPages: expected.length,
    cues,
    backdrop,
    issues: issues.map((issue) => ({ phase, scene, ...issue })),
  }
}

export function compareWorldDialogueCast(game, reforge) {
  const issues = []
  for (const [index, expected] of game.cues.entries()) {
    const actual = reforge.cues[index]
    if (!expected.views.length || !actual?.views.length) continue
    if (
      !isDeepStrictEqual(
        expected.views.map(({ view }) => view),
        actual.views.map(({ view }) => view),
      )
    )
      issues.push({
        phase: game.phase,
        scene: game.scene,
        issue: 'different-drawn-dialogue-formation',
        cue: expected.cue,
        expected: expected.views,
        actual: actual.views,
      })
  }
  return issues
}
