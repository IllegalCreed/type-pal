import assert from 'node:assert/strict'
import test from 'node:test'
import { executeArmedMove, installCommittedRoutePlayback } from './committed-route.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { INN_AMBUSH_CONTACT, INN_AMBUSH_ROUTES } from './inn-ambush-route.mjs'

function harness(t, engine) {
  installCommittedRoutePlayback()
  const globals = [
    '__routeGameReadiness',
    '__routeObserve',
    '__routeArm',
    '__routeWait',
    '__routeCancel',
    '__routeFinalize',
  ]
  t.after(() => {
    globalThis.__routeCancel()
    for (const name of globals) delete globalThis[name]
    delete globalThis.window
  })
  const door = fixedRoutePlan(engine, INN_AMBUSH_ROUTES[1])
  const hall = fixedRoutePlan(engine, INN_AMBUSH_CONTACT)
  const { scene, from, to, source } = door.steps[0]
  const hallPosition = hall.steps[0].from
  const observe = (tag, where, visit, position, ready = false) =>
    globalThis.__routeObserve(tag, {
      scene: where,
      sceneVisit: visit,
      actors: { party: { position, facing: 'up' } },
      routeReady: ready,
      routeDialogue: false,
    })
  const arm = (request) => globalThis.__routeArm(request)
  const wait = () => globalThis.__routeWait()
  const finish = () => globalThis.__routeFinalize()
  const blockedRoom = () => {
    arm({ kind: 'end', target: { ...door.completion, mode: 'blocked-world' } })
    // Materializing the hall may still publish the departing position before placement.
    observe('commit:scene-materialization', 's003', 8, to)
    observe('commit:player.pos', 's003', 8, hallPosition)
    assert.throws(finish, /before completion/u)
    observe('render:world', 's003', 8, hallPosition)
    const arrival = finish().value
    assert.equal(arrival.ready, false)
    return arrival
  }
  return {
    observe,
    arm,
    wait,
    finish,
    blockedRoom,
    source,
    door,
    hall,
    scene,
    from,
    to,
    hallPosition,
  }
}

for (const engine of ['game', 'reforge']) {
  test(`${engine} arms the hall hold on its drawn entry and releases after its third native move`, async (t) => {
    const h = harness(t, engine)
    h.observe('render:world', h.scene, 7, h.from, true)
    h.arm({ kind: 'moves', steps: h.door.steps })
    h.observe(h.source, h.scene, 7, h.to, true)
    assert.equal(h.finish().error, undefined)

    const entry = h.blockedRoom()
    h.arm({ kind: 'moves', steps: h.hall.steps, requireReady: true, fromBlockedWorld: entry })
    const events = []
    const downAcknowledged = Promise.withResolvers()
    globalThis.window = globalThis
    await executeArmedMove(
      {
        evaluate: async (read) => read(),
        keyboard: {
          async down(key) {
            events.push(['down', key])
            h.observe('render:world', 's003', 8, h.hallPosition, true)
            for (const { to } of h.hall.steps) h.observe(h.source, 's003', 8, to, true)
            return downAcknowledged.promise
          },
          async up(key) {
            events.push(['up', key])
            downAcknowledged.resolve()
          },
        },
      },
      'ArrowUp',
      () => {},
    )
    const result = h.finish()
    assert.deepEqual(result.value.readyStart.position, h.hallPosition)
    assert.equal(result.value.readyStart.sceneVisit, entry.sceneVisit)
    assert.deepEqual(result.value.position, h.hall.steps[2].to)
    assert.deepEqual(events, [
      ['down', 'ArrowUp'],
      ['up', 'ArrowUp'],
    ])
  })
}

test('an extra old-scene commit before actual release invalidates the door hold', async (t) => {
  const h = harness(t, 'reforge')
  h.observe('render:world', h.scene, 7, h.from, true)
  h.arm({ kind: 'moves', steps: h.door.steps })
  h.observe(h.source, h.scene, 7, h.to, true)
  assert.equal((await h.wait()).error, undefined)
  h.observe(h.source, h.scene, 7, [95, 14, 0], true)
  assert.match(h.finish().error, /extra player commit before release/u)
})

test('a late or substituted hall cannot authorize the next key', (t) => {
  const h = harness(t, 'reforge')
  const arrival = h.blockedRoom()
  h.observe('render:world', 's003', 8, h.hallPosition, true)
  const request = {
    kind: 'moves',
    steps: h.hall.steps,
    requireReady: true,
    fromBlockedWorld: arrival,
  }
  assert.throws(() => h.arm(request), /no longer the observed blocked world/u)
  h.observe('render:world', 's003', 9, h.hallPosition)
  assert.throws(() => h.arm(request), /no longer the observed blocked world/u)
})

test('a movement under a locked hall entrance is rejected even at the expected destination', (t) => {
  const h = harness(t, 'reforge')
  const arrival = h.blockedRoom()
  h.arm({ kind: 'moves', steps: h.hall.steps, requireReady: true, fromBlockedWorld: arrival })
  h.observe(h.source, 's003', 8, h.hall.steps[0].to)
  assert.match(h.finish().error, /route first divergence/u)
})

test('a fourth native move after the planned three cannot be released as a success', async (t) => {
  const h = harness(t, 'reforge')
  const arrival = h.blockedRoom()
  h.arm({ kind: 'moves', steps: h.hall.steps, requireReady: true, fromBlockedWorld: arrival })
  h.observe('render:world', 's003', 8, h.hallPosition, true)
  for (const { to } of h.hall.steps) h.observe(h.source, 's003', 8, to, true)
  assert.equal((await h.wait()).error, undefined)
  h.observe(h.source, 's003', 8, [137, 67, 0], true)
  assert.match(h.finish().error, /extra player commit before release/u)
})
