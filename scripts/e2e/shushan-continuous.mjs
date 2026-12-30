import assert from 'node:assert/strict'
import { continuousJourneyBudget } from './continuous-action-policy.mjs'
import { continuousGrid } from './continuous-route.mjs'
import { bedsideGoal, shushanPlan } from './shushan-chapter.mjs'
import { pillarMain } from './shushan-pillars.mjs'
import { towerMain } from './shushan-tower.mjs'
import { stock } from './suzhou-battle-contract.mjs'

// The controller owns one document and one deadline per engine. Only the
// timeout calculation groups the 4 approach, 24 tower and 9 rescue drivers.
export function shushanJourneyBudget(plan, hold) {
  assert.deepEqual(plan, shushanPlan(plan.at(-1)))
  const cuts = [towerMain[0], pillarMain[0]]
    .map(({ spec }) => plan.indexOf(spec.fragment))
    .filter((i) => i > 0)
  const budgets = [...cuts, plan.length].map((stop, i) =>
    continuousJourneyBudget(stop - (cuts[i - 1] ?? 0), hold),
  )
  return hold ? budgets[0] : budgets.reduce((a, b) => a + b)
}

export function verifyBedside(trace, game, readback = false) {
  const { control, routeReady, routeDialogue, scene, actors } = trace.final
  const { end, freshStep, freshFacing } = bedsideGoal
  const expected = readback ? { ...freshStep.completion, facing: freshFacing } : end
  const grid = (a) => continuousGrid(a.position, game ? 'game' : 'reforge')
  assert.deepEqual([control, routeReady, routeDialogue, scene], [true, true, false, end.scene])
  assert.deepEqual([grid(actors.party), actors.party.facing], [expected.position, expected.facing])
  assert(trace.worldRenders.some((q) => q.scene === end.scene))
  const healer = actors.e2875
  assert.deepEqual([grid(healer), healer.state, healer.visible], [[61, 12], 2, true])
  if (game) assert.deepEqual([healer.trigger, healer.triggerMode], ['L_28107', 2])
  assert(
    !trace.causes.some((e) =>
      game
        ? e.phase === 'command' &&
          e.channel === 'trigger' &&
          e.scene === end.scene &&
          e.actor === 2875
        : e.phase === 'run-started' && e.author?.entity === 'e2875',
    ),
    'bedside conversation already started',
  )
}

// The final fight returns equipment to the bag. The live settlement checks
// the entire inventory and restore verifies the exact native endpoint bytes.
export function verifyBedsideSave(before, save, game) {
  const books = (s) => stock(s).find((i) => i.itemId === '290')?.count ?? 0
  assert.deepEqual([books(before), books(save)], [1, 0], 'book consumed at L24972')
  if (game) {
    assert.deepEqual([before.gs.partyMembers, save.gs.partyMembers], [[1, 0, 2], [0]])
    assert.equal(save.gs.sceneOnEnterIp[175], 27954)
  } else {
    const party = (s) => s.world.party.map((p) => p.id)
    assert.deepEqual(
      [party(before), party(save)],
      [['zhao-linger', 'li-xiaoyao', 'lin-yueru'], ['li-xiaoyao']],
    )
    assert.equal(save.world.script.behaviors.scenes.s174.onEnter.cursor.at.kind, 'completed')
  }
}
