import assert from 'node:assert/strict'
import test from 'node:test'
import vm from 'node:vm'
import original from '../../data/extracted/events/all.json' with { type: 'json' }
import village from '../../projects/pal/content/scenes/s004.json' with { type: 'json' }
import { errandCausalObserverScript } from './errand-observer.mjs'
import { patrolEffects } from './inn-door-patrol.mjs'
import { extendDoorRecording } from './temple-return-inn-door-patrol.mjs'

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

test('017 to 018 retains held patrol draws and newly decoded frames across the live comparison', () => {
  const host = vm.createContext({
    structuredClone,
    TextEncoder,
    performance,
    addEventListener() {},
  })
  vm.runInContext(errandCausalObserverScript(), host)
  const render = (tick, x, frame, pixel) => {
    const frameResourceId = host.__e2eRecordSpriteFrame({
      width: 1,
      height: 1,
      pixels: [pixel],
      opaque: [1],
    })
    const actor = { position: [x, 952 + (x - 1104) / 2], facing: 'right', visible: true }
    host.__errandPoint('commit:applyRawOpcode', {
      scene: 's004',
      tick,
      control: true,
      actors: { e93: actor },
    })
    host.__errandPoint('render:world', {
      scene: 's004',
      tick,
      control: true,
      actors: { e93: actor },
      renderEvidence: {
        engine: 'game',
        atMs: tick * 100,
        view: {
          camera: { x: 1104, y: 788 },
          canvasSize: [320, 200],
          transform: [1, 0, 0, 1, 0, 0],
          pixelRounding: 'unrounded',
        },
        actors: {
          e93: {
            ...actor,
            frame,
            frameResourceId,
            assetId: 47,
            geometry: { worldRect: [x, actor.position[1] + 6, 1, 1] },
          },
        },
      },
    })
  }
  render(1, 1104, 7, 1)
  const previous = host.__readErrandEvidence()
  render(2, 1104, 7, 1)
  render(3, 1108, 6, 2)
  render(4, 1112, 7, 1)
  const bridge = {
    from: '017',
    to: '018',
    afterOrder: previous.order,
    ...host.__readErrandWorldTail(previous.order),
  }
  const full = host.__readErrandEvidence()
  assert.deepEqual(full.errors, [])
  const extended = extendDoorRecording(previous, bridge)
  for (const field of ['events', 'causes', 'worldRenders', 'resources'])
    assert.deepEqual(extended[field], full[field], field)
  assert.equal(bridge.heldDraws.length, 1)
  assert.equal(bridge.resources.length, 1)
  const cut = bridge.worldRenders.slice(1)
  assert.throws(
    () => extendDoorRecording(previous, { ...bridge, worldRenders: cut }),
    /gap in native/u,
  )
  const held = structuredClone(bridge.heldDraws)
  held[0].state.facing = 'left'
  assert.throws(
    () => extendDoorRecording(previous, { ...bridge, heldDraws: held }),
    /held pose changed/u,
  )
})
