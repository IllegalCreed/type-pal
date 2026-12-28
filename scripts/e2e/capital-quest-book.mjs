import assert from 'node:assert/strict'
import { dirname } from 'node:path'
import { sideSource } from './baihe-side-evidence.mjs'
import { door, marketCalls, range, streetReturn } from './capital-market-evidence.mjs'
import { yingying } from './capital-yingying.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { confirm } from './mountain-dialogue.mjs'
import { compareRenderedDialogue } from './rendered-dialogue-comparison.mjs'
import { checkTyping } from './suzhou-dialogue-ink.mjs'
import { modalFrames } from './yangzhou-prison-dialogue.mjs'
import { askKey } from './yangzhou-visits.mjs'

const hook = (scene, first, last, behavior = 'default') => ({
  scene,
  owner: null,
  first,
  last,
  behavior,
})
const walkOut = [
  door('s108', 1997, 15619, 138, 96),
  door('s116', 2149, 15627, 168, 57),
  door('s115', 2135, 15635, 92, 27),
  { ...hook('s118', 17327, 17327), gameOnly: true },
  door('s118', 2162, 15653, 77, 7),
  hook('s114', 17192, 17193, 'legacy-001'),
  door('s114', 2123, 15661, 128, 26),
  streetReturn,
]
export const stairs = (up) =>
  up
    ? {
        ...door('s130', 2261, 15751, 86, 41),
        counts: [3],
        ips: [15751, ...range(36365, 36392), 15752, 15753, 15754],
      }
    : {
        ...door('s131', 2281, 15747, 83, 33),
        ips: [15747, ...range(36393, 36420), 15748, 15749, 15750],
      }
const address = door('s131', 2282, 15811, 57, 40)
function book(spec) {
  const talk = (id, leg, owner, first, last, pages, behavior = 'default', stage = 'initial') => {
    const at = spec.walks[leg].completion
    return { id, at, owner, first, last, pages, scene: at.scene, behavior, stage }
  }
  if (spec === yingying)
    return [
      ...walkOut,
      {
        ...talk('alms', 5, 1824, 17494, 17499, 0),
        choice: 17497,
        answer: { yes: true, delta: -10 },
      },
      {
        ...talk('enquire', 5, 1824, 17494, 17535, 9),
        choice: 17497,
        answer: { yes: false, delta: 0 },
        ips: [...range(17494, 17497), ...range(17500, 17535)],
      },
      talk('sigh', 5, 1824, 17536, 17537, 1, 'default', 'recovered-001'),
      { ...door('s100', 1819, 15759, 93, 32), last: 15773, touch: true, id: 'alone', pages: 1 },
      stairs(true),
      talk('directions', 8, 2293, 17546, 17549, 1, 'legacy-001'),
      address,
      talk('husband-message', 10, 2318, 17554, 17572, 5, 'legacy-001'),
      door('s134', 2317, 15815, 42, 9),
      { ...hook('s131', 17582, 17625, 'legacy-001'), touch: true, id: 'testimony', pages: 8 },
      talk('mercy', 11, 2294, 17627, 17631, 1),
    ]
  return [
    stairs(false),
    door('s130', 2260, 15755, 91, 48),
    streetReturn,
    { ...door('s100', 1823, 16331, 94, 34), last: 16333 },
    talk('truth', 3, 1824, 17632, 17700, 13, 'legacy-001'),
    talk('admit', 3, 1824, 17701, 17702, 1, 'legacy-001', 'beg-for-mercy'),
    { ...door('s100', 1819, 15774, 93, 32), last: 15779, stage: 'legacy-002' },
    { ...hook('s130', 15774, 15776, 'revisit'), reforgeOnly: true },
    stairs(true),
    { ...hook('s131', 17626, 17626), gameOnly: true },
    address,
    talk('thanks', 7, 2320, 17709, 17714, 1),
    talk('daughter', 7, 2320, 17715, 17717, 1, 'default', 'legacy-002'),
    talk('serve-tea', 8, 2321, 17703, 17706, 1),
    talk('silence', 8, 2321, 17707, 17708, 1, 'default', 'legacy-002'),
  ]
}

export async function questSource(spec, calls = book(spec)) {
  // 0x08 checkpoints the script and ends the current page before the
  // next showDialog. The second line is still part of the same interaction.
  const spans = calls
    .filter((v) => v.id)
    .flatMap(
      (v) =>
        v.spans ??
        (v.first === 17554
          ? [
              [17554, 17569, v.scene],
              [17570, 17572, v.scene],
            ]
          : [[v.first, v.last, v.scene]]),
    )
  const src = await sideSource(spec, spans)
  assert.equal(src.commands[17569].opcode, 8)
  const full = []
  for (const v of calls)
    if (v.id) {
      for (let i = 0; i < v.pages + Number(!!v.choice); i++) {
        const g = src.groups[full.length]
        assert(
          g.rows.every((q) => q.ip >= v.first && q.ip <= v.last),
          v.id,
        )
        full.push({ ...g, visit: v.id, question: !!v.choice && !i })
      }
    }
  assert.equal(full.length, src.groups.length)
  const groups = full.filter((g) => !g.question)
  assert.equal(groups.length, spec.pages)
  return { ...src, calls, groups, full }
}

export async function questInputs(ctx, source) {
  const { r, rows, steps } = ctx
  const game = r.engine === 'game',
    key = askKey(r.engine)
  const plan = source.calls.filter((v) => (game ? !v.reforgeOnly : !v.gameOnly))
  const runs = marketCalls(ctx, source, plan)
  const actions = [...steps.delivered].filter(([v]) => v.phase !== 'terminal-save')
  const prompts = new Set(),
    overlay = new Set(),
    asked = [],
    all = []
  const choices = r.choices ?? []
  let index = 0,
    page = 0
  const kit = structuredClone(r.before)
  const log = await readEvidenceArtifact(dirname(ctx.side.report), r.presentation)
  assert.equal(log.binding.status, 'verified')
  for (const [i, v] of plan.entries()) {
    if (!v.id) continue
    const run = runs[i]
    const take = (button, reason) => {
      const [a, d] = actions[index++]
      assert.deepEqual([a.scene, a.key, d.key, a.reason], [v.scene, button, button, reason])
      return d
    }
    let entry
    if (!v.touch) {
      entry = take(key, `ask e${v.owner}`)
      assert(entry.atMs <= run.at)
    }
    if (v.choice) {
      const n = asked.length
      // A paid transfer cannot control the old room again after Yes.
      // The adjacent choices bracket this charge, and both expose the
      // unchanged travel kit apart from the independent cash delta.
      const reported = choices[n]
      const choice = v.transfer
        ? { ...reported, startedAt: entry.atMs, endedAt: run.ended }
        : reported
      if (v.transfer) {
        assert.equal(choice.ip, v.choice)
        assert.deepEqual(choices[n - 1].after, kit)
        assert(choices[n - 1].endedAt <= choice.startedAt && run.ended <= choices[n + 1].startedAt)
      } else assert.deepEqual(choice.before, kit)
      const { default: first, selected } = choice
      for (const [item, yes] of [
        [first, false],
        [selected, v.answer.yes],
      ])
        assert.deepEqual(
          [item.owner, item.id, item.selectedYes],
          [game ? v.choice : n + 1, n + 1, yes],
        )
      assert(run.at <= run.prompt && run.prompt <= first.atMs)
      if (v.answer.yes) {
        const arrow = take('ArrowRight', 'select Yes')
        assert(
          first.atMs <= arrow.atMs && arrow.atMs <= selected.atMs && first.atMs < selected.atMs,
        )
      } else assert.deepEqual(first, selected)
      const end = take('Enter', `answer ${v.transfer ?? v.id}`)
      assert(selected.atMs <= choice.atMs && choice.atMs <= end.atMs && end.atMs <= run.ended)
      const prompt = source.full.find((x) => x.question && x.visit === v.id)
      assert.equal(prompt.rows.at(-1).ip, v.choice - 1)
      modalFrames(
        { ...ctx, rendered: log.value },
        { ip: v.choice },
        choice,
        { questions: { [v.choice]: prompt } },
        end.atMs,
        prompts,
        overlay,
      )
      const last = rows.findLast(
        (q) => prompts.has(q) && q.slots.length && q.atMs >= choice.startedAt,
      )
      assert(last && last.atMs <= end.atMs)
      asked.push({ id: v.id, frame: last.id })
      kit.money += v.answer.delta
      assert.deepEqual(v.transfer ? choices[n + 1].before : choice.after, kit)
      all.push(end)
    }
    for (let k = 0; k < v.pages; k++) {
      const d = take(key, confirm)
      assert(d.atMs > run.at && d.atMs <= run.ended)
      assert.equal(r.pages[page++].id, v.id)
      all.push(d)
    }
    if (v.first === 15759) kit.party = ['li-xiaoyao']
  }
  assert.deepEqual([page, index, asked.length], [r.pages.length, actions.length, choices.length])
  const painted = rows.filter((q) => !overlay.has(q))
  const display = painted.map((q) => ({ scene: q.world?.scene, atMs: q.atMs, slots: q.slots }))
  assert.deepEqual(compareRenderedDialogue(display, source.full, source.locale).findings, [])
  // L17497 confirms and clears the titleless box. A follow-up bottom
  // speaker must not retain the prompt, even though it belongs to the same visit.
  const ink = source.full.map((g) => (g.question ? { ...g, visit: `${g.visit}-question` } : g))
  assert.equal(
    checkTyping(painted, ink, all, source.commands, game, source.heldAfter ?? []).length,
    all.length,
  )
  return { runs, plan, asked, painted, plain: painted.filter((q) => !prompts.has(q)) }
}
