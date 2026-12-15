import assert from 'node:assert/strict'
import test from 'node:test'
import { assertInnHandoffPayload, innArguments, innEndPresented, TRIO } from './inn-contract.mjs'

const handoffPayload = (engine) =>
  engine === 'game'
    ? {
        format: 'type-pal-save',
        gs: {
          wNumScene: 4,
          dwCash: 500,
          allEventObjects: [
            { id: 56, sState: 2, triggerLabel: 'L_355', triggerMode: 6 },
            { id: 62, sState: 2, triggerLabel: 'L_601' },
            { id: 19, sState: 0, triggerLabel: 'L_557' },
            { id: 20, sState: 0, triggerLabel: 'L_579' },
          ],
        },
      }
    : {
        version: 12,
        contentVersion: 23,
        projectId: 'pal',
        position: { sceneId: 's003' },
        world: {
          money: 500,
          script: {
            entityState: {},
            behaviors: {
              entities: {
                s003: {
                  e56: {
                    trigger: { selection: { kind: 'use', value: 'greet-after-guests' } },
                    triggerActivation: { kind: 'use', value: { on: 'touch', range: 2 } },
                    auto: { selection: { kind: 'use', value: 'legacy-006' } },
                  },
                  e62: {
                    auto: {
                      cursor: { behavior: 'default', at: { kind: 'stage', stage: 'legacy-003' } },
                    },
                  },
                },
              },
            },
          },
        },
      }
test('002 story handoff accepts the genuine first-day pointers without pinning background auto phases', () => {
  for (const engine of ['game', 'reforge']) {
    const payload = handoffPayload(engine),
      original = structuredClone(payload)
    assert.equal(assertInnHandoffPayload(payload, engine).status, 'passed')
    assert.deepEqual(payload, original, 'handoff oracle must not modify the payload')
  }
  const payload = handoffPayload('reforge')
  payload.world.script.behaviors.entities.s003.e62.auto.cursor.at.stage = 'initial'
  assertInnHandoffPayload(payload, 'reforge')
})
test('002 rejects a consistently saved late-day aunt binding and any premature 003 dispatch', () => {
  for (const engine of ['game', 'reforge']) {
    const payload = handoffPayload(engine)
    if (engine === 'game') payload.gs.allEventObjects[0].triggerLabel = 'L_2369'
    else payload.world.script.behaviors.entities.s003.e56.trigger.selection.value = 'legacy-001'
    assert.throws(() => assertInnHandoffPayload(payload, engine), /must select first-day/)
  }
  for (const [corrupt, reason] of [
    [
      (p) => {
        p.world.script.behaviors.entities.s003.e56.trigger.cursor = {
          behavior: 'greet-after-guests',
          at: { kind: 'stage', stage: 'remind-kitchen' },
        }
      },
      /instruction already executed/,
    ],
    [
      (p) => {
        p.world.script.behaviors.entities.s003.e56.auto.selection.value = 'go-to-kitchen'
      },
      /kitchen movement prematurely/,
    ],
    [
      (p) => {
        p.world.script.behaviors.entities.s003.e56.triggerActivation.value.on = 'interact'
      },
      /approach trigger/,
    ],
    [
      (p) => {
        p.world.script.behaviors.entities.s003.e62.trigger = {
          selection: { kind: 'use', value: 'beggar-first-talk' },
        }
      },
      /first beggar talk prematurely/,
    ],
    [
      (p) => {
        p.world.script.entityState.s001 = { e19: 2 }
      },
      /e19 prematurely active/,
    ],
    [
      (p) => {
        p.world.script.behaviors.entities.s001 = {
          e20: { trigger: { selection: { kind: 'use', value: 'take-dishes' } } },
        }
      },
      /e20 prematurely dispatched/,
    ],
  ]) {
    const payload = handoffPayload('reforge')
    corrupt(payload)
    assert.throws(() => assertInnHandoffPayload(payload, 'reforge'), reason)
  }
  for (const [corrupt, reason] of [
    [
      (gs) => {
        gs.allEventObjects[0].triggerResume = { ip: 370 }
      },
      /instruction already executed/,
    ],
    [
      (gs) => {
        gs.allEventObjects[0].triggerMode = 2
      },
      /approach trigger/,
    ],
    [
      (gs) => {
        gs.allEventObjects[1].triggerLabel = 'L_604'
      },
      /first beggar talk prematurely/,
    ],
    [
      (gs) => {
        gs.allEventObjects[2].sState = 2
      },
      /e19 prematurely active/,
    ],
    [
      (gs) => {
        gs.allEventObjects[3].triggerLabel = 'L_583'
      },
      /e20 premature handoff/,
    ],
  ]) {
    const payload = handoffPayload('game')
    corrupt(payload.gs)
    assert.throws(() => assertInnHandoffPayload(payload, 'game'), reason)
  }
})
test('restored control alone cannot end capture before the last participant hide is observed', () => {
  const final = {
    scene: 's003',
    control: true,
    money: 500,
    actors: Object.fromEntries(TRIO.map((id) => [id, { visible: false }])),
    roomActors: ['e24', 'e25', 'e26'].map((id) => ({ id, visible: true })),
  }
  assert.equal(innEndPresented({ final }), true)
  assert.equal(
    innEndPresented({
      final: {
        ...final,
        actors: {
          ...final.actors,
          e61: { visible: true },
        },
      },
    }),
    false,
  )
  assert.equal(innEndPresented({ final: { ...final, control: false } }), false)
  assert.equal(innEndPresented({ final: { ...final, money: 499 } }), false)
  assert.equal(innEndPresented({ final: { ...final, scene: 's001' } }), false)
  assert.equal(innEndPresented({ final: { ...final, actors: {} } }), false)
  assert.equal(innEndPresented({ final: { ...final, roomActors: [] } }), false)
  assert.equal(innEndPresented({}), false)
})
test('002 CLI requires each engine’s report option and one browser mode', () => {
  assert.throws(() => innArguments([]), /required --from/)
  assert.throws(() => innArguments(['--from', 'x', '--headless', '--headed']), /one browser mode/)
  assert.throws(() => innArguments(['--game-report', 'x'], true), /required --reforge-report/)
  assert.throws(() => innArguments(['--scene', 's003']), /unknown argument/)
})
