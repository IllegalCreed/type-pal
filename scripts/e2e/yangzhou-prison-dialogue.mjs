import assert from 'node:assert/strict'
import { compareRenderedDialogue } from './rendered-dialogue-comparison.mjs'
import { assertPromptFrames } from './side-stories/city-prompt.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { checkTyping } from './suzhou-dialogue-ink.mjs'

const confirm = 'confirm the fully drawn story page'

// The DOM key edge precedes the VM consuming the choice. In between, RAF
// can resubmit the selected scrolls. Only that exact submitted image, up
// to the same script's first continuation, belongs to the question.
export function confirmDismissal(frames, causes, answer, end) {
  const next = frames.findIndex((row) => row.atMs >= end)
  assert(next > 0)
  if (frames[next].painted) return end
  const prompt = causes.findLast(
    (c) =>
      c.atMs <= answer.default.atMs &&
      c.phase === 'command' &&
      c.occurrence?.command.kind === 'confirm',
  )
  assert(prompt && prompt.atMs >= answer.startedAt)
  const resumed = causes.find(
    (c) => c.order > prompt.order && c.runId === prompt.runId && c.phase === 'command',
  )
  assert(resumed && resumed.atMs >= end && resumed.atMs <= answer.endedAt)
  const selected = frames.find((row) => row.atMs >= answer.selected.atMs)
  assert(selected && selected.atMs < answer.atMs && !selected.painted)
  let until = end
  for (let i = next; i < frames.length && !frames[i].painted; i++) {
    const frame = frames[i]
    assert(frame.atMs < resumed.atMs, 'choice remained after continuation')
    assert.deepEqual(
      frame,
      { ...selected, id: frame.id, atMs: frame.atMs },
      'changed selection paint',
    )
    until = resumed.atMs
  }
  return until
}

export function modalFrames(ctx, t, answer, source, end, prompts, overlay) {
  const { r, rows, rendered } = ctx
  assertPromptFrames({ engine: r.engine, rendered }, answer, answer, [source.questions[t.ip]])
  const until =
    r.engine === 'game' ? end : confirmDismissal(rendered.frames, ctx.story.causes, answer, end)
  for (const row of rows) if (row.atMs >= answer.startedAt && row.atMs < until) prompts.add(row)
  if (r.engine === 'game') return
  // Reforge keeps a copy of the last world paint beneath both scrolls.
  let at = rows.findIndex((v) => v.atMs >= answer.default.atMs)
  assert(at > 0)
  while (at > 0 && !rows[at - 1].painted) at--
  assert(at > 0 && rows[at - 1].atMs >= answer.startedAt)
  while (rows[at]?.atMs < until) {
    const row = rows[at++]
    assert(
      !row.painted &&
        !row.world &&
        !row.black &&
        !row.fading &&
        !row.slots.length &&
        !row.marks.length,
    )
    assert(!overlay.has(row))
    overlay.add(row)
  }
}

export function prisonDialogue(ctx, source, runs) {
  const { r, rows, steps, issue } = ctx
  const { spec, commands, locale, groups, thief } = source
  const game = r.engine === 'game',
    ask = game ? 'Space' : 'Enter'
  const actions = [...steps.delivered].filter(([a]) => a.phase !== 'terminal-save')
  const keys = presses(r, steps.delivered, confirm)
  assert.deepEqual([r.pages.length, keys.length, r.battlePages], [groups.length, groups.length, []])
  const kit = structuredClone(r.before)
  const typed = [],
    inputs = [],
    choices = [],
    overlay = new Set(),
    prompts = new Set()
  let pos = 0,
    page = 0
  assert.equal(r.choices.length, thief ? 2 : 3)
  const turns = runs.filter((q) => q.visit)
  for (const [i, t] of spec.visits.entries()) {
    const run = turns[i]
    const take = (phase, key, reason) => {
      const [action, edge] = actions[pos++]
      assert.deepEqual(
        [action.scene, action.phase, action.key, edge.key, action.reason],
        [t.scene, phase, key, key, reason],
      )
      return edge
    }
    assert.equal(run.visit, t.id)
    const phase = t.ip ? t.id : i === 2 || i === 4 ? spec.visits[i - 1].id : spec.walks[t.leg].id
    const request = t.automatic ? undefined : take(phase, ask, `ask e${t.owner}`)
    if (request) assert(request.atMs <= run.at)
    if (t.ip) {
      const index = choices.length,
        answer = r.choices[index]
      const { before, after, selected, startedAt, endedAt } = answer
      const first = answer.default,
        owner = game ? t.ip : index + 1
      assert.deepEqual(
        [
          answer.id,
          answer.owner,
          first.owner,
          selected.owner,
          first.id,
          selected.id,
          first.selectedYes,
          selected.selectedYes,
        ],
        [t.id, t.owner, owner, owner, index + 1, index + 1, false, t.yes],
      )
      assert.deepEqual(before, kit)
      assert(
        startedAt <= (request?.atMs ?? run.at) && run.at <= run.prompt && run.prompt <= first.atMs,
      )
      if (t.yes) {
        const arrow = take(phase, 'ArrowRight', 'select Yes')
        assert(
          first.atMs <= arrow.atMs && arrow.atMs <= selected.atMs && first.atMs < selected.atMs,
        )
      } else assert.deepEqual(selected, first)
      const submit = take(phase, 'Enter', `answer ${t.id}`)
      assert(
        selected.atMs <= answer.atMs &&
          answer.atMs <= submit.atMs &&
          submit.atMs <= run.ended &&
          run.ended <= endedAt,
      )
      modalFrames(ctx, t, answer, source, submit.atMs, prompts, overlay)
      typed.push(source.questions[t.ip])
      inputs.push(submit)
      kit.money += t.delta
      assert(kit.money >= 0)
      assert.deepEqual(after, kit)
      choices.push([t.id, t.yes, kit.money])
    }
    for (let k = 0; k < t.pages; k++) {
      const key = take(t.id, ask, confirm)
      assert.deepEqual({ key: key.key, atMs: key.atMs }, keys[page])
      assert.deepEqual([r.pages[page].scene, r.pages[page].id], [t.scene, t.id])
      assert(run.at < key.atMs && key.atMs <= run.ended, `${t.id} page ${k}`)
      typed.push(groups[page++])
      inputs.push(key)
    }
  }
  assert.equal(pos, actions.length)
  assert.equal(page, groups.length)
  assert.deepEqual(r.after, kit)
  assert.deepEqual(
    choices.map(([id, yes, money]) => [id, yes, money - r.before.money]),
    thief
      ? [
          ['outer-paid', true, -100],
          ['inner-paid', true, -400],
        ]
      : [
          ['outer-denied', false, 0],
          ['outer-paid', true, -100],
          ['inner-exempt', false, -100],
        ],
  )
  const plain = rows.filter((q) => !prompts.has(q))
  const painted = rows.filter((q) => !overlay.has(q))
  const pages = inspectStoryDialogue(
    plain,
    r.pages,
    groups,
    commands,
    keys,
    r.engine,
    locale,
    issue,
  )
  const full = compareRenderedDialogue(
    painted.map((q) => ({ scene: q.world?.scene, atMs: q.atMs, slots: q.slots })),
    typed,
    locale,
  )
  assert.deepEqual(full.findings, [])
  const ink = checkTyping(painted, typed, inputs, commands, game, [])
  assert.equal(ink.length, typed.length)
  return { pages, choices, painted, kit }
}
