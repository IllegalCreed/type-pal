import assert from 'node:assert/strict'
import { mansionRooms } from './capital-letter.mjs'
import { askActor } from './capital-parcel.mjs'
import { playCapital } from './capital-quay.mjs'
import { supplies } from './capital-supplies.mjs'
import { chamber } from './capital-taoist.mjs'
import { corridors } from './capital-visit.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const teacher = point('s100', 34, 14, 'right')
const altar = point('s115', 70, -2, 'down')
export const ritual = {
  ...branch(supplies, {
    fragment: '116',
    name: 'capital-ritual',
    endEvent: 'after-drunken-ritual',
    track: 32,
    ranges: [chamber, ...mansionRooms, corridors[0]],
    legs: [
      ['back-to-hall', 'R4 U7 L3 D1', [56, -6], 2173, 's118'],
      ['front-yard', 'D15 R19 U2 R2', [107, 26], 2162, 's114'],
      ['capital-street', 'R21', [33, 6], 2123, 's100'],
      ['give-supplies', 'D8 R1', teacher.position, 1838, 's100', 'ready', altar],
    ],
    visits: [],
    end: altar,
    step: ['L1', [69, -2], 'left'],
  }),
  actor: 'e1838',
  pages: 14,
  extraSources: ['data/extracted/data/items.json'],
}
async function perform(ctx) {
  for (const leg of ritual.walks) await ctx.walk(leg)
  await askActor(ctx, 'ask-teacher', teacher, 1838, 0)
  await ctx.advance('offer', 1, 's100')
  await ctx.advance('ritual', 4, 's115')
  // Between these two lines L20618–20 calls three complete dances.
  // Wait for L20628 on the canvas without pressing through the act.
  await ctx.page.waitForFunction(
    () => {
      const { frames, worlds } = window.__palacePresentation.read()
      const last = frames.at(-1)
      return (
        last?.painted && worlds[last.world]?.cast.some((a) => a.id === 'e2145' && a.frame === 23)
      )
    },
    undefined,
    { timeout: 32000 },
  )
  await ctx.advance('drunk', 9, 's115')
}
function verify({ before, after }) {
  const expected = structuredClone(before)
  assert.deepEqual(before.party, ['li-xiaoyao', 'lin-yueru'])
  expected.party = ['li-xiaoyao']
  for (const id of [81, 82, 83, 86]) {
    assert(expected.inventory[id] >= 1)
    if (--expected.inventory[id] === 0) delete expected.inventory[id]
  }
  assert.deepEqual(after, expected)
}
export const runRitual = (args = process.argv.slice(2), live) =>
  playCapital(ritual, args, live, perform, verify)
if (directStoryCommand(import.meta.url)) await runRitual()
