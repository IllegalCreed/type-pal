import assert from 'node:assert/strict'
import { dirname } from 'node:path'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { compareRenderedDialogue } from './rendered-dialogue-comparison.mjs'
import { presses } from './story-dialogue-paint.mjs'
import { caveTransfers } from './suzhou-cave-stage.mjs'
import { checkTyping } from './suzhou-dialogue-ink.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { compact, leader } from './suzhou-world-draws.mjs'
import { courtMotion } from './yangzhou-court-motion.mjs'
import { actorDraws, partyAt, wellBoundary } from './yangzhou-field-cast.mjs'
import { caseHandoff, mansionDay } from './yangzhou-mansion-compare.mjs'
import { changesFor } from './yangzhou-night-compare.mjs'
import { modalFrames } from './yangzhou-prison-dialogue.mjs'
import { scored } from './yangzhou-pursuit-compare.mjs'
import { trial } from './yangzhou-trial.mjs'

const confirm = 'confirm the fully drawn story page'
export async function trialSource() {
  const src = await sideSource({ ...trial, projectEntryFrames: wellBoundary }, [
    [14318, 14330, 's092'],
    [14553, 14576, 's084'],
    [14343, 14461, 's081'],
    [14465, 14551, 's081'],
  ])
  const groups = src.groups.slice()
  const [prompt] = groups.splice(23, 1)
  assert.deepEqual(
    [groups.length, prompt.rows.map((q) => q.id), src.commands[14486].operands],
    [34, ['dlg.4893'], [43515, 0, 0]],
  )
  return { ...src, groups, questions: { 14486: prompt } }
}
// The magistrate's last question is acknowledged by the choice itself.
// Check the panel and both scrolls before removing it from the list of
// pages which require an ordinary confirm.
function confession(ctx, source) {
  const { r, rows, steps } = ctx,
    game = r.engine === 'game'
  assert.equal(r.choices.length, 1)
  const [answer] = r.choices
  assert.deepEqual(
    [
      answer.id,
      answer.default.id,
      answer.default.selectedYes,
      answer.selected.id,
      answer.selected.selectedYes,
    ],
    ['confess', 1, false, 1, true],
  )
  const actions = [...steps.delivered].filter(([a]) => a.phase !== 'terminal-save')
  const ask = game ? 'Space' : 'Enter'
  const required = trial.visits.flatMap((v) =>
    Array(v.pages - (v.automatic ?? 0)).fill([v.id, ask, confirm]),
  )
  required.splice(
    23,
    0,
    ['in-court', 'ArrowRight', 'select Yes'],
    ['in-court', 'Enter', 'answer confess'],
  )
  assert.deepEqual(
    actions.map(([a]) => [a.phase, a.key, a.reason]),
    [['recover-gourd', ask, 'ask e1690'], ...required],
  )
  const keys = presses(r, steps.delivered, confirm)
  const arrow = actions[24][1],
    submit = actions[25][1]
  assert(
    keys[22].atMs < answer.default.atMs &&
      answer.default.atMs <= arrow.atMs &&
      arrow.atMs <= answer.selected.atMs &&
      answer.selected.atMs <= answer.atMs &&
      answer.atMs <= submit.atMs &&
      submit.atMs < keys[23].atMs &&
      keys.at(-1).atMs <= answer.endedAt,
  )
  const prompts = new Set(),
    overlay = new Set()
  const prompt = source.questions[14486]
  modalFrames(
    ctx,
    { ip: 14486 },
    { ...answer, startedAt: keys[22].atMs },
    source,
    submit.atMs,
    prompts,
    overlay,
  )
  const all = source.groups.slice()
  all.splice(23, 0, prompt)
  keys.splice(23, 0, submit)
  const painted = rows.filter((q) => !overlay.has(q))
  const show = painted.map((q) => ({ scene: q.world?.scene, atMs: q.atMs, slots: q.slots }))
  assert.deepEqual(compareRenderedDialogue(show, all, source.locale).findings, [])
  assert.equal(checkTyping(painted, all, keys, source.commands, game, [1, 3, 35]).length, 35)
  // The question has no confirm marker. Bind its last complete world
  // paint before the selection to the encoded split too.
  const last = painted.findLast((q) => prompts.has(q) && q.slots.length)
  assert(last && last.atMs <= submit.atMs)
  assert.deepEqual(
    last.slots.at(-1).lines,
    prompt.rows.map((q) => q.text),
  )
  const question = { ids: prompt.rows.map((q) => q.id), frame: last.id, atMs: last.atMs }
  return { plain: rows.filter((q) => !prompts.has(q)), painted, question }
}
const street = 's084',
  well = 's092',
  court = 's081'
const scenes = [well, street, court, street]
function transitions(config, rows) {
  const entryLanding = new Map([
    [14329, 14554],
    [14575, 14346],
  ])
  return caveTransfers(
    { ...config, entryLanding, heldPages: new Set([14329, 14575, 13042]) },
    rows,
    scenes,
    [
      [14329, [832, 1536]],
      [14575, [544, 288]],
      [13042, [1504, 1008]],
    ],
  )
}
function cast(ctx, _source, views, actors, pages) {
  const game = ctx.r.engine === 'game'
  const calls = interactiveRuns(ctx.story, game)
  assert.deepEqual(
    calls.map((q) => (game ? q.ip : q.author?.entity)),
    game ? [14318, 14553, 14343, 14577] : ['e1690', undefined, undefined],
  )
  const kit = caseHandoff(
    ctx,
    ['lin-yueru', 'li-xiaoyao'],
    ['li-xiaoyao'],
    [
      [well, 1690, 0],
      [well, 1692, 2],
      [well, 1694, 2],
      [well, 1695, 2],
      ['s089', 1649, 0],
      ['s091', 1680, 1],
      ...[1538, 1539, 1540].map((n) => [court, n, 0]),
    ],
  )
  const [find, arrest, hearing, streetAgain] = views[0].rooms
  const focus = compact(hearing, ({ row }) => {
    const li = leader(row)
    assert.deepEqual(li.position, [1504, 1008])
    return [li.asset, li.facing, li.frame]
  })
  assert.deepEqual(
    focus,
    [0, 1, 0, 1, 0, 1, 0].map((f) => [385, 'down', f]),
  )
  const bailiffs = Object.fromEntries(
    [1538, 1539, 1540, 1519].map((n) => [n, actorDraws(hearing, `e${n}`)]),
  )
  for (const [id, poses] of Object.entries(bailiffs)) {
    assert(poses.length >= 5, id)
    const actor = actors.get(court).get(`e${id}`)
    for (const [x, y] of poses) assert.deepEqual([x, y], [actor.x, actor.y])
  }
  const roles = [find, arrest, streetAgain, ...(ctx.fresh ? [views[1].rooms[0]] : [])].map(
    (room, i) => compact(room, ({ row }) => partyAt(row, i < 2 ? [7, 2] : [2])),
  )
  const guards = Array.from({ length: 6 }, (_, i) => actorDraws(arrest, `e${1593 + i}`))
  assert.deepEqual(guards, [
    [[576, 304, 'left', 3]],
    [[560, 248, 'down', 0]],
    [[592, 264, 'down', 0]],
    [[608, 304, 'left', 1]],
    [[528, 312, 'up', 2]],
    [[496, 296, 'up', 2]],
  ])
  const rounds = courtMotion(ctx, _source, hearing, pages)
  return {
    shared: { focus, roles, guards, bailiffs, kit },
    rounds,
    choice: ctx.r.choices[0],
    pages,
  }
}
export async function inspectTrial(ctx, source) {
  const log = await readEvidenceArtifact(dirname(ctx.side.report), ctx.r.presentation)
  assert.equal(log.binding.status, 'verified')
  const { painted, plain, question } = confession({ ...ctx, rendered: log.value }, source)
  const hearing = painted.find((q) => q.world?.scene === court).id
  const detail = inspectScene({ ...ctx, rows: painted }, source, {
    manualPages: plain,
    submissions: ctx.rows,
    heldAfter: [1, 3, 34],
    scenes,
    interactions: () => ctx.r.choices,
    ports: [],
    transitions,
    contacts: [[well, 'e1690', [122, 70, 0]]],
    lengths: [20, ...(ctx.fresh ? [1] : [])],
    ...scored({ ...ctx, rows: painted }, [81, 0, 31, 54]),
    active: changesFor(
      ctx,
      { e1690: [true, false], e1538: [true, false], e1539: [true, false], e1540: [true, false] },
      (id, row, _pass, fresh) => {
        const n = Number(id.slice(1))
        if (n === 1593 || n === 1598) return true
        if (n >= 1594 && n <= 1597) return !fresh && row.id < hearing
        if (n === 1609 || n === 1614) return false
        return mansionDay(id)
      },
    ),
    special: cast,
  })
  const { pages, witnesses } = detail.side
  assert(pages[22].atMs < question.atMs && question.atMs < pages[23].atMs)
  pages.splice(23, 0, question)
  detail.shared.pages.splice(23, 0, question.ids)
  witnesses.splice(24, 0, { id: question.ids[0], frame: question.frame })
  return detail
}
export async function compareTrial(g, r) {
  return compareSide(g, r, await trialSource(), inspectTrial)
}
