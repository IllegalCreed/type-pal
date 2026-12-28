import assert from 'node:assert/strict'
import { inspectRecipients } from './capital-exchange-inputs.mjs'
import { forestHealing } from './mountain-aftermath.mjs'
import { money, objectState } from './mountain-dialogue.mjs'
import { stock } from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'

function party(w, kit) {
  const ids = ['lin-yueru', 'li-xiaoyao']
  const team = heroes(w, ids, [2, 0]).toReversed()
  const [li] = team
  assert.deepEqual(kit, {
    party: ids,
    money: money(w),
    skills: li.known.toSorted(),
    weapon: li.equipment.weapon,
    inventory: Object.fromEntries(stock(w).map(({ itemId, count }) => [itemId, count])),
  })
  return team
}

export function exchangeState({ original, save, r, story, fresh }) {
  const start = JSON.parse(original)
  const kit = structuredClone(r.before)
  const team = party(start, kit)
  const remove = (item) => {
    assert.equal(kit.inventory[item], 1)
    delete kit.inventory[item]
  }
  const add = (item) => {
    kit.inventory[item] = (kit.inventory[item] ?? 0) + 1
  }
  const [first, second] = r.deliveries
  assert.deepEqual(first.before, kit)
  if (r.fragment === '099') {
    remove('271')
    add('270')
    assert(!team[0].known.includes('384'))
    team[0].known.push('384')
    kit.skills = team[0].known.toSorted()
    assert.deepEqual(first.after, kit)
    add('255')
    assert.deepEqual(r.needle, kit)
    assert.equal(kit.inventory['287'], undefined)
    add('287')
    assert.deepEqual(
      [objectState(start, 's137', 2335, 1), objectState(save, 's137', 2335, 1)],
      [1, 0],
    )
  } else if (r.fragment === '100') {
    remove('287')
    assert.equal(kit.inventory['288'], undefined)
    add('288')
    assert.deepEqual(first.after, kit)
  } else {
    assert.deepEqual(first.after, kit)
    assert.deepEqual(second.before, kit)
    remove('288')
    assert.deepEqual(second.after, kit)
  }
  for (const w of [start, save]) {
    const switched = w === save && r.fragment === '101'
    assert.deepEqual(
      [objectState(w, 's100', 1813, 2), objectState(w, 's100', 1814, 0)],
      switched ? [0, 2] : [2, 0],
    )
  }
  assert.deepEqual(r.after, kit)
  assert.deepEqual(party(save, r.after), team)
  for (const trace of [story, fresh].filter(Boolean)) assert.equal(trace.final.money, kit.money)
  return { team: forestHealing(team, r.engine), kit, cursors: inspectRecipients(save, r.fragment) }
}
