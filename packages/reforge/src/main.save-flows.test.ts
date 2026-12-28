// @vitest-environment jsdom
import type { WorldState } from '@type-pal/content'
import { IDBDatabase as TestDatabase } from 'fake-indexeddb'
import { afterEach, expect, test, vi } from 'vitest'
import { chromePng, installShellHost, type ShellHost } from './__tests__/runtime-shell/dom-host.js'
import { key, observation, paintedText, until } from './__tests__/runtime-shell/driver.js'
import { sceneWithCommands, shellProject } from './__tests__/runtime-shell/project.js'
import { expectedShellSave, seedShellSlot } from './__tests__/runtime-shell/saved-game.js'
import { advance } from './__tests__/runtime-shell/scenarios.js'
import { interactiveWalker } from './__tests__/runtime-shell/scene-entry.js'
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
  return { h: host, store }
}
async function saved(store: IndexedDbSaveStore) {
  await vi.waitFor(async () => expect(await store.getPayload('quick')).not.toBeNull())
  return expectDefined(await store.getPayload('quick'))
}

async function openSaveBrowser(h: ShellHost) {
  for (const value of ['Escape', 'ArrowUp', 'Enter', 'ArrowDown', 'Enter']) await key(h, value)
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

test('F5 stores real SAVE12 data, F9 restores after actual menu spell, and scopes remain isolated', async () => {
  const { h, store } = await boot()
  const before = structuredClone(observation().world)
  await key(h, 'F5')
  const payload = await saved(store)
  expect(payload).toEqual(expectedShellSave(before))
  expect((await store.listMeta())[0]?.savedTimes).toBe(1)
  expect(new Uint8Array(await expectDefined(await store.getThumb('quick')).arrayBuffer())).toEqual(
    chromePng(),
  )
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

test('ordinary transfer clears both wave components while F9 resumes the saved wave', async () => {
  host = await installShellHost()
  const first = sceneWithCommands('a', [{ kind: 'setScreenWave', level: 8, progression: 1 }])
  first.entities = [interactiveWalker('leave', 2, [{ kind: 'loadScene', scene: 'b' }])]
  const { project } = await shellProject({ first })
  const scope = { kind: 'project', projectId: project.manifest.id } as const
  await (await import('./main.js')).bootGame(project, scope)
  const wave = () => observation().world.script?.vars
  await advance(host, () => !observation().script.running && !!wave()?.['sys:screenWave'])
  await key(host, 'F5')
  const payload = await saved(new IndexedDbSaveStore(scope))
  const level = expectDefined(payload.world.script?.vars?.['sys:screenWave'])
  expect(level).toBeGreaterThanOrEqual(8)
  expect(payload.world.script?.vars?.['sys:waveProgression']).toBe(1)
  await key(host, 'Enter')
  await advance(host, () => observation().sceneId === 'b' && !observation().script.running)
  expect(wave()?.['sys:screenWave'] ?? 0).toBe(0)
  expect(wave()?.['sys:waveProgression'] ?? 0).toBe(0)
  await key(host, 'F9')
  await vi.waitFor(() => expect(observation().sceneId).toBe('a'))
  expect(wave()?.['sys:screenWave']).toBe(level)
  expect(wave()?.['sys:waveProgression']).toBe(1)
})

test('empty quick slot preserves the world and shows the absent message', async () => {
  const { h } = await boot()
  const before = structuredClone(observation().world)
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

test('corrupt snapshot is rejected without mutation, menu remains usable, then the original snapshot restores', async () => {
  const { h, store } = await boot()
  await key(h, 'F5')
  const good = await saved(store)
  const before = structuredClone(observation().world)
  const meta = expectDefined((await store.listMeta())[0])
  const bad = structuredClone(good)
  expectDefined(bad.world.party[0]).hp = Number.NaN
  await store.putSlot(meta, bad, new Blob([chromePng().slice().buffer], { type: 'image/png' }))
  const warning = vi.spyOn(console, 'warn').mockImplementation(() => {})
  await key(h, 'F9')
  await vi.waitFor(() =>
    expect(warning).toHaveBeenCalledExactlyOnceWith(
      '[save] 槽 quick 归一化拒绝:',
      expect.objectContaining({
        name: 'CurrentSaveStructureError',
        field: '载荷.world.party[0].hp',
      }),
    ),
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

test('two actual quick-save requests commit monotonically without consuming an extra count', async () => {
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
  await openSaveBrowser(h)
  expect(drawNumber.mock.calls.some(([, value]) => value === 2)).toBe(true)
  expect(h.draws.some(({ method, args }) => method === 'drawImage' && args[0] === current)).toBe(
    true,
  )
  expect(expectDefined(current).close).not.toHaveBeenCalled()
  expect(expectDefined(previous).close).toHaveBeenCalledTimes(1)
  expect(await store.listMeta()).toHaveLength(1)
  expect((await saved(store)).world).toEqual(observation().world)
})

test('a committed save survives a browser-cache read failure and remains visible with its thumbnail', async () => {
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
  expect(warning).toHaveBeenCalledExactlyOnceWith(
    '[save] 存档已写入，但浏览缓存刷新失败:',
    expect.objectContaining({ name: 'AbortError' }),
  )
  expect(
    h.text.mock.calls.some((call) => call[1].some((span) => span.text.includes('存档失败'))),
  ).toBe(false)
  expect((await saved(store)).world).toEqual(before)
  expect(await store.listMeta()).toMatchObject([{ slotId: 'quick', savedTimes: 1 }])
  expect(new Uint8Array(await expectDefined(await store.getThumb('quick')).arrayBuffer())).toEqual(
    chromePng(),
  )
  const decoded = decodes.mock.results[0]
  const thumbnail = decoded?.type === 'return' ? await decoded.value : undefined
  h.draws.length = 0
  const drawNumber = vi.spyOn(await import('./menu/menu-box.js'), 'drawNumber')
  await openSaveBrowser(h)
  expect(drawNumber.mock.calls.some(([, value]) => value === 1)).toBe(true)
  expect(
    h.draws.some(
      (draw) =>
        thumbnail !== undefined && draw.method === 'drawImage' && draw.args[0] === thumbnail,
    ),
  ).toBe(true)
  expect(observation().world).toEqual(before)
})

test('delayed old IDB read cannot replace a newer restore or its success message', async () => {
  const { h, store } = await boot()
  await key(h, 'F5')
  const first = await saved(store)
  const meta = expectDefined((await store.listMeta())[0])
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
  await openSaveBrowser(h)
  expect(h.draws.some(({ method, args }) => method === 'drawImage' && args[0] === current)).toBe(
    true,
  )
  expect(current.close).not.toHaveBeenCalled()
  expect(old.close).toHaveBeenCalledTimes(1)
  expect(pending.close).toHaveBeenCalledTimes(1)
})

async function finishDefeat(h: ShellHost) {
  const scene = sceneWithCommands('a', [{ kind: 'gameOver' }])
  const { project } = await shellProject({ first: scene })
  await (await import('./main.js')).bootGame(project, {
    kind: 'project',
    projectId: project.manifest.id,
  })
  await until(h, () => observation().dialogue)
  for (let i = 0; i < 6 && observation().dialogue; i++) await key(h, 'Enter', 200)
}

test('战败读最近档:多槽按 savedAt 恢复最新,战败流程不再重开', async () => {
  host = await installShellHost()
  // IDB 键序是 m01、m02、m03，最近的槽在中间。仅取首项或末项都会读错。
  await seedShellSlot('m01', 'a', 40, 1000)
  await seedShellSlot('m02', 'b', 66, 3000)
  await seedShellSlot('m03', 'a', 33, 2000)
  await finishDefeat(host)
  await advance(host, () => !observation().script.running && observation().world.money !== 50)
  expect(observation().sceneId).toBe('b')
  expect(observation().world.money).toBe(66)
})

test('战败无档重开:读档入口在零存档下安静收口,世界不被任何槽替换', async () => {
  host = await installShellHost()
  // Native navigation is terminal browser IO. Keep the boot URL and observe reload;
  // the real no-save branch must reach this port after its asynchronous metadata read.
  const originalHref = location.href
  const navigation = {
    search: location.search,
    pathname: location.pathname,
    href: originalHref,
    reload: vi.fn<Location['reload']>(),
  } satisfies Pick<Location, 'search' | 'pathname' | 'href' | 'reload'>
  vi.stubGlobal('location', navigation)
  await finishDefeat(host)
  await advance(host, () => navigation.reload.mock.calls.length > 0)
  expect(navigation.reload).toHaveBeenCalledOnce()
  expect(navigation.href).toBe(originalHref)
  expect(observation().script.running).toBe(false)
  expect(observation().world.money).toBe(50)
  expect(observation().sceneId).toBe('a')
})

test('浏览器未生成缩略图时快存不写入，重试仍从第 1 次开始', async () => {
  const { h, store } = await boot()
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.mocked(HTMLCanvasElement.prototype.toBlob).mockImplementationOnce((callback) => callback(null))
  await key(h, 'F5')
  await advance(h, () => paintedText(h, (text) => text === '存档失败'))
  expect(await store.getPayload('quick')).toBeNull()
  expect(await store.listMeta()).toEqual([])
  expect(await store.getThumb('quick')).toBeNull()
  await key(h, 'F5')
  await advance(h, () => paintedText(h, (text) => text === '已快速存档'))
  expect((await saved(store)).world.money).toBe(observation().world.money)
  expect(new Uint8Array(await expectDefined(await store.getThumb('quick')).arrayBuffer())).toEqual(
    chromePng(),
  )
  const metas = await store.listMeta()
  expect(metas.map((meta) => [meta.slotId, meta.savedTimes])).toEqual([['quick', 1]])
  expect(observation().renderDebug.inBattle).toBe(false)
  expect(error.mock.calls).toEqual([
    ['[save] 存档失败:', expect.objectContaining({ message: 'thumbnail: toBlob null' })],
  ])
})
