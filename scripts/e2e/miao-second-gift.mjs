import assert from 'node:assert/strict'
import { family } from './miao-descent.mjs'
import { offering, shareFruit } from './miao-offering.mjs'
import { directStoryCommand } from './story-journey.mjs'
export const secondGift = offering(family, 'miao-second-gift', '174', false)
if (directStoryCommand(import.meta.url)) {
  const [id, ...args] = process.argv.slice(2)
  assert.equal(id, secondGift.fragment)
  await shareFruit(secondGift, args)
}
