import assert from 'node:assert/strict'
import { compareSide, sideSource } from './baihe-side-evidence.mjs'
import { detourCalls } from './detour-calls.mjs'
import { detourPages, detourText } from './detour-pages.mjs'
import { chests } from './detour-state.mjs'
import { fieldPatrol } from './miao-field-patrol.mjs'
import { forestContract } from './miao-fights.mjs'
import { travelKit } from './miao-home-compare.mjs'
import { treeDemon } from './miao-idle-strip.mjs'
import { afterSearch } from './miao-lockboxes.mjs'
import { marchField, marchMusic } from './miao-march-compare.mjs'
import { objectState, result } from './mountain-dialogue.mjs'
import { actorStage } from './shushan-pillar-script.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { inspectTowerBattles } from './tower-battle.mjs'

export async function boxSource(spec, contacts) {
  const { visits } = spec
  const source = await sideSource(
    spec,
    visits.map((v) => [v.first, v.last, v.scene]),
  )
  const { commands } = source
  assert.deepEqual(
    commands.slice(36505, 36508).map((c) => [c.opcode, ...c.operands]),
    [
      [20, 1, 0, 0],
      [5, 0, 0, 0],
      [71, 78, 0, 0],
    ],
  )
  const src = {
    ...source,
    ...detourText(source, visits),
    contacts,
    ambient: new Set(),
    fieldSounds: visits.filter((v) => v.notice).map(() => 78),
  }
  for (const [i, v] of visits.entries()) {
    const { scene, owner, stage, first, last, item, money, notice } = v
    const script = actorStage(src, [scene, owner, first, 'default', stage])
    const target = { scene, entity: `e${owner}` }
    const { rows, slot } = source.groups[i]
    const cue = { identity: { kind: 'narration' }, slot, rows: [{ text: rows[0].id }] }
    assert.equal(rows.length, 1)
    if (v.remove) {
      assert.deepEqual(
        [commands[first].opcode, commands[first].operands, commands[first + 1].opcode],
        [73, [65535, 0, 0], 5],
      )
      assert.deepEqual([slot, rows[0].text, rows[0].ip], ['narration', notice, first + 4])
      assert.deepEqual(script.body, [
        { kind: 'setEntityState', target, state: 0 },
        { kind: 'clearDialog' },
        { kind: 'wait', ms: 60 },
        { kind: 'playSound', asset: 'sound.pal.078' },
        { kind: 'dialog', cue: { ...cue, autoAdvance: 1400 } },
        { kind: 'giveItem', itemId: String(item) },
      ])
      continue
    }
    if (!notice) {
      assert.deepEqual([first, last, slot, rows[0].ip], [36509, 36511, 'center', 36510])
      assert.deepEqual(script.body, [{ kind: 'dialog', cue }])
      continue
    }
    assert.deepEqual([commands[first].opcode, commands[first].operands], [4, [36505, 0, 0]])
    assert.deepEqual([slot, rows[0].text, rows[0].ip], ['narration', notice, first + 2])
    assert.deepEqual([commands[last].resetTo, script.next], [36509, 'legacy-002'])
    assert.deepEqual(script.body, [
      { kind: 'setEntityFacing', target, facing: 'down' },
      { kind: 'setEntityFrame', target, frame: 1 },
      { kind: 'clearDialog' },
      { kind: 'wait', ms: 60 },
      { kind: 'playSound', asset: 'sound.pal.078' },
      { kind: 'dialog', cue: { ...cue, autoAdvance: 1400 } },
      money
        ? { kind: 'giveMoney', delta: money }
        : { kind: 'giveItem', itemId: String(item), ...(v.count > 1 ? { count: v.count } : {}) },
    ])
  }
  return src
}

// The sealed room contains only the two money grants. No combat can
// supply either increase. Require an independent script and cash receipt.
function quietVault(ctx, src) {
  const { spec, fieldSounds } = src
  const { roles, gameParty } = spec.fights
  assert.deepEqual(
    [spec.fragment, src.contacts[spec.fragment], ctx.r.encounters],
    ['191-vault', [], []],
  )
  assert.deepEqual(
    heroes(ctx.save, roles, gameParty),
    heroes(JSON.parse(ctx.original), roles, gameParty),
  )
  const events = ctx.recording.events
  assert(
    !events.some((e) =>
      ['prepared', 'trigger', 'battle-finished', 'command-menu-drawn'].includes(e.kind),
    ),
  )
  assert(!ctx.rows.some((q) => q.effects.battle))
  const cues = bindBattleSounds(events)
  for (const kind of ['requests', 'sounds'])
    assert.deepEqual(
      cues[kind].map((e) => e.asset),
      fieldSounds,
    )
  return { contacts: [], fights: [], witnesses: [], native: [], retired: [] }
}

function transactions(ctx, src, battle, catalogue) {
  const { spec } = src
  const { r } = ctx
  const roles = spec.fights.gameParty
  let current = travelKit(JSON.parse(ctx.original), roles)
  assert.deepEqual(r.before, current)
  let visit = 0
  let fight = 0
  for (const [i, leg] of spec.walks.entries()) {
    for (const e of r.encounters.filter((v) => v.leg === leg.id)) {
      const receipt = battle.native[fight++]
      assert.equal(receipt.actor, e.id)
      current.money += catalogue[Number(e.id.slice(1))].row[5]
      for (const [, , , item] of receipt.drops)
        if (item) current.inventory[item] = (current.inventory[item] ?? 0) + 1
      for (const [role, magic] of receipt.learned)
        if (role === 'li-xiaoyao') current.skills.push(magic)
      current.skills.sort()
    }
    for (const v of spec.visits.filter((v) => v.leg === i)) {
      const observed = r.searches[visit++]
      assert.deepEqual([observed.id, observed.owner, observed.before], [v.id, v.owner, current])
      current = afterSearch(current, v)
      assert.deepEqual(observed.after, current)
    }
  }
  assert.deepEqual(
    [visit, fight, current, r.after],
    [r.searches.length, r.encounters.length, r.after, travelKit(ctx.save, roles)],
  )
}

async function inspect(ctx, src) {
  const { spec } = src
  const { list } = forestContract(src)
  const battle =
    spec.fragment === '191-vault' ? quietVault(ctx, src) : inspectTowerBattles(ctx, src)
  const calls = detourCalls(ctx, src, battle, list)
  // First prove the native battle, defeated captions, full fade and
  // return. Only the remaining field frames belong to Search dialogue.
  const { views, paths, hidden, fights } = marchField(ctx, src, battle, [], calls.receipts)
  const field = ctx.rows.filter((q) => !hidden.has(q))
  const dialogue = await detourPages({ ...ctx, rows: field }, src, calls.receipts)
  const opened = chests(ctx, src, JSON.parse(ctx.original), dialogue, calls)
  for (const v of spec.visits.filter((q) => q.remove)) {
    const actor = src.scenes[v.scene].eventObjects.find((a) => a.id === v.owner)
    assert.equal(actor.spriteNum, 0)
    assert.deepEqual(
      [JSON.parse(ctx.original), ctx.save].map((s) =>
        objectState(s, v.scene, v.owner, actor.sState),
      ),
      [actor.sState, 0],
    )
    opened.push({ id: `e${v.owner}`, item: v.item })
  }
  const pages = [...dialogue.pages, ...dialogue.timed].sort((a, b) => a.frame - b.frame)
  assert.deepEqual(
    pages.map((p) => p.ids),
    src.groups.map((q) => q.rows.map((a) => a.id)),
  )
  transactions(ctx, src, battle, list)
  const music = marchMusic(ctx, src, battle)
  const shared = {
    music,
    paths,
    kit: ctx.r.after,
    encounters: battle.fights,
    contacts: battle.contacts,
    opened: opened.map((q) => [q.id, q.item, q.money]),
  }
  return result(
    ctx,
    spec,
    pages,
    shared,
    {
      ...calls,
      ...fieldPatrol(ctx, src, fights),
      ...(['190-south', '200-lamp', '202'].includes(spec.fragment)
        ? { pursuit: treeDemon(ctx, src, fights) }
        : {}),
      opened,
      music,
      searches: dialogue.searches,
      cast: views.map(({ visible, overlays }) => ({ visible, overlays })),
      battle: { pages: [], receipts: battle.native, retirements: battle.retired },
    },
    battle.witnesses,
  )
}
export async function compareLockboxes(spec, game, reforge, contacts) {
  return compareSide(game, reforge, await boxSource(spec, contacts), inspect)
}
