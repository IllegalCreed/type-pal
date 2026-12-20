// @vitest-environment jsdom

import { gridToPixel } from '@type-pal/content'
import { expect, test, vi } from 'vitest'
import {
  advanceWorldFrames,
  bootSaveScenario,
  npc,
  reloadQuickSlot,
  startRouteSwitch,
  target,
} from './__tests__/runtime-shell/automatic-save.js'
import { key } from './__tests__/runtime-shell/driver.js'
import { shellScene } from './__tests__/runtime-shell/project.js'
import { saveInFlight } from './__tests__/runtime-shell/quick-restore.js'
import { advance, state } from './__tests__/runtime-shell/scenarios.js'

test('a real diagonal target leg saves without waiting for its endpoint and resumes without reward replay after F9', async () => {
  const first = shellScene('a')
  const firstEndpoint = { col: 7, row: 5, height: 0 }
  const lastEndpoint = { col: 7, row: 6, height: 0 }
  first.entities = [
    {
      id: 'npc',
      sprite: 'walker',
      pos: { col: 4, row: 4, height: 0 },
      pages: [{ id: 'normal', label: 'Normal', auto: 'route' }],
      initialPage: 'normal',
      behaviors: {
        auto: {
          route: {
            label: 'Two target legs',
            order: 0,
            flow: {
              kind: 'stages',
              initial: 'first',
              stages: [
                {
                  id: 'first',
                  body: [{ kind: 'moveEntity', target, to: firstEndpoint, speed: 'normal' }],
                  next: 'last',
                },
                {
                  id: 'last',
                  body: [
                    { kind: 'moveEntity', target, to: lastEndpoint, speed: 'normal' },
                    { kind: 'giveMoney', delta: 7 },
                  ],
                  next: { kind: 'complete' },
                },
              ],
            },
          },
        },
      },
    },
  ]
  const { host, assertInputUnchanged } = await bootSaveScenario({ first })
  await advance(host, () => {
    const current = npc().pos
    return current.col > 4 && current.col < 7
  })
  const current = gridToPixel(npc().pos)
  // Projected (0,64) → (32,96). At normal speed the first step is 3√5 pixels at 45°.
  const component = 3 * Math.sqrt(5 / 2)
  expect(current.x).toBeCloseTo(component, 8)
  expect(current.y).toBeCloseTo(64 + component, 8)

  const { store, saved } = await saveInFlight(host, 100)
  const capturedPose = structuredClone(npc().pos)
  expect(saved.world.script?.entityPos?.a?.npc).toEqual(capturedPose)
  expect(saved.world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.at).toEqual({
    kind: 'stage',
    stage: 'first',
  })
  expect(saved.world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.resume?.frames).toEqual([
    { index: 0 },
  ])
  expect(saved.world.money).toBe(50)
  await advance(host, () => state().world.money === 57)
  await reloadQuickSlot(host, 100)

  expect(state().world.money).toBe(50)
  expect(npc().pos).toEqual(capturedPose)
  await advanceWorldFrames(host, 20)
  await advance(
    host,
    () => state().world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.at.kind === 'completed',
  )
  expect(npc().pos).toEqual(lastEndpoint)
  expect(state().world.money).toBe(57)
  await key(host, 'F5')

  await vi.waitFor(
    async () =>
      expect(
        (await store.getPayload('quick'))?.world.script?.behaviors.entities?.a?.npc?.auto?.cursor
          ?.at,
      ).toEqual({ kind: 'completed' }),
    { interval: 1 },
  )
  await reloadQuickSlot(host, 100)
  await advanceWorldFrames(host, 20)
  expect(npc().pos).toEqual(lastEndpoint)
  expect(state().world.money).toBe(57)
  expect(state().world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.at).toEqual({
    kind: 'completed',
  })
  assertInputUnchanged()
})

test('F9 cancels a real in-flight diagonal move without late position, reward or behavior selection', async () => {
  const first = shellScene('a')
  const initialPos = { col: 4, row: 4, height: 0 }
  first.entities = [
    {
      id: 'npc',
      sprite: 'walker',
      pos: initialPos,
      pages: [{ id: 'normal', label: 'Normal', auto: 'idle' }],
      initialPage: 'normal',
      behaviors: {
        auto: {
          idle: {
            label: 'Idle',
            order: 0,
            flow: {
              kind: 'stages',
              initial: 'idle',
              stages: [{ id: 'idle', body: [], next: { kind: 'complete' } }],
            },
          },
          route: {
            label: 'Diagonal route',
            order: 1,
            flow: {
              kind: 'stages',
              initial: 'move',
              stages: [
                {
                  id: 'move',
                  body: [
                    {
                      kind: 'moveEntity',
                      target,
                      to: { col: 12, row: 6, height: 0 },
                      speed: 'normal',
                    },
                    { kind: 'giveMoney', delta: 7 },
                    {
                      kind: 'selectEntityBehavior',
                      target,
                      channel: 'auto',
                      selection: { kind: 'use', value: 'idle' },
                    },
                  ],
                  next: { kind: 'complete' },
                },
              ],
            },
          },
        },
      },
    },
    startRouteSwitch(),
  ]
  const { host, assertInputUnchanged } = await bootSaveScenario({ first })
  await advance(
    host,
    () => state().world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.at.kind === 'completed',
  )

  const { store, saved } = await saveInFlight(host, 100)
  expect(saved.world.money).toBe(50)
  await key(host, 'Enter')
  await advance(host, () => npc().pos.col > 4)
  expect(npc().pos.col).toBeLessThan(12)
  expect(state().world.money).toBe(50)
  await reloadQuickSlot(host, 100)
  await advanceWorldFrames(host, 80)
  expect(npc().pos).toEqual(initialPos)
  expect(state().world.money).toBe(50)
  expect(state().world.script?.behaviors.entities?.a?.npc?.auto).toEqual(
    saved.world.script?.behaviors.entities?.a?.npc?.auto,
  )
  expect(await store.getPayload('quick')).toEqual(saved)
  assertInputUnchanged()
})
