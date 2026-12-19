import assert from 'node:assert/strict'
import test from 'node:test'
import original from '../../data/extracted/events/all.json' with { type: 'json' }
import village from '../../projects/pal/content/scenes/s004.json' with { type: 'json' }
import { patrolEffects } from './inn-door-patrol.mjs'

const { commands } = original.segments.find((s) => s.name === 'all')
const { flow } = village.entities.find((e) => e.id === 'e93').behaviors.auto.default
const body = flow.stages[0].body[0].body
const owner = {
  runId: 42,
  runnerId: 43,
  activityId: 13,
  scene: 's004',
  sceneVisit: 1,
  self: { scene: 's004', entity: 'e93' },
  order: 1,
}

function completion(index, order) {
  return {
    ...owner,
    order,
    phase: 'leaf-completed',
    occurrence: {
      id: index + 1,
      self: { ...owner.self },
      timing: 'auto',
      scope: 'flow',
      path: [flow.initial, 0, 'body', index],
      command: { kind: 'leaf', command: body[index] },
    },
  }
}

function effects(...causes) {
  return patrolEffects({ causes }, owner, commands, causes.at(-1).order, false)
}

test('the door gesture belongs to one automatic run at a typed script address', () => {
  const turn = completion(11, 2)
  const frame = completion(12, 3)
  assert.deepEqual(effects(turn, frame), [
    { ip: 36323, from: 0, order: 3, opcode: 20, facingOrder: 2 },
  ])
  const alias = structuredClone(frame)
  alias.occurrence.path[3] = '12'
  assert.equal(effects(turn, alias), null)
  const borrowed = structuredClone(frame)
  borrowed.occurrence.self.entity = 'e94'
  assert.equal(effects(turn, borrowed), null)
  assert.equal(effects({ ...turn, activityId: 14 }, frame), null)
  const trigger = structuredClone(turn)
  trigger.occurrence.timing = 'interactive'
  assert.equal(effects(trigger, frame), null)
})

test('an eastward step must settle the slot actually committed for that instruction', () => {
  const commit = {
    ...completion(21, 2),
    phase: 'motion-slot-committed',
    entity: 'e93',
    slotId: 2220,
    slot: { kind: 'step', source: 'auto', activationOwnerId: 'e93', dir: 'right' },
    clock: { frameId: 57994 },
    tick: 9421,
    worldTick: 9421,
  }
  const settled = {
    ...structuredClone(commit),
    phase: 'motion-slot-settled',
    outcome: 'attempted',
    order: 3,
  }
  assert.deepEqual(effects(commit, settled), [{ ip: 36330, from: 0, order: 3, opcode: 14 }])
  const wrong = structuredClone(commit)
  wrong.slot.dir = 'left'
  assert.equal(effects(wrong, settled), null)
  assert.equal(effects({ ...commit, entity: 'e94' }, settled), null)
  assert.equal(effects(commit, { ...settled, worldTick: 9422 }), null)
  assert.equal(effects(commit, settled, { ...settled, order: 4 }), null)
})
