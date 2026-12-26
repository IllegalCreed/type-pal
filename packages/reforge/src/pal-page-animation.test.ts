import { validateSprites } from '@type-pal/content'
import { expect, test } from 'vitest'
import spritesJson from '../../../projects/pal/content/sprites.json' with { type: 'json' }
import bubbleFrames from './__tests__/pal-blood-pool-frames.json' with { type: 'json' }
import samples from './__tests__/pal-page-animation.json' with { type: 'json' }
import { expectDefined } from './defined.js'
import { EntityActionPlayer, resolveSpriteActionBinding } from './entity-action-player.js'
import { palScene } from './pal-scene-fixture.js'

const sprites = new Map(validateSprites(spritesJson).map((sprite) => [sprite.id, sprite]))

function page(key: string) {
  const [sceneId, entityId, pageId] = key.split('/')
  const entity = palScene(expectDefined(sceneId)).entities.find((item) => item.id === entityId)
  const animation = entity?.pages?.find((candidate) => candidate.id === pageId)?.animation
  if (!animation) throw new Error(`missing animation ${key}`)
  return animation
}

// 99 页中有相同的动作与起始相位。共用原盘采样序列，每个地址仍从工程取自己的绑定。
// 另有 19 个洞内页和 38 个血池气泡按 L_35627 的初相和帧数独立核对，其余 229 页只冻结绑定。
const caveStrips = [
  { scene: 's040', size: 25, pages: [656, 657, 658, 659, 660, 661, 662] },
  { scene: 's040', size: 4, pages: [663, 664] },
  { scene: 's041', size: 4, pages: [681, 682] },
  { scene: 's044', size: 25, pages: [715, 716, 717, 718] },
  { scene: 's044', size: 4, pages: [719, 720, 721, 722] },
]
  .flatMap(({ scene, size, pages }) =>
    pages.map((id) => ({ key: `${scene}/e${id}/default`, size, start: 0 })),
  )
  .concat(bubbleFrames.map((start, i) => ({ key: `s059/e${1079 + i}/default`, size: 24, start })))

test('每个原页面地址都有独立的精灵、动作、循环与起始相位', () => {
  const seen = new Set<string>()
  for (const group of [...samples.traces, ...samples.bindings]) {
    for (const key of group.pages) {
      expect(seen.has(key), key).toBe(false)
      seen.add(key)
      const strip = caveStrips.find((q) => q.key === key)
      if (strip) {
        const { sprite, action } = group.binding
        expect(group.binding).toEqual({ sprite, action, loop: true, startAtMs: 100 })
        expect(page(key), key).toEqual({
          sprite,
          action,
          loop: true,
          ...(strip.start && { startAtMs: strip.start * 100 }),
        })
      } else expect(page(key), key).toEqual(group.binding)
    }
  }
  expect(seen.size).toBe(385)
  expect(samples.traces.flatMap((group) => group.pages)).toHaveLength(99)
})

// L_35627 is 0x87 with an immediate back edge. Each entity retains its own start.
// Only the first active world tick advances it. Check both sides of each boundary.
test.each(caveStrips)('$key enters on frame $start and wraps after $size live ticks', ({
  key,
  size,
  start,
}) => {
  const binding = page(key)
  const track = resolveSpriteActionBinding(expectDefined(sprites.get(binding.sprite)), binding)
  const player = new EntityActionPlayer()
  player.replaceScene([{ entity: key, ...track }])
  expect(player.frame(key)).toBe(start)
  for (let tick = 0; tick < size * 2; tick++) {
    player.advance(99)
    expect(player.frame(key)).toBe((start + tick) % size)
    player.advance(1)
    expect(player.frame(key)).toBe((start + tick + 1) % size)
  }
})

test.each(samples.traces)('$binding.sprite $source 逐拍核对循环或最终停帧', (row) => {
  const sprite = expectDefined(sprites.get(row.binding.sprite))
  const tracks = row.pages.map((entity) => ({
    entity,
    ...resolveSpriteActionBinding(sprite, page(entity)),
  }))
  const { action } = expectDefined(tracks[0])
  if (row.periodMs !== null) {
    const loopStart = expectDefined(action.loopFrom)
    expect(action.steps.slice(loopStart).reduce((ms, step) => ms + step.durationMs, 0)).toBe(
      row.periodMs,
    )
    expect(row.horizon).toBeGreaterThanOrEqual(row.periodMs * 2)
  } else {
    expect(row.binding.loop).toBe(false)
    expect(action.loopFrom).toBeUndefined()
  }
  const player = new EntityActionPlayer()
  player.replaceScene(tracks)
  const changes = tracks.map(({ entity }): { entity: string; frames: number[][] } => ({
    entity,
    frames: [],
  }))
  for (let time = 0; time <= row.horizon; time += 100) {
    if (time > 0) player.advance(100)
    for (const { entity, frames } of changes) {
      const frame = expectDefined(player.frame(entity))
      if (frames.at(-1)?.[1] !== frame) frames.push([time, frame])
    }
  }
  for (const { entity, frames } of changes) expect(frames, entity).toEqual(row.frames)
})

test('场景 s005 的两页从第一步开始，满 200 ms 才换帧', () => {
  for (const key of ['s005/e118/default', 's005/e120/default']) {
    const binding = page(key)
    const sprite = expectDefined(sprites.get(binding.sprite))
    const track = resolveSpriteActionBinding(sprite, binding)
    expect(sprite.layout.kind).toBe('static')
    expect(track.action.steps.every((step) => step.cues === undefined)).toBe(true)
    const player = new EntityActionPlayer()
    player.replaceScene([{ entity: key, ...track }])
    expect(player.frame(key)).toBe(1)
    player.advance(199)
    expect(player.frame(key)).toBe(1)
    player.advance(1)
    expect(player.frame(key)).toBe(2)
  }
})

test('铁匠击打音效随动作每 1700 ms 再次触发', () => {
  const key = 's275/e4732/default'
  const track = resolveSpriteActionBinding(expectDefined(sprites.get('sprite-96')), page(key))
  let time = 0
  const cues: { at: number; asset: string }[] = []
  const player = new EntityActionPlayer((entity, cue) => {
    expect(entity).toBe(key)
    cues.push({ at: time, asset: cue.asset })
  })
  player.replaceScene([{ entity: key, ...track }])
  for (time = 100; time <= 4500; time += 100) player.advance(100)
  expect(cues).toEqual([
    { at: 1000, asset: 'sound.pal.135' },
    { at: 2700, asset: 'sound.pal.135' },
    { at: 4400, asset: 'sound.pal.135' },
  ])
})
