import assert from 'node:assert/strict'
import { money, objectState } from './mountain-dialogue.mjs'
import { stock } from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'

const ids = ['li-xiaoyao', 'lin-yueru']
function nativeParty(w, kit, led) {
  const team = led ? heroes(w, ids.toReversed(), [2, 0]).toReversed() : heroes(w)
  const li = team[0]
  assert.deepEqual(kit, {
    party: led ? ids.toReversed() : ids,
    inventory: Object.fromEntries(stock(w).map(({ itemId, count }) => [itemId, count])),
    money: money(w),
    skills: li.known.toSorted(),
    weapon: li.equipment.weapon,
  })
  return team
}
function boat(w, changed) {
  const trigger = w.gs
    ? w.gs.allEventObjects[2071].triggerLabel
    : w.world.script.behaviors.entities.s111?.e2071?.trigger?.selection
  assert.deepEqual(
    trigger,
    w.gs
      ? changed
        ? 'L_15509'
        : 'L_15507'
      : changed
        ? { kind: 'use', value: 'legacy-001' }
        : undefined,
  )
  assert.equal(objectState(w, 's109', 2039, 2), changed ? 0 : 2)
  assert.equal(objectState(w, 's109', 2040, 0), 0)
  const entrance = w.gs
    ? w.gs.allEventObjects[1990].triggerLabel
    : w.world.script.behaviors.entities.s107?.e1990?.trigger?.selection
  assert.deepEqual(entrance, w.gs ? 'L_15495' : { kind: 'use', value: 'legacy-001' })
}

// L17102 changes the leader. Compare each role to its own native predecessor.
export function aftermath({ r, original, save, story, fresh }, beforeLin, afterLin) {
  const start = JSON.parse(original)
  const team = nativeParty(start, r.before, beforeLin)
  assert.deepEqual(nativeParty(save, r.after, afterLin), team)
  boat(start, beforeLin)
  boat(save, afterLin)
  assert.deepEqual(stock(save), stock(start))
  assert.equal(money(save), money(start))
  for (const t of [story, fresh].filter(Boolean)) {
    assert.deepEqual(
      [t.final.control, t.final.routeReady, t.final.routeDialogue, t.final.money],
      [true, true, false, money(save)],
    )
  }
  return {
    team: forestHealing(team, r.engine),
    leader: r.after.party[0],
    money: money(save),
    inventory: stock(save),
  }
}

// Li already differed at 035 and the same offsets are pinned at 065.
// Test the native totals as well as every point gained since then.
export function forestHealing(party, engine) {
  const [li, yueru] = party
  const game = engine === 'game'
  const base = game ? [299, 215, 53] : [298, 219, 54]
  assert.deepEqual(
    [li.level, li.maxHP, li.maxMP, ...li.stats],
    game ? [15, 364, 254, 93, 88, 75, 64, 60] : [15, 363, 258, 93, 88, 75, 65, 60],
  )
  assert.deepEqual(
    [li.hp, li.mp, yueru.hp, yueru.mp],
    [li.maxHP, li.maxMP, yueru.maxHP, yueru.maxMP],
  )
  const { hp, mp, maxHP, maxMP, stats, ...identity } = li
  return [
    {
      ...identity,
      gains: [hp - base[0], mp - base[1], maxHP - base[0], maxMP - base[1], stats[3] - base[2]],
      stats: [stats[0], stats[1], stats[2], stats[4]],
    },
    yueru,
  ]
}
