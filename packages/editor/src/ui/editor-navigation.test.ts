import { describe, expect, it } from 'vitest'
import {
  DATA_PAGE_IDS,
  decodeEditorLocation,
  EDITOR_MODULE_IDS,
  EDITOR_MODULES,
  editorLinks,
  editorLocationHref,
  editorSubpageHasInspector,
  editorSubpageHasOutliner,
  locationForSubpageNavigation,
  normalizeEditorLocation,
  objectIdForSubpageNavigation,
  PROJECT_PAGE_IDS,
  sameEditorLocation,
} from './editor-navigation.js'

describe('编辑器模块注册表', () => {
  it('登记九个一级模块（含战斗模拟器），且每模块子页不超过五个', () => {
    expect(EDITOR_MODULES.map((module) => module.id)).toEqual(EDITOR_MODULE_IDS)
    expect(EDITOR_MODULES).toHaveLength(9)
    expect(
      EDITOR_MODULES.find((module) => module.id === 'simulator')?.subpages.map((page) => page.id),
    ).toEqual(['plans', 'allies', 'enemies', 'bags'])
    for (const module of EDITOR_MODULES) {
      expect(module.subpages.length).toBeGreaterThan(0)
      expect(module.subpages.length).toBeLessThanOrEqual(5)
      expect(module.subpages.some((subpage) => subpage.id === module.defaultSubpage)).toBe(true)
    }
  })

  it('十九个数据页恰好各登记一次', () => {
    const registered = EDITOR_MODULES.flatMap((module) =>
      module.subpages.flatMap((subpage) => (subpage.dataPage ? [subpage.dataPage] : [])),
    )
    expect([...registered].sort()).toEqual([...DATA_PAGE_IDS].sort())
    expect(new Set(registered).size).toBe(DATA_PAGE_IDS.length)
  })

  it('项目模块只有四个权威子页，入口与开局合并登记', () => {
    const project = EDITOR_MODULES.find((module) => module.id === 'project')!
    expect(project.subpages.map((subpage) => subpage.id)).toEqual(PROJECT_PAGE_IDS)
    expect(project.subpages.find((subpage) => subpage.id === 'entrypoint')?.label).toBe(
      '入口与开局',
    )
    expect(project.subpages.find((subpage) => subpage.id === 'startup')?.label).toBe(
      '全局资源与启动',
    )
    expect(project.subpages.find((subpage) => subpage.id === 'advanced')?.acceptsObject).toBe(true)
    expect(project.subpages.some((subpage) => subpage.id === 'startworld')).toBe(false)
  })

  it('氛围页接受稳定对象深链', () => {
    const scene = EDITOR_MODULES.find((module) => module.id === 'scene')!
    expect(scene.subpages.find((subpage) => subpage.id === 'ambience')?.acceptsObject).toBe(true)
    expect(editorLinks.ambience('night')).toEqual({
      module: 'scene',
      subpage: 'ambience',
      objectId: 'night',
    })
  })

  it('物品模块把两种炼化机制登记为独立深链页面', () => {
    const item = EDITOR_MODULES.find((module) => module.id === 'item')!
    expect(item.subpages.map((subpage) => subpage.id)).toEqual([
      'item',
      'crafting',
      'spirit-gourd',
      'shop',
    ])
    expect(item.subpages.find((subpage) => subpage.id === 'crafting')).toMatchObject({
      label: '炼蛊皿',
      dataPage: 'crafting',
      acceptsObject: true,
      outliner: false,
    })
    expect(item.subpages.find((subpage) => subpage.id === 'spirit-gourd')).toMatchObject({
      label: '紫金葫芦',
      dataPage: 'spirit-gourd',
      acceptsObject: true,
      outliner: false,
    })
    expect(editorLinks.itemCrafting('268')).toEqual({
      module: 'item',
      subpage: 'crafting',
      objectId: '268',
    })
    expect(editorLinks.spiritGourd('270')).toEqual({
      module: 'item',
      subpage: 'spirit-gourd',
      objectId: '270',
    })
    expect(editorSubpageHasOutliner(item.subpages.find((subpage) => subpage.id === 'item')!)).toBe(
      true,
    )
    expect(
      editorSubpageHasOutliner(item.subpages.find((subpage) => subpage.id === 'crafting')!),
    ).toBe(false)
  })

  it('只有存在属性语义的子页才开放右侧 Inspector', () => {
    const story = EDITOR_MODULES.find((module) => module.id === 'story')!
    const events = story.subpages.find((subpage) => subpage.id === 'events')!
    const scripts = story.subpages.find((subpage) => subpage.id === 'scripts')!
    const project = EDITOR_MODULES.find((module) => module.id === 'project')!

    expect(events.inspector).toBe(false)
    expect(editorSubpageHasInspector(events)).toBe(false)
    expect(editorSubpageHasInspector(scripts)).toBe(true)
    expect(project.subpages.every((subpage) => !editorSubpageHasInspector(subpage))).toBe(true)
  })
})

describe('EditorLocation URL 契约', () => {
  it('解码合法位置和包含保留字符的对象 id', () => {
    const objectId = 'shared/user/剧情 #1?'
    const href = editorLocationHref(
      { module: 'story', subpage: 'scripts', objectId },
      'http://localhost:6010/editor?project=pal#main',
    )
    expect(href).toContain('project=pal')
    expect(decodeEditorLocation(new URL(href, 'http://localhost:6010').search)).toEqual({
      module: 'story',
      subpage: 'scripts',
      objectId,
    })
  })

  it('非法 module 回场景，合法 module 的非法 page 回本模块默认页', () => {
    expect(decodeEditorLocation('?module=unknown&page=oops&object=x')).toEqual({
      module: 'scene',
      subpage: 'workspace',
      objectId: 'x',
    })
    expect(decodeEditorLocation('?module=battle&page=oops')).toEqual({
      module: 'battle',
      subpage: 'skill',
    })
  })

  it('位置更新保留其它查询参数与散列，清理旧页专有字段', () => {
    const href = editorLocationHref(
      { module: 'actor', subpage: 'workspace', objectId: 'hero' },
      `http://localhost:6010/editor?project=pal&module=asset&view=asset#${encodeURIComponent('调试面板')}`,
    )
    expect(href).toBe(
      '/editor?project=pal&module=actor&page=workspace&object=hero#' +
        encodeURIComponent('调试面板'),
    )
    const stale = editorLocationHref(
      { module: 'scene', subpage: 'workspace' },
      `http://localhost:6010/editor?project=pal&module=actor&page=workspace&object=hero&domain=world&view=definition&action=basic#${encodeURIComponent('锚点')}`,
    )
    expect(stale).toBe(
      `/editor?project=pal&module=scene&page=workspace#${encodeURIComponent('锚点')}`,
    )
  })

  it('战斗精灵资源地址往返保留域、视图与 AssetId', () => {
    const location = normalizeEditorLocation({
      module: 'asset',
      subpage: 'sprite',
      objectId: 'sprite.lab.001',
      domain: 'battle',
      view: 'asset',
    })
    const href = editorLocationHref(location, 'http://localhost:6010/editor?project=pal')
    expect(decodeEditorLocation(new URL(href, 'http://localhost:6010').search)).toEqual(location)
    expect(
      sameEditorLocation(
        location,
        decodeEditorLocation(new URL(href, 'http://localhost:6010').search),
      ),
    ).toBe(true)
  })

  it('归一化空对象 id，位置比较不受对象字面量身份影响', () => {
    const normalized = normalizeEditorLocation({
      module: 'asset',
      subpage: 'sprite',
      objectId: '   ',
    })
    expect(normalized).toEqual({
      module: 'asset',
      subpage: 'sprite',
      domain: 'world',
      view: 'definition',
    })
    expect(sameEditorLocation(normalized, { module: 'asset', subpage: 'sprite' })).toBe(true)
  })

  it('已删除的旧开局深链按非法页回到项目默认页', () => {
    expect(decodeEditorLocation('?module=project&page=startworld')).toEqual({
      module: 'project',
      subpage: 'overview',
    })
    expect(decodeEditorLocation('?module=project&page=entrypoint&object=chapter-2')).toEqual({
      module: 'project',
      subpage: 'entrypoint',
      objectId: 'chapter-2',
    })
  })

  it('切换资源子页不携带上一资源族的 objectId', () => {
    const asset = EDITOR_MODULES.find((module) => module.id === 'asset')!
    const music = asset.subpages.find((subpage) => subpage.id === 'music')!
    const sound = asset.subpages.find((subpage) => subpage.id === 'sound')!
    const cutscene = asset.subpages.find((subpage) => subpage.id === 'cutscene')!
    const current = { module: 'asset', subpage: 'music', objectId: 'music.pal.003' } as const

    expect(objectIdForSubpageNavigation(current, music)).toBe('music.pal.003')
    expect(objectIdForSubpageNavigation(current, sound)).toBeUndefined()
    expect(objectIdForSubpageNavigation(current, cutscene)).toBeUndefined()
  })

  it('重点当前精灵库 tab 保留 battle/asset 显式路由真值', () => {
    const sprite = EDITOR_MODULES.find((module) => module.id === 'asset')!.subpages.find(
      (subpage) => subpage.id === 'sprite',
    )!
    expect(
      locationForSubpageNavigation(
        {
          module: 'asset',
          subpage: 'sprite',
          objectId: 'battle-sprite.pal.enemy.001',
          domain: 'battle',
          view: 'asset',
        },
        sprite,
      ),
    ).toEqual({
      module: 'asset',
      subpage: 'sprite',
      objectId: 'battle-sprite.pal.enemy.001',
      domain: 'battle',
      view: 'asset',
    })
  })

  it('归一化有空白的角色 ID，并保留已有的工作区分区', () => {
    expect(
      normalizeEditorLocation({
        module: 'actor',
        subpage: 'workspace',
        objectId: '  hero  ',
        actionId: 'battle',
      }),
    ).toEqual({ module: 'actor', subpage: 'workspace', objectId: 'hero', actionId: 'battle' })
  })

  it('大世界精灵动作深链往返保留稳定 ActionId', () => {
    const location = editorLinks.worldSpriteAction('sprite-77', 'whip/loop #1')
    const href = editorLocationHref(location, 'http://localhost:6010/editor?project=pal')

    expect(decodeEditorLocation(new URL(href, 'http://localhost:6010').search)).toEqual(location)
    expect(href).toContain('action=whip%2Floop+%231')
  })

  it('角色工作区分区深链往返并拒绝未知分区', () => {
    const location = editorLinks.actor('li-xiaoyao', 'relationships')
    const href = editorLocationHref(location, 'http://localhost:6010/editor?project=pal')

    expect(decodeEditorLocation(new URL(href, 'http://localhost:6010').search)).toEqual(location)
    expect(href).toContain('action=relationships')
    expect(
      normalizeEditorLocation({
        module: 'actor',
        subpage: 'workspace',
        objectId: 'li-xiaoyao',
        actionId: 'unknown-section',
      }),
    ).toEqual(editorLinks.actor('li-xiaoyao'))
  })

  it('动作深链只属于大世界定义视图，并参与位置比较', () => {
    expect(
      normalizeEditorLocation({
        module: 'asset',
        subpage: 'sprite',
        objectId: 'battle-sprite.pal.enemy.001',
        domain: 'battle',
        view: 'definition',
        actionId: 'idle',
      }),
    ).toEqual({
      module: 'asset',
      subpage: 'sprite',
      objectId: 'battle-sprite.pal.enemy.001',
      domain: 'battle',
      view: 'definition',
    })
    expect(
      normalizeEditorLocation({
        module: 'asset',
        subpage: 'sprite',
        objectId: 'sprite-77',
        domain: 'world',
        view: 'asset',
        actionId: 'idle',
      }),
    ).toEqual({
      module: 'asset',
      subpage: 'sprite',
      objectId: 'sprite-77',
      domain: 'world',
      view: 'asset',
    })
    expect(
      sameEditorLocation(
        editorLinks.worldSpriteAction('sprite-77', 'idle'),
        editorLinks.worldSpriteAction('sprite-77', 'whip'),
      ),
    ).toBe(false)
  })

  it('留在精灵库子页时动作深链不丢失', () => {
    const sprite = EDITOR_MODULES.find((module) => module.id === 'asset')!.subpages.find(
      (subpage) => subpage.id === 'sprite',
    )!
    const location = editorLinks.worldSpriteAction('sprite-77', 'whip')

    expect(locationForSubpageNavigation(location, sprite)).toEqual(location)
  })
})

describe('跨模块唯一链接', () => {
  it('场景脚本、角色精灵和场景地图都使用 EditorLocation', () => {
    expect(editorLinks.sharedScript('shared/user/intro')).toEqual({
      module: 'story',
      subpage: 'scripts',
      objectId: 'shared/user/intro',
    })
    expect(editorLinks.actorSprite('sprite-li')).toEqual({
      module: 'asset',
      subpage: 'sprite',
      objectId: 'sprite-li',
      domain: 'world',
      view: 'definition',
    })
    expect(editorLinks.worldSpriteAction('sprite-77', 'whip')).toEqual({
      module: 'asset',
      subpage: 'sprite',
      objectId: 'sprite-77',
      domain: 'world',
      view: 'definition',
      actionId: 'whip',
    })
    expect(editorLinks.battleSpriteDefinition('enemy-001')).toEqual({
      module: 'asset',
      subpage: 'sprite',
      objectId: 'enemy-001',
      domain: 'battle',
      view: 'definition',
    })
    expect(editorLinks.battleSpriteAsset('battle-sprite.pal.enemy.001')).toEqual({
      module: 'asset',
      subpage: 'sprite',
      objectId: 'battle-sprite.pal.enemy.001',
      domain: 'battle',
      view: 'asset',
    })
    expect(editorLinks.map('map-home')).toEqual({
      module: 'map',
      subpage: 'workspace',
      objectId: 'map-home',
    })
    expect(editorLinks.stamp('tree-corner')).toEqual({
      module: 'map',
      subpage: 'stamp',
      objectId: 'tree-corner',
    })
    expect(editorLinks.tileset('tileset-forest')).toEqual({
      module: 'map',
      subpage: 'tileset',
      objectId: 'tileset-forest',
    })
    expect(editorLinks.sound('sound.pal.045')).toEqual({
      module: 'asset',
      subpage: 'sound',
      objectId: 'sound.pal.045',
    })
    expect(editorLinks.image('portrait.pal.001')).toEqual({
      module: 'asset',
      subpage: 'image',
      objectId: 'portrait.pal.001',
    })
    expect(editorLinks.shop(7)).toEqual({
      module: 'item',
      subpage: 'shop',
      objectId: '7',
    })
    expect(editorLinks.poison(13)).toEqual({
      module: 'battle',
      subpage: 'poison',
      objectId: '13',
    })
    expect(editorLinks.battleField(24)).toEqual({
      module: 'battle',
      subpage: 'battlefield',
      objectId: '24',
    })
    expect(editorLinks.entryPoint('chapter-2')).toEqual({
      module: 'project',
      subpage: 'entrypoint',
      objectId: 'chapter-2',
    })
  })
})
