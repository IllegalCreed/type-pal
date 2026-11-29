/**
 * 真实目录打开、权限和恢复入口。I/O 由内存文件夹、独立可信 HTTP 来源及浏览器存储替身提供。
 */
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { authorSaveStorage, memoryAuthorSaveStore } from './__tests__/author-save-store-fixture.js'
import { memoryWorkspaceRecords } from './__tests__/workspace-record-test-port.js'

vi.mock('./author-save-store.js', async (original) =>
  memoryAuthorSaveStore(await original<typeof import('./author-save-store.js')>()),
)
const { records: bindings, install } = memoryWorkspaceRecords()
beforeEach(() => {
  install()
  authorSaveStorage.receipts.clear()
})
afterEach(() => vi.unstubAllGlobals())

import { recoverInterruptedAuthorSave } from './author-save-journal.js'
import { finishOpen, openExistingProject } from './open-actions.js'
import { writeProject } from './project-io.js'
import { buildBlankProject } from './seed.js'
import {
  createLocalWorkspaceContext,
  createSandboxWorkspaceContext,
  PAL_DEVELOPMENT_SENTINEL_PATH,
  SANDBOX_WORKSPACE_MARKER_PATH,
  sandboxMarkerFor,
} from './workspace-context.js'
import {
  authorizeFirstSaveTarget,
  withAuthorizedWorkspaceMutation,
} from './workspace-persistence.js'

/** The local directory and trusted HTTP source start with equal bytes and can diverge independently. */
async function palProject(sentinel?: unknown) {
  const files = await buildBlankProject('pal')
  files[PAL_DEVELOPMENT_SENTINEL_PATH] = sentinel ?? {
    kind: 'type-pal-editor-pal-development',
    version: 1,
    projectId: 'pal',
    workspaceId: crypto.randomUUID(),
  }
  const disk = memoryAuthorDirectory(files)
  const trusted = memoryAuthorDirectory(files)
  const fetch = vi.fn(async (input: string | URL | Request) => {
    const raw = String(input)
    const prefix = 'projects/pal/'
    if (!raw.startsWith(prefix)) throw new Error(`Unexpected PAL URL: ${raw}`)
    const path = decodeURIComponent(raw.slice(prefix.length).split('?')[0]!)
    const bytes = trusted.files.get(path)
    if (bytes === undefined) return new Response(null, { status: 404 })
    return new Response(bytes.slice(0))
  })
  vi.stubGlobal('fetch', fetch)
  return { files, disk, trusted, fetch }
}

async function project() {
  const files = await buildBlankProject('batch-open')
  return { files, disk: memoryAuthorDirectory(files) }
}

test('O1: 非安全上下文的真实打开入口拒绝，不调用 picker、无凭据/recent 副作用', async () => {
  const picker = vi.fn()
  vi.stubGlobal('window', {
    isSecureContext: false,
    location: { origin: 'http://192.168.1.5:6010' },
    showDirectoryPicker: picker,
  })
  await expect(openExistingProject()).rejects.toThrow('不是安全上下文')
  expect(picker).not.toHaveBeenCalled()
  expect(bindings.size).toBe(0)
  expect(authorSaveStorage.receipts.size).toBe(0)
})

test('O2: NotAllowedError 可见上抛；只有 AbortError 静默返回 null', async () => {
  const { disk } = await project()
  vi.stubGlobal('window', {
    isSecureContext: true,
    location: { origin: 'http://localhost' },
    showDirectoryPicker: vi.fn(async () => {
      throw new DOMException('denied', 'NotAllowedError')
    }),
  })
  await expect(openExistingProject()).rejects.toThrow('denied')
  vi.stubGlobal('window', {
    isSecureContext: true,
    location: { origin: 'http://localhost' },
    showDirectoryPicker: vi.fn(async () => {
      throw new DOMException('cancel', 'AbortError')
    }),
  })
  await expect(openExistingProject()).resolves.toBeNull()
  void disk
})

test('P7(读侧): sentinel 坏 JSON 不降级为普通 local，打开拒绝且零写删', async () => {
  const { disk } = await palProject('{not-json')
  const before = new Map(disk.files)
  disk.resetChanges()
  await expect(finishOpen(disk.dir)).rejects.toThrow()
  expect(disk.files).toEqual(before)
  expect(disk.changes).toEqual({ creates: [], closes: [], removes: [] })
})

test('P7(读侧): sentinel 缺席时不走 PAL 链，按普通 local 打开', async () => {
  const { disk, fetch } = await palProject()
  disk.files.delete(PAL_DEVELOPMENT_SENTINEL_PATH)
  const opened = await finishOpen(disk.dir)
  expect(opened.workspace.mode).toBe('local-project')
  expect(fetch).not.toHaveBeenCalled()
})

test('a sandbox marker added during the actual author read prevents registration', async () => {
  const disk = memoryAuthorDirectory(await buildBlankProject('open-with-new-marker'))
  const marker = sandboxMarkerFor(
    createSandboxWorkspaceContext('open-with-new-marker', 'review-copy'),
  )
  const before = new Map(disk.files)
  let changed = false
  disk.hooks.afterRead = (path) => {
    if (path !== 'content/scenes/start.json' || changed) return
    changed = true
    disk.set(SANDBOX_WORKSPACE_MARKER_PATH, marker)
  }
  await expect(finishOpen(disk.dir)).rejects.toThrow('工作区 identity 在项目载入期间发生变化')
  expect(changed).toBe(true)
  expect(disk.json(SANDBOX_WORKSPACE_MARKER_PATH)).toEqual(marker)
  expect(
    new Map([...disk.files].filter(([path]) => path !== SANDBOX_WORKSPACE_MARKER_PATH)),
  ).toEqual(before)
  expect(disk.changes).toEqual({ creates: [], closes: [], removes: [] })
  expect(bindings.size).toBe(0)
})

test.each([
  'local',
  'trusted-http',
] as const)('PAL open rejects a change to the %s index during the actual scene read', async (source) => {
  const { disk, trusted } = await palProject()
  const changed = source === 'local' ? disk : trusted
  const other = source === 'local' ? trusted : disk
  const unchanged = new Map(other.files)
  const key = 'content/maps/index.json'
  const nextIndex = changed.json(key)
  nextIndex.maps[0].name = 'changed during file read'
  let moved = false
  disk.hooks.afterRead = (path) => {
    if (path !== 'content/scenes/start.json' || moved) return
    moved = true
    changed.set(key, nextIndex)
  }
  await expect(finishOpen(disk.dir)).rejects.toThrow(
    source === 'local' ? '关键快照与本次会话预期不一致' : 'HTTP 快照在载入期间发生变化',
  )
  expect(moved).toBe(true)
  expect(other.files).toEqual(unchanged)
  expect(changed.json(key)).toEqual(nextIndex)
  expect(disk.changes).toEqual({ creates: [], closes: [], removes: [] })
  expect(bindings.size).toBe(0)
  expect(authorSaveStorage.receipts.size).toBe(0)
})

test('O4: B 目录的 registrationMutation 用于打开 A 时在载入前拒绝，两目录零写删', async () => {
  const diskA = memoryAuthorDirectory(await buildBlankProject('o4-a'))
  const diskB = memoryAuthorDirectory()
  const filesB = await buildBlankProject('o4-b')
  const context = createLocalWorkspaceContext('o4-b', 'blank-project')
  const targetB = await authorizeFirstSaveTarget(context, diskB.dir)
  const entered = (() => {
    let release!: () => void
    const promise = new Promise<void>((resolve) => {
      release = resolve
    })
    return { promise, release }
  })()
  const write = withAuthorizedWorkspaceMutation(targetB, async (mutation) => {
    const beforeA = new Map(diskA.files)
    const beforeB = new Map(diskB.files)
    diskA.resetChanges()
    diskB.resetChanges()
    try {
      await expect(finishOpen(diskA.dir, { registrationMutation: mutation })).rejects.toThrow(
        '打开目标与原保存操作目录不一致',
      )
      expect(diskA.files).toEqual(beforeA)
      expect(diskB.files).toEqual(beforeB)
      expect(diskA.changes).toEqual({ creates: [], closes: [], removes: [] })
    } finally {
      entered.release()
    }
    // 同一 mutation 内声明登记并写 B（与 newBlankProject 同序）：B 正控必须实际完成。
    const wp = await import('./workspace-persistence.js')
    await wp.registerAuthorizedWorkspaceMutation(mutation, context, diskB.dir.name)
    await writeProject(mutation, filesB)
  })
  // 内部 entered/deferred：断言失败会随 write 拒绝传播，不再依赖轮询。
  const guard = Promise.race([write.then(() => 'done'), entered.promise.then(() => 'held')])
  expect(await guard).toBe('held')
  await write
  expect(diskB.json('manifest.json').id).toBe('o4-b')
})

test('B6: PAL 恢复完成后以 pal-bound 重新登记（清空持久 recent 记录模拟新页持久层）', async () => {
  const { files, disk } = await palProject()
  const opened = await finishOpen(disk.dir)
  const context = opened.workspace
  const wp = await import('./workspace-persistence.js')
  const bound = await wp.authorizeBoundWorkspaceTarget(context, disk.dir, opened.authorBaseline)
  let interrupted = false
  disk.hooks.beforeClose = (path) => {
    if (!interrupted && path === 'manifest.json') {
      interrupted = true
      throw new Error('b6 interrupt')
    }
  }
  const changed = { ...files } as Record<string, unknown>
  delete changed[PAL_DEVELOPMENT_SENTINEL_PATH]
  const locale = { ...(changed['content/locale.json'] as Record<string, string>) }
  locale['name.hero'] = 'PAL 新页恢复'
  changed['content/locale.json'] = locale
  await expect(
    withAuthorizedWorkspaceMutation(bound, async (mutation) => {
      await wp.registerAuthorizedWorkspaceMutation(mutation, context, disk.dir.name)
      await writeProject(mutation, changed)
    }),
  ).rejects.toThrow('b6 interrupt')
  disk.hooks.beforeClose = undefined
  disk.resetChanges()
  bindings.clear() // 清空持久 recent 记录；模块内 ownedSaves 状态归恢复器自身清理，非原生新进程
  const result = await recoverInterruptedAuthorSave(disk.dir)
  expect(result?.kind).toBe('committed')
  const record = bindings.get(context.workspaceId)
  expect(record).toMatchObject({ mode: 'pal-development', source: 'dev-http', handle: disk.dir })
  const reopened = await finishOpen(disk.dir)
  expect(reopened.workspace).toMatchObject({
    mode: 'pal-development',
    persistencePolicy: 'pal-bound',
  })
  expect(disk.json('content/locale.json')['name.hero']).toBe('PAL 新页恢复')
})
