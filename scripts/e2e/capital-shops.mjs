import assert from 'node:assert/strict'
import { visit } from './baihe-services.mjs'
import { serviceSources } from './baihe-services-route.mjs'
import { cityStreet, ferry } from './capital-ferry.mjs'
import { playCapital } from './capital-quay.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const charm = point('s128', 119, 65, 'right')
const pawn = point('s100', 80, 7, 'up')
const armour = point('s135', 37, 11, 'left')
const herbs = point('s100', 136, 36, 'left')
const tools = point('s100', 75, 52, 'left')

// L19192 replaces the talisman stall with the exorcism request.
// Buy before visiting the mansion. At each stall first cancel, then trade
// one item. The last armour row exercises scrolling past the eighth line.
const visits = [
  ['buy-spell', 2, charm, 2245, 17959, 17965, 17972, 20, '66', 500],
  ['pawn-charm', 5, pawn, 1841, 21182, 21182, 21183, 0, '61', 75],
  ['buy-robe', 7, armour, 2323, 16334, 16339, 16343, 13, '229', 3900],
  ['buy-balm', 9, herbs, 1839, 21178, 21178, 21179, 14, '103', 1700],
  ['buy-thunder', 10, tools, 1840, 21180, 21180, 21181, 15, '156', 1500],
].map(([id, leg, at, owner, first, menu, last, shop, select, price]) => ({
  id,
  leg,
  at,
  scene: at.scene,
  owner,
  first,
  menu,
  last,
  shop,
  select,
  price,
  mode: shop === 0 ? 'sell' : 'buy',
  pages: menu === first ? 0 : 1,
  farewellPages: last === menu + 1 ? 0 : 1,
}))

export const capitalShops = {
  ...branch(ferry, {
    name: 'capital-shops',
    fragment: '098-shops',
    endEvent: 'capital-stalls-complete',
    track: 53,
    ranges: [cityStreet, [127, 2221, 2230, 115], [128, 2231, 2245, 115], [135, 2322, 2326, 122]],
    legs: [
      ['enter-tavern', 'R32 U2', [66, 19], 1810, 's127'],
      ['climb-tavern', 'L9 U6', [104, 59], 2222, 's128'],
      ['meet-priest', 'R10 D6 R5', charm.position],
      ['descend-tavern', 'L5 U6 L10 D1', [57, 14], 2231, 's127'],
      ['leave-tavern', 'D5 R8 D2', [67, 8], 2221, 's100'],
      ['find-pawn', 'R13 U1', pawn.position],
      ['enter-forge', 'D1 R16 U1', [42, 17], 1821, 's135'],
      ['find-counter', 'U6 L5', armour.position],
      ['leave-forge', 'R4 D8', [97, 9], 2322, 's100'],
      ['find-herbs', 'R20 D24 R20 D3 L1', herbs.position],
      ['find-tools', 'D7 R8 D17 L59 U8 L10', tools.position],
    ],
    visits,
    end: tools,
    step: ['R1', [76, 52], 'right'],
  }),
  actor: 'e2245',
  extraSources: serviceSources,
  pages: visits.reduce((n, v) => n + v.pages + v.farewellPages, 0),
}
async function trade(ctx) {
  ctx.report.shops = []
  for (const [i, leg] of capitalShops.walks.entries()) {
    await ctx.walk(leg)
    const turn = visits.find((q) => q.leg === i)
    if (turn) await visit(ctx, turn)
  }
}
function verify({ before, after, shops }) {
  assert.equal(shops.length, visits.length)
  const kit = structuredClone(before)
  for (const [i, { select, price, mode }] of visits.entries()) {
    assert.deepEqual(shops[i].before, kit)
    assert.deepEqual(shops[i].cancelled, kit)
    const sign = mode === 'sell' ? -1 : 1
    kit.money -= sign * price
    kit.inventory[select] = (kit.inventory[select] ?? 0) + sign
    assert.deepEqual(shops[i].after, kit)
  }
  assert.deepEqual(after, kit)
}
export const runCapitalShops = (args = process.argv.slice(2), live) =>
  playCapital(capitalShops, args, live, trade, verify)
if (directStoryCommand(import.meta.url)) await runCapitalShops()
