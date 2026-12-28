import assert from 'node:assert/strict'
import { dirname } from 'node:path'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { confirm, notice } from './mountain-dialogue.mjs'
import { compareRenderedDialogue } from './rendered-dialogue-comparison.mjs'
import { presses } from './story-dialogue-paint.mjs'
import { checkTyping } from './suzhou-dialogue-ink.mjs'
import { modalFrames } from './yangzhou-prison-dialogue.mjs'

export function assertExchangeChoice(ctx, answer, prompt, index) {
  // The observer numbers choices within a fragment. Game owns a prompt by
  // script address, Reforge by the queue token allocated since page load.
  const { r, priorSide } = ctx
  const id = index + 1
  const previous = r.mode === 'continuous' ? priorSide?.confirmRequests : 0
  const game = r.engine === 'game'
  if (!game) assert(Number.isSafeInteger(previous) && previous >= 0)
  const owner = game ? prompt : previous + id
  assert.equal(answer.ip, prompt)
  for (const [item, yes] of [
    [answer.default, false],
    [answer.selected, true],
  ])
    assert.deepEqual([item.owner, item.id, item.selectedYes], [owner, id, yes])
}

export async function exchangePages(ctx, source) {
  const { r, rows, steps } = ctx
  const { commands, notices, ordered, questions, stage } = source
  const answers = r.choices ?? []
  const timed = notices.map((g) => notice(ctx, g))
  const prompts = new Set(),
    overlay = new Set()
  const keys = presses(r, steps.delivered, confirm)
  const plans = stage.prompts ?? (stage.prompt ? [stage.prompt] : [])
  const game = r.engine === 'game'
  const asked = []
  assert.equal(answers.length, plans.length)
  if (plans.length) {
    const log = await readEvidenceArtifact(dirname(ctx.side.report), r.presentation)
    assert.equal(log.binding.status, 'verified')
    const actions = [...steps.delivered]
    const offsets = actions.flatMap(([a], i) => (a.reason === 'select Yes' ? [i] : []))
    assert.equal(offsets.length, plans.length)
    for (const [index, prompt] of plans.entries()) {
      const answer = answers[index]
      const { default: first, selected } = answer
      assertExchangeChoice(ctx, answer, prompt, index)
      const i = offsets[index]
      const [start, arrow, send, end] = actions.slice(i - 1, i + 3).map(([, edge]) => edge)
      assert(
        start.atMs < first.atMs &&
          first.atMs <= arrow.atMs &&
          arrow.atMs <= selected.atMs &&
          selected.atMs <= answer.atMs &&
          answer.atMs <= send.atMs &&
          send.atMs < end.atMs,
      )
      assert.deepEqual([arrow.key, send.key, commands[prompt].opcode], ['ArrowRight', 'Enter', 10])
      modalFrames(
        { ...ctx, rendered: log.value },
        { ip: prompt },
        { ...answer, startedAt: start.atMs, endedAt: end.atMs },
        source,
        send.atMs,
        prompts,
        overlay,
      )
      const last = rows.findLast((q) => prompts.has(q) && q.slots.length)
      assert(last && start.atMs <= last.atMs && last.atMs <= send.atMs)
      asked.push({ ids: questions[prompt].rows.map((x) => x.id), frame: last.id, atMs: last.atMs })
      keys.splice(ordered.filter((x) => x.slot !== 'narration').indexOf(questions[prompt]), 0, send)
    }
  }
  const painted = rows.filter((q) => !overlay.has(q))
  const texts = ordered.filter((g) => g.slot !== 'narration')
  const all = painted.map((q) => ({ scene: q.world?.scene, atMs: q.atMs, slots: q.slots }))
  assert.deepEqual(compareRenderedDialogue(all, ordered, source.locale).findings, [])
  const ordinary = painted.filter((q) => !timed.some((p) => q.id >= p.frame && q.id < p.clear))
  assert.equal(
    checkTyping(ordinary, texts, keys, commands, game, stage.heldAfter ?? []).length,
    texts.length,
  )
  const plain = ordinary.filter((q) => !prompts.has(q))
  return { painted, plain, timed, question: asked[0], asked }
}
