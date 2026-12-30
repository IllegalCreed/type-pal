import { validateSprites } from '@type-pal/content'
import { expect, test } from 'vitest'
import spritesJson from '../../../projects/pal/content/sprites.json' with { type: 'json' }
import { autos, observe } from './__tests__/pal-auto-trace.js'
import samples from './__tests__/pal-page-animation.json' with { type: 'json' }
import { worldStrips } from './__tests__/pal-world-strips.js'
import { expectDefined } from './defined.js'
import { EntityActionPlayer, resolveSpriteActionBinding } from './entity-action-player.js'
import { palScene } from './pal-scene-fixture.js'

const sprites = new Map(validateSprites(spritesJson).map((sprite) => [sprite.id, sprite]))

function page(key: string) {
  const [sceneId, entityId, pageId] = key.split('/')
  const scene = palScene(expectDefined(sceneId))
  const entity = scene.entities.find((item) => item.id === entityId)
  const { animation } = expectDefined(entity?.pages?.find((candidate) => candidate.id === pageId))
  // L17104 的三个原页与 L17140 的三人改为同拍启动。原页地址仍按冻结样本逐帧核对。
  if (['s130/e2275/default', 's130/e2277/default', 's130/e2279/default'].includes(key)) {
    expect(animation, key).toBeUndefined()
    const flow = scene.entities.find((item) => item.id === 'e2275')?.behaviors?.auto?.default?.flow
    const command = flow?.stages
      .find((stage) => stage.id === flow.initial)
      ?.body.find((c) => c.kind === 'playEntityAction' && c.target.entity === entityId)
    if (command?.kind !== 'playEntityAction') throw new Error(`missing hall action ${key}`)
    const { target, sprite, action, loop, startAtMs, wait } = command
    expect(target).toEqual({ scene: sceneId, entity: entityId })
    expect(wait).toBe(false)
    return { sprite, action, loop, ...(startAtMs === undefined ? {} : { startAtMs }) }
  }
  if (!animation) throw new Error(`missing animation ${key}`)
  return animation
}

// 99 页中有相同的动作与起始相位。共用原盘采样序列，每个地址仍从工程取自己的绑定。
// 另有 19 个洞内页、38 个血池气泡、50 个鬼阴坛动画和 24 个牢房与井底动画按 L_35627 逐拍核对。
// 锁妖塔另有 55 处水波按同一指令核原始起始相位。
test('每个原页面地址都有独立的精灵、动作、循环与起始相位', () => {
  const seen = new Set<string>()
  for (const group of [...samples.traces, ...samples.bindings]) {
    for (const key of group.pages) {
      expect(seen.has(key), key).toBe(false)
      seen.add(key)
      if (key === 's193/e3331/default') {
        const actor = expectDefined(palScene('s193').entities.find((item) => item.id === 'e3331'))
        expect(actor).toMatchObject({
          sprite: group.binding.sprite,
          initialPage: 'default',
          pages: [{ id: 'default', auto: 'default' }],
        })
        expect(actor.pages?.[0]?.animation).toBeUndefined()
        expect(group.binding.loop).toBe(false)
        continue
      }
      const strip = worldStrips.find((q) => q.key === key)
      if (strip) {
        const { sprite, action } = group.binding
        expect(group.binding).toEqual({ sprite, action, loop: true, startAtMs: 100 })
        expect(page(key), key).toEqual({
          sprite,
          action,
          loop: true,
          ...(strip.start || key.startsWith('s156/') ? { startAtMs: strip.start * 100 } : {}),
        })
      } else expect(page(key), key).toEqual(group.binding)
    }
  }
  expect(seen.size).toBe(385)
  expect(new Set(worldStrips.map(({ key }) => key)).size).toBe(186)
  expect(worldStrips).toHaveLength(186)
  expect(samples.traces.flatMap((group) => group.pages)).toHaveLength(99)
})

// L_35627 is 0x87 with an immediate back edge. Each entity retains its own start.
// Only the first active world tick advances it. Check both sides of each boundary.
test.each(worldStrips)('$key enters on frame $start and wraps after $size live ticks', ({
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

test.each(samples.traces)('$binding.sprite $source 逐拍核对循环或最终停帧', async (row) => {
  if (row.source === 'L_28639') {
    // The arena memory uses automatic commands on world beats. The frozen
    // page sample remains the oracle for every change and the final hold.
    expect(row.pages).toEqual(['s193/e3331/default'])
    const flow = expectDefined(autos.get('s193/e3331/auto/default'))
    const actual = await observe(flow, { seed: 1, environment: false, milliseconds: row.horizon })
    expect(actual.trace).toStrictEqual(
      row.frames.map(([at, frame]) => ({
        at,
        command: { kind: 'setEntityFrame', target: { scene: 's193', entity: 'e3331' }, frame },
      })),
    )
    expect(actual.now).toBe(3600)
    expect(actual.cursor?.kind).toBe('completed')
    return
  }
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
