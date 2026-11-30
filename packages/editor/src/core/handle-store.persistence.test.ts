/** The browser port stages writes until commit and preserves directory identity. */
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import {
  assertWorkspaceRegistrationLock,
  listRecentWorkspaces,
  loadWorkspaceRecord,
  saveWorkspaceHandle,
  saveWorkspaceHandleUnderLock,
  type WorkspaceHandleRecord,
  type WorkspaceRegistrationLock,
  withWorkspaceRegistrationLock,
} from './handle-store.js'
import { createLocalWorkspaceContext, type WorkspaceContext } from './workspace-context.js'

/** 真实 handle-store 跑在其上的内存 IndexedDB(唯一被替换的存储边界)。 */
const records = new Map<string, WorkspaceHandleRecord>()

interface IdbStubOptions {
  /** 首次升级前 objectStoreNames 是否已含旧 store(模拟旧库升级,验证先删后建)。 */
  oldStore?: boolean
  /** 下一个 readwrite 事务在暂存写集后宿主中止(验证 abort 丢弃与单次终结)。 */
  abortNextWrite?: boolean
  writeError?: DOMException
}

const upgradeLog = { upgrades: 0, deleted: 0, created: 0, keyPath: '' }
const txLog = { completed: 0, aborted: 0, stagedAtAbort: 0, putCalls: 0, putSuccesses: 0 }

function memoryIndexedDb(options: IdbStubOptions) {
  const copy = (value: WorkspaceHandleRecord | undefined) => {
    if (value === undefined) return undefined
    const { handle, ...rest } = value
    return { ...structuredClone(rest), handle }
  }
  let upgraded = false
  let storeMade = false
  let oldStoreSeen = false
  const db = {
    objectStoreNames: {
      contains: (name: string) =>
        name === 'project-handles' && (storeMade || (options.oldStore === true && !oldStoreSeen)),
    },
    deleteObjectStore(name: string) {
      expect(name).toBe('project-handles')
      upgradeLog.deleted++
      oldStoreSeen = true
      storeMade = false
      records.clear() // 删除 store 即清除其全部行(真实数据效果)
    },
    createObjectStore(name: string, opts: { keyPath: string }) {
      expect(name).toBe('project-handles')
      upgradeLog.created++
      upgradeLog.keyPath = opts.keyPath
      storeMade = true
    },
    transaction(store: string, mode: IDBTransactionMode) {
      expect(store).toBe('project-handles')
      let finished = false
      const staged = new Map<string, WorkspaceHandleRecord>()
      const tx = {
        oncomplete: null as (() => void) | null,
        onerror: null as (() => void) | null,
        onabort: null as (() => void) | null,
        abort() {
          if (finished) return
          finished = true
          queueMicrotask(() => {
            // 见证:abort 时事务写集已非空(put 已暂存),随后整集丢弃、不发布。
            txLog.stagedAtAbort = staged.size
            staged.clear() // 暂存写集随 abort 丢弃
            txLog.aborted++
            tx.onabort?.()
          })
        },
        objectStore() {
          const request = (read: () => unknown, isPut = false) => {
            const req = {
              result: undefined as unknown,
              error: null as DOMException | null,
              onsuccess: null as (() => void) | null,
              onerror: null as (() => void) | null,
            }
            queueMicrotask(() => {
              if (finished) return
              if (isPut && options.writeError) {
                req.error = options.writeError
                req.onerror?.()
                tx.abort()
                return
              }
              req.result = read()
              req.onsuccess?.()
              if (isPut) txLog.putSuccesses++
              queueMicrotask(() => {
                if (finished) return
                if (options.abortNextWrite && mode === 'readwrite') {
                  tx.abort() // 宿主在 request success 之后、提交之前中止
                  return
                }
                staged.forEach((value, key) => records.set(key, value)) // complete 发布写集
                finished = true
                if (mode === 'readwrite') txLog.completed++ // 只计写事务提交
                tx.oncomplete?.()
              })
            })
            return req
          }
          return {
            get: (key: string) => request(() => copy(records.get(key))),
            getAll: () => request(() => [...records.values()].map(copy)),
            put: (value: WorkspaceHandleRecord) => {
              expect(mode).toBe('readwrite')
              txLog.putCalls++
              const saved = copy(value)!
              staged.set(saved.workspaceId, saved) // put 发出即进入事务写集(非空前提)
              return request(() => saved.workspaceId, true)
            },
          }
        },
      }
      return tx
    },
  }
  return {
    open(name: string, version: number) {
      expect(name).toBe('type-pal-editor')
      expect(version).toBe(2)
      let closed = false
      const connection = {
        ...db,
        close() {
          closed = true
        },
        transaction(store: string, mode: IDBTransactionMode) {
          if (closed) throw new DOMException('Connection closed', 'InvalidStateError')
          return db.transaction(store, mode)
        },
      }
      const req = {
        result: connection,
        onsuccess: null as (() => void) | null,
        onerror: null as (() => void) | null,
        onupgradeneeded: null as (() => void) | null,
      }
      if (upgraded) {
        queueMicrotask(() => req.onsuccess?.())
      } else {
        upgraded = true
        queueMicrotask(() => {
          upgradeLog.upgrades++
          req.onupgradeneeded?.()
          req.onsuccess?.()
        })
      }
      return req
    },
  }
}

const idbOptions: IdbStubOptions = {}

beforeEach(() => {
  records.clear()
  Object.assign(upgradeLog, { upgrades: 0, deleted: 0, created: 0, keyPath: '' })
  Object.assign(txLog, { completed: 0, aborted: 0, stagedAtAbort: 0, putCalls: 0, putSuccesses: 0 })
  delete idbOptions.oldStore
  delete idbOptions.abortNextWrite
  delete idbOptions.writeError
  vi.stubGlobal('indexedDB', memoryIndexedDb(idbOptions))
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const UUID_A = '0f0e0d0c-1b2a-4c3d-8e9f-a0b1c2d3e4f5'
const UUID_B = '1a1b1c1d-2b3c-4d5e-9f0a-b1c2d3e4f5a6'

const recordsSnapshot = () => new Map([...records.entries()].map(([k, r]) => [k, { ...r }]))

function context(projectId: string, workspaceId = UUID_A): WorkspaceContext {
  return createLocalWorkspaceContext(projectId, 'local-directory', workspaceId)
}

test('an active lock registers only its own workspace identity', async () => {
  const disk = memoryAuthorDirectory()
  const ctxA = context('proj-a', UUID_A)
  const ctxB = context('proj-b', UUID_B)

  await withWorkspaceRegistrationLock(UUID_A, async (lock) => {
    // 活跃期:正确 workspace 的公开校验器通过,登记成功。
    expect(() => assertWorkspaceRegistrationLock(lock, UUID_A)).not.toThrow()
    await saveWorkspaceHandleUnderLock(lock, ctxA, 'a', disk.dir)
    expect(records.get(UUID_A)?.handle).toBe(disk.dir)
    // 同锁用于另一 workspace → 拒绝,记录不变。
    const before = recordsSnapshot()
    await expect(saveWorkspaceHandleUnderLock(lock, ctxB, 'b', disk.dir)).rejects.toThrow(
      '拒绝未经 workspace identity lock 授权的句柄登记',
    )
    expect([...records.entries()]).toEqual([...before.entries()])
    // 校验器对错位/外来对象同样拒绝(锁品牌不能凭形状冒充)。
    expect(() => assertWorkspaceRegistrationLock(lock, UUID_B)).toThrow(
      '拒绝未经 workspace identity lock 授权的操作',
    )
    expect(() => assertWorkspaceRegistrationLock({} as WorkspaceRegistrationLock, UUID_A)).toThrow(
      '拒绝未经 workspace identity lock 授权的操作',
    )
  })
})

test('a released lock cannot update its existing recent record', async () => {
  const disk = memoryAuthorDirectory()
  const ctxA = context('proj-a', UUID_A)
  let expired: WorkspaceRegistrationLock | undefined
  await withWorkspaceRegistrationLock(UUID_A, async (lock) => {
    expired = lock
    await saveWorkspaceHandleUnderLock(lock, ctxA, 'a', disk.dir)
  })
  expect(records.get(UUID_A)?.handle).toBe(disk.dir)

  // 回调返回后 token 过期:拒绝、校验器拒绝、记录零变化。
  const before = recordsSnapshot()
  await expect(saveWorkspaceHandleUnderLock(expired!, ctxA, 'again', disk.dir)).rejects.toThrow(
    '拒绝未经 workspace identity lock 授权的句柄登记',
  )
  expect(() => assertWorkspaceRegistrationLock(expired!, UUID_A)).toThrow(
    '拒绝未经 workspace identity lock 授权的操作',
  )
  expect([...records.entries()]).toEqual([...before.entries()])
})

test('a directory cannot be registered to a second workspace even under its lock', async () => {
  const disk = memoryAuthorDirectory()
  await saveWorkspaceHandle(context('proj-a', UUID_A), 'a', disk.dir)
  const ctxB = context('proj-b', UUID_B)
  const before = recordsSnapshot()
  // lock 对 UUID_B 完全有效,但目录已绑定 A:同目录跨 workspace 守卫拒绝。
  await expect(
    withWorkspaceRegistrationLock(UUID_B, (lock) =>
      saveWorkspaceHandleUnderLock(lock, ctxB, 'b', disk.dir),
    ),
  ).rejects.toThrow('该目录已经绑定到另一个 workspace identity，拒绝重复登记')
  expect([...records.entries()]).toEqual([...before.entries()])
})

test('repeat registration can rename one directory and cannot rebind its workspace', async () => {
  const disk = memoryAuthorDirectory()
  const ctx = context('proj-a', UUID_A)
  await saveWorkspaceHandle(ctx, 'a', disk.dir) // 公开入口自带锁
  expect(records.get(UUID_A)?.source).toBe('local-directory')
  // 同目录同身份幂等重登记成功(findWorkspaceRecordByHandle 同目录命中路径)。
  await saveWorkspaceHandle(ctx, 'a2', disk.dir)
  expect(records.get(UUID_A)?.name).toBe('a2')
  expect(records.get(UUID_A)?.handle).toBe(disk.dir)
  // 真实守卫示例:同 workspaceId 换目录登记被既有 identity 检查拒绝。
  const other = memoryAuthorDirectory()
  await expect(saveWorkspaceHandle(ctx, 'a', other.dir)).rejects.toThrow(
    'workspace identity 已绑定到另一个目录，拒绝覆盖',
  )
})

test('registration preserves the original record when its project ID or directory proof disagrees', async () => {
  const disk = memoryAuthorDirectory()
  const workspace = context('original')
  await saveWorkspaceHandle(workspace, 'first', disk.dir)
  const saved = await loadWorkspaceRecord(workspace.workspaceId)
  expect(saved).toMatchObject({ projectId: 'original', name: 'first', handle: disk.dir })

  await expect(saveWorkspaceHandle(context('different'), 'second', disk.dir)).rejects.toThrow(
    '最近项目记录与当前 workspace identity 不一致',
  )
  const compare = vi.spyOn(disk.dir, 'isSameEntry').mockRejectedValue(new Error('invalid handle'))
  await expect(saveWorkspaceHandle(workspace, 'third', disk.dir)).rejects.toThrow('句柄无法验证')
  compare.mockRestore()
  await expect(loadWorkspaceRecord(workspace.workspaceId)).resolves.toEqual(saved)
})

test('fresh storage creates the workspaceId key and accepts registration', async () => {
  const disk = memoryAuthorDirectory()
  await saveWorkspaceHandle(context('fresh', UUID_A), 'fresh', disk.dir)
  expect(upgradeLog.upgrades).toBe(1)
  expect(upgradeLog.deleted).toBe(0) // 无旧 store,不触发删除
  expect(upgradeLog.created).toBe(1)
  expect(upgradeLog.keyPath).toBe('workspaceId')
  expect(records.get(UUID_A)?.handle).toBe(disk.dir)
})

test('upgrading the old store drops v1 records and accepts a v2 registration', async () => {
  idbOptions.oldStore = true
  const previous = memoryAuthorDirectory()
  const fresh = memoryAuthorDirectory()
  // 预置旧 store 遗留行:升级删除必须让旧数据真实消失,不只是计数。
  records.set(UUID_B, {
    ...context('previous', UUID_B),
    name: 'old',
    handle: previous.dir,
    updatedAt: 1,
  })
  await saveWorkspaceHandle(context('fresh', UUID_A), 'new', fresh.dir)
  expect(upgradeLog.upgrades).toBe(1)
  expect(upgradeLog.deleted).toBe(1)
  expect(upgradeLog.created).toBe(1)
  expect([...records.keys()]).toEqual([UUID_A]) // 旧行已随删除清空
  expect(records.get(UUID_B)).toBeUndefined()
  expect(records.get(UUID_A)?.handle).toBe(fresh.dir)
})

test('reading the saved record returns its directory and an unregistered ID returns null', async () => {
  const disk = memoryAuthorDirectory()
  expect(await loadWorkspaceRecord(UUID_A)).toBeNull()
  await saveWorkspaceHandle(context('load', UUID_A), 'load', disk.dir)
  expect((await loadWorkspaceRecord(UUID_A))?.handle).toBe(disk.dir)
})

test('aborting a staged insertion discards the record and permits an explicit retry', async () => {
  idbOptions.abortNextWrite = true
  const disk = memoryAuthorDirectory()
  const ctx = context('abort', UUID_A)
  await expect(saveWorkspaceHandle(ctx, 'abort', disk.dir)).rejects.toThrow('IndexedDB 事务已中止')
  // 见证链:put 的 request success 已发生,abort 时事务写集非空,且整集未发布。
  expect(txLog.putCalls).toBe(1)
  expect(txLog.putSuccesses).toBe(1)
  expect(txLog.stagedAtAbort).toBe(1)
  expect(records.size).toBe(0)
  expect(txLog.aborted).toBe(1)
  expect(txLog.completed).toBe(0) // 终结恰一次且只有 abort
  // 同条件正控:同一目录/上下文在正常宿主下登记成功(写集经 complete 发布)。
  delete idbOptions.abortNextWrite
  await saveWorkspaceHandle(ctx, 'abort', disk.dir)
  expect(records.get(UUID_A)?.handle).toBe(disk.dir)
  expect(txLog.completed).toBe(1)
})

test('aborting an update preserves the original stored record', async () => {
  const disk = memoryAuthorDirectory()
  const ctx = context('abort-update', UUID_A)
  await saveWorkspaceHandle(ctx, 'original', disk.dir)
  const before = new Map(records)
  const putsBefore = txLog.putCalls
  const successesBefore = txLog.putSuccesses
  const completedBefore = txLog.completed
  idbOptions.abortNextWrite = true
  await expect(saveWorkspaceHandle(ctx, 'changed', disk.dir)).rejects.toThrow(
    'IndexedDB 事务已中止',
  )
  expect(txLog.putCalls - putsBefore).toBe(1)
  expect(txLog.putSuccesses - successesBefore).toBe(1)
  expect(txLog.stagedAtAbort).toBe(1)
  expect(txLog.aborted).toBe(1)
  expect(txLog.completed).toBe(completedBefore)
  expect(records).toEqual(before)
  delete idbOptions.abortNextWrite
  await saveWorkspaceHandle(ctx, 'changed', disk.dir)
  expect([...records.keys()]).toEqual([UUID_A])
  expect(records.get(UUID_A)).toMatchObject({ name: 'changed', handle: disk.dir })
  expect(txLog.completed).toBe(completedBefore + 1)
})

test('a failed put reports the original error and leaves the previous bindings intact', async () => {
  const directory = memoryAuthorDirectory()
  const newDirectory = memoryAuthorDirectory()
  const existing = context('existing')
  const newWorkspace = context('new', UUID_B)
  await saveWorkspaceHandle(existing, 'original', directory.dir)
  const error = new DOMException('recent write failed', 'UnknownError')
  idbOptions.writeError = error

  await expect(saveWorkspaceHandle(existing, 'replacement', directory.dir)).rejects.toBe(error)
  await expect(saveWorkspaceHandle(newWorkspace, 'new', newDirectory.dir)).rejects.toBe(error)
  await expect(loadWorkspaceRecord(existing.workspaceId)).resolves.toMatchObject({
    name: 'original',
    handle: directory.dir,
  })
  await expect(loadWorkspaceRecord(newWorkspace.workspaceId)).resolves.toBeNull()
})

test('separate directories for the same project retain two recent identities', async () => {
  const first = context('pal', UUID_A)
  const second = context('pal', UUID_B)
  const directoryA = memoryAuthorDirectory()
  const directoryB = memoryAuthorDirectory()
  await saveWorkspaceHandle(first, 'PAL marked copy', directoryA.dir)
  await saveWorkspaceHandle(second, 'PAL review copy', directoryB.dir)
  expect((await loadWorkspaceRecord(UUID_A))?.handle).toBe(directoryA.dir)
  expect((await loadWorkspaceRecord(UUID_B))?.handle).toBe(directoryB.dir)
  const recent = await listRecentWorkspaces()
  expect(recent).toHaveLength(2)
  expect(recent).toEqual(
    expect.arrayContaining([
      {
        workspaceId: UUID_A,
        projectId: 'pal',
        mode: 'local-project',
        source: 'local-directory',
        name: 'PAL marked copy',
      },
      {
        workspaceId: UUID_B,
        projectId: 'pal',
        mode: 'local-project',
        source: 'local-directory',
        name: 'PAL review copy',
      },
    ]),
  )
})
