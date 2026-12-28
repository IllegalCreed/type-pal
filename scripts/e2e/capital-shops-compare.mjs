import assert from 'node:assert/strict'
import { compareSide, inspectScene } from './baihe-side-evidence.mjs'
import { inspectShop } from './baihe-transactions.mjs'
import {
  contacts,
  door,
  marketCalls,
  marketField,
  marketState,
  range,
  streetActive,
  streetReturn,
  tavernTransfers,
} from './capital-market-evidence.mjs'
import { capitalShops } from './capital-shops.mjs'
import { confirm } from './mountain-dialogue.mjs'
import { yangzhouShopSource } from './yangzhou-shop-transactions.mjs'

export const tavernDoor = door('s100', 1810, 15677, 66, 5)
export const ascend = {
  ...door('s127', 2222, 15685, 57, 13),
  ips: [15685, ...range(36365, 36392), ...range(15686, 15689)],
  counts: [3],
}
const descend = {
  ...door('s128', 2231, 15690, 104, 60),
  ips: [15690, ...range(36411, 36420), ...range(15691, 15694)],
  counts: [2],
}
const [spell, pawn, armour, herbs, tools] = capitalShops.visits
const plan = [
  tavernDoor,
  ascend,
  spell,
  descend,
  door('s127', 2221, 15681, 65, 21),
  streetReturn,
  pawn,
  door('s100', 1821, 15895, 96, 7),
  armour,
  door('s135', 2322, 15899, 41, 19),
  streetReturn,
  herbs,
  tools,
]

function sales(ctx, src, runs) {
  const { r, steps, save } = ctx
  const game = r.engine === 'game'
  for (const [file, digest] of src.hashes) {
    assert(r.dependencies.definition.declared.includes(file))
    assert.equal(r.hashes[file], digest)
  }
  const previous = JSON.parse(ctx.original)
  const ids = (previous.gs ?? previous.world).inventory.map((v) => String(v.itemId))
  for (const id of new Set([...ids, ...[...src.stock.values()].flat()])) {
    const item = src.goods.get(id)
    const v = src.items.find((x) => x.id === id)
    assert.deepEqual(
      [v.name, v.buyPrice, v.sellable, v.sellPrice],
      [item._name, item.price, item.flags.sellable, Math.floor(item.price / 2)],
    )
  }
  const kit = structuredClone(r.before)
  const edges = [...steps.delivered].filter(([a]) => a.phase !== 'terminal-save')
  let last = r.markers.start.atMs
  assert.equal(r.shops.length, capitalShops.visits.length)
  const transactions = r.shops.map((entry, i) => {
    const turn = capitalShops.visits[i]
    const run = runs[plan.indexOf(turn)]
    const { openedAfter, closedAt, draws } = entry
    assert(last <= openedAfter && openedAfter < closedAt)
    last = closedAt
    const next = edges.findIndex(([, edge]) => edge.atMs > closedAt)
    const keys = edges.splice(0, next < 0 ? edges.length : next)
    for (const [a] of keys) assert.deepEqual([a.scene, a.phase], [turn.scene, turn.id])
    if (turn.farewellPages) {
      const [a, k] = keys.pop()
      assert.equal(a.reason, confirm)
      assert(keys.at(-1)[1].atMs < k.atMs && k.atMs <= run.ended)
    }
    const data = { stock: src.stock.get(turn.shop), items: src.goods }
    const trade = inspectShop(entry, turn, keys, data, kit, ids, game)
    assert(
      keys[0][1].atMs <= run.at &&
        keys[turn.pages][1].atMs <= run.opened &&
        run.opened <= draws[0].atMs,
    )
    assert(keys.at(-1)[1].atMs <= run.ended && run.ended <= closedAt)
    const { owner, shop, price, select } = turn
    return { ...trade, owner, shop, price, quantity: kit.inventory[select] }
  })
  assert.deepEqual(edges, [])
  assert.deepEqual(
    (save.gs ?? save.world).inventory.map((v) => String(v.itemId)),
    ids,
  )
  assert.deepEqual(r.after, kit)
  return transactions
}

export function inspectCapitalShops(ctx, source) {
  const runs = marketCalls(ctx, source, plan)
  const transactions = sales(ctx, source, runs)
  return inspectScene(ctx, source, {
    track: 53,
    lengths: [34, 15, 21, 22, 15, 14, 18, 11, 12, 68, 109, 1],
    ports: [15677, 15686, 15691, 15681, 15895, 15899],
    transferLegs: [0, 1, 3, 4, 6, 8],
    scenes: ['s100', 's127', 's128', 's127', 's100', 's135', 's100'],
    transitions: tavernTransfers,
    active: streetActive,
    contacts: contacts(plan),
    interactions: () => runs,
    special(c, src, views, sources) {
      const { audit, city, path, steps, faces } = marketField(c, src, views, sources, false)
      const trades = transactions.map(({ id, mode, select, price, quantity, money }) => [
        id,
        mode,
        select,
        price,
        quantity,
        money,
      ])
      return {
        shared: { state: marketState(c), trades, path, stairFeet: steps, faces },
        audit,
        city,
        runs,
        transactions,
      }
    },
  })
}
export async function compareCapitalShops(g, r) {
  return compareSide(g, r, await yangzhouShopSource(capitalShops), inspectCapitalShops)
}
