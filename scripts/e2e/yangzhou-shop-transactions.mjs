import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { sideSource } from './baihe-side-evidence.mjs'
import { inspectShop } from './baihe-transactions.mjs'
import { repoRoot, sha256 } from './browser-journey.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { shops } from './yangzhou-shops.mjs'

const files = [
  'data/extracted/data/stores.json',
  'data/extracted/data/items.json',
  'projects/pal/content/shops.json',
  'projects/pal/content/items.json',
]
export async function yangzhouShopSource(spec = shops) {
  const source = await sideSource(
    spec,
    spec.visits.map(({ first, last, at }) => [first, last, at.scene]),
  )
  const bytes = await Promise.all(files.map((f) => readFile(resolve(repoRoot, f))))
  const hashes = new Map(files.map((name, i) => [name, sha256(bytes[i])]))
  const [original, items, stores, prices] = bytes.map((v) => JSON.parse(v))
  const stock = new Map()
  for (const { shop, mode, select, price, first, last, menu = last - 1 } of spec.visits) {
    const buy = mode === 'buy'
    assert.deepEqual(source.commands[menu], {
      ...(menu === first ? { label: `L_${menu}` } : {}),
      op: 'raw',
      opcode: buy ? 38 : 39,
      operands: [shop, 0, 0],
    })
    if (buy) {
      const products = original.find((v) => v.id === shop).items.map(String)
      assert.deepEqual(stores.find((v) => v.id === shop).items, products)
      assert(products.includes(select))
      stock.set(shop, products)
    }
    const item = prices.find((v) => v.id === select)
    assert.equal(buy ? item.buyPrice : item.sellPrice, price)
  }
  return { ...source, hashes, stock, goods: new Map(items.map((v) => [String(v.id), v])) }
}

// Game retains exhausted slots. Their presence determines which physical
// key sequence reaches the charm, even when both bags have the same counts.
function travelKit(s, game) {
  const roles = s.PlayerRolesRuntime
  if (game) assert.deepEqual(s.partyMembers, [0, 2])
  return {
    money: game ? s.dwCash : s.money,
    inventory: Object.fromEntries(
      s.inventory.filter((v) => v.count > 0).map((v) => [v.itemId, v.count]),
    ),
    party: game ? ['li-xiaoyao', 'lin-yueru'] : s.party.map((v) => v.id),
    skills: (game
      ? roles.rgwMagic
          .map((row) => row[0])
          .filter(Boolean)
          .map(String)
      : s.learnedSkills['li-xiaoyao']
    ).toSorted(),
    weapon: game ? String(roles.rgwEquipment[3][0]) : s.party[0].equipment.weapon,
  }
}

const transfers = new Map([
  [0, [1723, 12986]],
  [2, [1548, 12994]],
  [4, [1767, 13025]],
  [5, [1549, 12998]],
  [7, [1768, 13029]],
])
function checkCall(game, story, call, source, i) {
  const turn = shops.visits.find((v) => v.leg === i)
  const [owner, first] = turn ? [turn.owner, turn.first] : transfers.get(i)
  const scene = shops.walks[i].scene
  const run = call.runId
  assert.equal(call.scene, scene)
  const chain = story.causes.filter((c) => c.runId === run)
  const issued = chain.filter((c) => c.phase === 'command')
  if (game) {
    for (const c of issued) {
      assert.deepEqual([c.actor, c.channel, c.command], [owner, 'trigger', source.commands[c.ip]])
    }
    const actual = issued.map((c) => c.ip).filter((ip, j, a) => ip !== a[j - 1])
    const last = turn?.last ?? first + 3
    assert.deepEqual(
      actual,
      Array.from({ length: last - first + 1 }, (_, n) => first + n),
    )
    return { owner, run, actual, opened: issued.at(-2).atMs, ended: issued.at(-1).atMs }
  }
  const { entity, behavior, channel } = call.author
  assert.deepEqual(
    [entity, behavior, channel, call.stage],
    [`e${owner}`, 'default', 'trigger', 'initial'],
  )
  const done = chain
    .filter((v) => v.phase === 'leaf-completed')
    .map((v) => v.occurrence.command.command)
  assert.deepEqual(
    issued.map((v) => v.occurrence.command.command),
    done,
  )
  if (turn) {
    assert.deepEqual(
      done.map((v) => v.kind),
      ['dialog', 'clearDialog', 'openShop'],
    )
    assert.deepEqual(done.at(-1), { kind: 'openShop', mode: turn.mode, shop: turn.shop })
  } else {
    assert.deepEqual(
      done.map((v) => [v.kind, v.scene, v.transition.evidenceId]),
      [['loadScene', shops.walks[i].completion.scene, `pal-load-scene-${first}`]],
    )
  }
  const end = chain.at(-1)
  assert.deepEqual([end.phase, end.resolved, end.aborted], ['run-ended', true, false])
  return { owner, run, stage: call.stage, opened: issued.at(-1).atMs, ended: end.atMs }
}

export function inspectYangzhouShops(ctx, source) {
  const { r, story, fresh, steps, save } = ctx
  const game = r.engine === 'game'
  for (const [file, digest] of source.hashes) {
    assert(r.dependencies.definition.declared.includes(file))
    assert.equal(r.hashes[file], digest)
  }
  const previous = JSON.parse(ctx.original)
  const start = game ? previous.gs : previous.world
  const end = game ? save.gs : save.world
  const kit = travelKit(start, game)
  assert.deepEqual(kit.party, ['li-xiaoyao', 'lin-yueru'])
  const ids = start.inventory.map((v) => String(v.itemId))
  for (const id of new Set([...ids, ...[...source.stock.values()].flat()])) {
    const item = source.goods.get(id)
    const v = source.items.find((x) => x.id === id)
    assert.deepEqual(
      [v.name, v.buyPrice, v.sellable, v.sellPrice],
      [item._name, item.price, item.flags.sellable, Math.floor(item.price / 2)],
    )
  }
  const calls = interactiveRuns(story, game)
  if (fresh) assert.deepEqual(interactiveRuns(fresh, game), [])
  assert.equal(calls.length, shops.walks.length)
  assert.equal(new Set(calls.map((v) => v.runId)).size, calls.length)
  const runs = calls.map((c, i) => checkCall(game, story, c, source, i))
  const edges = [...steps.delivered]
  if (game && fresh) assert.equal(edges.pop()[0].key, 'F5')
  let last = r.markers.start.atMs
  assert.equal(r.shops.length, shops.visits.length)
  const sales = r.shops.map((entry, i) => {
    const turn = shops.visits[i]
    const { openedAfter, closedAt, draws } = entry
    assert(last <= openedAfter && openedAfter < closedAt)
    last = closedAt
    const next = edges.findIndex(([, edge]) => edge.atMs > closedAt)
    const keys = edges.splice(0, next < 0 ? edges.length : next)
    for (const [act] of keys) assert.equal(act.scene, turn.at.scene)
    const data = { stock: source.stock.get(turn.shop), items: source.goods }
    const result = inspectShop(entry, turn, keys, data, kit, ids, game)
    const { opened, ended } = runs[turn.leg]
    assert(
      keys[0][1].atMs <= calls[turn.leg].atMs &&
        keys[turn.pages][1].atMs <= opened &&
        opened <= draws[0].atMs,
    )
    assert(keys.at(-1)[1].atMs <= ended && ended <= closedAt)
    const { owner, shop, price, select } = turn
    return { ...result, owner, shop, price, quantity: kit.inventory[select] }
  })
  assert.deepEqual(edges, [])
  assert.deepEqual(
    end.inventory.map((v) => String(v.itemId)),
    ids,
  )
  assert.deepEqual(travelKit(end, game), kit)
  return { runs, shops: sales, kit }
}
