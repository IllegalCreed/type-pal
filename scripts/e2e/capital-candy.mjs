import assert from 'node:assert/strict'
import { playCapital, quay } from './capital-quay.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { askKey, branch, point } from './yangzhou-visits.mjs'

const stall = point('s111', 90, 13, 'up')
const visits = ['leave-candy', 'buy-candy'].map((id, i) => ({
  id,
  scene: stall.scene,
  owner: 2085,
  leg: 0,
  pages: 0,
  first: 17179,
  last: 17181,
  yes: i === 1,
}))

export const candy = branch(quay, {
  fragment: '097-candy',
  name: 'capital-candy',
  endEvent: 'candy-purchased',
  track: 12,
  ranges: [[111, 2071, 2085, 103]],
  legs: [['face-candy', 'L7 U5', stall.position]],
  visits,
  end: stall,
  step: ['D1', [90, 14], 'down'],
})

// Confirming a dialogue page would silently buy or dismiss an item here.
// Wait for the actual default No and, on the second search, the painted Yes.
async function choose(ctx, { id, owner, yes, last }) {
  const { engine, page, until, control, capture, advance, press, report } = ctx
  const now = () => page.evaluate(() => performance.now())
  const read = () => page.evaluate(() => window.__sideStoryUi.readChoice())
  const hold = async (at) => {
    if (capture) await page.waitForFunction((t) => performance.now() >= t + 460, at)
  }
  await control(stall)
  await advance(id, 0, stall.scene)
  const choice = { id, owner, startedAt: await now(), before: await readTravelKit(page, engine) }
  report.choices.push(choice)
  await press(askKey(engine), 'ask e2085')
  const first = await until(
    read,
    (v) => v.id === report.choices.length && v.selectedYes === false,
    `${id} default No`,
    7000,
  )
  assert.equal(first.owner, engine === 'game' ? last : report.choices.length)
  await hold(first.atMs)
  choice.default = first
  choice.selected = first
  if (yes) {
    await press('ArrowRight', 'select Yes')
    choice.selected = await until(
      read,
      (v) => v.id === first.id && v.owner === first.owner && v.selectedYes && v.atMs > first.atMs,
      'candy selected Yes',
      4000,
    )
    await hold(choice.selected.atMs)
  }
  choice.atMs = await now()
  await press('Enter', `answer ${id}`)
  await control(stall)
  choice.endedAt = await now()
  choice.after = await readTravelKit(page, engine)
  await page.evaluate(() => window.__sideStoryUi.finishChoice())
}

async function purchase(ctx) {
  ctx.report.choices = []
  await ctx.walk(candy.walks[0])
  for (const visit of visits) await choose(ctx, visit)
}
function expected({ before, after, choices }) {
  const [refusal, sale] = choices
  for (const sample of [refusal.before, refusal.after, sale.before])
    assert.deepEqual(sample, before)
  const kit = structuredClone(before)
  kit.money -= 30
  kit.inventory[80] = (kit.inventory[80] ?? 0) + 1
  assert.deepEqual(sale.after, kit)
  assert.deepEqual(after, kit)
}

export const runCandy = (args = process.argv.slice(2), live) =>
  playCapital(candy, args, live, purchase, expected)
if (directStoryCommand(import.meta.url)) await runCandy()
