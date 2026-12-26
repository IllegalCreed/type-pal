import type { SpriteDef } from '@type-pal/content'
import { expect, test } from 'vitest'
import { flowOf, preview, settle } from '../core/__tests__/playback-canonical-fixtures.js'
import { previewSpriteDraws } from './preview-sprites.js'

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
