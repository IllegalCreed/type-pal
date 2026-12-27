import type { AuthorSceneDef, AuthorScriptFlow, SpriteDef } from '@type-pal/content'
import { expect, test } from 'vitest'
import { flowOf, preview, settle, target } from '../core/__tests__/playback-canonical-fixtures.js'
import { previewSpriteAssets, previewSpriteDraws } from './preview-sprites.js'

test('a stationary nudge sets party depth without moving the leader or changing the default canvas', async () => {
  const { p, start, unchanged } = preview()
  const hero: SpriteDef = {
    id: 'hero',
    label: 'Leader',
    asset: 'sprite.hero',
    layout: { kind: 'static' },
  }
  const frame = { width: 1, height: 1, pixels: Uint8Array.of(2), opaque: Uint8Array.of(1) }
  const loaded = new Map([[hero.asset, { frames: [frame], anchorX: 0, anchorY: 1 }]])
  const sprites = new Map([[hero.id, hero]])
  function draw() {
    const { scene, view } = p.presentation
    return previewSpriteDraws(scene, view, {}, sprites, loaded, hero, false)
  }
  const initial = draw()
  expect(initial).toHaveLength(3)
  expect(initial[2]).not.toHaveProperty('coverILayer')
  const wait = { kind: 'wait', ms: 100 } as const
  const nudge = { kind: 'nudgeParty', dx: 0, dy: 0 } as const
  await start(flowOf([{ ...nudge, layer: 6 }, wait, nudge, wait, { ...nudge, layer: 2 }, wait]))
  expect(draw()).toEqual([
    ...initial.slice(0, 2),
    {
      ...initial[2],
      baseYBias: 6,
      sortOffset: 10,
      coverILayer: 54,
      coverSortOffset: 58,
      occlusionTrigger: true,
    },
  ])
  p.tick(100)
  await settle()
  expect(draw()).toEqual(initial)
  p.tick(100)
  await settle()
  expect(draw()[2]).toMatchObject({ baseYBias: 2, coverILayer: 22, coverSortOffset: 26 })
  p.stop()
  expect(draw()).toEqual(initial)
  unchanged()
})

test('预览只预载当前入口能调用到的同场触发方案换装', () => {
  const { p } = preview()
  const call = { kind: 'runEntityTrigger', target } as const
  const costume = (id: string): SpriteDef => ({
    id,
    label: id,
    asset: `sprite.${id}`,
    layout: { kind: 'static' },
  })
  const wardrobe = [costume('forester'), costume('guard')]
  const sprites = new Map(wardrobe.map((s) => [s.id, s]))
  const scene: AuthorSceneDef = {
    id: p.presentation.scene.id,
    mapId: p.presentation.scene.mapId,
    entry: p.presentation.scene.entry,
    entities: p.presentation.scene.entities.map((e, i) => ({
      id: e.id,
      sprite: 'hero',
      pos: e.pos,
      pages: [
        {
          id: 'default',
          label: '更衣',
          trigger: 'default',
          triggerActivation: { on: 'interact', range: 1 },
        },
      ],
      initialPage: 'default',
      behaviors: {
        trigger: {
          default: {
            label: '更衣',
            order: 0,
            flow: flowOf([{ kind: 'setActorSprite', actor: 'hero', sprite: wardrobe[i]!.id }]),
          },
        },
      },
    })),
  }
  const load = (flow: AuthorScriptFlow) =>
    previewSpriteAssets(p.presentation.scene, {}, sprites, [], [flow], {}, scene)
  expect([...load(flowOf([call]))]).toEqual(['sprite.forester'])
  const fallback = flowOf([{ kind: 'teleportOut', onFail: [call] }])
  expect([...load(fallback)]).toEqual(['sprite.forester'])
  expect([...load(flowOf([]))]).toEqual([])
})
