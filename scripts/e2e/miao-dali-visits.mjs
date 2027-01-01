import assert from 'node:assert/strict'
import goods from '../../data/extracted/data/items.json' with { type: 'json' }
import shops from '../../data/extracted/data/stores.json' with { type: 'json' }
import authored from '../../projects/pal/content/shops.json' with { type: 'json' }
import { inspectShop } from './baihe-transactions.mjs'
import { forestAudio } from './miao-audio.mjs'
import { daliKit } from './miao-dali.mjs'
import { travelKit } from './miao-home-compare.mjs'
import { confirm, notice, objectState } from './mountain-dialogue.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { askKey } from './yangzhou-visits.mjs'

const items = new Map(goods.map((i) => [String(i.id), i]))
const catalogue = {
  16: [179, 185, 193, 205, 220, 244, 259, 162, 161],
  17: [207, 219, 243, 245, 232, 258, 156, 160],
  18: [148, 150, 144, 147, 131, 90, 91, 96, 157],
  19: [89, 101, 103, 107, 108, 131, 111, 90, 136],
}
function counter(entry, event, edges, kit, list, game) {
  const {
    service: { shop, select, price },
    id,
  } = event
  const inventory = shop ? catalogue[shop].map(String) : []
  if (shop) {
    assert.deepEqual(shops.find((s) => s.id === shop).items.map(String), inventory)
    assert.deepEqual(authored.find((s) => s.id === shop).items, inventory)
  }
  const item = items.get(select)
  assert.equal(select ? (shop ? item.price : -Math.floor(item.price / 2)) : 0, price)
  if (!shop && select) {
    assert.equal(items.get('144').flags.sellable, false)
    assert(list.includes('144') && list.includes('148'))
  }
  const result = inspectShop(
    entry,
    { ...event, ...event.service },
    edges,
    { stock: inventory, items },
    kit,
    list,
    game,
  )
  assert.equal(result.id, id)
  return result
}
function escort(save, solo) {
  if (!solo) return save
  // The absent member must be present in the reserve. His inventory,
  // equipment and trained statistics stay unchanged during the council.
  if (save.gs) {
    assert.deepEqual(save.gs.partyMembers, [4])
    return { gs: { ...save.gs, partyMembers: [4, 0] } }
  }
  const { world } = save
  assert.deepEqual(
    world.party.map((a) => a.id),
    ['anu'],
  )
  const off = world.reserve.filter((a) => a.id === 'li-xiaoyao')
  assert.equal(off.length, 1)
  return { world: { ...world, party: [...world.party, ...off] } }
}
// Anu goes upstairs alone. Li stays downstairs until the prisoner scene.
export function councilSolo(fragment, terminal) {
  return fragment === '226-elders' || fragment === (terminal ? '226' : '227')
}

export function fieldKit(ctx, src) {
  const prior = JSON.parse(ctx.original)
  const { fragment, dali } = src.spec
  const first = councilSolo(fragment, false),
    last = councilSolo(fragment, true)
  const roles = fragment === '193-direct-from-tree' ? [0, 4] : [4, 0]
  function kit(save, solo) {
    const stored = escort(save, solo)
    const s = travelKit(stored, roles)
    const party = heroes(stored, s.party, roles)
    if (solo) {
      s.party = ['anu']
      if (save.world) s.weapon = null
    }
    return { s, party }
  }
  const before = kit(prior, first),
    after = kit(ctx.save, last)
  assert.deepEqual(before.party, after.party)
  const expected = daliKit(before.s, dali)
  if (last && ctx.save.world) expected.weapon = null
  if (first && !last && ctx.save.world) {
    expected.weapon = before.party[1].equipment.weapon
    assert.equal(ctx.r.storedWeapon, expected.weapon)
  }
  assert.deepEqual([ctx.r.before, ctx.r.after, after.s], [before.s, expected, expected])
  assert.equal(ctx.story.final.money, expected.money)
  for (const e of dali.filter((v) => v.reward)) {
    const state = src.scenes[e.scene].eventObjects.find((a) => a.id === e.owner).sState
    assert(state > 0)
    assert.deepEqual(
      [prior, ctx.save].map((w) => objectState(w, e.scene, e.owner, state)),
      [state, 0],
    )
  }
  for (const e of dali.filter((v) => v.negative)) {
    const actor = src.scenes[e.scene].eventObjects.find((a) => a.id === e.negative)
    const state = actor.sState
    assert(state > 0)
    assert.equal(actor.triggerMode, 1)
    const [x, y] = e.at.position
    const distance = Math.abs((x - y) * 16 - actor.x) + 2 * Math.abs((x + y) * 8 - actor.y)
    assert(distance > 32)
    for (const side of [prior, ctx.save])
      assert.equal(objectState(side, e.scene, e.negative, state), state)
  }
  if (fragment === '242') {
    assert.equal(expected.inventory[266], 1)
    assert.equal(expected.inventory[276], 1)
    assert.equal(expected.inventory[275], undefined)
  }
  return { ...expected, weapon: before.party[roles.indexOf(0)].equipment.weapon }
}
export function checkVisits(ctx, src) {
  const { r, steps } = ctx
  const game = r.engine === 'game',
    key = askKey(r.engine)
  const delivered = [...steps.delivered].filter(([q]) => q.phase !== 'terminal-save')
  const old = JSON.parse(ctx.original)
  const notices = [],
    sales = [],
    blocks = [],
    list = (old.gs ?? old.world).inventory.map((v) => String(v.itemId))
  let kit = structuredClone(r.before)
  const take = (phase, reason) => {
    const [q, p] = delivered.shift()
    assert.deepEqual([q.phase, q.reason, q.key, p.key], [phase, reason, key, key])
    return p.atMs
  }
  const say = (id, n) => {
    for (let i = 0; i < n; i++) take(id, confirm)
  }
  const { ambient, emitted } = forestAudio(ctx, src, true)
  const effects = bindBattleSounds(ctx.recording.events)
  const sounds = effects.sounds.filter((v) => !ambient.has(v.cue))
  assert.deepEqual(
    sounds.map((v) => v.cue),
    effects.requests.filter((v) => !ambient.has(v.cue)).map((q) => q.cue),
  )
  const planned = src.spec.dali.flatMap((e) => (e.reward ? [78] : e.owner === 3488 ? [178] : []))
  assert.deepEqual(
    sounds.map((v) => v.asset),
    planned,
  )
  let sound = 0
  for (const v of src.spec.dali) {
    const { id, owner, service, arrival, pages, negative } = v
    const phase = src.spec.walks[v.leg].id
    if (negative) {
      take(phase, `out of reach e${negative}`)
      continue
    }
    if (!owner) continue
    if (service) {
      const q = r.shops[sales.length]
      const end = delivered.findIndex(([a]) => a.phase === id && a.reason === `leave ${id}`)
      assert(end >= 0)
      sales.push(counter(q, v, delivered.splice(0, end + 1), kit, list, game))
      say(id, service.farewellPages)
      continue
    }
    const start = v.touch ? null : take(phase, `ask e${owner}`)
    if (v.reward) {
      const stop = take(phase, `empty e${owner}`)
      const interval = ctx.rows.filter((r) => r.atMs >= start && r.atMs < stop)
      const [group] = src.fields.find((q) => q.e === v).pages
      const page = notice({ ...ctx, rows: interval }, group)
      const end = interval.find((r) => r.id === page.clear)
      const issued = sounds[sound++]
      assert(start <= issued.atMs && issued.atMs < end.atMs)
      notices.push({ ...page, owner })
      blocks.push([page.frame, page.clear])
      kit = daliKit(kit, [v])
      if (v.reward.item && !list.includes(String(v.reward.item))) list.push(String(v.reward.item))
      continue
    }
    if (owner === 3488) assert(sounds[sound++].atMs >= start)
    say(id, pages)
    if (arrival) say(`${id}-outside`, arrival)
  }
  assert.equal(sales.length, r.shops?.length ?? 0)
  assert.deepEqual(delivered, [])
  return { emitted, notices, sales, blocks }
}
