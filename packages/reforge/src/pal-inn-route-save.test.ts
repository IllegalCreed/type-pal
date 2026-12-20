// @vitest-environment jsdom

import { type AuthorScriptFlow, validateAuthorScenes } from '@type-pal/content'
import { expect, test } from 'vitest'
import inn from '../../../projects/pal/content/scenes/s003.json' with { type: 'json' }
import {
  advanceWorldFrames,
  bootSaveScenario,
  npc,
  reloadQuickSlot,
  startRouteSwitch,
  target,
} from './__tests__/runtime-shell/automatic-save.js'
import { drain, key } from './__tests__/runtime-shell/driver.js'
import { shellScene } from './__tests__/runtime-shell/project.js'
import { saveInFlight } from './__tests__/runtime-shell/quick-restore.js'
import { advance, state } from './__tests__/runtime-shell/scenarios.js'
import { expectDefined } from './defined.js'

const hallAunt = { scene: 's003', entity: 'e56' }
const kitchenAunt = { scene: 's001', entity: 'e19' }

function readAunt() {
  const hall = expectDefined(validateAuthorScenes([structuredClone(inn)])[0])
  expect(hall.id).toBe(hallAunt.scene)
  return expectDefined(hall.entities.find((entity) => entity.id === hallAunt.entity))
}

// 保留作者的路段和等待。小场景只平移坐标、改写实体地址。
function auntRouteScene(initialAuto: 'route' | 'idle') {
  const aunt = readAunt()
  const route = expectDefined(aunt.behaviors?.auto?.['legacy-006']).flow
  if (route.kind !== 'stages') throw new Error('actual aunt route must use ordinary steps')
  for (const stage of route.stages)
    for (const command of stage.body) {
      if (command.kind === 'wait') continue
      if (command.kind === 'finishStep') {
        expect(command.next).toEqual({ kind: 'complete' })
        continue
      }
      if (
        command.kind !== 'moveEntity' &&
        command.kind !== 'setEntityTriggerActivation' &&
        command.kind !== 'selectEntityBehavior'
      )
        throw new Error(`unexpected aunt route command: ${command.kind}`)
      expect(command.target).toEqual(hallAunt)
      command.target = target
      if (command.kind === 'moveEntity')
        command.to = { ...command.to, col: command.to.col - 120, row: command.to.row - 41 }
    }
  const idle: AuthorScriptFlow = {
    kind: 'stages',
    initial: 'idle',
    stages: [{ id: 'idle', body: [], next: { kind: 'complete' } }],
  }
  const first = shellScene('a')
  first.entities = [
    {
      id: 'npc',
      sprite: 'walker',
      pos: { col: aunt.pos.col - 120, row: aunt.pos.row - 41, height: aunt.pos.height },
      pages: [
        {
          id: 'normal',
          label: 'Normal',
          auto: initialAuto,
          trigger: 'before',
          triggerActivation: { on: 'interact', range: 2 },
        },
      ],
      initialPage: 'normal',
      behaviors: {
        auto: {
          idle: { label: 'Idle', order: 0, flow: idle },
          route: { label: 'Actual aunt route', order: 1, flow: route },
        },
        trigger: {
          before: { label: 'Before arrival', order: 0, flow: idle },
          'greet-after-guests': { label: 'After arrival', order: 1, flow: idle },
        },
      },
    },
    startRouteSwitch(),
  ]
  return first
}
test.each([
  'first-target',
  'stairs',
] as const)('F5 during the actual one-step aunt route at %s captures the in-flight pose immediately, and F9 resumes that command', async (phase) => {
  const { host, assertInputUnchanged } = await bootSaveScenario({ first: auntRouteScene('route') })
  await advance(host, () => {
    const position = npc().pos
    return phase === 'first-target'
      ? position.col < 4 && position.col > 1
      : position.col > 2 && position.col < 11 && position.row > 8
  })

  const { store, saved } = await saveInFlight(host, 100)
  const capturedPose = structuredClone(npc().pos)
  expect(saved.world.script?.entityPos?.a?.npc).toEqual(capturedPose)
  expect(saved.world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.at).toEqual({
    kind: 'stage',
    stage: 'leave-reception',
  })
  expect(saved.world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.resume?.frames).toEqual([
    { index: phase === 'first-target' ? 2 : 8 },
  ])
  expect(saved.world.script?.behaviors.entities?.a?.npc?.trigger?.selection).toBeUndefined()
  await reloadQuickSlot(host, 100)
  expect(npc().pos).toEqual(capturedPose)
  for (let frame = 0; frame < 3; frame++) {
    await host.frame(100)
    await drain()
    const position = npc().pos
    if (phase === 'first-target') expect(position.col).toBeLessThanOrEqual(capturedPose.col)
    else {
      expect(position.col).toBeGreaterThanOrEqual(capturedPose.col)
      expect(position.row).toBeGreaterThanOrEqual(capturedPose.row)
    }
  }
  await advance(
    host,
    () => state().world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.at.kind === 'completed',
    160,
  )
  expect(npc().pos).toEqual({ col: 17, row: 25, height: 0 })
  expect(state().world.money).toBe(50)
  expect(state().world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.at).toEqual({
    kind: 'completed',
  })
  expect(state().world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.resume).toBeUndefined()
  expect(state().world.script?.behaviors.entities?.a?.npc?.trigger?.selection).toEqual({
    kind: 'use',
    value: 'greet-after-guests',
  })
  expect(await store.getPayload('quick')).toEqual(saved)
  assertInputUnchanged()
})

test('F9 during the actual aunt multi-command route cancels every remaining move and final trigger switch', async () => {
  const first = auntRouteScene('idle')
  const initialPos = structuredClone(expectDefined(first.entities[0]).pos)
  const { host, assertInputUnchanged } = await bootSaveScenario({ first })
  await advance(
    host,
    () => state().world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.at.kind === 'completed',
  )

  const { store, saved } = await saveInFlight(host, 100)
  await key(host, 'Enter')
  await advance(host, () => npc().pos.col > 2 && npc().pos.row > 8)
  expect(npc().pos.row).toBeLessThan(25)
  await reloadQuickSlot(host, 100)
  await advanceWorldFrames(host, 140)
  expect(npc().pos).toEqual(initialPos)
  expect(state().world.money).toBe(50)
  expect(state().world.script?.behaviors.entities?.a?.npc).toEqual(
    saved.world.script?.behaviors.entities?.a?.npc,
  )
  expect(await store.getPayload('quick')).toEqual(saved)
  assertInputUnchanged()
})

test('the actual kitchen departure hides the hall aunt, settles and survives F5/F9', async () => {
  const route = expectDefined(readAunt().behaviors?.auto?.['go-to-kitchen']).flow
  for (const stage of route.stages)
    for (const command of stage.body) {
      if (command.kind === 'moveEntity') {
        expect(command.target).toEqual(hallAunt)
        command.target = target
        command.to = { ...command.to, col: command.to.col - 123, row: command.to.row - 60 }
      } else if (command.kind === 'setEntityState') {
        expect(command.target).toEqual(command.state === 0 ? hallAunt : kitchenAunt)
        command.target =
          command.target.scene === hallAunt.scene ? target : { scene: 'b', entity: 'kitchen-aunt' }
      } else if (command.kind !== 'wait' && command.kind !== 'finishStep') {
        throw new Error(`unexpected canonical kitchen departure command: ${command.kind}`)
      }
    }
  const first = shellScene('a'),
    second = shellScene('b')
  first.entities = [
    {
      id: 'npc',
      sprite: 'walker',
      pos: { col: 14, row: 6, height: 0 },
      pages: [{ id: 'normal', label: 'Normal', auto: 'route' }],
      initialPage: 'normal',
      behaviors: { auto: { route: { label: 'Actual kitchen departure', order: 0, flow: route } } },
    },
  ]
  second.entities = [
    { id: 'kitchen-aunt', sprite: 'walker', pos: { col: 4, row: 4, height: 0 }, hidden: true },
  ]
  const { host, assertInputUnchanged } = await bootSaveScenario({ first, second })
  const completed = () =>
    state().world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.at.kind === 'completed'
  await advance(host, completed)
  expect(npc().pos).toEqual({ col: 1, row: 1, height: 0 })
  expect(npc().hidden).toBe(true)
  expect(state().world.script?.entityState).toMatchObject({
    a: { npc: 0 },
    b: { 'kitchen-aunt': 2 },
  })

  const { saved } = await saveInFlight(host, 100)
  expect(saved.world.script?.behaviors.entities?.a?.npc?.auto?.cursor?.at).toEqual({
    kind: 'completed',
  })
  await reloadQuickSlot(host, 100)
  await advanceWorldFrames(host, 20)
  expect(completed()).toBe(true)
  expect(npc().hidden).toBe(true)
  expect(state().world.script?.entityState).toEqual(saved.world.script?.entityState)
  expect(state().world.script?.entityPos).toEqual(saved.world.script?.entityPos)
  expect(state().world.money).toBe(50)
  assertInputUnchanged()
})
