// @vitest-environment node
import type { EnemyDef } from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import { loadBlankCommandProject } from './__tests__/blank-command-project.js'
import type { EditorState } from './edit-session.js'
import { serializeProject } from './project-io.js'

describe('作者项目保存校验', () => {
  test('现行作者工程通过校验并生成清单和已登记的内容文件', async () => {
    const { state } = await loadBlankCommandProject('save-validation')
    const files = serializeProject(state)
    expect(files['manifest.json']).toEqual(state.manifest)
    expect(files['content/world-variables.json']).toEqual(state.worldVariables)
    expect(files['content/scenes/index.json']).toEqual(state.sceneIndex)
  })

  test('保存前拒绝同一编号对应两个角色', async () => {
    const { state } = await loadBlankCommandProject('save-validation')
    const duplicate = structuredClone(state.actors)
    expect(duplicate.map((actor) => actor.id)).toEqual(['hero'])
    expect(() => serializeProject({ ...state, actors: [...state.actors, ...duplicate] })).toThrow(
      '保存前角色数据校验失败：actors[1].id: 重复编号 hero',
    )
  })

  test('保存拒绝缺少世界变量注册表路径的工程', async () => {
    const { state } = await loadBlankCommandProject('save-validation')
    const content = { ...state.manifest.content }
    delete content.worldVariables
    expect(() => serializeProject({ ...state, manifest: { ...state.manifest, content } })).toThrow(
      '保存前世界变量校验失败：manifest 缺 worldVariables 注册表路径',
    )
  })

  test('保存拒绝没有 ID 的实体页', async () => {
    const { state } = await loadBlankCommandProject('save-validation')
    const start = state.scenes[0]!
    // EntityDef.pages 类型允许空页记录；保存门要求作者页必须携带非空 id。
    const broken: EditorState = {
      ...state,
      scenes: [
        ...state.scenes,
        {
          ...start,
          id: 'scene-broken',
          mapId: start.mapId,
          entities: [
            {
              id: 'npc-pages',
              sprite: 'hero',
              pos: { col: 0, row: 0, height: 0 },
              pages: [{}],
            },
          ],
        },
      ],
    }
    expect(() => serializeProject(broken)).toThrow(/保存前场景数据校验失败.*pages\[0\]\.id/)
  })

  test('保存拒绝没有战斗精灵 ID 的敌人', async () => {
    const { state } = await loadBlankCommandProject('save-validation')
    const enemy = {
      id: 'enemy-p-blank',
      name: 'name.hero',
      battleSprite: '',
      yPosOffset: 0,
      stats: {
        health: 10,
        level: 1,
        exp: 0,
        cash: 0,
        attackStrength: 5,
        magicStrength: 0,
        defense: 2,
        dexterity: 5,
        fleeRate: 0,
        physicalResistance: 0,
        poisonResistance: 0,
        elemResistance: { wind: 0, thunder: 0, water: 0, fire: 0, earth: 0 },
        dualMove: false,
        collectValue: 0,
      },
      ai: { resistanceToSorcery: 0 },
      sounds: {},
    } satisfies EnemyDef
    expect(() => serializeProject({ ...state, enemies: [enemy] })).toThrow(
      /保存前敌人数据校验失败.*battleSprite/,
    )
  })

  test('保存拒绝空的共享脚本 ID', async () => {
    const { state } = await loadBlankCommandProject('save-validation')
    const scripts: NonNullable<EditorState['sharedScripts']> = {
      '': { name: '坏脚本', description: '', self: 'none', body: [] },
    }
    expect(() => serializeProject({ ...state, sharedScripts: scripts })).toThrow(
      /保存前共享脚本校验失败.*script id/,
    )
  })

  test('保存拒绝对白引用未登记的角色', async () => {
    const { state } = await loadBlankCommandProject('save-validation')
    const scripts: NonNullable<EditorState['sharedScripts']> = {
      'script-dialog': {
        name: '对话脚本',
        description: '',
        self: 'none',
        body: [
          {
            kind: 'dialog',
            cue: {
              identity: { kind: 'actor', actor: 'ghost-actor' },
              rows: [{ text: 'locale.dlg' }],
            },
          },
        ],
      },
    }
    expect(() => serializeProject({ ...state, sharedScripts: scripts })).toThrow(
      /保存前对话身份校验失败.*ghost-actor/,
    )
  })

  test('保存拒绝场景中不存在的实体地址', async () => {
    const { state } = await loadBlankCommandProject('save-validation')
    const item: EditorState['items'][number] = {
      id: 'item-place',
      name: 'name.item-place',
      desc: [],
      buyPrice: 0,
      sellPrice: 0,
      sellable: false,
      use: {
        target: 'scene',
        consuming: true,
        effects: [
          {
            kind: 'placeEntityInFront',
            target: { scene: state.scenes[0]!.id, entity: 'ghost-entity' },
            state: 0,
          },
        ],
      },
    }
    expect(() => serializeProject({ ...state, items: [item] })).toThrow(
      /保存前实体引用校验失败.*ghost-entity/,
    )
  })

  test('保存拒绝把 collectValue 用作开局资源键', async () => {
    const { state } = await loadBlankCommandProject('save-validation')
    const entry = {
      ...state.manifest.entryPoints[0]!,
      startWorld: {
        ...state.manifest.entryPoints[0]!.startWorld,
        resources: { collectValue: 1 },
      },
    }
    expect(() =>
      serializeProject({
        ...state,
        manifest: { ...state.manifest, entryPoints: [entry] },
      }),
    ).toThrow(/保存前开局数据校验失败.*collectValue/)
  })

  test('保存拒绝资产登记中的负字节数', async () => {
    const { state } = await loadBlankCommandProject('save-validation')
    const catalog = structuredClone(state.assetCatalog)
    const first = Object.values(catalog.assets)[0]!
    first.bytes = -1
    expect(() => serializeProject({ ...state, assetCatalog: catalog })).toThrow(
      /保存前资源注册表校验失败/,
    )
  })

  test('保存拒绝指向未登记地图的场景', async () => {
    const { state } = await loadBlankCommandProject('save-validation')
    const scenes = state.scenes.map((scene, index) =>
      index === 0 ? { ...scene, mapId: 'ghost-map' } : scene,
    )
    expect(() => serializeProject({ ...state, scenes })).toThrow(
      /保存前内容引用校验失败.*ghost-map/,
    )
  })

  test('保存拒绝重复战场 ID', async () => {
    const { state: base } = await loadBlankCommandProject('save-validation')
    const invalid = {
      ...base,
      manifest: {
        ...base.manifest,
        content: { ...base.manifest.content, battleFields: 'content/battle-fields.json' },
      },
      battleFields: [
        {
          id: 24,
          screenWave: 0,
          magicEffect: { wind: 0, thunder: 0, water: 0, fire: 0, earth: 0 },
        },
        {
          id: 24,
          screenWave: 1,
          magicEffect: { wind: 0, thunder: 0, water: 0, fire: 0, earth: 0 },
        },
      ],
    }
    expect(() => serializeProject(invalid)).toThrow('保存前战场数据校验失败')
  })

  test('保存拒绝指向未登记脚本的调用', async () => {
    const { state: base } = await loadBlankCommandProject('save-validation')
    const broken: EditorState = {
      ...base,
      sharedScripts: {
        broken: {
          name: '缺失引用',
          self: 'none',
          body: [{ kind: 'callScript', script: 'shared/missing' }],
        },
      },
    }
    expect(() => serializeProject(broken)).toThrow(/保存前脚本引用校验失败.*shared\/missing/)
  })
})

test('保存物品接受零价并指出负卖价所在字段', async () => {
  const { state } = await loadBlankCommandProject('item-prices')
  const item = { id: 'herb', name: '药', desc: [], buyPrice: 0, sellPrice: 0, sellable: false }
  const candidate = { ...state, items: [item] }
  expect(serializeProject(candidate)['content/items.json']).toEqual([item])
  expect(() => serializeProject({ ...candidate, items: [{ ...item, sellPrice: -1 }] })).toThrow(
    '保存前物品数据校验失败：items[0].sellPrice: 期望非负整数',
  )
})
test('保存技能接受零消耗并在序列化前拦截失效数值', async () => {
  const { state } = await loadBlankCommandProject('skill-costs')
  const skill: EditorState['skills'][number] = {
    id: 'heal',
    name: '治疗',
    desc: '',
    cost: { mp: 0 },
    target: 'oneAlly',
    effects: [{ kind: 'healHp', amount: 1 }],
    animation: { effectSprite: 0 },
    usableOutsideBattle: true,
  }
  const candidate = { ...state, skills: [skill] }
  expect(serializeProject(candidate)['content/skills.json']).toMatchObject({ skills: [skill] })
  expect(() =>
    serializeProject({ ...candidate, skills: [{ ...skill, cost: { mp: Number.NaN } }] }),
  ).toThrow('保存前技能数据校验失败：skills.skills[0].cost.mp: 期望有限数')
})

test('场景页绑定已登记动作时，保存仍检查起点', async () => {
  const { state } = await loadBlankCommandProject('action-phase')
  const scene = state.scenes[0]!
  const sprite = state.sprites[0]!
  const poses = { open: { label: '打开', steps: [{ frame: 0, durationMs: 80 }], loopFrom: 0 } }
  function prepare(startAtMs: number) {
    const animation = { sprite: sprite.id, action: 'open', loop: true, startAtMs }
    const entity = {
      id: 'door',
      sprite: sprite.id,
      pos: { col: 0, row: 0, height: 0 },
      initialPage: 'open',
      pages: [{ id: 'open', label: '打开', animation }],
    }
    return serializeProject({
      ...state,
      sprites: [{ ...sprite, poses }],
      scenes: [{ ...scene, entities: [entity] }],
    })
  }
  expect(prepare(25)[state.sceneIndex.scenes[0]!.path]).toMatchObject({
    entities: [{ pages: [{ animation: { startAtMs: 25 } }] }],
  })
  expect(() => prepare(-1)).toThrow(
    '保存前场景数据校验失败：scenes[0].entities[0].pages[0].animation.startAtMs: 期望非负有限数',
  )
})
