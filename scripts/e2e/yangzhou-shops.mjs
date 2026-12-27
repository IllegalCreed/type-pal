import assert from 'node:assert/strict'
import { fieldLeg } from './baihe-bridges-route.mjs'
import { readBaiheParent } from './baihe-parent.mjs'
import { observe, visit } from './baihe-services.mjs'
import { serviceSources } from './baihe-services-route.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { unlockCaveAudio } from './suzhou-cave-encounter.mjs'
import { runSuzhouStory } from './suzhou-story.mjs'
import { arrival } from './yangzhou-arrival.mjs'

const market = 's082'
const stores = 's096'
const food = { scene: market, position: [83, 40], facing: 'left' }
const weapons = { scene: stores, position: [57, 19], facing: 'up' }
const herbs = { scene: stores, position: [81, -3], facing: 'left' }
const pawn = { scene: market, position: [83, -3], facing: 'left' }

// Each visit cancels once before accepting. The ninth weapon-shop row
// exercises scrolling. Selling one of three charms leaves the stack present.
const visits = [
  {
    id: 'buy-wine',
    leg: 1,
    at: food,
    owner: 1563,
    pages: 1,
    first: 15115,
    last: 15119,
    mode: 'buy',
    shop: 12,
    select: '86',
    price: 80,
  },
  {
    id: 'buy-hairpin',
    leg: 3,
    at: weapons,
    owner: 1772,
    pages: 1,
    first: 15065,
    last: 15069,
    mode: 'buy',
    shop: 10,
    select: '200',
    price: 1800,
  },
  {
    id: 'buy-realgar-wine',
    leg: 6,
    at: herbs,
    owner: 1774,
    pages: 1,
    first: 15070,
    last: 15075,
    mode: 'buy',
    shop: 11,
    select: '88',
    price: 150,
  },
  {
    id: 'pawn-charm',
    leg: 8,
    at: pawn,
    owner: 1564,
    pages: 1,
    first: 15120,
    last: 15125,
    mode: 'sell',
    shop: 0,
    select: '61',
    price: 75,
  },
]

export const shops = {
  name: 'yangzhou-shops',
  entry: 'yangzhou-shops',
  fragment: '066-shops',
  start: arrival.end,
  end: pawn,
  startEvent: arrival.endEvent,
  endEvent: 'yangzhou-pawnshop',
  maps: { s093: 'map-086', s082: 'map-079', s096: 'map-089' },
  ranges: [
    [93, 1723, 1759],
    [82, 1545, 1569],
    [96, 1767, 1778],
  ],
  contacts: [
    ['s093', 1723],
    [market, 1563, 1548, 1549, 1564],
    [stores, 1772, 1767, 1774, 1768],
  ],
  visits,
  walks: [
    fieldLeg('leave-lobby', arrival.end.position, 'D2', [56, 12], 'ready', 's093', market),
    fieldLeg('food-stall', [56, 12], 'D12 R28 D16 L1', food.position, 'ready', market),
    fieldLeg('enter-arms', food.position, 'R1 U7 L2', [62, 20], 'ready', market, stores),
    fieldLeg('arms-counter', [62, 20], 'L5 U1', weapons.position, 'ready', stores),
    fieldLeg('leave-arms', weapons.position, 'R7', [84, 33], 'ready', stores, market),
    fieldLeg('enter-herbs', [84, 33], 'U22 L2', [88, -3], 'ready', market, stores),
    fieldLeg('herb-counter', [88, -3], 'L7', herbs.position, 'ready', stores),
    fieldLeg('leave-herbs', herbs.position, 'R9', [84, 11], 'ready', stores, market),
    fieldLeg('pawn-counter', [84, 11], 'U14 L1', pawn.position, 'ready', market),
  ],
  freshStep: fieldLeg('pawn-readback', pawn.position, 'D1', [83, -2], 'ready', market),
  freshFacing: 'down',
  traceConfig: arrival.traceConfig,
  readStart: (engine, from) =>
    readBaiheParent(engine, from, {
      id: arrival.fragment,
      entry: arrival.entry,
      end: arrival.end,
      read: arrival.readStart,
    }),
  verifyStart: arrival.verifyStart,
}

export function runShops(args = process.argv.slice(2)) {
  return runSuzhouStory({
    ...shops,
    args,
    end: () => shops.end,
    fresh: shops.freshStep,
    observation: (engine) => observe(engine, shops),
    scenes: Object.keys(shops.maps),
    maps: Object.values(shops.maps).map((id) => Number(id.slice(4))),
    beats: visits.map(() => 0),
    extraSources: serviceSources,
    async story(ctx) {
      const { report, walk, page, engine } = ctx
      await unlockCaveAudio(page, engine, 54)
      report.shops = []
      for (const [index, leg] of shops.walks.entries()) {
        await walk(leg)
        const turn = visits.find((v) => v.leg === index)
        if (!turn) continue
        await visit(ctx, turn)
        const { before, after } = report.shops.at(-1)
        const delta = turn.mode === 'buy' ? 1 : -1
        const expected = structuredClone(before)
        expected.money -= delta * turn.price
        expected.inventory[turn.select] = (expected.inventory[turn.select] ?? 0) + delta
        assert.deepEqual(after, expected, turn.id)
      }
      assert.equal(report.shops.length, visits.length)
    },
  })
}
if (directStoryCommand(import.meta.url)) await runShops()
