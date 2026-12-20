import type { WorldState } from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import { checkpointHarness } from './__tests__/checkpoint-export-fixture.js'
import { withWorldPreset } from './dev-preset.js'

function makeWorld(): WorldState {
  return {
    party: [
      {
        id: 'hero',
        template: 'hero',
        level: 5,
        exp: 0,
        hp: 50,
        maxHP: 120,
        mp: 20,
        maxMP: 40,
        attack: 10,
        defense: 8,
        magicAttack: 6,
        speed: 9,
        luck: 5,
        equipment: { weapon: 'wood-sword' },
        tags: [],
      },
    ],
    money: 100,
    learnedSkills: { hero: ['basic'] },
    inventory: [{ itemId: 'herb', count: 2 }],
  }
}

function makePresetParty(): WorldState['party'] {
  return [
    {
      id: 'ninja',
      template: 'ninja',
      level: 99,
      exp: 0,
      hp: 999,
      maxHP: 999,
      mp: 999,
      maxMP: 999,
      attack: 99,
      defense: 99,
      magicAttack: 99,
      speed: 99,
      luck: 99,
      equipment: { weapon: 'god-blade' },
      tags: [],
      extraStatuses: [{ status: 'protect', turns: 7 }],
    },
  ]
}

describe('DEV battle world preset', () => {
  test('战斗期间所有写入 world 后,结束恢复战前深等状态', async () => {
    const world = makeWorld()
    const before = structuredClone(world)
    await withWorldPreset(world, { party: makePresetParty() }, async () => {
      // The battle can change the active world or add optional runtime fields.
      world.party[0]!.hp = 1
      world.party[0]!.level = 1
      world.money += 500
      world.learnedSkills.hero = [...(world.learnedSkills.hero ?? []), 'fire']
      world.inventory.push({ itemId: 'elixir', count: 1 })
      world.collectValue = 12
    })
    expect(world).toEqual(before)
    expect(Object.hasOwn(world, 'collectValue')).toBe(false)
  })

  test('预设队伍/inventory 在战斗期间生效', async () => {
    const world = makeWorld()
    let seen: WorldState['party'] | undefined
    await withWorldPreset(
      world,
      {
        party: makePresetParty(),
        learnedSkills: { ninja: ['shadow-step'] },
        inventory: [{ itemId: 'elixir', count: 9 }],
      },
      async () => {
        seen = structuredClone(world.party)
        expect(world.learnedSkills).toEqual({ ninja: ['shadow-step'] })
        expect(world.inventory).toEqual([{ itemId: 'elixir', count: 9 }])
      },
    )
    expect(seen?.[0]?.id).toBe('ninja')
    expect(world.party[0]?.id).toBe('hero')
  })

  test('战斗取消传播原异常并恢复战前世界', async () => {
    const world = makeWorld()
    const before = structuredClone(world)
    const cancelled = new DOMException('battle owner cancelled', 'AbortError')
    await expect(
      withWorldPreset(world, { party: makePresetParty() }, async () => {
        world.money = -1
        throw cancelled
      }),
    ).rejects.toBe(cancelled)
    expect(world).toEqual(before)
  })
})

test('leaving a DEV battle keeps the running script connected to subsequent checkpoints', async () => {
  const { world, runtime, hooks } = checkpointHarness({ currentSceneId: () => 'target' })
  const signal = new AbortController().signal
  const setFlag = (flag: string) =>
    runtime.runCommands([{ kind: 'setFlag', flag, value: true }], { signal })
  await setFlag('before')
  await withWorldPreset(world, { party: makePresetParty() }, async () => {
    await setFlag('transient')
    expect(world.script?.flags.transient).toBe(true)
  })
  await setFlag('after')
  // Flags already live in a nested table. Adding a new table detects a detached script root.
  await runtime.runCommands(
    [{ kind: 'setEntityLayer', target: { scene: 'target', entity: 'entity' }, layer: 3 }],
    { signal },
  )
  const checkpoint = await hooks.dumpSave()
  expect(checkpoint.world.script?.flags).toEqual({ before: true, after: true })
  expect(checkpoint.world.script?.entityLayer).toEqual({ target: { entity: 3 } })
})
