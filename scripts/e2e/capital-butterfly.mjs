import assert from 'node:assert/strict'
import { encounterFiles, playEncounter } from './capital-encounter.mjs'
import { ritual } from './capital-ritual.mjs'
import { corridors } from './capital-visit.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const clearing = point('s108', 113, 69, 'up')
export const butterfly = {
  ...branch(ritual, {
    fragment: '117',
    name: 'capital-butterfly',
    endEvent: 'follow-butterfly',
    track: 32,
    ranges: corridors,
    legs: [
      ['follow-yueru', 'L1 D4 R1 D37 L17', [166, 57], 2134, 's116'],
      ['flower-beds', 'L9 D19 L40 U6 L8', [135, 97], 2148, 's108'],
      ['find-caiyi', 'L21 U26', [114, 71], 2009, 's108', 'dialogue', clearing],
    ],
    visits: [],
    end: clearing,
    step: ['L1', [112, 69], 'left'],
  }),
  actor: 'e2009',
  battleScene: 's108',
  pages: 10,
  battlePages: 5,
  extraSources: encounterFiles,
}
// Preserve every round of the plea, the spell and the scripted escape.
export function defend({ turn, selectingPlayerId: actorId }) {
  assert(['lin-yueru', 'li-xiaoyao'].includes(actorId))
  return { turn, actorId, kind: 'defend', targetId: null }
}
async function perform({ walk, advance, battle }) {
  for (const leg of butterfly.walks) await walk(leg)
  await advance('mistaken-identity', 10, 's108')
  await battle(defend, 'enemyFled')
}
function verify({ before, after, battlePages }) {
  assert.equal(battlePages.length, 5)
  assert.deepEqual(after, { ...before, party: ['lin-yueru', 'li-xiaoyao'] })
}
export const runButterfly = (args = process.argv.slice(2), live) =>
  playEncounter(butterfly, args, live, perform, verify)
if (directStoryCommand(import.meta.url)) await runButterfly()
