/** Opening a bound workspace acquires discovery before identity and holds identity through the read. */
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { authorSaveStorage, memoryAuthorSaveStore } from './__tests__/author-save-store-fixture.js'
import { memoryWorkspaceRecords } from './__tests__/workspace-record-test-port.js'

vi.mock('./author-save-store.js', async (original) =>
  memoryAuthorSaveStore(await original<typeof import('./author-save-store.js')>()),
)
const workspaceRecords = memoryWorkspaceRecords()
beforeEach(() => {
  workspaceRecords.install()
  authorSaveStorage.receipts.clear()
})

import { finishOpen } from './open-actions.js'
import { buildBlankProject } from './seed.js'
import { createLocalWorkspaceContext } from './workspace-context.js'

afterEach(() => vi.unstubAllGlobals())

/** 记录获取顺序的最小独占锁实现（浏览器边界替身；锁代码为生产实现）。 */
function installRecordingWebLocks() {
  const events: string[] = []
  const held = new Set<string>()
  const waiters: { name: string; grant: () => void }[] = []
  const grantNext = () => {
    const index = waiters.findIndex((w) => !held.has(w.name))
    if (index === -1) return
    const next = waiters[index]
    if (!next) return
    waiters.splice(index, 1)
    held.add(next.name)
    next.grant()
  }
  const locks = {
    async request(
      name: string,
      options: LockOptions,
      callback: (lock: { name: string; mode: 'exclusive' } | null) => Promise<unknown>,
    ): Promise<unknown> {
      events.push(`request:${name}`)
      if (held.has(name)) {
        if (options.ifAvailable) {
          events.push('unavailable')
          return await callback(null)
        }
        await new Promise<void>((resolve) => waiters.push({ name, grant: resolve }))
      } else held.add(name)
      try {
        return await callback({ name, mode: 'exclusive' })
      } finally {
        held.delete(name)
        events.push(`release:${name}`)
        grantNext()
      }
    },
  }
  vi.stubGlobal('navigator', { locks })
  return events
}

test('open requests discovery before the workspace lock and releases it after the manifest read', async () => {
  const files = await buildBlankProject('batch-storage')
  const disk = memoryAuthorDirectory(files)
  const workspace = createLocalWorkspaceContext('batch-storage', 'local-directory')
  workspaceRecords.records.set(workspace.workspaceId, {
    ...workspace,
    name: 'batch-storage',
    handle: disk.dir,
    updatedAt: 1,
  })
  const requests = installRecordingWebLocks()
  let observedResult: 'unavailable' | 'acquired' | undefined
  let probeStarted = false
  disk.hooks.afterRead = async (path) => {
    if (path.endsWith('manifest.json') && !probeStarted) {
      probeStarted = true
      observedResult = await navigator.locks.request(
        `type-pal-workspace:${workspace.workspaceId}`,
        { ifAvailable: true },
        async (lock) => (lock === null ? ('unavailable' as const) : ('acquired' as const)),
      )
    }
  }
  try {
    const opened = await finishOpen(disk.dir)
    expect(opened.workspace.workspaceId).toBe(workspace.workspaceId)
    expect(probeStarted).toBe(true)
    expect(observedResult).toBe('unavailable')
    // Codex接收补证：读取结束后必须释放，随后正控拿到真实形状的Lock，而不是undefined/null。
    const afterRead = await navigator.locks.request(
      `type-pal-workspace:${workspace.workspaceId}`,
      { ifAvailable: true },
      async (lock) => {
        expect(lock).toMatchObject({
          name: `type-pal-workspace:${workspace.workspaceId}`,
          mode: 'exclusive',
        })
        return 'acquired'
      },
    )
    expect(afterRead).toBe('acquired')
  } finally {
    disk.hooks.afterRead = undefined
  }
  expect(observedResult).toBe('unavailable')
  const discovery = requests.indexOf('request:type-pal-workspace:discovery')
  const workspaceLock = requests.indexOf(`request:type-pal-workspace:${workspace.workspaceId}`)
  expect(discovery).toBeGreaterThanOrEqual(0)
  expect(workspaceLock).toBeGreaterThan(discovery)
})
