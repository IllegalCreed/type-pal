import type { WorldState } from '@type-pal/content'
import { expect, test } from 'vitest'
import { applyPalInventoryEffect } from './__tests__/pal-corrections-harness.js'
import {
  dialogueRows,
  installedBehavior,
  restoredWorld,
} from './__tests__/pal-interaction-fixture.js'
import { makeTestWorld } from './__tests__/party-inventory-fixture.js'
import { digest, hostOptions } from './__tests__/script-world-fixture.js'
import { expectDefined } from './defined.js'
import { SupersedingFadeDriver } from './fade-driver.js'
import { palReferences, palScene } from './pal-scene-fixture.js'
import type { RuntimeLeafCommand } from './runtime-script-compiler.js'
import { ScriptProjectRuntime } from './runtime-script-project.js'

const scene = palScene('s010')
const doctor = 'e191'

function clinic(
  options: {
    world?: WorldState
    beforeDialogue?: (signal: AbortSignal) => void
    onFadeStarted?: (signal: AbortSignal) => void
  } = {},
) {
  const world = options.world ?? { ...makeTestWorld(), inventory: [] }
  const hero = expectDefined(world.party[0])
  const defaults = hostOptions(scene)
  const effects: RuntimeLeafCommand[] = []
  const fade = new SupersedingFadeDriver()
  const dialogueOpacity: number[] = []
  let time = 0
  // 只模拟药品入包与治疗。淡幕由真实驱动持有，取消可以发生在开始和第一次推进之间。
  const runtime = new ScriptProjectRuntime({ sharedScripts: {} }, world, digest, {
    ...defaults,
    lifecycleReferences: palReferences,
    currentSceneId: () => scene.id,
    scene: palScene,
    query: { ...defaults.query, allFullHp: () => world.party.every((c) => c.hp >= c.maxHP) },
    gameplayNow: () => time,
    async executeEffect(command, _context, signal) {
      if (command.kind === 'dialog') {
        options.beforeDialogue?.(signal)
        signal.throwIfAborted()
        dialogueOpacity.push(fade.value)
      }
      effects.push(command)
      switch (command.kind) {
        case 'fade': {
          const duration = command.ms ?? 300
          const pending = fade.begin(command.dir === 'out' ? 1 : 0, time, duration, signal)
          options.onFadeStarted?.(signal)
          time += duration
          fade.advance(time)
          await pending
          return
        }
        case 'giveItem':
          applyPalInventoryEffect(world, command)
          return
        case 'increaseHpMp':
          for (const member of world.party) {
            if (member.hp <= 0) continue
            if (command.pools !== 'mp')
              member.hp = Math.max(0, Math.min(member.maxHP, member.hp + command.delta))
            if (command.pools !== 'hp')
              member.mp = Math.max(0, Math.min(member.maxMP, member.mp + command.delta))
          }
      }
    },
  })
  return {
    world,
    hero,
    effects,
    fade,
    dialogueOpacity,
    async install(sourceScene: string, behavior = 'legacy-001') {
      await runtime.runCommands([installedBehavior(sourceScene, scene.id, doctor, behavior)], {
        signal: new AbortController().signal,
      })
    },
    async activate(signal = new AbortController().signal) {
      effects.length = 0
      dialogueOpacity.length = 0
      expect(await runtime.runEntityBehavior(scene, doctor, 'trigger', { signal })).toBe(true)
      return [...effects]
    },
    cursor: () => world.script?.behaviors.entities?.s010?.e191?.trigger?.cursor?.at,
  }
}

function expectVisibleCare(run: ReturnType<typeof clinic>) {
  expect(run.effects.filter((c) => c.kind === 'fade')).toEqual([
    { kind: 'fade', dir: 'out', ms: 600 },
    { kind: 'fade', dir: 'in', ms: 600 },
  ])
  const count = run.effects.filter((c) => c.kind === 'dialog').length
  expect(count).toBeGreaterThan(0)
  expect(run.dialogueOpacity).toEqual(Array(count).fill(0))
  expect(run.fade.value).toBe(0)
  expect(run.fade.active).toBe(false)
}

test('the installed doctor gift advances once into repeatable shop service, including after SAVE12 restore', async () => {
  // Original install entry 1062 -> L_2018, advance 2024 -> 2025, plain end 2030.
  const first = clinic()
  first.hero.hp = first.hero.maxHP
  await first.install('s002')
  expect(dialogueRows(await first.activate())).toEqual(['dlg.714', 'dlg.715', 'dlg.716', 'dlg.717'])
  expect(first.world.inventory).toEqual([{ itemId: '107', count: 1 }])
  expect(first.cursor()).toEqual({ kind: 'stage', stage: 'care-and-shop' })
  const restored = clinic({ world: await restoredWorld(first.world, scene.id) })
  for (let attempt = 0; attempt < 3; attempt++) {
    const commands = await restored.activate()
    expect(dialogueRows(commands)).toEqual(['dlg.719'])
    expect(commands.filter((command) => command.kind === 'openShop')).toEqual([
      { kind: 'openShop', mode: 'buy', shop: 1 },
    ])
    expect(commands.filter((command) => command.kind === 'giveItem')).toEqual([])
    expect(restored.world.inventory).toEqual([{ itemId: '107', count: 1 }])
    expect(restored.cursor()).toEqual(first.cursor())
  }
})

test('the doctor successor heals injured visitors without falling through into the healthy shop branch', async () => {
  // Source 2025 jumps to 2008 when HP is not full. End 2017 returns from that branch.
  const run = clinic()
  await run.install('s002')
  await run.activate()
  const injured = await run.activate()
  expectVisibleCare(run)
  expect(run.hero.mp).toBe(run.hero.maxMP)
  expect(run.hero.hp).toBe(run.hero.maxHP)
  expect(dialogueRows(injured)).toEqual(['dlg.708', 'dlg.709', 'dlg.710', 'dlg.712'])
  expect(injured.filter((command) => command.kind === 'increaseHpMp')).toEqual([
    { kind: 'increaseHpMp', delta: 9999 },
  ])
  expect(injured.filter((command) => command.kind === 'openShop')).toEqual([])
  expect(run.world.inventory).toEqual([{ itemId: '107', count: 1 }])
  expect(dialogueRows(await run.activate())).toEqual(['dlg.719'])
})

test.each([
  {
    behavior: 'default',
    injuredRows: [708, 709, 710, 712],
    healthyRows: [705, 706],
    shop: false,
  },
  {
    behavior: 'legacy-003',
    injuredRows: [1203, 1204, 1205, 1207, 1208],
    healthyRows: [1196, 1197, 1198, 1199, 1200, 1201],
    shop: true,
  },
])('doctor $behavior ends its injured branch before any healthy dialogue or shop', async (entry) => {
  // L_2003 -> L_2008/plain end 2017, L_3308 -> L_3320/plain end 3331.
  const run = clinic()
  if (entry.behavior !== 'default') await run.install('s001', entry.behavior)
  const injured = await run.activate()
  expectVisibleCare(run)
  expect(run.hero.mp).toBe(run.hero.maxMP)
  expect(run.hero.hp).toBe(run.hero.maxHP)
  expect(dialogueRows(injured)).toEqual(entry.injuredRows.map((id) => `dlg.${id}`))
  expect(injured.some((command) => command.kind === 'openShop')).toBe(false)
  expect(injured.some((command) => command.kind === 'increaseHpMp')).toBe(true)
  const healthy = await run.activate()
  expect(dialogueRows(healthy)).toEqual(entry.healthyRows.map((id) => `dlg.${id}`))
  expect(healthy.some((command) => command.kind === 'openShop')).toBe(entry.shop)
  expect(healthy.some((command) => command.kind === 'increaseHpMp')).toBe(false)
  expect(run.world.inventory).toEqual([])
})

test('aborting a treatment fade releases the curtain and cannot replay the earlier medicine gift', async () => {
  const controller = new AbortController()
  const run = clinic({
    onFadeStarted(signal) {
      if (signal === controller.signal) controller.abort()
    },
  })
  await run.install('s002')
  await run.activate()
  await expect(run.activate(controller.signal)).rejects.toMatchObject({
    name: 'AbortError',
  })
  expect(run.fade.value).toBe(0)
  expect(run.fade.active).toBe(false)
  expect(dialogueRows(run.effects)).toEqual(['dlg.708', 'dlg.709', 'dlg.710'])
  expect(run.world.inventory).toEqual([{ itemId: '107', count: 1 }])
  expect(run.cursor()).toEqual({ kind: 'stage', stage: 'care-and-shop' })
  expect(dialogueRows(await run.activate())).toEqual(['dlg.719'])
  expect(run.world.inventory).toEqual([{ itemId: '107', count: 1 }])
})

test('cancelling the gift dialogue leaves neither a reward nor a committed successor', async () => {
  const controller = new AbortController()
  const run = clinic({
    beforeDialogue(signal) {
      if (signal === controller.signal) controller.abort()
    },
  })
  await run.install('s002')
  await expect(run.activate(controller.signal)).rejects.toMatchObject({
    name: 'AbortError',
  })
  expect(run.world.inventory).toEqual([])
  expect(run.cursor()).toBeUndefined()
  await run.activate()
  expect(run.world.inventory).toEqual([{ itemId: '107', count: 1 }])
  expect(run.cursor()).toEqual({ kind: 'stage', stage: 'care-and-shop' })
})
