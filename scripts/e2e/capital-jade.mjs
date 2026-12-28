import assert from 'node:assert/strict'
import { letter, mansionRooms } from './capital-letter.mjs'
import { askActor, deliver } from './capital-parcel.mjs'
import { playCapital } from './capital-quay.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const hui = point('s100', 33, -1, 'left')
const de = point('s100', 33, 12, 'left')
const xiang = letter.end
export const jade = {
  ...branch(letter, {
    fragment: '101',
    name: 'capital-jade',
    endEvent: 'xiang-final-reply',
    track: 73,
    ranges: mansionRooms,
    legs: [
      ['leave-hall', 'D15 R7', [107, 26], 2162, 's114'],
      ['leave-estate', 'R21', [33, 6], 2123, 's100'],
      ['face-hui', 'R1 U7 L1', hui.position, 1817],
      ['face-de', 'R1 D13 L1', de.position, 1814],
      ['return-estate', 'U6 L3', [125, 27], 1809, 's114'],
      ['return-hall', 'L20', [75, 6], 2122, 's118'],
      ['tell-xiang', 'L5 U16', xiang.position, 2165],
    ],
    visits: [],
    end: xiang,
    step: ['D1', [70, -9], 'down'],
  }),
  actor: 'e1817',
  pages: 12,
  extraSources: ['data/extracted/data/items.json'],
}

async function showJade(ctx, id, point, owner) {
  const handoff = await deliver(ctx, id, point, owner, '288')
  await ctx.advance(id, 3)
  await ctx.control(point)
  handoff.after = await readTravelKit(ctx.page, ctx.engine)
  await askActor(ctx, `${id}-reply`, point, owner, 1)
}
async function perform(ctx) {
  const [hall, exit, first, second, gate, returnHall, report] = jade.walks
  await ctx.walk(hall)
  await ctx.walk(exit)
  await ctx.walk(first)
  await showJade(ctx, 'hui-denies', hui, 1817)
  await ctx.walk(second)
  await askActor(ctx, 'de-greeting', de, 1814, 1)
  await showJade(ctx, 'de-admits', de, 1814)
  await ctx.walk(gate)
  await ctx.walk(returnHall)
  await ctx.walk(report)
  await askActor(ctx, 'xiang-response', xiang, 2165, 2)
  await askActor(ctx, 'xiang-reply', xiang, 2165, 1)
}
function verify({ before, after, deliveries }) {
  assert.deepEqual(before.party, ['lin-yueru', 'li-xiaoyao'])
  assert.deepEqual(
    deliveries.map(({ owner }) => owner),
    [1817, 1814],
  )
  const [first, second] = deliveries
  for (const kit of [first.before, first.after, second.before]) assert.deepEqual(kit, before)
  const expected = structuredClone(before)
  assert.equal(expected.inventory['288'], 1)
  delete expected.inventory['288']
  assert.deepEqual(second.after, expected)
  assert.deepEqual(after, expected)
}

export const runJade = (args = process.argv.slice(2), live) =>
  playCapital(jade, args, live, perform, verify)
if (directStoryCommand(import.meta.url)) await runJade()
