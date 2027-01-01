import assert from 'node:assert/strict'
import { continuousJourneyBudget } from './continuous-action-policy.mjs'
import { continuousGrid } from './continuous-route.mjs'
import { miaoGoal, miaoPlan } from './miao-chapter.mjs'
import { stock } from './suzhou-battle-contract.mjs'

// Only the review deadline is additive. There is one controller, one
// document, and no persistence boundary between successive forest floors.
export function miaoJourneyBudget(plan, hold) {
  assert.deepEqual(plan, miaoPlan(plan.at(-1)))
  const unit = continuousJourneyBudget(1, hold)
  return hold ? unit : plan.length * unit
}

export function verifyShrine(trace, game, readback = false) {
  const { end, freshStep, freshFacing } = miaoGoal
  const { control, routeReady, routeDialogue, scene, actors } = trace.final
  const expected = readback ? { ...freshStep.completion, facing: freshFacing } : end
  assert.deepEqual([end.scene, end.position], ['s211', [97, 62]])
  assert.deepEqual([control, routeReady, routeDialogue, scene], [true, true, false, end.scene])
  const grid = continuousGrid(actors.party.position, game ? 'game' : 'reforge')
  assert.deepEqual([grid, actors.party.facing], [expected.position, expected.facing])
  assert(trace.worldRenders.some((q) => q.scene === end.scene))
  assert(!trace.worldRenders.some((q) => q.scene === 's203'))
  assert(
    !trace.causes.some(
      (q) =>
        q.scene === end.scene &&
        (game
          ? q.channel === 'trigger' && q.actor === 3581
          : q.author?.entity === 'e3581' && q.phase === 'run-started'),
    ),
  )
}

export function verifyShrineSave(before, save, game) {
  const items = stock(save)
  assert.deepEqual(items, stock(before))
  const count = (id) => items.find((q) => q.itemId === String(id))?.count ?? 0
  assert.deepEqual([266, 276, 275].map(count), [1, 1, 0])
  for (const payload of [before, save]) {
    if (game) assert.deepEqual(payload.gs.partyMembers, [4, 0])
    else
      assert.deepEqual(
        payload.world.party.map((q) => q.id),
        ['anu', 'li-xiaoyao'],
      )
  }
}
