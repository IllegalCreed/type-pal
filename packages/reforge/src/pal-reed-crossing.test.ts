import type { RuntimeCommand, WorldState } from '@type-pal/content'
import { expect, test } from 'vitest'
import { makeTestWorld } from './__tests__/party-inventory-fixture.js'
import { digest, hostOptions } from './__tests__/script-world-fixture.js'
import { expectDefined } from './defined.js'
import { areEntityPositionsNear } from './entity-proximity.js'
import { palScene, roundTripPalWorld } from './pal-scene-fixture.js'
import type { RuntimeLeafCommand } from './runtime-script-compiler.js'
import { ScriptProjectRuntime } from './runtime-script-project.js'

const scene = palScene('s213')
const raft = expectDefined(scene.entities.find((e) => e.id === 'e3606'))
const marker = expectDefined(scene.entities.find((e) => e.id === 'e3607'))

function crossing(world: WorldState, arriveAt: number) {
  const signal = new AbortController().signal
  const effects: RuntimeLeafCommand[] = []
  const checks: { at: number; near: boolean }[] = []
  const waits: number[] = []
  const setup: { at: number; command: RuntimeCommand }[] = []
  let time = 0
  function advance(ms: number) {
    time += ms
    if (time > 5000) throw new Error('渡行未在预定动作窗口内就绪')
  }
  const defaults = hostOptions(scene)
  const runtime = new ScriptProjectRuntime({ sharedScripts: {} }, world, digest, {
    ...defaults,
    currentSceneId: () => scene.id,
    gameplayNow: () => time,
    query: {
      ...defaults.query,
      entitiesNear(from, to, range) {
        expect(from).toEqual({ scene: scene.id, entity: raft.id })
        expect(to).toEqual({ scene: scene.id, entity: marker.id })
        expect(range).toBe(0.5)
        const near = areEntityPositionsNear(
          time < arriveAt ? raft.pos : marker.pos,
          marker.pos,
          range,
        )
        checks.push({ at: time, near })
        return near
      },
    },
    executeEffect(command) {
      if (command.kind === 'wait') advance(command.ms)
      else effects.push(command)
    },
    worldChanged(command) {
      if (command.kind === 'wait') {
        expect(command.ms).toBe(100)
        waits.push(time)
      } else {
        setup.push({ at: time, command })
      }
    },
    wait: async (ms) => advance(ms),
    waitWorldTick: async () => advance(100),
  })
  return {
    setup,
    waits,
    checks,
    prepare: () => runtime.runEntityBehavior(scene, raft.id, 'auto', { signal }),
    async cross() {
      effects.length = 0
      expect(await runtime.runEntityBehavior(scene, raft.id, 'trigger', { signal })).toBe(true)
      return effects.filter(
        (effect) =>
          effect.kind === 'mountParty' || effect.kind === 'ride' || effect.kind === 'moveParty',
      )
    },
  }
}

test.each([0, 300])('芦苇漂在 %i ms 到达标记，先查距离再依次启用触碰和渡行', async (arriveAt) => {
  const world = makeTestWorld()
  const run = crossing(world, arriveAt)
  expect(await run.prepare()).toBe(true)
  expect(run.checks).toEqual(
    arriveAt === 0
      ? [{ at: 0, near: true }]
      : [
          { at: 0, near: false },
          { at: 100, near: false },
          { at: 200, near: false },
          { at: 300, near: true },
        ],
  )
  const target = { scene: scene.id, entity: raft.id }
  expect(run.waits).toEqual(
    arriveAt === 0 ? [100, 200, 300, 400, 500] : [100, 200, 300, 400, 500, 600, 700, 800],
  )
  expect(run.setup).toEqual([
    {
      at: arriveAt + 100,
      command: { kind: 'setEntityState', target: { scene: scene.id, entity: marker.id }, state: 0 },
    },
    { at: arriveAt + 200, command: { kind: 'setEntityState', target, state: 1 } },
    {
      at: arriveAt + 300,
      command: {
        kind: 'setEntityTriggerActivation',
        target,
        selection: { kind: 'use', value: { on: 'touch', range: 0 } },
      },
    },
    {
      at: arriveAt + 400,
      command: {
        kind: 'selectEntityBehavior',
        target,
        channel: 'trigger',
        selection: { kind: 'use', value: 'legacy-001' },
      },
    },
  ])
  expect(world.script?.entityState.s213?.e3607).toBe(0)
  expect(world.script?.behaviors.entities?.s213?.e3606?.trigger?.selection).toEqual({
    kind: 'use',
    value: 'legacy-001',
  })
  expect(await run.prepare()).toBe(false)
})

test('实际触碰方案首次去程后经 SAVE12 重建，返程后再回到去程', async () => {
  const world = makeTestWorld()
  const first = crossing(world, 0)
  expect(await first.prepare()).toBe(true)
  const target = { scene: scene.id, entity: raft.id }
  const outward = [
    { kind: 'mountParty', target },
    { kind: 'ride', target, to: { col: 113, row: 82, height: 0 }, speed: 'fast' },
    { kind: 'moveParty', to: { col: 114, row: 82, height: 0 }, speed: 'fast' },
  ]
  expect(await first.cross()).toEqual(outward)
  const restored = await roundTripPalWorld(world, scene.id)
  expect(restored.version).toBe(12)
  const next = crossing(restored.world, 0)
  expect(await next.cross()).toEqual([
    { kind: 'mountParty', target },
    { kind: 'ride', target, to: { col: 99, row: 82, height: 0 }, speed: 'fast' },
    { kind: 'moveParty', to: { col: 99, row: 81, height: 0 }, speed: 'fast' },
  ])
  expect(await next.cross()).toEqual(outward)
})
