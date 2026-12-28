import assert from 'node:assert/strict'
import { cityStreet } from './capital-ferry.mjs'
import { acceptErrand, askActor, deliver, parcel } from './capital-parcel.mjs'
import { playCapital } from './capital-quay.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { readTravelKit } from './suzhou-arrival-menu.mjs'
import { branch, point } from './yangzhou-visits.mjs'

export const mansionRooms = [cityStreet, [114, 2122, 2133, 106], [118, 2160, 2172, 110]]
const hall = point('s118', 68, -4, 'up')
const xiang = point('s118', 70, -10, 'up')
export const letter = {
  ...branch(parcel, {
    fragment: '100',
    name: 'capital-letter',
    endEvent: 'received-jade',
    track: 53,
    ranges: mansionRooms,
    legs: [
      ['enter-estate', 'D6 L3', [125, 27], 1809, 's114'],
      ['meet-aunt', 'L20', hall.position, 2122, 's118', 'dialogue'],
      ['meet-xiang', 'R2 U6', xiang.position, 2165],
    ],
    visits: [],
    end: xiang,
    step: ['D1', [70, -9], 'down'],
  }),
  actor: 'e2165',
  pages: 33,
  extraSources: ['data/extracted/data/items.json'],
}

async function perform(ctx) {
  const { page, engine, walk, advance, control } = ctx
  const [gate, greet, approach] = letter.walks
  await walk(gate)
  await walk(greet)
  await advance('aunt-welcome', 26, hall.scene)
  await control(hall)
  await walk(approach)
  await askActor(ctx, 'xiang-greeting', xiang, 2165, 1)
  const prior = await page.evaluate(() => window.__sideStoryUi.readChoice().id)
  const delivery = await deliver(ctx, 'give-letter', xiang, 2165, '287')
  // The second page is still visible when the choice opens at L19888.
  await advance('xiang-read', 1)
  await acceptErrand(ctx, 'accept-jade', 19888, prior)
  await advance('xiang-request', 3)
  await control(xiang)
  delivery.after = await readTravelKit(page, engine)
  await askActor(ctx, 'xiang-basket', xiang, 2165, 2)
}
function verify({ before, after, deliveries }) {
  assert.deepEqual(before.party, ['lin-yueru', 'li-xiaoyao'])
  assert.deepEqual(deliveries[0].before, before)
  const kit = structuredClone(before)
  delete kit.inventory['287']
  assert.equal(kit.inventory['288'] ?? 0, 0)
  kit.inventory['288'] = 1
  assert.deepEqual(deliveries[0].after, kit)
  assert.deepEqual(after, kit)
}

export const runLetter = (args = process.argv.slice(2), live) =>
  playCapital(letter, args, live, perform, verify)
if (directStoryCommand(import.meta.url)) await runLetter()
