import { afterEach, expect, test, vi } from 'vitest'
import { deferred } from '../__tests__/test-promises.js'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { memoryWorkspaceRecords } from './__tests__/workspace-record-test-port.js'
import {
  assertWorkspaceRegistrationLock,
  loadWorkspaceRecord,
  saveWorkspaceHandle,
  saveWorkspaceHandleUnderLock,
  type WorkspaceRegistrationLock,
  withWorkspaceDiscoveryLock,
  withWorkspaceRegistrationLock,
} from './handle-store.js'
import { createLocalWorkspaceContext } from './workspace-context.js'

const UUID_A = '0f0e0d0c-1b2a-4c3d-8e9f-a0b1c2d3e4f5'
const UUID_B = '1a1b1c1d-2b3c-4d5e-9f0a-b1c2d3e4f5a6'
afterEach(() => vi.unstubAllGlobals())

test('the browser lock callback can commit a registration before it releases', async () => {
  const storage = memoryWorkspaceRecords()
  storage.install()
  vi.stubGlobal('navigator', { locks: queuedLocksHost([]) })
  const disk = memoryAuthorDirectory()
  await withWorkspaceRegistrationLock(UUID_A, (lock) =>
    saveWorkspaceHandleUnderLock(
      lock,
      createLocalWorkspaceContext('weblock', 'local-directory', UUID_A),
      'weblock',
      disk.dir,
    ),
  )
  expect(storage.records.get(UUID_A)?.handle).toBe(disk.dir)
})

// This host controls lock order and callback completion. Native cross-tab locking has its own browser contract.

/** 最小规范宿主:同名锁排队等待、真实 await 回调完成、finally 释放下一位。 */
function queuedLocksHost(requests: Array<{ name: string; mode: string }>) {
  const tails = new Map<string, Promise<unknown>>()
  return {
    request: async (
      name: string,
      options: { mode: string },
      callback: (lock: { name: string; mode: string }) => Promise<unknown>,
    ) => {
      expect(options.mode).toBe('exclusive') // 本模型仅实现生产调用使用的独占请求。
      requests.push({ name, mode: options.mode })
      const previous = tails.get(name) ?? Promise.resolve()
      let releaseHeld!: () => void
      const held = new Promise<void>((resolve) => {
        releaseHeld = resolve
      })
      tails.set(
        name,
        previous.then(() => held),
      )
      await previous // 排队等待同名锁释放(获锁等待)
      try {
        return await callback({ name, mode: options.mode }) // 传递宿主锁,等待回调完成
      } finally {
        releaseHeld() // 异常/成功都释放
      }
    },
  }
}

test('discovery uses one named exclusive lock and returns the callback result', async () => {
  const requests: Array<{ name: string; mode: string }> = []
  vi.stubGlobal('navigator', { locks: queuedLocksHost(requests) })
  await expect(withWorkspaceDiscoveryLock(async () => 'd')).resolves.toBe('d')
  expect(requests).toEqual([{ name: 'type-pal-workspace:discovery', mode: 'exclusive' }])
})

test('the same workspace waits for its active lock and queued registration runs next', async () => {
  const requests: Array<{ name: string; mode: string }> = []
  vi.stubGlobal('navigator', { locks: queuedLocksHost(requests) })
  const order: string[] = []
  let holderEnteredDone!: () => void
  const holderEntered = new Promise<void>((resolve) => {
    holderEnteredDone = resolve
  })
  let releaseHolder!: () => void
  const holderGate = new Promise<void>((resolve) => {
    releaseHolder = resolve
  })
  let saved!: WorkspaceRegistrationLock
  let waiterEntered = false
  const holder = withWorkspaceRegistrationLock(UUID_A, async (lock) => {
    saved = lock
    holderEnteredDone()
    await holderGate // 回调进行中悬挂(非获锁前等待)
    order.push('holder')
  })
  const waiter = withWorkspaceRegistrationLock(UUID_A, async () => {
    waiterEntered = true
    order.push('waiter')
  })
  await holderEntered
  try {
    expect(waiterEntered).toBe(false) // 同名独占:持锁回调悬挂期间等待者未进入
    expect(() => assertWorkspaceRegistrationLock(saved, UUID_A)).not.toThrow()
  } finally {
    releaseHolder()
    await Promise.all([holder, waiter])
  }
  expect(order).toEqual(['holder', 'waiter'])
  expect(requests).toEqual([
    { name: `type-pal-workspace:${UUID_A}`, mode: 'exclusive' },
    { name: `type-pal-workspace:${UUID_A}`, mode: 'exclusive' },
  ])
})

test('a callback failure releases the lock and propagates the same error', async () => {
  vi.stubGlobal('navigator', { locks: queuedLocksHost([]) })
  const sentinel = new Error('boom')
  let holderEnteredDone!: () => void
  const holderEntered = new Promise<void>((resolve) => {
    holderEnteredDone = resolve
  })
  let releaseHolder!: () => void
  const holderGate = new Promise<void>((resolve) => {
    releaseHolder = resolve
  })
  const holder = withWorkspaceRegistrationLock(UUID_A, async () => {
    holderEnteredDone()
    await holderGate
    throw sentinel
  })
  const waiter = withWorkspaceRegistrationLock(UUID_A, async () => 'waiter-done')
  await holderEntered
  releaseHolder()
  await expect(holder).rejects.toBe(sentinel) // 异常原样传播,不是吞错后的成功
  await expect(waiter).resolves.toBe('waiter-done') // 锁已释放,等待者继续
})

test('a real token survives awaits within its callback and expires on success', async () => {
  let enteredDone!: () => void
  let release!: () => void
  let saved!: WorkspaceRegistrationLock
  const entered = new Promise<void>((resolve) => {
    enteredDone = resolve
  })
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  const run = withWorkspaceRegistrationLock(UUID_A, async (lock) => {
    saved = lock
    enteredDone()
    await gate // caller 悬挂在回调内的 await 上
    return 'done'
  })
  const settled = run.then(
    (value) => ({ ok: true as const, value }),
    (error: unknown) => ({ ok: false as const, error }),
  )
  await entered
  try {
    expect(() => assertWorkspaceRegistrationLock(saved, UUID_A)).not.toThrow() // 悬挂期品牌有效
  } finally {
    release()
    await settled
  }
  expect(await settled).toEqual({ ok: true, value: 'done' })
  expect(() => assertWorkspaceRegistrationLock(saved, UUID_A)).toThrow(
    '拒绝未经 workspace identity lock 授权的操作',
  )
})

test('a real token expires on failure and the original error propagates', async () => {
  const sentinel = new Error('lease-error')
  let enteredDone!: () => void
  let release!: () => void
  let saved!: WorkspaceRegistrationLock
  const entered = new Promise<void>((resolve) => {
    enteredDone = resolve
  })
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  const run = withWorkspaceRegistrationLock(UUID_A, async (lock) => {
    saved = lock
    enteredDone()
    await gate
    throw sentinel
  })
  const settled = run.then(
    (value) => ({ ok: true as const, value }),
    (error: unknown) => ({ ok: false as const, error }),
  )
  await entered
  try {
    expect(() => assertWorkspaceRegistrationLock(saved, UUID_A)).not.toThrow()
  } finally {
    release()
    await settled
  }
  const result = await settled
  expect(result.ok).toBe(false)
  if (result.ok) throw new Error('异常 caller 被错误地当作成功')
  expect(result.error).toBe(sentinel)
  expect(() => assertWorkspaceRegistrationLock(saved, UUID_A)).toThrow(
    '拒绝未经 workspace identity lock 授权的操作',
  )
})

test('without Web Locks the same realm serializes registration and supports discovery', async () => {
  // 声明范围:回退是同 realm 串行(模块内 promise 链);跨标签页互斥由浏览器 Web Locks 承担,
  // 本用例只验证回退的代码合同,不代表两个标签页互斥。
  const order: string[] = []
  vi.stubGlobal('navigator', undefined)
  let holderEnteredDone!: () => void
  const holderEntered = new Promise<void>((resolve) => {
    holderEnteredDone = resolve
  })
  let releaseHolder!: () => void
  const holderGate = new Promise<void>((resolve) => {
    releaseHolder = resolve
  })
  let waiterEntered = false
  const holder = withWorkspaceRegistrationLock(UUID_A, async () => {
    holderEnteredDone()
    await holderGate
    order.push('holder')
  })
  const waiter = withWorkspaceRegistrationLock(UUID_B, async () => {
    waiterEntered = true
    order.push('waiter')
  })
  await holderEntered
  try {
    expect(waiterEntered).toBe(false) // holder 悬挂中,waiter 不得进入(不用 tick 猜测)
  } finally {
    releaseHolder()
    await Promise.all([holder, waiter])
  }
  expect(order).toEqual(['holder', 'waiter'])
  // 情形一(navigator 未定义)的 discovery 回退同样正确执行并返回结果。
  await expect(withWorkspaceDiscoveryLock(async () => 'node-host')).resolves.toBe('node-host')
  // 情形二:navigator 存在但没有 locks(旧宿主)——discovery 回退仍正确执行并返回结果。
  vi.stubGlobal('navigator', {})
  await expect(withWorkspaceDiscoveryLock(async () => 'fallback-result')).resolves.toBe(
    'fallback-result',
  )
})

test('public registration waits for a compound registration on the same workspace', async () => {
  const storage = memoryWorkspaceRecords()
  storage.install()
  vi.stubGlobal('navigator', { locks: queuedLocksHost([]) })
  const workspace = createLocalWorkspaceContext('compound', 'local-directory', UUID_A)
  const directory = memoryAuthorDirectory()
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  let signalStarted!: () => void
  const started = new Promise<void>((resolve) => {
    signalStarted = resolve
  })
  const held = withWorkspaceRegistrationLock(workspace.workspaceId, async (lock) => {
    signalStarted()
    await gate
    await saveWorkspaceHandleUnderLock(lock, workspace, 'compound', directory.dir)
  })
  await started
  const competing = saveWorkspaceHandle(workspace, 'regular', directory.dir)
  try {
    expect(await loadWorkspaceRecord(workspace.workspaceId)).toBeNull()
  } finally {
    release()
    await Promise.all([held, competing])
  }
  expect(await loadWorkspaceRecord(workspace.workspaceId)).toMatchObject({
    name: 'regular',
    handle: directory.dir,
  })
  expect(storage.commits).toEqual([UUID_A, UUID_A])
})

test.each([
  'registration',
  'discovery',
] as const)('the fallback %s lock lets a queued caller proceed after failure', async (kind) => {
  vi.stubGlobal('navigator', {})
  const request =
    kind === 'registration'
      ? (operation: () => Promise<string>) => withWorkspaceRegistrationLock(UUID_A, operation)
      : withWorkspaceDiscoveryLock<string>
  const holderEntered = deferred<void>()
  const continueHolder = deferred<void>()
  const failure = new Error('holder failed')
  const holder = request(async () => {
    holderEntered.resolve(undefined)
    await continueHolder.promise
    throw failure
  })
  const rejection = expect(holder).rejects.toBe(failure)
  await holderEntered.promise
  let entered = false
  const waiter = request(async () => {
    entered = true
    return 'queued caller followed'
  })
  try {
    await Promise.resolve()
    expect(entered).toBe(false)
  } finally {
    continueHolder.resolve(undefined)
    await Promise.all([rejection, waiter])
  }
  await expect(waiter).resolves.toBe('queued caller followed')
})
