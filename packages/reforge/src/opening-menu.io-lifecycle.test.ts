// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { deferred } from './__tests__/deferred.js'
import type { ShellHost } from './__tests__/runtime-shell/dom-host.js'
import { drain, key, until } from './__tests__/runtime-shell/driver.js'
import { createOpeningMenuFixture } from './__tests__/runtime-shell/opening-menu-fixture.js'
import { type SaveMeta, type SlotId, slotKind } from './save/types.js'

let fixture: Awaited<ReturnType<typeof createOpeningMenuFixture>> | undefined
afterEach(async () => {
  await fixture?.h.close()
  fixture = undefined
})

async function opening(options?: Parameters<typeof createOpeningMenuFixture>[0]) {
  fixture = await createOpeningMenuFixture(options)
  await fixture.h.frame()
  return fixture
}

function metaOf(slotId: SlotId, mapName: string, savedAt = 1000): SaveMeta {
  return {
    slotId,
    kind: slotKind(slotId),
    party: [{ name: 'Hero', level: 1 }],
    mapName,
    savedAt,
  }
}

function spanTextsSince(host: ShellHost, mark: number): string[] {
  return host.text.mock.calls.slice(mark).flatMap((call) => call[1].map((span) => span.text))
}

test('rendering additional load frames does not re-read saved thumbnails', async () => {
  const o = await opening({ metas: [metaOf('m01', '旧港'), metaOf('m02', '新城', 2_000)] })
  try {
    await key(o.h, 'ArrowUp')
    await key(o.h, 'Enter')
    await until(o.h, () => o.snapshots.at(-1)?.phase === 'load')
    await o.h.frame()
    await o.h.frame()
    await drain()
    expect(o.reads).toEqual(['meta', 'thumb:m01', 'thumb:m02'])
    expect(o.thumbBitmaps()).toHaveLength(2)
  } finally {
    await o.finish()
  }
})

test('repeated confirmation while load metadata is in flight starts one read', async () => {
  const availability = deferred()
  const o = await opening({
    decorate: (store, reads) => ({
      putSlot: (meta, payload, thumbnail) => store.putSlot(meta, payload, thumbnail),
      getPayload: (slot) => store.getPayload(slot),
      getThumb: (slot) => store.getThumb(slot),
      async listMeta() {
        reads.push('meta')
        const metas = await store.listMeta()
        await availability.promise
        return metas
      },
    }),
  })
  try {
    await key(o.h, 'ArrowUp')
    await key(o.h, 'Enter')
    await key(o.h, 'Enter')
    expect(o.reads).toEqual(['meta'])
  } finally {
    availability.resolve()
    await until(o.h, () => o.snapshots.at(-1)?.phase === 'load')
    await o.finish()
  }
})

test('a thumbnail decoded after choosing a new game is released', async () => {
  const o = await opening({ metas: [metaOf('m01', '旧港')] })
  const available = deferred()
  const decode = globalThis.createImageBitmap
  vi.stubGlobal('createImageBitmap', async (image: Blob) => {
    const thumbnail = await decode(image)
    await available.promise
    return thumbnail
  })
  try {
    await key(o.h, 'ArrowUp')
    await key(o.h, 'Enter')
    await until(o.h, () => o.thumbBitmaps().length === 1)
    const [thumbnail] = o.thumbBitmaps()
    if (!thumbnail) throw new Error('the title did not request thumbnail decoding')
    await key(o.h, 'ArrowDown')
    await key(o.h, 'Enter')
    await expect(o.done).resolves.toEqual({ kind: 'new', entryId: 'first' })
    available.resolve()
    await drain()
    expect(thumbnail.close).toHaveBeenCalledOnce()
    expect(o.h.frames.size).toBe(0)
  } finally {
    available.resolve()
    await drain()
    await o.finish()
  }
})

test('a rejected decode after choosing a new game cannot clear the next screen', async () => {
  const o = await opening({ metas: [metaOf('m01', '旧港')] })
  const available = deferred()
  let decoding = false
  vi.stubGlobal('createImageBitmap', async () => {
    decoding = true
    await available.promise
    throw new Error('thumbnail decode failed')
  })
  try {
    await key(o.h, 'ArrowUp')
    await key(o.h, 'Enter')
    expect(decoding).toBe(true)
    await key(o.h, 'ArrowDown')
    await key(o.h, 'Enter')
    await expect(o.done).resolves.toEqual({ kind: 'new', entryId: 'first' })
    const drawsAfterExit = o.h.draws.length
    available.resolve()
    await drain()
    expect(o.h.draws).toHaveLength(drawsAfterExit)
    expect(o.h.frames.size).toBe(0)
  } finally {
    available.resolve()
    await drain()
    await o.finish()
  }
})

test('读档IO在途时选新局退出：菜单退休后迟到IO不复活帧键与绘制', async () => {
  const gate = { release: (): void => {} }
  // delivered = 门控送达标记（场景前置自证：迟到结果确实到达过），不涉产品资源断言。
  const delivered: string[] = []
  const o = await opening({
    metas: [metaOf('m01', '旧港')],
    // 门控 listMeta 送达（快照已在调用时由真实 store 取好）：模型化慢 IO，产品链路不变。
    decorate: (real, reads) => ({
      putSlot: (meta, payload, thumb) => real.putSlot(meta, payload, thumb),
      getPayload: (slotId) => real.getPayload(slotId),
      getThumb: async (slotId) => {
        reads.push(`thumb:${slotId}`)
        return real.getThumb(slotId)
      },
      listMeta: async () => {
        reads.push('meta')
        const metas = await real.listMeta()
        await new Promise<void>((resolve) => {
          gate.release = resolve
        })
        delivered.push('meta')
        return metas
      },
    }),
  })
  try {
    await key(o.h, 'ArrowUp')
    o.h.key('Enter') // 读取进度：listMeta 已调用、送达被门控
    await o.h.frame(100)
    await drain()
    expect(o.reads).toEqual(['meta']) // IO 已真实在途（调用已发出、结果未送达）
    expect(o.snapshots.at(-1)?.phase).toBe('menu') // 在途：菜单仍持有相位/键/帧
    await key(o.h, 'ArrowDown') // 读取进度 → first
    await key(o.h, 'Enter') // 选新局：cleanup + resolve，菜单退休
    expect(await o.done).toEqual({ kind: 'new', entryId: 'first' })
    expect(o.h.frames.size).toBe(0) // rAF 已退休
    const drawsAtExit = o.h.draws.length
    o.h.key('ArrowDown') // 退休键无主：输入无副作用
    o.h.key('Enter')
    await drain()
    gate.release() // 迟到结果送达
    await drain()
    await o.h.settleIO()
    await drain()
    expect(delivered).toEqual(['meta']) // 场景自证：迟到送达确实发生
    expect(o.reads).toEqual(['meta'])
    expect(o.h.frames.size).toBe(0) // 无 rAF 复活
    expect(o.h.draws).toHaveLength(drawsAtExit) // 无绘制复活
    await o.h.frame(100)
    expect(o.h.draws).toHaveLength(drawsAtExit)
    expect(o.state.value).toEqual({ kind: 'new', entryId: 'first' }) // 迟到键/IO不改结果
  } finally {
    // 失败路径也收妥：幂等释放本次 gate，让在途 IO 落定，再把未收口的菜单用真实键收掉。
    gate.release()
    await drain()
    await o.h.settleIO()
    await drain()
    for (let i = 0; i < 3 && !o.state.value; i++) {
      await key(o.h, 'Escape')
      await key(o.h, 'ArrowDown')
      await key(o.h, 'Enter')
    }
  }
})

test('退出读档相位后重新进入：消费真实store更新后的新数据并完成读档', async () => {
  const o = await opening({ metas: [metaOf('m01', '旧港')] })
  try {
    await key(o.h, 'ArrowUp')
    await key(o.h, 'Enter') // 进入读档相位：可见旧快照
    await until(o.h, () => o.snapshots.at(-1)?.phase === 'load')
    await o.h.frame(100)
    expect(spanTextsSince(o.h, 0)).toContain('旧港') // 场景前置：第一访看到旧数据
    const [oldThumbnail] = o.thumbBitmaps()
    if (!oldThumbnail) throw new Error('first load page did not decode its thumbnail')
    await key(o.h, 'Escape') // 退回标题（光标仍停在读取进度）
    expect(o.snapshots.at(-1)?.phase).toBe('menu')
    expect(oldThumbnail.close).toHaveBeenCalledOnce()
    await o.seed(metaOf('m01', '新港', 2000)) // 期间经产品写路径更新真实 store
    const mark = o.h.text.mock.calls.length
    await key(o.h, 'Enter') // 重新进入
    await until(o.h, () => o.snapshots.at(-1)?.phase === 'load')
    await o.h.frame(100)
    const late = spanTextsSince(o.h, mark)
    expect(late).toContain('新港') // 重进消费的是当前 store 的新快照，不是首访缓存
    expect(late).not.toContain('旧港')
    await key(o.h, 'ArrowDown')
    await key(o.h, 'ArrowDown')
    await key(o.h, 'Enter')
    expect(await o.done).toEqual({ kind: 'load', slotId: 'm01' })
  } finally {
    await o.finish()
  }
})

test('一槽有图一槽无图：无图占位可渲染可选档，选档独立于缩略图解码', async () => {
  const o = await opening({
    store: 'indexeddb',
    metas: [metaOf('m01', '旧港'), metaOf('quick', '新城', 2000)],
    // 公开边界合法值：m01 无缩略图（getThumb 合同允许 null），quick 正常返回。
    decorate: (real, reads) => ({
      putSlot: (meta, payload, thumb) => real.putSlot(meta, payload, thumb),
      getPayload: (slotId) => real.getPayload(slotId),
      getThumb: async (slotId) => {
        reads.push(`thumb:${slotId}`)
        return slotId === 'm01' ? null : real.getThumb(slotId)
      },
      listMeta: async () => {
        reads.push('meta')
        return real.listMeta()
      },
    }),
  })
  // IndexedDB 链跨宏任务：有界推进须带宿主 IO 冲刷（同 main.host-lifecycle-1 的 advance）。
  const advanceUntil = async (predicate: () => boolean): Promise<void> => {
    for (let i = 0; i < 120 && !predicate(); i++) {
      await o.h.frame(100)
      await drain()
      await o.h.settleIO()
    }
    expect(predicate()).toBe(true)
  }
  try {
    await key(o.h, 'ArrowUp')
    await key(o.h, 'Enter')
    await advanceUntil(() => o.snapshots.at(-1)?.phase === 'load')
    expect(o.reads).toEqual(['meta', 'thumb:m01', 'thumb:quick'])
    expect(o.thumbBitmaps()).toHaveLength(1) // 场景前置：仅 quick 有图
    await o.h.frame(100)
    const texts = o.h.text.mock.calls.flatMap((call) => call[1].map((span) => span.text))
    expect(texts).toContain('旧港') // 无图槽 meta 仍渲染（占位不依赖位图）
    expect(texts).toContain('新城')
    const thumb = o.thumbBitmaps()[0]!
    expect(o.h.draws.some((draw) => draw.method === 'drawImage' && draw.args[0] === thumb)).toBe(
      true,
    ) // 有图槽照画缩略图
    await key(o.h, 'ArrowDown')
    await key(o.h, 'ArrowDown') // auto → quick → m01：选无图槽
    await key(o.h, 'Enter')
    for (let i = 0; i < 120 && o.state.value === undefined; i++) {
      await o.h.frame(100)
      await drain()
      await o.h.settleIO()
    }
    expect(o.state.value).toEqual({ kind: 'load', slotId: 'm01' }) // 选档不依赖缩略图
    await o.consumed
  } finally {
    await o.finish()
  }
})
