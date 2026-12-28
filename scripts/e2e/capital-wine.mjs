import assert from 'node:assert/strict'
import { fund } from './capital-fund.mjs'
import { acceptErrand, askActor } from './capital-parcel.mjs'
import { playCapital } from './capital-quay.mjs'
import { estate, leaveEstate } from './capital-rumor.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const counter = point('s127', 66, 9, 'up')
export const wine = {
  ...branch(fund, {
    fragment: '111',
    name: 'capital-wine',
    endEvent: 'bought-wine',
    track: 52,
    ranges: [...estate, [127, 2221, 2230, 115]],
    legs: [
      ['leave-garden', 'D11 R12 D26 R26', [113, 70], 1997, 's116'],
      // On the return trip the hall attendant can be crossing row 10
      // from right to left. Stay south of both east-west patrol lanes.
      ...leaveEstate.map(([leg, path, ...rest]) => [
        leg,
        leg === 'front-yard' ? 'D2 R19 U5 R3' : path,
        ...rest,
      ]),
      ['enter-tavern', 'D2 R29 U1 R4 U2', [66, 19], 1810, 's127'],
      ['reach-counter', 'U10', counter.position, 2224],
    ],
    visits: [],
    end: counter,
    step: ['D1', [66, 10], 'down'],
  }),
  actor: 'e2224',
  pages: 1,
  extraSources: ['data/extracted/data/items.json'],
}
// The L15701 and L15728 patrol legs cross row 12 in opposite directions.
// Wait at the doorway while either crossing can still intercept the party.
// The 29 steps after departure must remain consecutive.
export function hallExitClear(engine) {
  const maid = window.__routeReadActor('s118', 'e2164')
  if (!maid?.visible) return false
  const [x, y] = maid.position
  const col = engine === 'game' ? (x + 2 * y) / 32 : x
  const row = engine === 'game' ? (2 * y - x) / 32 : y
  return (
    Number.isFinite(col) &&
    Number.isFinite(row) &&
    !(col === 66 && row >= 9 && row < 13) &&
    !(col === 67 && row > 11 && row <= 15)
  )
}

async function perform(ctx) {
  for (const leg of wine.walks) {
    if (leg.id !== 'front-yard') await ctx.walk(leg)
    else
      await ctx.walk({
        ...leg,
        async beforeFirstInput() {
          const ready = await ctx.page.waitForFunction(hallExitClear, ctx.engine, { timeout: 8000 })
          await ready.dispose()
        },
      })
  }
  const prior = await ctx.page.evaluate(() => window.__sideStoryUi.readChoice().id)
  await askActor(ctx, 'order-wine', counter, 2224, 0)
  await acceptErrand(ctx, 'buy-wine', 16223, prior)
  await ctx.advance('sold-wine', 1, 's127')
}
function verify({ before, after }) {
  const kit = structuredClone(before)
  kit.money -= 100
  kit.inventory[86] = (kit.inventory[86] ?? 0) + 1
  assert.deepEqual(after, kit)
}
export const runWine = (args = process.argv.slice(2), live) =>
  playCapital(wine, args, live, perform, verify)
if (directStoryCommand(import.meta.url)) await runWine()
