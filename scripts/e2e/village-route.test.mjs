import assert from 'node:assert/strict'
import test from 'node:test'
import { tsImport } from 'tsx/esm/api'
import map from '../../projects/pal/content/maps/map-001.json' with { type: 'json' }
import { storyInputPlan } from './story-input-plans.mjs'

const { planEntityMotion } = await tsImport(
  '../../packages/reforge/src/entity-motion.ts',
  import.meta.url,
)
const { isBlockedAt } = await tsImport('../../packages/reforge/src/collision.ts', import.meta.url)
const pos = ([col, row, height = 0]) => ({ col, row, height })
const facingByKey = { ArrowDown: 'down', ArrowUp: 'up', ArrowLeft: 'left', ArrowRight: 'right' }
const chicken = { kind: 'entity', id: 'e91' }
const party = { kind: 'party' }

// Freeze one tick of the 005 guards run. The chicken had reached row 28
// when the first step failed and row 27.5 by the time the input timed out.
function planStep({ from, to, key }, obstacle) {
  const body = (actor, point) => ({
    actor,
    pos: pos(point),
    facing: 'down',
    footprints: [{ dcol: 0, drow: 0 }],
    hasBody: true,
    yieldable: false,
  })
  const actors = [body(party, from)]
  if (obstacle) actors.push(body(chicken, obstacle))
  const intent = {
    actor: party,
    source: 'player',
    collision: 'dynamic',
    from: pos(from),
    desired: pos(to),
    desiredFacing: facingByKey[key],
    floating: false,
    epoch: 1,
    quantum: 1,
    allowSidestep: true,
  }
  const plan = planEntityMotion({
    tick: 1,
    actors,
    intents: [intent],
    partyCanYield: true,
    terrainBlocked: (point) => isBlockedAt(map, point),
  })
  return plan.outcomes.find((outcome) => outcome.actor.kind === 'party')
}

const firstBlock = [94.75, 28]
const atTimeout = [94.75, 27.5]

test('removing e91 opens the blocked southbound step on unchanged terrain', () => {
  const step = { from: [95, 27], to: [95, 28], key: 'ArrowDown' }
  const open = planStep(step)
  assert.equal(open.kind, 'moved')
  assert.deepEqual(open.to, pos(step.to))
  for (const point of [firstBlock, atTimeout]) {
    const blocked = planStep(step, point)
    assert.equal(blocked.kind, 'blocked')
    assert.deepEqual(blocked.reason, { kind: 'actor', actor: chicken })
  }
})

test('the shared dock approach and return clear both recorded positions without sidestepping', () => {
  const approach = storyInputPlan('005', 'reforge', 'dock-entry').steps
  assert.deepEqual(storyInputPlan('006', 'reforge', 's004/e95').steps, approach)
  const back = storyInputPlan('006', 'reforge', 's004/e94').steps
  for (const steps of [approach, back]) {
    assert(steps.length > 0)
    for (const step of steps)
      for (const point of [firstBlock, atTimeout]) {
        const result = planStep(step, point)
        assert.equal(result.kind, 'moved', JSON.stringify({ step, point }))
        assert.deepEqual(result.to, pos(step.to), 'fixed input must not rely on a sidestep')
      }
  }
})
