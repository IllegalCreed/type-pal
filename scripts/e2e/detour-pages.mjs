import assert from 'node:assert/strict'
import { dirname } from 'node:path'
import { verifyMenu } from './detour-menu.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { confirm, notice } from './mountain-dialogue.mjs'
import { compareRenderedDialogue } from './rendered-dialogue-comparison.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { foot, hasInk, sprite } from './story-world-frames.mjs'
import { checkSlotInk, checkTyping } from './suzhou-dialogue-ink.mjs'
import { modalFrames } from './yangzhou-prison-dialogue.mjs'
import { askKey } from './yangzhou-visits.mjs'

export function detourWindows(spec) {
  return spec.item
    ? spec.item === '290'
      ? [{ id: 'book-reply', first: 39753, last: 39756, scene: spec.start.scene, pages: 1 }]
      : spec.exit
        ? []
        : [{ id: spec.fragment, first: 38780, last: 38782, scene: spec.start.scene, pages: 0 }]
    : spec.visits
}

export function detourText({ spec, groups, locale }, windows) {
  const ordered = groups,
    manual = [],
    timed = []
  const questions = {}
  let offset = 0
  for (const v of windows) {
    const n = v.pages + Number(Boolean(v.item || v.money || v.decline || v.first === 38780))
    const pages = groups.slice(offset, offset + n)
    assert.equal(pages.length, n)
    offset += n
    let count = 0
    for (const g of pages) {
      assert(g.scene === v.scene && g.rows.every((p) => p.ip >= v.first && p.ip <= v.last))
      g.visit = v.id
      for (const p of g.rows)
        assert.equal(locale[p.id].replace(/<\/?yellow>/gu, ''), p.text, `L${p.ip}`)
      if (g.slot === 'narration') {
        assert(v.item || v.money || v.first === 38780)
        timed.push(g)
      } else if (g.rows[0].ip === 23517) {
        assert(v.decline)
        questions[23518] = g
      } else {
        manual.push(g)
        count++
      }
    }
    assert.equal(count, v.pages, v.id)
  }
  assert.equal(offset, groups.length)
  assert.equal(manual.length, spec.pages)
  return { ordered, manual, timed, questions }
}

function verifyNo(ctx, src, index, visit, run, prior, send, proof) {
  const { r, rows } = ctx
  const a = r.choices[index],
    p = a.default
  const token = r.engine === 'game' ? 23518 : index + 1
  assert.deepEqual(
    [a.id, a.owner, p.owner, p.id, p.selectedYes, a.selected],
    [visit.id, 2433, token, index + 1, false, p],
  )
  assert.deepEqual([a.before, a.after], [r.before, r.before])
  assert(
    prior.atMs <= run.prompt &&
      run.prompt <= p.atMs &&
      p.atMs <= a.atMs &&
      a.atMs <= send.atMs &&
      send.atMs <= run.stop &&
      run.stop <= a.endedAt,
  )
  const prompts = new Set()
  modalFrames(
    { ...ctx, rendered: proof.rendered },
    { ip: 23518 },
    { ...a, startedAt: prior.atMs },
    src,
    send.atMs,
    prompts,
    proof.overlay,
  )
  const last = rows.findLast((q) => prompts.has(q) && q.slots.length)
  assert(last && last.atMs >= prior.atMs && last.atMs <= send.atMs)
  checkSlotInk(last, [src.questions[23518]], r.engine === 'game')
  for (const q of prompts) proof.prompts.add(q)
  proof.answers.push({ id: a.id, frame: last.id, yes: false })
}

async function inputs(ctx, src, receipts) {
  const { r, steps, fresh, side, rows } = ctx,
    { spec } = src
  const game = r.engine === 'game'
  const story = [],
    terminal = []
  for (const pair of steps.delivered)
    (pair[0].phase === 'terminal-save' ? terminal : story).push(pair)
  assert.deepEqual(
    terminal.map(([a, e]) => [a.key, e.key]),
    fresh && game ? [['F5', 'F5']] : [],
  )
  const proof = { answers: [], overlay: new Set(), prompts: new Set(), typed: [], searches: [] }
  assert.deepEqual([r.battlePages, r.battlePlan, r.settlement], [[], [], []])
  assert.deepEqual(
    r.pages.map((q) => [q.id, q.scene]),
    src.manual.map((g) => [g.visit, g.scene]),
  )
  const choices = spec.visits.filter((v) => v.decline).length
  assert.equal(r.choices?.length ?? 0, choices)
  if (choices) {
    const log = await readEvidenceArtifact(dirname(side.report), r.presentation)
    assert.equal(log.binding.status, 'verified')
    proof.rendered = log.value
  }
  if (spec.item) {
    proof.menu = verifyMenu(ctx, src, story)
    if (spec.item === '290') proof.typed.push(story.at(-1)[1])
    return proof
  }
  assert.equal(r.itemUse, undefined)
  let cursor = 0
  const take = (scene, phase, key, reason) => {
    const [a, edge] = story[cursor++]
    assert.deepEqual(
      [a.scene, a.phase, a.key, a.reason, edge.key],
      [scene, phase, key, reason, key],
    )
    return edge
  }
  const key = askKey(r.engine)
  for (const [i, leg] of spec.walks.entries()) {
    const row = spec.rows[i]
    for (const battle of r.encounters.filter((e) => e.leg === leg.id)) {
      for (const _ of battle.screens)
        take(leg.scene, leg.id, 'Enter', 'confirm the displayed cave victory settlement')
    }
    if (row.turn) {
      const turn = take(leg.scene, leg.id, 'ArrowRight', 'turn toward e2822 on the blocked spur')
      assert.equal(row.owner, 2822)
      const release = ctx.story.inputs.find((e) => e.order > turn.order)
      assert(release && release.type === 'keyup' && release.key === turn.key)
      assert(release.order < story[cursor][1].order)
      const facing = ctx.story.events.filter(
        (e) =>
          e.kind === 'actor' &&
          e.id === 'party' &&
          e.order > turn.order &&
          e.order < release.order &&
          e.before &&
          e.before.facing !== e.state.facing,
      )
      assert.equal(facing.length, 1, 'blocked turn must be sampled while the key is down')
      const [change] = facing
      assert.deepEqual(change.before.position, change.state.position)
      assert.deepEqual(
        [change.before.facing, change.state.facing],
        [row.foot.facing, row.end.facing],
      )
      const before = rows.findLast((q) => q.atMs < turn.atMs && q.lit && !q.effects.battle)
      const after = rows.find(
        (q) =>
          q.atMs >= turn.atMs && q.atMs <= story[cursor][1].atMs && sprite(q)?.facing === 'right',
      )
      assert.deepEqual(
        [sprite(before).position, sprite(before).facing, sprite(after).position],
        [foot(row.foot.position), row.foot.facing, foot(row.foot.position)],
      )
    }
    for (const v of spec.visits.filter((v) => v.leg === i)) {
      const run = receipts[proof.searches.length]
      const ask = take(v.scene, v.id, key, `ask e${v.owner}`)
      assert.deepEqual([run.id, run.owner], [v.id, v.owner])
      assert(ask.atMs <= run.trigger && run.trigger <= run.start)
      const origin = rows.findLast((q) => q.atMs <= ask.atMs && q.lit && !q.effects.battle)
      assert.deepEqual(
        [origin.world.scene, sprite(origin).position, sprite(origin).facing],
        [v.scene, foot(v.at.position), v.at.facing],
      )
      let prior = ask
      for (let j = 0; j < v.pages; j++) {
        const down = take(v.scene, v.id, key, confirm)
        assert(prior.atMs < down.atMs && run.start <= down.atMs && down.atMs <= run.stop)
        proof.typed.push(down)
        prior = down
      }
      if (v.decline) {
        const send = take(v.scene, v.id, 'Enter', `answer ${v.id}`)
        verifyNo(ctx, src, proof.answers.length, v, run, prior, send, proof)
        proof.typed.push(send)
      }
      proof.searches.push({ id: v.id, at: ask.atMs, origin: origin.id })
    }
  }
  assert.equal(cursor, story.length)
  assert.equal(proof.answers.length, choices)
  return proof
}

export async function detourPages(ctx, src, receipts) {
  const { r, rows, steps, issue } = ctx
  const proof = await inputs(ctx, src, receipts)
  const { searches, overlay, typed, answers, menu, prompts } = proof
  const shown = rows.filter((q) => !q.effects.battle && !overlay.has(q))
  const timed = src.timed.map((g) => {
    if (!src.spec.visits.length) return notice({ ...ctx, rows: shown }, g)
    // Repeated copies of the same herb have identical IDs and text.
    // Restrict the interval with the two separate native Search actions.
    const i = searches.findIndex((s) => s.id === g.visit)
    const next = searches[i + 1]
    if (!next) assert(src.spec.visits[i].remove && i === src.spec.visits.length - 1)
    const stop = next?.at ?? shown.at(-1).atMs
    const part = shown.filter(
      (q) => q.atMs >= searches[i].at && (next ? q.atMs < stop : q.atMs <= stop),
    )
    const place = notice({ ...ctx, rows: part }, g)
    const end = part.find((q) => q.id === place.clear)
    assert(
      receipts[i].start <= place.atMs &&
        receipts[i].grant >= place.atMs &&
        receipts[i].grant <= end.atMs &&
        end.atMs <= stop,
    )
    return { ...place, owner: receipts[i].owner }
  })
  const clean = shown.filter((q) => !timed.some((t) => q.id >= t.frame && q.id < t.clear))
  const plain = clean.filter((q) => !prompts.has(q))
  const groups = src.ordered.filter((g) => g.slot !== 'narration')
  const keys = presses(r, steps.delivered, confirm)
  assert.deepEqual([keys.length, typed.length], [src.manual.length, groups.length])
  if (!src.ordered.length) assert(!shown.some(hasInk))
  else {
    const history = shown.map((q) => ({ scene: q.world?.scene, atMs: q.atMs, slots: q.slots }))
    assert.deepEqual(compareRenderedDialogue(history, src.ordered, src.locale).findings, [])
    assert.equal(
      checkTyping(clean, groups, typed, src.commands, r.engine === 'game', []).length,
      groups.length,
    )
  }
  const pages = src.manual.length
    ? inspectStoryDialogue(
        plain,
        r.pages,
        src.manual,
        src.commands,
        keys,
        r.engine,
        src.locale,
        issue,
      )
    : []
  assert.deepEqual(pages.length, src.manual.length)
  assert(pages.every((p) => Number.isInteger(p.frame)))
  return { pages, overlay, answers, timed, menu, searches }
}
