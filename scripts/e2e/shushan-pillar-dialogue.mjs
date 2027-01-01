import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { confirm, notice } from './mountain-dialogue.mjs'
import { compareRenderedDialogue } from './rendered-dialogue-comparison.mjs'
import { reunionCuts, rewardWindow } from './shushan-ming-pages.mjs'
import { mingRelease } from './shushan-ming-release.mjs'
import { closeReward } from './shushan-pillar-battle.mjs'
import { expectedRetained, inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { hasInk, witness } from './story-world-frames.mjs'
import { checkSlotInk, checkTyping } from './suzhou-dialogue-ink.mjs'

export const battleConfirm = 'confirm a fully presented battle page'
export const selectAction = 'select the planned action through the native menu'
export const closeSettlement = 'confirm an actually drawn settlement page'
const first = (group) => group.rows[0].ip
const ids = (group) => group.rows.map((row) => row.id)
function phase(group) {
  const ip = first(group)
  if (ip === 23940) return 'first-sight'
  if (ip === 23958) return 'recognition'
  if (ip >= 24060 && ip <= 24097) return 'return-to-tower'
  if (ip >= 24163 && ip <= 24612) return ip < 24579 ? 'escape-plan' : 'into-the-pool'
  if (ip === 24816) return 'all-seven'
  if (ip >= 27780 && ip <= 27920) return ip < 27806 ? 'awake' : 'the-remedy'
  if (ip === 27943) return 'remembering-yueru'
  if (ip >= 27961 && ip <= 28003) return 'the-masters'
  assert.fail(`No manual receiver at L${ip}`)
}

function inputs({ r, steps }, source) {
  const { spec, groups, battleGroups } = source
  const game = r.engine === 'game'
  const key = game ? 'Space' : 'Enter'
  const keys = [...steps.delivered.keys()].filter((a) => a.phase !== 'terminal-save')
  const ordinary = keys.filter((a) => a.phase !== 'story-battle')
  const commands = keys.filter((a) => a.phase === 'story-battle')
  const prompts = groups.filter((g) => !g.pause)
  assert.deepEqual(
    ordinary.map((a) => [a.phase, a.scene, a.reason, a.key]),
    [
      ...(!source.battleGroups.length
        ? [[spec.walks[0].id, spec.start.scene, `ask ${spec.actor}`, key]]
        : []),
      ...prompts.map((g) => [phase(g), g.scene, confirm, key]),
    ],
  )
  assert.deepEqual(
    r.pages.map((p) => [p.id, p.scene]),
    prompts.map((g) => [phase(g), g.scene]),
  )
  const field = presses(r, steps.delivered, confirm)
  const fight = presses(r, steps.delivered, battleConfirm)
  assert.deepEqual(
    [field.length, fight.length, r.battlePages.length],
    [prompts.length, battleGroups.filter((g) => !g.pause).length, fight.length],
  )
  const rewards = presses(r, steps.delivered, spec.dragon ? closeReward : closeSettlement)
  assert.equal(rewards.length, r.settlement.length)
  if (battleGroups.length) {
    const order = commands.map((c) => c.reason)
    const menu = order.filter((v) => v === selectAction)
    assert(menu.length >= r.battlePlan.length && r.battlePlan.length > 0)
    assert.deepEqual(order, [
      ...fight.map(() => battleConfirm),
      ...menu,
      ...rewards.map(() => closeSettlement),
    ])
  } else {
    assert.deepEqual(r.battlePlan, [])
    assert.deepEqual(
      commands.map((a) => [a.reason, a.key]),
      rewards.map(() => [closeReward, key]),
    )
  }
  return { field, fight, rewards }
}

function timedPage(ctx, group, draw, visible) {
  const body = group.rows.map((r) => r.text)
  if (first(group) === 24781) return notice(ctx, group)
  const stop = ctx.rows.find(
    (q) => q.id > draw.id && !q.slots.some((s) => s.slot === group.slot && same(s.lines, body)),
  )
  assert(stop, `timed dialogue never cleared at L${first(group)}`)
  const ms = stop.atMs - draw.atMs
  assert(ms >= group.pause - 95, `early timed dismissal L${first(group)} after ${ms} ms`)
  const until = draw.atMs + group.pause - 95
  assert(
    !ctx.story.inputs.some((k) => k.type === 'keydown' && k.atMs >= draw.atMs && k.atMs < until),
  )
  assert.equal(draw.dialogueWait, null)
  if (group.slot === 'narration') {
    assert.equal(group.rows.length, 1)
    assert.deepEqual(draw.marks, [['text', body[0], 168 - 8 * Array.from(body[0]).length, 50]])
    assert(Math.abs(ms - 1400) < 100)
  } else checkSlotInk(draw, visible, ctx.r.engine === 'game')
  return { ...witness(draw), ids: ids(group), slot: group.slot, ms, clear: stop.id }
}

// Compare every original page, including the timed pages on either side of
// the battle and the reward which Reforge may paint after battle-finished.
// Inspect each contiguous manual exchange against its actual key edges.
export function pillarDialogue(ctx, source) {
  const { groups, battleGroups } = source
  const planned = battleGroups.length
    ? [...groups.slice(0, 24), ...battleGroups, ...groups.slice(24)]
    : groups
  return mixedPages(ctx, source, planned, inputs(ctx, source))
}

// Each caller supplies execution order and the actual receiver of every
// input. Timed and confirmed pages share the same paint evidence.
export function mixedPages(ctx, source, planned, { field, fight, rewards }, typed = []) {
  const { groups, battleGroups, commands, locale } = source
  const { r, rows, issue } = ctx
  const reward = battleGroups.length ? rewardWindow(ctx, battleGroups.at(-1)) : null
  const samples = rows.map((q) => ({
    atMs: q.atMs,
    slots: q.slots,
    scene:
      q.world?.scene ??
      (q.effects.battle || (reward && q.id >= reward.start.id && q.id < reward.clear.id)
        ? 's145'
        : undefined),
  }))
  const audit = compareRenderedDialogue(samples, planned, locale)
  for (const finding of audit.findings)
    issue(
      finding.issue,
      rows.find((q) => q.atMs === finding.atMs),
      { finding },
    )
  const paints = new Map(rows.map((q) => [q.atMs, q]))
  const drawn = audit.checked.map((c, i) => {
    const q = paints.get(c.firstComplete?.atMs)
    assert(q && !q.black, `missing visible page L${first(planned[i])}`)
    return q
  })
  if (battleGroups.length) {
    reunionCuts(ctx, commands, planned, drawn)
    mingRelease(ctx, source, planned, drawn, field)
    const prompt = groups.filter((g) => !g.pause).findIndex((g) => g.rows.at(-1).ip === 24098)
    assert(prompt >= 0)
    const key = field[prompt]
    const entry = rows.find((q) => q.atMs >= key.atMs && q.effects.battle)
    assert(entry)
    for (const q of rows)
      if (q.atMs >= key.atMs && q.id <= entry.id)
        assert(!hasInk(q), 'retained reunion before battle')
  }
  const retained = expectedRetained(planned, commands)
  const pages = [],
    battle = []
  let ordinary = 0,
    combat = 0
  for (let i = 0; i < planned.length; ) {
    const group = planned[i]
    const isBattle = battleGroups.includes(group)
    const details = isBattle ? battle : pages
    if (reward && group === battleGroups.at(-1)) {
      assert.equal(drawn[i].id, reward.start.id)
      details.push({
        ...witness(reward.start),
        ids: ids(group),
        slot: group.slot,
        ms: reward.ms,
        clear: reward.clear.id,
      })
      i++
      continue
    }
    if (group.pause) {
      details.push(timedPage(ctx, group, drawn[i], [...retained[i], group]))
      i++
      continue
    }
    let j = i + 1
    while (
      j < planned.length &&
      !planned[j].pause &&
      planned[j].scene === group.scene &&
      isBattle === battleGroups.includes(planned[j])
    )
      j++
    const offset = isBattle ? combat : ordinary
    const batch = planned.slice(i, j)
    const keys = (isBattle ? fight : field).slice(offset, offset + batch.length)
    const snapshots = (isBattle ? r.battlePages : r.pages).slice(offset, offset + batch.length)
    const start = rows.findLast((q) => q.id < drawn[i].id && !hasInk(q))
    assert(start, `no clear before L${first(group)}`)
    const window = rows.filter((q) => q.id >= start.id && q.atMs < keys.at(-1).atMs)
    const inspected = inspectStoryDialogue(
      window,
      snapshots,
      batch,
      commands,
      keys,
      r.engine,
      locale,
      issue,
    )
    assert(inspected.every((p) => Number.isInteger(p.frame)))
    if (
      isBattle ||
      group.scene === 's153' ||
      group.scene === 's177' ||
      typed.includes(group.scene)
    ) {
      const at = keys.at(-1).atMs
      const crossing = source.heldTransfers?.find(
        ({ last }) => last === batch.at(-1).rows.at(-1).ip,
      )
      const destination = group.scene === 's153' && j === planned.length ? 's152' : crossing?.to
      const tail = isBattle ? [] : [rows.find((q) => q.atMs >= at)]
      if (destination) {
        // L24614 and L26310 freeze the outgoing page during the fade.
        // Check every submitted hold and the clean first transfer frame.
        const entry = rows.find((q) => q.atMs >= at && q.world?.scene === destination)
        assert(entry && !hasInk(entry))
        tail.splice(0, 1, ...rows.filter((q) => q.atMs >= at && q.id < entry.id))
        assert(tail.length && tail.every((q) => q.world?.scene === group.scene))
      }
      assert.equal(
        checkTyping(
          [...window, ...tail],
          batch,
          keys,
          commands,
          r.engine === 'game',
          destination ? [batch.length] : [],
        ).length,
        batch.length,
      )
    }
    details.push(...inspected)
    if (isBattle) combat += batch.length
    else ordinary += batch.length
    i = j
  }
  assert.deepEqual(
    [ordinary, combat, pages.length, battle.length],
    [field.length, fight.length, groups.length, battleGroups.length],
  )
  return { pages, battle, rewards }
}
