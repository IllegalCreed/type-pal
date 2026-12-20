// @vitest-environment jsdom

import type { AuthorCommand, AuthorStagesFlow } from '@type-pal/content'
import { expect, test, vi } from 'vitest'
import {
  advanceWorldFrames,
  bootSaveScenario,
  npc,
  pauseSwitch,
  reloadQuickSlot,
  saveFirstManualSlot,
  target,
} from './__tests__/runtime-shell/automatic-save.js'
import { automatic } from './__tests__/runtime-shell/automatic-scene.js'
import { drain, key } from './__tests__/runtime-shell/driver.js'
import { gaitOf } from './__tests__/runtime-shell/motion-observation.js'
import { shellScene } from './__tests__/runtime-shell/project.js'
import { saveInFlight } from './__tests__/runtime-shell/quick-restore.js'
import { advance, state } from './__tests__/runtime-shell/scenarios.js'
import { interactiveWalker } from './__tests__/runtime-shell/scene-entry.js'

test.each([
  'hidden',
  'suspended',
] as const)('a paused command inside one ordinary step remains saveable when %s before F5, then resumes without replay', async (mode) => {
  const pause: AuthorCommand =
    mode === 'hidden'
      ? { kind: 'setEntityState', target, state: 0 }
      : { kind: 'suspendEntity', target, ticks: 100 }
  const resume: AuthorCommand =
    mode === 'hidden'
      ? { kind: 'setEntityState', target, state: 1 }
      : { kind: 'restoreEntity', target }
  const first = shellScene('a')

  first.entities = [
    automatic('npc', [
      { kind: 'giveMoney', delta: 7 },
      pause,
      { kind: 'wait', ms: 100 },
      { kind: 'giveMoney', delta: 9 },
      { kind: 'finishStep', next: { kind: 'complete' } },
    ]),
    interactiveWalker('switch', 2, [resume]),
  ]
  const { host, assertInputUnchanged } = await bootSaveScenario({ first })
  const cursor = { kind: 'stage', stage: 'one' }
  await advance(host, () => {
    const at = state().world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.at
    return at?.kind === 'stage' && at.stage === 'one' && state().world.money === 57
  })
  expect(state().world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.at).toEqual(cursor)
  for (let frame = 0; frame < 5; frame++) {
    await host.frame(100)
    await drain()
  }
  expect(state().world.money).toBe(57)

  const { saved: payload } = await saveInFlight(host, 100)
  expect(payload.world.money).toBe(57)
  expect(payload.world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.at).toEqual(cursor)

  await key(host, 'Enter')
  await advance(host, () => state().world.money === 66)
  await reloadQuickSlot(host, 100)
  await advanceWorldFrames(host, 5)
  expect(state().world.money).toBe(57)
  await key(host, 'Enter')
  await advance(host, () => {
    const at = state().world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.at
    return state().world.money === 66 && at?.kind === 'completed'
  })
  expect(state().world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.at).toEqual({
    kind: 'completed',
  })
  assertInputUnchanged()
})

function moveOnce(kind: 'stepEntity' | 'chasePlayer'): AuthorCommand {
  return kind === 'stepEntity' ? { kind, target, dir: 'right' } : { kind, range: 8 }
}
test.each([
  'stepEntity',
  'chasePlayer',
] as const)('the ordinary save menu snapshots a queued auto %s without waiting for a frozen world tick', async (kind) => {
  const first = shellScene('a')

  first.entities = [automatic('npc', [moveOnce(kind), { kind: 'giveMoney', delta: 7 }])]
  const { host, assertInputUnchanged } = await bootSaveScenario({ first })
  await drain()
  const initial = { col: 4, row: 4, height: 0 }
  expect(npc().pos).toEqual(initial)
  const { saved } = await saveFirstManualSlot(host)
  expect(npc().pos).toEqual(initial)
  expect(saved.world.money).toBe(50)
  expect(saved.world.script?.entityPos?.a?.npc).toEqual(initial)
  expect(saved.world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.resume?.frames).toEqual([
    { index: 0 },
  ])
  assertInputUnchanged()
})

test.each([
  'stepEntity',
  'chasePlayer',
] as const)('a committed auto %s saved during its following wait never applies its relative movement twice after F9', async (kind) => {
  const first = shellScene('a')

  first.entities = [
    automatic('npc', [moveOnce(kind), { kind: 'wait', ms: 1000 }, { kind: 'giveMoney', delta: 7 }]),
  ]
  const { host, assertInputUnchanged } = await bootSaveScenario({ first })
  await drain()
  await host.frame(100)

  // step 右移四分之一格。追向 (2,2) 时像素横差为零，朝上走一个整格。
  const committed =
    kind === 'stepEntity' ? { col: 4.25, row: 4, height: 0 } : { col: 4, row: 3, height: 0 }
  expect(npc().pos).toEqual(committed)
  expect(gaitOf('npc')).toBe(1)
  // The real frame receipt includes the step acknowledgement. Save at the next authored
  // wait: this is the first user-accessible post-commit boundary, not an intercepted timeout.
  for (let tick = 0; tick < 2; tick++) {
    await host.frame(100)
    expect(npc().pos).toEqual(committed)
    expect(gaitOf('npc')).toBe(1)
    expect(state().world.money).toBe(50)
  }

  const { saved } = await saveInFlight(host)
  expect(saved.world.money).toBe(50)
  expect(saved.world.script?.entityPos?.a?.npc).toEqual(committed)
  expect(saved.world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.resume?.frames).toEqual([
    { index: 1 },
  ])

  await advance(host, () => state().world.money === 57)
  await reloadQuickSlot(host)
  expect(state().world.money).toBe(50)
  expect(npc().pos).toEqual(committed)
  await advance(
    host,
    () => state().world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.at.kind === 'completed',
  )
  expect(npc().pos).toEqual(committed)
  expect(state().world.money).toBe(57)
  assertInputUnchanged()
})

test.each([
  'owner',
  'target',
] as const)('a cross-target auto step followed by a wait suspended at its %s is saveable without replaying the committed step', async (who) => {
  const first = shellScene('a')
  const paused = { scene: 'a', entity: who === 'owner' ? 'owner' : 'npc' }
  first.entities = [
    { id: 'npc', sprite: 'walker', pos: { col: 4, row: 4, height: 0 } },
    {
      ...automatic('owner', [
        { kind: 'stepEntity', target, dir: 'right' },
        { kind: 'wait', ms: 1000 },
        { kind: 'giveMoney', delta: 7 },
      ]),
      pos: { col: 8, row: 8, height: 0 },
    },
    pauseSwitch(paused, 'suspendEntity'),
  ]
  const { host, assertInputUnchanged } = await bootSaveScenario({ first })
  await drain()
  await host.frame(100)

  const committed = { col: 4.25, row: 4, height: 0 }
  expect(npc().pos).toEqual(committed)
  await key(host, 'Enter', 1)
  await vi.waitFor(
    () => expect(state().world.entityLifecycles?.a?.[paused.entity]?.phase).toBe('suspended'),
    { interval: 1 },
  )
  expect(state().script.running).toBe(false)
  const { saved } = await saveInFlight(host)
  expect(saved.world.money).toBe(50)
  expect(saved.world.script?.behaviors.entities?.a?.owner?.auto?.cursor?.resume?.frames).toEqual([
    { index: 1 },
  ])

  await key(host, 'Enter', 1)
  await advance(host, () => state().world.money === 57)
  await reloadQuickSlot(host)
  expect(state().world.entityLifecycles?.a?.[paused.entity]?.phase).toBe('suspended')
  expect(npc().pos).toEqual(committed)
  expect(state().world.money).toBe(50)
  await key(host, 'Enter', 1)
  await advance(
    host,
    () => state().world.script?.behaviors.entities?.a?.owner?.auto?.cursor?.at.kind === 'completed',
  )
  expect(npc().pos).toEqual(committed)
  expect(state().world.money).toBe(57)
  assertInputUnchanged()
})

const endpoint = { col: 5, row: 4, height: 0 }
function departure(finish: 'next' | 'direct' | 'branch'): AuthorStagesFlow {
  const body: AuthorCommand[] = [
    { kind: 'moveEntity', target, to: endpoint, speed: 'slow' },
    { kind: 'giveMoney', delta: 7 },
    { kind: 'setEntityState', target, state: 0 },
  ]
  const complete: AuthorCommand = { kind: 'finishStep', next: { kind: 'complete' } }
  if (finish === 'direct') body.push(complete)
  if (finish === 'branch')
    body.push({ kind: 'branch', cond: { kind: 'chance', percent: 100 }, then: [complete] })
  return {
    kind: 'stages',
    initial: 'depart',
    stages: [
      { id: 'depart', body, ...(finish === 'next' ? { next: { kind: 'complete' as const } } : {}) },
    ],
  }
}

test.each([
  'next',
  'direct',
  'branch',
] as const)('ordinary auto completion (%s) commits after self state0, permitting F5/F9 without replay', async (finish) => {
  const first = shellScene('a')
  first.entities = [
    {
      id: 'npc',
      sprite: 'walker',
      pos: { col: 4, row: 4, height: 0 },
      pages: [{ id: 'normal', label: 'Normal', auto: 'leave' }],
      initialPage: 'normal',
      behaviors: {
        auto: { leave: { label: 'Leave', order: 0, flow: departure(finish) } },
      },
    },
  ]
  const { host, assertInputUnchanged } = await bootSaveScenario({ first })
  await advance(host, () => state().world.script?.entityState.a?.npc === 0)
  expect(state().world.money).toBe(57)
  expect(npc().pos).toEqual(endpoint)
  expect(npc().hidden).toBe(true)
  const cursor = { kind: 'completed' }

  await advance(
    host,
    () => state().world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.at.kind === 'completed',
  )
  expect(state().world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.at).toEqual(cursor)
  const { saved: payload } = await saveInFlight(host, 100)
  expect(payload.world.money).toBe(57)
  expect(payload.world.script?.entityPos?.a?.npc).toEqual(endpoint)
  expect(payload.world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.at).toEqual(cursor)
  await reloadQuickSlot(host, 100)
  await advanceWorldFrames(host, 12)
  expect(state().world.money).toBe(57)
  expect(npc().hidden).toBe(true)
  expect(state().world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.at).toEqual(cursor)
  assertInputUnchanged()
})
