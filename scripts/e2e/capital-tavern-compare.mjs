import assert from 'node:assert/strict'
import { dirname } from 'node:path'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import {
  contacts,
  marketCalls,
  marketField,
  marketState,
  streetActive,
  tavernTransfers,
} from './capital-market-evidence.mjs'
import { ascend, tavernDoor } from './capital-shops-compare.mjs'
import { tavern } from './capital-tavern.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { confirm, notice } from './mountain-dialogue.mjs'
import { compareRenderedDialogue } from './rendered-dialogue-comparison.mjs'
import { checkTyping } from './suzhou-dialogue-ink.mjs'
import { modalFrames } from './yangzhou-prison-dialogue.mjs'
import { askKey } from './yangzhou-visits.mjs'

const versions = new Map([
  [20074, 'legacy-002'],
  [20096, 'legacy-003'],
  [20185, 'legacy-002'],
  [16280, 'legacy-002'],
])
const visits = tavern.visits.map((v) => {
  const entry = { ...v, stage: versions.get(v.first) ?? 'initial' }
  if (v.first === 20074) entry.answer = { yes: true, delta: -500 }
  if (v.owner === 2224) {
    const yes = v.id === 'accept-wine'
    entry.choice = 16223
    entry.answer = { yes, delta: yes ? -100 : 0 }
    if (!yes) entry.ips = [16220, 16221, 16222, 16223, 16219]
  }
  return entry
})
const plan = [tavernDoor, ...visits.slice(0, 8), ascend, ...visits.slice(8)]

async function bar(ctx, source, runs) {
  const { r, rows, steps } = ctx
  const { commands, locale } = source
  let cursor = 0
  const groups = visits.flatMap((v) => {
    const n = v.pages + Number(Boolean(v.choice)) + Number(v.first === 20074)
    const owned = source.groups.slice(cursor, cursor + n)
    cursor += n
    return owned.map((g) => {
      assert(g.rows.every((q) => q.ip >= v.first && q.ip <= v.last))
      return { ...g, visit: v.id }
    })
  })
  assert.equal(cursor, source.groups.length)
  const original = await readEvidenceArtifact(dirname(ctx.side.report), r.presentation)
  assert.equal(original.binding.status, 'verified')
  const game = r.engine === 'game'
  const [prompt, repeated] = groups.filter((g) => g.rows[0].ip === 16221)
  assert.deepEqual(prompt, { ...repeated, visit: prompt.visit })
  const [timed] = groups.filter((g) => g.slot === 'narration')
  assert.equal(timed.rows[0].ip, 20080)
  const paid = notice(ctx, timed)
  const actions = [...steps.delivered].filter(([a]) => a.phase !== 'terminal-save')
  const kit = structuredClone(r.before)
  const prompts = new Set(),
    overlay = new Set(),
    inputs = [],
    choices = []
  let index = 0,
    page = 0
  assert.deepEqual([r.choices.length, r.before.money], [2, 33224])
  for (const v of visits) {
    const run = runs[plan.indexOf(v)]
    const take = (key, reason) => {
      const [a, e] = actions[index++]
      assert.deepEqual(
        [a.phase, a.key, a.reason, e.key, a.scene],
        [v.id, key, reason, key, v.scene],
      )
      return e
    }
    const ask = take(askKey(r.engine), `ask e${v.owner}`)
    assert(ask.atMs <= run.at)
    if (v.first === 20074) kit.money -= 500
    if (v.choice) {
      const i = choices.length,
        answer = r.choices[i]
      const { default: first, selected, startedAt, endedAt } = answer
      const owner = game ? v.choice : i + 1
      assert.deepEqual([answer.id, answer.owner, answer.before], [v.id, v.owner, kit])
      for (const [a, yes] of [
        [first, false],
        [selected, v.answer.yes],
      ])
        assert.deepEqual([a.id, a.owner, a.selectedYes], [i + 1, owner, yes])
      assert(startedAt <= ask.atMs && run.at <= run.prompt && run.prompt <= first.atMs)
      if (v.answer.yes) {
        const arrow = take('ArrowRight', 'select Yes')
        assert(
          first.atMs <= arrow.atMs && arrow.atMs <= selected.atMs && first.atMs < selected.atMs,
        )
        kit.money -= 100
        kit.inventory[86] = (kit.inventory[86] ?? 0) + 1
      } else assert.deepEqual(first, selected)
      const end = take('Enter', `answer ${v.id}`)
      assert(
        selected.atMs <= answer.atMs &&
          answer.atMs <= end.atMs &&
          end.atMs <= run.ended &&
          run.ended <= endedAt,
      )
      modalFrames(
        { ...ctx, rendered: original.value },
        { ip: v.choice },
        answer,
        { questions: { 16223: prompt } },
        end.atMs,
        prompts,
        overlay,
      )
      assert.deepEqual(answer.after, kit)
      choices.push([v.id, v.answer.yes, kit.money, kit.inventory[86] ?? 0])
      inputs.push(end)
    }
    for (let n = 0; n < v.pages; n++) {
      const key = take(askKey(r.engine), confirm)
      assert(run.at < key.atMs && key.atMs <= run.ended)
      assert.equal(r.pages[page++].id, v.id)
      inputs.push(key)
    }
  }
  assert.deepEqual([index, page, kit], [actions.length, r.pages.length, r.after])
  const painted = rows.filter((q) => !overlay.has(q))
  const all = painted.filter((q) => !q.slots.some((s) => s.slot === 'narration'))
  const script = groups.filter((q) => q !== timed)
  const full = compareRenderedDialogue(
    all.map((q) => ({ scene: q.world?.scene, atMs: q.atMs, slots: q.slots })),
    script,
    locale,
  )
  assert.deepEqual(full.findings, [])
  assert.equal(checkTyping(all, script, inputs, commands, game, []).length, script.length)
  return {
    painted,
    paid,
    plain: all.filter((q) => !prompts.has(q)),
    manual: script.filter((q) => q !== prompt && q !== repeated),
    choices,
  }
}

export async function inspectCapitalTavern(ctx, source) {
  const runs = marketCalls(ctx, source, plan)
  const { painted, paid, plain, manual, choices } = await bar(ctx, source, runs)
  return inspectScene(
    { ...ctx, rows: painted },
    { ...source, groups: manual },
    {
      lengths: [34, 15, 7, 9, 14, 2, 18, 1],
      track: 53,
      ports: [15677, 15686],
      transferLegs: [0, 5],
      transitions: tavernTransfers,
      active: streetActive,
      contacts: contacts(plan),
      interactions: () => runs,
      submissions: ctx.rows,
      manualPages: plain,
      special(c, src, views, sources) {
        const { audit, city, path, steps, faces } = marketField(c, src, views, sources, true)
        return {
          shared: {
            state: marketState(c),
            path,
            stairFeet: steps,
            faces,
            choices,
            receipt: paid.ids,
          },
          audit,
          city,
          runs,
          choices,
          paid,
        }
      },
    },
  )
}
export async function compareCapitalTavern(g, r) {
  return compareSide(
    g,
    r,
    await sideSource(
      tavern,
      visits.map((v) => [v.first, v.last, v.scene]),
    ),
    inspectCapitalTavern,
  )
}
