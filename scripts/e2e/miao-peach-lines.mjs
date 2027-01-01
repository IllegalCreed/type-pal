import assert from 'node:assert/strict'
import { sideSource } from './baihe-side-evidence.mjs'
import { taoist } from './miao-peach-taoist.mjs'
import { confirm, notice } from './mountain-dialogue.mjs'
import { compareRenderedDialogue, dialogueCursorIssue } from './rendered-dialogue-comparison.mjs'
import { battleConfirm, closeSettlement, selectAction } from './shushan-pillar-dialogue.mjs'
import { timedGroup } from './shushan-pillar-source.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { hasInk, witness } from './story-world-frames.mjs'
import { checkSlotInk, checkTyping } from './suzhou-dialogue-ink.mjs'

const battlePlan = [
  [42705, 42715, 's181', 'story-battle', 2],
  [42726, 42731, 's181', null, 1],
]
// Publishing includes the timed challenge. Only the other two pages take input.
export const woodBattlePages = battlePlan.reduce((n, group) => n + group[4], 0)
const plan = [
  [27203, 27241, 's181', 'release-the-elder', 6],
  ...battlePlan,
  [27242, 27413, 's181', 'golden-bead', 28],
  [27553, 27676, 's183', 'village-farewell', 17],
  [27448, 27534, 's182', 'find-the-horn', 14],
]
export async function woodSource() {
  const src = await sideSource(taoist, plan)
  const { commands, groups } = src
  for (const g of groups) timedGroup(g, commands, {})
  const parts = plan.map(([start, end, scene, phase, count]) => {
    const pages = groups.filter((g) => g.rows[0].ip >= start && g.rows.at(-1).ip <= end)
    assert(pages.every((g) => g.scene === scene) && pages.length === count)
    return { phase, pages }
  })
  assert.deepEqual(
    parts.flatMap((p) => p.pages),
    groups,
  )
  assert.deepEqual(
    groups.filter((g) => g.pause).map((g) => [g.rows[0].ip, g.pause]),
    [
      [42727, 571],
      [27245, 1400],
    ],
  )
  const battleGroups = parts.slice(1, 1 + battlePlan.length).flatMap((p) => p.pages)
  assert.equal(battleGroups.length, woodBattlePages)
  const field = groups.filter((g) => !battleGroups.includes(g))
  assert.deepEqual(
    [
      field.length,
      field.filter((g) => !g.pause).length,
      battleGroups.filter((g) => !g.pause).length,
    ],
    [taoist.worldPages, taoist.pages, taoist.battlePages],
  )
  return { ...src, parts, battleGroups }
}
function inputs(ctx, parts) {
  const { r, steps } = ctx
  const key = r.engine === 'game' ? 'Space' : 'Enter'
  const expected = parts
    .filter((p) => p.phase && p.phase !== 'story-battle')
    .flatMap((p) => p.pages.filter((g) => !g.pause).map((g) => [p.phase, g.scene]))
  assert.deepEqual(
    r.pages.map((p) => [p.id, p.scene]),
    expected,
  )
  const actions = [...steps.delivered.keys()].filter((a) => a.phase !== 'terminal-save')
  const commands = actions.filter((a) => a.reason === selectAction)
  assert(commands.length >= r.battlePlan.length && r.battlePlan.length > 0)
  const manual = expected.map(([phase]) => [phase, key, confirm])
  const order = [
    ...manual.slice(0, 6),
    ...r.battlePages.map(() => ['story-battle', key, battleConfirm]),
    ...commands.map((c) => ['story-battle', c.key, selectAction]),
    ...r.settlement.map(() => ['story-battle', key, closeSettlement]),
    ...manual.slice(6),
  ]
  assert.deepEqual(
    actions.map((a) => [a.phase, a.key, a.reason]),
    order,
  )
  const field = presses(r, steps.delivered, confirm)
  const fight = presses(r, steps.delivered, battleConfirm)
  const rewards = presses(r, steps.delivered, closeSettlement)
  assert.deepEqual([field.length, fight.length, rewards.length], [64, 2, r.settlement.length])
  return { field, fight, rewards }
}
function challenge(ctx, g, complete) {
  const { rows, story, r } = ctx
  const end = rows.find((q) => q.id > complete.id && !hasInk(q))
  assert(end)
  const ms = end.atMs - complete.atMs
  assert(Math.abs(ms - g.pause) < 100, 'L42729 timed challenge')
  for (const q of rows.filter((q) => q.id >= complete.id && q.id < end.id)) {
    assert(q.effects.battle && !q.black && !q.dialogueWait)
    checkSlotInk(q, [g], r.engine === 'game')
    assert.deepEqual(q.slots, complete.slots)
  }
  assert(
    !story.inputs.some((c) => c.type === 'keydown' && c.atMs >= complete.atMs && c.atMs < end.atMs),
  )
  return { ...witness(complete), ids: g.rows.map((q) => q.id), ms, clear: end.id }
}
// L42729 is a timed speech in battle. L27245 is a timed world notice.
// Neither can be advanced with an extra key or counted as a normal page.
export function woodDialogue(ctx, src) {
  const { parts, groups, commands, locale } = src
  const { r, issue, rows } = ctx
  const game = r.engine === 'game'
  const { field, fight, rewards } = inputs(ctx, parts)
  const samples = rows.map((q) => {
    assert.equal(dialogueCursorIssue(q, q.marks), null)
    return {
      atMs: q.atMs,
      slots: q.slots,
      scene: q.world?.scene ?? (q.effects.battle ? 's181' : undefined),
    }
  })
  const audit = compareRenderedDialogue(samples, groups, locale)
  for (const finding of audit.findings)
    issue(
      finding.issue,
      rows.find((q) => q.atMs === finding.atMs),
      { finding },
    )
  const draw = (g) => {
    const stamp = audit.checked[groups.indexOf(g)].firstComplete?.atMs
    const row = rows.find((q) => q.atMs === stamp)
    assert(row && !row.black, `missing L${g.rows[0].ip}`)
    return row
  }
  const pages = [],
    battle = []
  let cursor = 0
  for (const { phase, pages: batch } of parts) {
    const manual = batch.filter((g) => !g.pause)
    if (!phase) {
      battle.push(challenge(ctx, batch[0], draw(batch[0])))
      continue
    }
    const combat = phase === 'story-battle'
    const bead = phase === 'golden-bead' ? notice(ctx, batch[0]) : undefined
    if (bead) pages.push(bead)
    const keys = combat ? fight : field.slice(cursor, cursor + manual.length)
    const snapshots = combat ? r.battlePages : r.pages.slice(cursor, cursor + manual.length)
    const first = draw(manual[0])
    // The first text after the timed item replaces it with no blank draw.
    const before = bead
      ? rows.find((q) => q.id === bead.clear)
      : rows.findLast((q) => q.id < first.id && !hasInk(q))
    assert(before && before.id <= first.id)
    const frames = rows.filter((q) => q.id >= before.id && q.atMs < keys.at(-1).atMs)
    const checked = inspectStoryDialogue(
      frames,
      snapshots,
      manual,
      commands,
      keys,
      r.engine,
      locale,
      issue,
    )
    assert(checked.every((p) => Number.isInteger(p.frame)))
    // A field confirmation can cut straight to the first battle picture.
    // Audit the two dialogue groups together, including every intervening
    // submission. Neither the old text nor its prompt can enter combat.
    if (combat) {
      const start = pages[0].frame
      const firstBattle = rows.find((q) => q.effects.battle)
      assert(start < firstBattle.id && firstBattle.id < first.id && !hasInk(firstBattle))
      const intro = rows.filter((q) => q.atMs < keys.at(-1).atMs)
      const whole = [...parts[0].pages, ...manual]
      const pressed = [...field.slice(0, cursor), ...keys]
      assert.equal(checkTyping(intro, whole, pressed, commands, game, []).length, whole.length)
    } else if (phase !== 'release-the-elder') {
      const tail = rows.find((q) => q.atMs >= keys.at(-1).atMs)
      const holds = phase === 'village-farewell' ? [manual.length] : []
      assert.equal(
        checkTyping([...frames, tail], manual, keys, commands, game, holds).length,
        manual.length,
      )
    }
    if (combat) battle.push(...checked)
    else {
      pages.push(...checked)
      cursor += manual.length
    }
  }
  assert.deepEqual([cursor, pages.length, battle.length], [64, 65, 3])
  return { pages, battle, rewards }
}
