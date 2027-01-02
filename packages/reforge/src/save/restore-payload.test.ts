import * as content from '@type-pal/content'
import { expect, test } from 'vitest'
import bdfSource from '../../../../data/raw/unifont-cn.bdf?raw'
import { makePayload, restoreFixture } from '../__tests__/restore-fixture.js'
import { expectDefined } from '../defined.js'
import { parseBdfGlyphs } from '../text/glyph.js'
import { measureSpans } from '../text/text-render.js'
import { CurrentSaveStructureError, SAVE_STRUCTURE_TOAST_TEXT } from './current-structure.js'
import type { StoredSavePayload } from './types.js'

test('合法载荷：loaded、世界替换、完整提交事件序列', async () => {
  const encounter = new AbortController()
  const h = restoreFixture(makePayload(), {
    hostileEncounter: { abort: () => encounter.abort() },
    hostileBusy: true,
    victoryFrame: { signal: encounter.signal },
    sourceExitFadeOwner: {},
  })
  h.partyPan.step(0, -4)
  const result = await h.api.doLoad('quick')
  expect(result).toBe('loaded')
  expect(h.partyPan.active).toBe(false)
  expect(h.world.script?.flags.saved).toBe(true)
  expect(encounter.signal.aborted).toBe(true)
  expect(h.env.hostileEncounter).toBeUndefined()
  expect(h.env.hostileBusy).toBe(false)
  expect(h.env.victoryFrame).toBeUndefined()
  expect(h.env.sourceExitFadeOwner).toBeUndefined()
  expect(h.events).toEqual([
    // restore's target validation and prepare both read the canonical definition (cached in main).
    'scene-definition:saved-scene',
    'scene-definition:saved-scene',
    'stop-auto',
    'invalidate-script',
    'prune',
    'camera',
    'bgm-stop',
    'start-auto',
  ])
})

const items = {
  herb: { id: 'herb', name: 'herb', desc: [], buyPrice: 10, sellPrice: 5, sellable: true },
}

test.each([
  [
    'formation',
    (p: StoredSavePayload) => {
      const actor = expectDefined(p.world.party[0])
      p.world.party.push({ ...structuredClone(actor), id: 'companion' })
      p.formation = {
        trail: [{ pos: { ...p.position.pos, row: p.position.pos.row + 1 }, dir: 'down' }],
        frozen: [],
      }
    },
  ],
  ['world.money', (p: StoredSavePayload) => Object.assign(p.world, { money: 'not-money' })],
  ['world.party', (p: StoredSavePayload) => Object.assign(p.world, { party: null })],
  ['position', (p: StoredSavePayload) => Object.assign(p, { position: null })],
  ['position.facing', (p: StoredSavePayload) => Object.assign(p.position, { facing: 'sideways' })],
  [
    'world.inventory[0]',
    (p: StoredSavePayload) => {
      p.world.inventory = new Array(1)
    },
  ],
  [
    'world.party[0].hiddenExp["luck"].exp',
    (p: StoredSavePayload) => {
      expectDefined(p.world.party[0]).hiddenExp = { luck: { exp: Number.NaN, level: 1 } }
    },
  ],
])('坏存档 %s 在提交前拒绝，保留原场景和脚本，完整路径只进诊断', async (field, mutate) => {
  const payload = makePayload()
  mutate(payload)
  const h = restoreFixture(payload)
  const before = structuredClone(h.world)
  expect(await h.api.doLoad('quick')).toBe('rejected')
  expect(h.toasts).toEqual(['存档损坏，无法读取'])
  expect(h.takeWarnings()).toEqual([
    [
      '[save] 槽 quick 归一化拒绝:',
      expect.objectContaining({
        name: 'CurrentSaveStructureError',
        field: `载荷.${field}`,
      }),
    ],
  ])
  expect(h.oldAbort.signal.aborted).toBe(false)
  expect(h.world).toEqual(before)
  expect(h.activeScene.scene.id).toBe('live-scene')
  expect(h.events).toEqual([])
  if (field === 'world.inventory[0]') {
    expect(content.shopBuy(h.world, 'herb', items)).toMatchObject({
      money: 90,
      inventory: [{ itemId: 'herb', count: 1 }],
    })
  }
})

test('结构错误提示按生产字形测量能放进画布剩余的 200px', () => {
  // main.ts 快读提示 renderSpans(ctx, ..., 120, 6) 单行绘制，画布逻辑宽 320 → 可用 200px。
  // 用生产 BDF（data/raw/unifont-cn.bdf，与 loadGlyphs 同源）的真实字宽测量，不用字符数近似。
  const glyphs = parseBdfGlyphs(bdfSource)
  const available = 320 - 120
  expect(measureSpans([{ text: SAVE_STRUCTURE_TOAST_TEXT }], glyphs)).toBeLessThanOrEqual(available)
  // 短路径也可能超宽，保留中英文混排的对照。
  expect(measureSpans([{ text: '存档损坏：appearance.portrait' }], glyphs)).toBeGreaterThan(
    available,
  )
  expect(measureSpans([{ text: '存档损坏：hiddenExp["luck"].exp' }], glyphs)).toBeGreaterThan(
    available,
  )
})

test('空队伍有明确拒绝原因，快速读档不将其报告为空槽', async () => {
  const payload = makePayload()
  payload.world.party = []
  const h = restoreFixture(payload)
  await h.api.quickLoad()
  expect(h.toasts).toEqual(['存档槽 quick: 存档队伍为空'])
})

test('快速读档拦截坏队伍并只显示一次结构错误提示', async () => {
  const payload = makePayload()
  Object.assign(payload.world, { party: null })
  const h = restoreFixture(payload)
  await expect(h.api.quickLoad()).resolves.toBeUndefined()
  expect(h.toasts).toEqual(['存档损坏，无法读取'])
  expect(h.takeWarnings()).toEqual([
    [
      '[save] 槽 quick 归一化拒绝:',
      new CurrentSaveStructureError('载荷.world.party', '必须为数组'),
    ],
  ])
})

test('分数格坐标通过读档原样恢复', async () => {
  const payload = makePayload()
  payload.position.pos = { col: 3.25, row: -1.5, height: 0 }
  const h = restoreFixture(payload)
  expect(await h.api.doLoad('quick')).toBe('loaded')
  expect(h.player.pos).toEqual(payload.position.pos)
})

test('读档后购买使用存档中的余额与库存', async () => {
  const payload = makePayload()
  payload.world.money = 111
  payload.world.inventory = [{ itemId: 'herb', count: 1 }]
  const h = restoreFixture(payload)
  expect(await h.api.doLoad('quick')).toBe('loaded')
  expect(content.shopBuy(h.world, 'herb', items)).toMatchObject({
    money: 101,
    inventory: [{ itemId: 'herb', count: 2 }],
  })
})
