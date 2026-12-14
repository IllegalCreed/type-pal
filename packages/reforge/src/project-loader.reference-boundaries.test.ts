import { validateAssetCatalog } from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import { gzipFrames, rleRecord } from './__tests__/asset-rle-fixtures.js'
import {
  applyPoisonCommand,
  itemWithUseScript,
  loadingProjectFiles,
  playerBattleSpriteDefinition,
  poisonDefinition,
  sceneWithArrivalCommands,
  starterMap,
} from './__tests__/project-loading-boundaries/project-fixture.js'
import { observeProjectReads } from './__tests__/project-loading-boundaries/read-observer.js'
import { baseJsons, manifest } from './__tests__/project-loading-boundaries/startup-fixture.js'
import {
  assembleCurrentProject,
  loadAuthorScene,
  loadCurrentProjectFrom,
} from './project-loader.js'

async function rejectOf(promise: Promise<unknown>) {
  return promise.then(
    () => ({ kind: 'resolved', message: '' }),
    (error: unknown) => ({
      kind: 'rejected',
      message: error instanceof Error ? error.message : String(error),
    }),
  )
}

describe('场景 mapId 引用接线', () => {
  test('入口 mapId 悬空精确拒绝，登记同一 mapId 后装配成功', async () => {
    const marker = 'C2-entry-map-reference'
    const scenes = { s001: { body: sceneWithArrivalCommands('s001', 'map-ghost', []) } }
    const red = await rejectOf(
      loadCurrentProjectFrom(observeProjectReads(loadingProjectFiles({ scenes }))),
    )
    expect(red.kind, marker).toBe('rejected')
    expect(red.message, marker).toContain(
      'manifest.entryPoints[new-game].scene(s001): mapId "map-ghost" 不在地图索引',
    )
    const files = loadingProjectFiles({ scenes })
    files['content/maps/index.json'] = {
      version: 1,
      maps: [{ id: 'map-ghost', name: '登记地图', path: 'content/maps/map-001.json' }],
    }
    const green = await loadCurrentProjectFrom(observeProjectReads(files))
    expect(green.entryScene.mapId).toBe('map-ghost')
  })

  test('惰性场景 mapId 悬空精确拒绝，登记同一 mapId 后加载成功', async () => {
    const marker = 'C2-lazy-map-reference'
    const files = loadingProjectFiles({
      extraSceneIds: ['s002'],
      scenes: { s002: { body: sceneWithArrivalCommands('s002', 'map-ghost', []) } },
    })
    const project = await loadCurrentProjectFrom(observeProjectReads(files))
    const red = await rejectOf(loadAuthorScene(project, 's002'))
    expect(red.kind, marker).toBe('rejected')
    expect(red.message, marker).toContain(
      'content/scenes/s002.json: mapId "map-ghost" 不在地图索引',
    )
    files['content/maps/index.json'] = {
      version: 1,
      maps: [
        { id: 'map-001', name: '入口地图', path: 'content/maps/map-001.json' },
        { id: 'map-ghost', name: '登记地图', path: 'content/maps/map-ghost.json' },
      ],
    }
    files['content/maps/map-ghost.json'] = starterMap(1)
    const restored = await loadCurrentProjectFrom(observeProjectReads(files))
    await expect(loadAuthorScene(restored, 's002')).resolves.toMatchObject({
      id: 's002',
      mapId: 'map-ghost',
    })
  })
})

const conditionArms = [
  {
    axis: 'actor',
    actor: 'actor.ghost',
    poison: 7,
    suffix: '.actor: 角色 "actor.ghost" 不在 actors',
  },
  {
    axis: 'poison',
    actor: 'actor.hero',
    poison: 9,
    suffix: '.condition.poisonId: 毒 9 不在 poisons',
  },
]

describe('入口场景条件引用接线', () => {
  test.each(conditionArms)('入口 $axis 引用悬空精确拒绝，闭合同链绿', async ({
    axis,
    actor,
    poison,
    suffix,
  }) => {
    const marker = `C3-scene-${axis}`
    const scene = (commandActor: string, poisonId: number) => ({
      s001: {
        body: sceneWithArrivalCommands('s001', 'map-001', [
          applyPoisonCommand(commandActor, poisonId),
        ]),
      },
    })
    const red = await rejectOf(
      loadCurrentProjectFrom(
        observeProjectReads(
          loadingProjectFiles({
            poisons: [poisonDefinition(7)],
            scenes: scene(actor, poison),
          }),
        ),
      ),
    )
    expect(red.kind, marker).toBe('rejected')
    expect(red.message, marker).toContain(
      `manifest.entryPoints[new-game].scene(s001).hooks.onEnter.variants.main.flow.stages[0].body[0]${suffix}`,
    )
    const green = await loadCurrentProjectFrom(
      observeProjectReads(
        loadingProjectFiles({
          poisons: [poisonDefinition(7)],
          scenes: scene('actor.hero', 7),
        }),
      ),
    )
    const flow = green.authorContent.entryScene.hooks?.onEnter?.variants.main?.flow
    expect(flow && flow.kind === 'stages' ? flow.stages[0]?.body : undefined).toEqual([
      applyPoisonCommand('actor.hero', 7),
    ])
  })
})

describe('item-private 使用脚本条件接线', () => {
  test('item 脚本 actor 引用悬空精确拒绝，闭合同链绿', async () => {
    const marker = 'C4-item-condition'
    const files = (actor: string) =>
      loadingProjectFiles({
        poisons: [poisonDefinition(7)],
        items: [itemWithUseScript('talisman', [applyPoisonCommand(actor, 7)])],
      })
    const red = await rejectOf(loadCurrentProjectFrom(observeProjectReads(files('actor.ghost'))))
    expect(red.kind, marker).toBe('rejected')
    expect(red.message, marker).toContain(
      'items[0].use.effects[0].script.body[0].actor: 角色 "actor.ghost" 不在 actors',
    )
    const green = await loadCurrentProjectFrom(observeProjectReads(files('actor.hero')))
    expect(green.items.talisman?.use?.effects[0]).toEqual({
      kind: 'itemPrivateScript',
      script: { id: 'use', label: '使用', body: [applyPoisonCommand('actor.hero', 7)] },
    })
  })
})

describe('sharedScripts 条件接线', () => {
  test.each(conditionArms)('shared $axis 引用悬空精确拒绝，闭合同链绿', async ({
    axis,
    actor,
    poison,
    suffix,
  }) => {
    const marker = `C6-shared-${axis}`
    const files = (commandActor: string, poisonId: number) =>
      loadingProjectFiles({
        poisons: [poisonDefinition(7)],
        sharedScripts: {
          talisman: {
            name: 'Talisman',
            self: 'none',
            body: [applyPoisonCommand(commandActor, poisonId)],
          },
        },
      })
    const red = await rejectOf(loadCurrentProjectFrom(observeProjectReads(files(actor, poison))))
    expect(red.kind, marker).toBe('rejected')
    expect(red.message, marker).toContain(`sharedScripts.talisman.body[0]${suffix}`)
    const green = await loadCurrentProjectFrom(observeProjectReads(files('actor.hero', 7)))
    expect(green.sharedScripts.talisman?.body[0]).toEqual(applyPoisonCommand('actor.hero', 7))
  })
})

describe('装备战斗精灵引用接线', () => {
  test('悬空 battle sprite 后置接线拒收，补登记同链绿', async () => {
    const marker = 'C7-equip-battle-sprite'
    const items = [
      {
        id: 'sword-1',
        name: 'item.sword-1',
        desc: [],
        buyPrice: 100,
        sellPrice: 50,
        sellable: true,
        equip: {
          slot: 'weapon',
          equipableBy: ['actor.hero'],
          effects: [{ kind: 'battleSprite', byActor: { 'actor.hero': 'bs.ghost' } }],
        },
      },
    ]
    async function filesWithSprites(registered: string[]) {
      const files = loadingProjectFiles({
        items,
        battleSprites: registered.map((id) => playerBattleSpriteDefinition(id, 'battle.hero')),
      })
      const pixels = [17, 31, 47, 63] as const
      const bytes = await gzipFrames(...Array.from({ length: 10 }, () => pixels))
      const record = await rleRecord('battle-sprite', 'battle-hero', bytes)
      const assets = validateAssetCatalog(files['assets/index.json'])
      assets.assets['battle.hero'] = record
      files[record.path] = bytes
      return files
    }
    const red = await rejectOf(
      loadCurrentProjectFrom(observeProjectReads(await filesWithSprites(['bs.hero']))),
    )
    expect(red.kind, marker).toBe('rejected')
    expect(red.message, marker).toContain(
      'items[0](sword-1).equip.effects[0].byActor.actor.hero: 战斗精灵 "bs.ghost" 不在 battleSprites 注册表',
    )
    const green = await loadCurrentProjectFrom(
      observeProjectReads(await filesWithSprites(['bs.hero', 'bs.ghost'])),
    )
    expect(green.battleSpritesById['bs.ghost']).toBeDefined()
    expect(green.items['sword-1']?.equip?.effects[0]).toEqual({
      kind: 'battleSprite',
      byActor: { 'actor.hero': 'bs.ghost' },
    })
  })
})

test('拒绝角色唯一出厂技能种子中的悬空 skill id', () => {
  const invalid = structuredClone(baseJsons)
  invalid.actors.push({
    id: 'hero',
    name: 'name.li',
    spriteId: 'sprite.li',
    battler: {
      battleSprite: 'battle.hero',
      baseStats: {
        level: 1,
        hp: 10,
        maxHP: 10,
        mp: 5,
        maxMP: 5,
        attack: 1,
        defense: 1,
        magicAttack: 1,
        speed: 1,
        luck: 1,
      },
      initialEquipment: {},
      initialMagic: ['missing-skill'],
    },
  })
  expect(() => assembleCurrentProject(manifest(), invalid)).toThrow(
    /actors\[1\]\(hero\)\.battler\.initialMagic\[0\].*missing-skill/,
  )
})
