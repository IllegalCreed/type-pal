// @vitest-environment jsdom
import type { WorldState } from '@type-pal/content'
import { IDBDatabase as TestDatabase } from 'fake-indexeddb'
import { afterEach, expect, test, vi } from 'vitest'
import { chromePng, installShellHost, type ShellHost } from './__tests__/runtime-shell/dom-host.js'
import { key, observation } from './__tests__/runtime-shell/driver.js'
import { shellProject } from './__tests__/runtime-shell/project.js'
import { expectDefined } from './defined.js'
import { IndexedDbSaveStore } from './save/store.js'

let host: ShellHost | undefined
afterEach(async () => {
  await host?.close()
  host = undefined
})
async function boot() {
  host = await installShellHost()
  const fixture = await shellProject()
  await (await import('./main.js')).bootGame(fixture.project, {
    kind: 'project',
    projectId: 'shell-project',
  })
  await host.frame()
  const store = new IndexedDbSaveStore({ kind: 'project', projectId: 'shell-project' })
  return { h: host, fixture, store }
}
async function saved(store: IndexedDbSaveStore) {
  await vi.waitFor(async () => expect(await store.getPayload('quick')).not.toBeNull())
  const payload = await store.getPayload('quick')
  if (!payload) throw new Error('quick save missing')
  return payload
}

function expectedRestored(world: WorldState): WorldState {
  // SAVE12 normalization supplies counts and the documented restore step clears transient conditions.
  return {
    ...structuredClone(world),
    audio: {},
    skillUseCounts: {},
    party: world.party.map((member) => ({
      ...structuredClone(member),
      extraPoisonRes: undefined,
      extraStatuses: undefined,
      poisons: undefined,
    })),
  }
}

test('H5 F5 stores real SAVE12 data, F9 restores after actual menu spell, and scopes remain isolated', async () => {
  const { h, store } = await boot()
  const before = structuredClone(observation().world)
  await key(h, 'F5')
  const payload = await saved(store)
  expect(payload).toEqual({
    sceneRuntime: { a: { entities: {}, automatic: {}, chaseClaims: [], actions: [] } },
    version: 12,
    contentVersion: 23,
    projectId: 'shell-project',
    world: before,
    position: { sceneId: 'a', pos: { col: 2, row: 2, height: 0 }, facing: 'down' },
  })
  expect((await store.listMeta())[0]?.savedTimes).toBe(1)
  expect(await store.getThumb('quick')).not.toBeNull()
  expect(
    await new IndexedDbSaveStore({ kind: 'project', projectId: 'other' }).getPayload('quick'),
  ).toBeNull()
  await key(h, 'Escape')
  await key(h, 'ArrowDown')
  await key(h, 'Enter')
  await key(h, 'Enter')
  await key(h, 'Enter')
  await key(h, 'Enter')
  expect(observation().world.party[0]?.hp).toBe(90)
  expect(observation().world.party[0]?.mp).toBe(25)
  await key(h, 'Escape')
  await key(h, 'Escape')
  await key(h, 'Escape')
  await key(h, 'F9')
  await vi.waitFor(() => expect(observation().world.party[0]?.mp).toBe(30))
  expect(observation().world).toEqual(expectedRestored(before))
  expect(await store.getPayload('quick')).toEqual(payload)
  await h.frame()
  expect(
    h.text.mock.calls.some((call) => call[1].some((span) => span.text === '已读取快速存档')),
  ).toBe(true)
})

test('H5 empty slot preserves world and shows the absent message, not load success', async () => {
  const { h } = await boot(),
    before = structuredClone(observation().world)
  await key(h, 'F9')
  await vi.waitFor(async () => {
    await h.frame()
    expect(
      h.text.mock.calls.some((call) => call[1].some((span) => span.text.includes('无快速存档'))),
    ).toBe(true)
  })
  expect(observation().world).toEqual(before)
  expect(
    h.text.mock.calls.some((call) => call[1].some((span) => span.text === '已读取快速存档')),
  ).toBe(false)
})

test('H5 corrupt snapshot is rejected without mutation, menu remains usable, then the original snapshot restores', async () => {
  const { h, store } = await boot()
  await key(h, 'F5')
  const good = await saved(store),
    before = structuredClone(observation().world)
  const meta = (await store.listMeta())[0]!
  const bad = structuredClone(good)
  bad.world.party[0]!.hp = Number.NaN
  await store.putSlot(meta, bad, new Blob([chromePng().slice().buffer], { type: 'image/png' }))
  const warning = vi.spyOn(console, 'warn').mockImplementation(() => {})
  await key(h, 'F9')
  await vi.waitFor(() =>
    expect(warning.mock.calls.some((row) => String(row[0]).includes('归一化拒绝'))).toBe(true),
  )
  await h.frame()
  expect(observation().world).toEqual(before)
  expect(
    h.text.mock.calls.some((call) => call[1].some((span) => span.text === '存档损坏，无法读取')),
  ).toBe(true)
  await key(h, 'Escape')
  expect(observation().renderDebug.menuActive).toBe(true)
  await key(h, 'Escape')
  await store.putSlot(meta, good, new Blob([chromePng().slice().buffer], { type: 'image/png' }))
  await key(h, 'F9')
  await vi.waitFor(async () => {
    await h.frame()
    expect(
      h.text.mock.calls.some((call) => call[1].some((span) => span.text === '已读取快速存档')),
    ).toBe(true)
  })
  expect(observation().world).toEqual(expectedRestored(before))
})

test('H5 two actual quick-save requests commit monotonically without consuming an extra count', async () => {
  const { h, store } = await boot()
  const decodes = vi.spyOn(globalThis, 'createImageBitmap')
  const drawNumber = vi.spyOn(await import('./menu/menu-box.js'), 'drawNumber')
  await key(h, 'F5')
  await key(h, 'F5')
  await vi.waitFor(async () => expect((await store.listMeta())[0]?.savedTimes).toBe(2))
  // The database commit precedes the browser-cache refresh. Join both real thumbnail
  // decodes before disposing the host; the first save's identical toast is not a receipt.
  await vi.waitFor(() => expect(decodes).toHaveBeenCalledTimes(2))
  const [previous, current] = await Promise.all(decodes.mock.results.map((result) => result.value))
  await h.settleIO()
  for (const value of ['Escape', 'ArrowUp', 'Enter', 'ArrowDown', 'Enter']) await key(h, value)
  expect(drawNumber.mock.calls.some(([, value]) => value === 2)).toBe(true)
  expect(h.draws.some(({ method, args }) => method === 'drawImage' && args[0] === current)).toBe(
    true,
  )
  expect(expectDefined(current).close).not.toHaveBeenCalled()
  expect(expectDefined(previous).close).toHaveBeenCalledTimes(1)
  expect(await store.listMeta()).toHaveLength(1)
  expect((await saved(store)).world).toEqual(observation().world)
})

test('H5 a committed save survives a browser-cache read failure and remains visible with its thumbnail', async () => {
  const { h, store } = await boot()
  const before = structuredClone(observation().world)
  const transaction = TestDatabase.prototype.transaction
  let refreshPending = false
  const warning = vi.spyOn(console, 'warn').mockImplementation(() => {})
  // Fail only the native metadata read after the real three-store write commits.
  // Neither the SaveStore nor the save/menu business path is replaced.
  const transactions = vi.spyOn(TestDatabase.prototype, 'transaction').mockImplementation(function (
    this: IDBDatabase,
    names,
    mode,
    options,
  ) {
    const tx = transaction.call(this, names, mode, options)
    if (mode === 'readwrite') {
      tx.addEventListener(
        'complete',
        () => {
          refreshPending = true
        },
        { once: true },
      )
    } else if (refreshPending && names === 'meta' && mode === 'readonly') {
      refreshPending = false
      queueMicrotask(() => tx.abort())
    }
    return tx
  })
  const decodes = vi.spyOn(globalThis, 'createImageBitmap')
  await key(h, 'F5')
  await vi.waitFor(async () => {
    await h.frame()
    expect(
      h.text.mock.calls.some((call) => call[1].some((span) => span.text === '已快速存档')),
    ).toBe(true)
  })
  transactions.mockRestore()
  expect(warning).toHaveBeenCalledWith(
    '[save] 存档已写入，但浏览缓存刷新失败:',
    expect.objectContaining({ name: 'AbortError' }),
  )
  expect(
    h.text.mock.calls.some((call) => call[1].some((span) => span.text.includes('存档失败'))),
  ).toBe(false)
  expect((await saved(store)).world).toEqual(before)
  expect(await store.listMeta()).toMatchObject([{ slotId: 'quick', savedTimes: 1 }])
  expect(new Uint8Array(await (await store.getThumb('quick'))!.arrayBuffer())).toEqual(chromePng())
  const decoded = decodes.mock.results[0]
  const thumbnail = decoded?.type === 'return' ? await decoded.value : undefined
  h.draws.length = 0
  const drawNumber = vi.spyOn(await import('./menu/menu-box.js'), 'drawNumber')
  for (const value of ['Escape', 'ArrowUp', 'Enter', 'ArrowDown', 'Enter']) await key(h, value)
  expect(drawNumber.mock.calls.some(([, value]) => value === 1)).toBe(true)
  expect(
    h.draws.some(
      (draw) =>
        thumbnail !== undefined && draw.method === 'drawImage' && draw.args[0] === thumbnail,
    ),
  ).toBe(true)
  expect(observation().world).toEqual(before)
})

test('H5 delayed old IDB read cannot replace a newer restore or its success message', async () => {
  const { h, store } = await boot()
  await key(h, 'F5')
  const first = await saved(store),
    meta = (await store.listMeta())[0]!
  const held = h.holdNextPayloadRead()
  try {
    await key(h, 'F9')
    await vi.waitFor(() => expect(held.entered).toBe(true))
    expect(held.delivered).toBe(false)
    const next = structuredClone(first)
    next.world.money = 123
    next.position.sceneId = 'b'
    await store.putSlot(meta, next, new Blob([chromePng().slice().buffer], { type: 'image/png' }))
    await key(h, 'F9')
    await vi.waitFor(() => expect(observation().world.money).toBe(123))
    expect(observation().sceneId).toBe('b')
    const committed = structuredClone(observation().world)
    held.release()
    await held.consumed
    await h.settleIO()
    expect(held.delivered).toBe(true)
    expect(observation().world).toEqual(committed)
    expect(observation().sceneId).toBe('b')
    h.text.mockClear()
    await h.frame()
    expect(
      h.text.mock.calls.some((call) => call[1].some((span) => span.text === '已读取快速存档')),
    ).toBe(true)
  } finally {
    held.release()
    if (held.entered) await held.consumed
    await h.settleIO()
  }
})

test('刷新途中遇到坏缩略图，释放未发布的位图和被替换的旧快存图，菜单显示新快存图', async () => {
  const { h, store } = await boot()
  const start = h.bitmaps.length
  await key(h, 'F5')
  await vi.waitFor(async () => {
    await h.frame()
    expect(
      h.text.mock.calls.some((call) => call[1].some((span) => span.text === '已快速存档')),
    ).toBe(true)
  })
  const old = expectDefined(h.bitmaps[start])
  const payload = await saved(store)
  const meta = expectDefined((await store.listMeta())[0])
  // IndexedDB 依键升序读 m01、m02、quick。首张已解码，第二张损坏，快存缩略图由本次捕获回填。
  await store.putSlot(
    { ...meta, kind: 'manual', slotId: 'm01' },
    payload,
    expectDefined(await store.getThumb('quick')),
  )
  await store.putSlot(
    { ...meta, kind: 'manual', slotId: 'm02' },
    payload,
    new Blob(['invalid'], { type: 'image/png' }),
  )
  const warning = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const mark = h.bitmaps.length
  await key(h, 'F5')
  await vi.waitFor(() => expect(h.bitmaps).toHaveLength(mark + 2))
  await h.settleIO()
  expect(warning).toHaveBeenCalledExactlyOnceWith(
    '[save] 存档已写入，但浏览缓存刷新失败:',
    new Error('host requires PNG'),
  )
  expect((await store.listMeta()).find((m) => m.slotId === 'quick')?.savedTimes).toBe(2)
  const pending = expectDefined(h.bitmaps[mark])
  const current = expectDefined(h.bitmaps[mark + 1])
  h.draws.length = 0
  for (const value of ['Escape', 'ArrowUp', 'Enter', 'ArrowDown', 'Enter']) await key(h, value)
  expect(h.draws.some(({ method, args }) => method === 'drawImage' && args[0] === current)).toBe(
    true,
  )
  expect(current.close).not.toHaveBeenCalled()
  expect.soft(old.close).toHaveBeenCalledTimes(1)
  expect(pending.close).toHaveBeenCalledTimes(1)
})
