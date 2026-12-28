import assert from 'node:assert/strict'
import { aping } from './capital-aping.mjs'
import { encounterFiles, playEncounter } from './capital-encounter.mjs'
import { mansionRooms } from './capital-letter.mjs'
import { directStoryCommand } from './story-journey.mjs'
import { branch, point } from './yangzhou-visits.mjs'

const cleared = point('s117', 121, 97, 'down')
export const forest = [117, 2151, 2159, 109]
export const duel = {
  ...branch(aping, {
    fragment: '107',
    name: 'capital-duel',
    endEvent: 'after-lin-challenge',
    track: 52,
    ranges: [...mansionRooms.slice(1), forest],
    legs: [['summoned-home', 'L20', [73, 3], 2122, 's118', 'dialogue', cleared]],
    visits: [],
    end: cleared,
    step: ['D1', [121, 98], 'down'],
  }),
  actor: 'e2122',
  battleScene: 's117',
  contactScene: 's114',
  pages: 28 + 15 + 34,
  battlePages: 4,
  extraSources: encounterFiles,
}
async function perform({ walk, advance, battle }) {
  await walk(duel.walks[0])
  await advance('lin-visits', 28, 's118')
  await advance('challenge', 15, 's117')
  // L41511 ends the fight. Keep the authentic turn, ready and spell
  // scripts, including the seventh sword, without a debug victory.
  await battle(duelCommand, 'terminated')
  await advance('parting', 34, 's117')
}
function verify({ before, after, battlePages, outcome }) {
  assert.equal(outcome, 'terminated')
  assert.equal(battlePages.length, 4)
  assert.deepEqual(before, after)
}

export function duelCommand({ turn, selectingPlayerId: actorId }) {
  assert.equal(actorId, 'li-xiaoyao')
  assert(turn >= 1 && turn <= 7)
  return turn === 1
    ? { turn, actorId, kind: 'defend', targetId: null }
    : { turn, actorId, kind: 'cast', skillId: '298', targetSide: 'player', targetId: actorId }
}

export function runDuel(args = process.argv.slice(2), live) {
  return playEncounter(duel, args, live, perform, verify)
}
if (directStoryCommand(import.meta.url)) await runDuel()
