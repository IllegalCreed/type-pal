import assert from 'node:assert/strict'
import { mount, ride } from './miao-flight.mjs'
import { perch } from './miao-perch.mjs'
import { directStoryCommand } from './story-journey.mjs'
export const lift = mount(perch, 'miao-first-flight', '165', 3298)
if (directStoryCommand(import.meta.url)) {
  const [id, ...args] = process.argv.slice(2)
  assert.equal(id, lift.fragment)
  await ride(lift, args)
}
