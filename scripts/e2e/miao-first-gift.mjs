import assert from 'node:assert/strict'
import { hollows } from './miao-hollows.mjs'
import { offering, shareFruit } from './miao-offering.mjs'
import { directStoryCommand } from './story-journey.mjs'
export const firstGift = offering(hollows, 'miao-first-gift', '163', true)
if (directStoryCommand(import.meta.url)) {
  const [id, ...args] = process.argv.slice(2)
  assert.equal(id, firstGift.fragment)
  await shareFruit(firstGift, args)
}
