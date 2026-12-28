import assert from 'node:assert/strict'
import { cityStreet, ferry } from './capital-ferry.mjs'
import { acceptErrand, askActor } from './capital-parcel.mjs'
import { playCapital } from './capital-quay.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { decision } from './yangzhou-fee.mjs'
import { waitNotice } from './yangzhou-scholar.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const fortune = point('s127', 61, 9, 'left')
const bar = point('s127', 66, 9, 'up')
const ailment = point('s127', 70, 14, 'right')
const rumour = point('s127', 57, 15, 'left')
const clans = point('s128', 104, 65, 'up')

const visits = [
  ['remember-suzhou', 1, fortune, 2228, 20036, 20073, 9],
  ['pay-fortune', 1, fortune, 2228, 20074, 20095, 4],
  ['repeat-verse', 1, fortune, 2228, 20096, 20101, 1],
  ['decline-wine', 2, bar, 2224, 16220, 16223, 0],
  ['accept-wine', 2, bar, 2224, 16220, 16230, 1],
  ['jin-yuan', 3, ailment, 2226, 20265, 20274, 2],
  ['cai-yi', 4, rumour, 2229, 20142, 20184, 9],
  ['drunk-again', 4, rumour, 2229, 20185, 20187, 1],
  ['negotiation', 6, clans, 2232, 16236, 16279, 9],
  ['final-word', 6, clans, 2232, 16280, 16287, 2],
].map(([id, leg, at, owner, first, last, pages]) => ({
  id,
  leg,
  at,
  owner,
  first,
  last,
  pages,
  scene: at.scene,
}))
export const tavern = {
  ...branch(ferry, {
    fragment: '098-tavern',
    name: 'capital-tavern',
    endEvent: 'capital-tavern-overheard',
    track: 53,
    ranges: [cityStreet, [127, 2221, 2230, 115], [128, 2231, 2245, 115]],
    legs: [
      ['enter-tavern', 'R32 U2', [66, 19], 1810, 's127'],
      ['find-diviner', 'U10 L5', fortune.position],
      ['find-bar', 'R4 D1 R1 U1', bar.position],
      ['find-visitors', 'D5 R4', ailment.position],
      ['find-drinkers', 'D1 L13', rumour.position],
      ['climb-tavern', 'U2', [104, 59], 2222, 's128'],
      ['reach-clans', 'R5 D7 L5 U1', clans.position],
    ],
    visits,
    end: clans,
    step: ['D1', [104, 66], 'down'],
  }),
  actor: 'e2228',
  extraSources: ['data/extracted/data/items.json'],
}
async function buyWine(ctx, v) {
  const { report, page, engine, control, advance } = ctx
  const now = () => page.evaluate(() => performance.now())
  const before = await readTravelKit(page, engine)
  const startedAt = await now()
  await askActor(ctx, v.id, v.at, v.owner, 0)
  await acceptErrand(ctx, v.id, 16223, 1)
  await advance(v.id, v.pages)
  await control(v.at)
  Object.assign(report.choices.at(-1), {
    owner: v.owner,
    startedAt,
    before,
    endedAt: await now(),
    after: await readTravelKit(page, engine),
  })
}
async function listen(ctx) {
  for (const [i, leg] of tavern.walks.entries()) {
    await ctx.walk(leg)
    for (const v of visits.filter((t) => t.leg === i)) {
      if (v.id === 'decline-wine') await decision(ctx, { ...v, ip: 16223, delta: 0, yes: false })
      else if (v.id === 'accept-wine') await buyWine(ctx, v)
      else if (v.id === 'pay-fortune') {
        await askActor(ctx, v.id, v.at, v.owner, 0)
        await ctx.advance(v.id, 1)
        await waitNotice(ctx.page, '付给算命仙五百文钱')
        await ctx.advance(v.id, 3)
        await ctx.control(v.at)
      } else await askActor(ctx, v.id, v.at, v.owner, v.pages)
    }
  }
}
function verify({ before, after, choices: [refused, sold] }) {
  const kit = structuredClone(before)
  kit.money -= 500
  for (const side of [refused.before, refused.after, sold.before]) assert.deepEqual(side, kit)
  kit.money -= 100
  kit.inventory[86] = (kit.inventory[86] ?? 0) + 1
  assert.deepEqual(sold.after, kit)
  assert.deepEqual(after, kit)
}
export const runTavern = (args = process.argv.slice(2), live) =>
  playCapital(tavern, args, live, listen, verify)
if (directStoryCommand(import.meta.url)) await runTavern()
