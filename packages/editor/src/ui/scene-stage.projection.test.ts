import type { ActorDef, SceneDef, SpriteDef } from '@type-pal/content'
import type { RleFrame } from '@type-pal/reforge'
import { describe, expect, test } from 'vitest'
import { buildInitialSceneSpriteDraws, collectInitialSceneSpriteAssets } from './scene-stage.js'

function frame(width = 32, height = 32): RleFrame {
  const opaque = new Uint8Array(width * height)
  opaque.fill(1)
  return { width, height, opaque, pixels: new Uint8Array(width * height) }
}

function sprite(id: string, asset: string): SpriteDef {
  return {
    id,
    asset,
    label: '测试精灵',
    layout: { kind: 'static' },
  }
}

function sceneWith(entities: SceneDef['entities']): SceneDef {
  return {
    id: 'scene-a',
    mapId: 'map-a',
    entry: { pos: { col: 1, row: 2, height: 0 }, facing: 'left' },
    entities,
  }
}

describe('static scene sprite projection', () => {
  test('静态作者态精灵资源收集跳过隐藏、区域实体并按 asset 去重', () => {
    const sprites = [sprite('s-hero', 'asset/hero'), sprite('s-sign', 'asset/sign')]
    const actors: Record<string, ActorDef> = {
      'actor-lee': {
        id: 'actor-lee',
        name: 'name.lee',
        spriteId: 's-hero',
      },
    }
    const scene = sceneWith([
      { id: 'sign', sprite: 's-sign', pos: { col: 2, row: 2, height: 0 } },
      { id: 'hidden', sprite: 's-hero', hidden: true, pos: { col: 3, row: 2, height: 0 } },
      { id: 'zone', zone: true, pos: { col: 4, row: 2, height: 0 } },
      { id: 'lee', actor: 'actor-lee', pos: { col: 5, row: 2, height: 0 } },
      { id: 'unknown', sprite: 'missing', pos: { col: 6, row: 2, height: 0 } },
    ])
    expect(collectInitialSceneSpriteAssets(scene, sprites, actors, 's-hero')).toEqual([
      'asset/hero',
      'asset/sign',
    ])
    expect(collectInitialSceneSpriteAssets(scene, sprites, actors)).toEqual([
      'asset/sign',
      'asset/hero',
    ])
  })

  test('作者态 SpriteDraw：leader 常量层与实体 zBias 映射各就各位', () => {
    const sprites = [sprite('s-hero', 'asset/hero'), sprite('s-sign', 'asset/sign')]
    const loaded = new Map([
      ['asset/hero', { frames: [frame()], anchorX: 16, anchorY: 32 }],
      ['asset/sign', { frames: [frame()], anchorX: 16, anchorY: 32 }],
    ])
    const scene = sceneWith([
      { id: 'sign', sprite: 's-sign', pos: { col: 2, row: 2, height: 0 } },
      { id: 'raised', sprite: 's-hero', pos: { col: 3, row: 2, height: 1 }, zBias: 2 },
      { id: 'hidden', sprite: 's-hero', hidden: true, pos: { col: 4, row: 2, height: 0 } },
    ])
    const draws = buildInitialSceneSpriteDraws(scene, sprites, {}, loaded, 's-hero')
    expect(draws.map(({ worldX, worldY }) => [worldX, worldY])).toEqual([
      [-16, 24],
      [0, 32],
      [16, 24],
    ])
    expect(draws[0]).toMatchObject({
      sortOffset: 10,
      coverILayer: 6,
      coverSortOffset: 10,
      baseYBias: 0,
      occlusionTrigger: true,
      anchorX: 16,
      anchorY: 32,
    })
    expect(draws[1]).toMatchObject({
      baseYBias: 0,
      coverILayer: 2,
      coverSortOffset: 9,
      occlusionTrigger: false,
    })
    // The raised prop covers and sorts above an otherwise equivalent ground prop.
    expect(draws[2]).toMatchObject({
      baseYBias: 2,
      coverILayer: 18,
      coverSortOffset: 25,
      occlusionTrigger: false,
    })
  })

  test('未知精灵与缺失帧安全跳过，不产出空 draw', () => {
    const sprites = [sprite('s-missing-asset', 'asset/none'), sprite('s-empty', 'asset/empty')]
    const draws = buildInitialSceneSpriteDraws(
      sceneWith([
        { id: 'unloaded', sprite: 's-missing-asset', pos: { col: 0, row: 0, height: 0 } },
        { id: 'empty', sprite: 's-empty', pos: { col: 1, row: 0, height: 0 } },
      ]),
      sprites,
      {},
      new Map([['asset/empty', { frames: [], anchorX: 0, anchorY: 0 }]]),
    )
    expect(draws).toEqual([])
  })
})
