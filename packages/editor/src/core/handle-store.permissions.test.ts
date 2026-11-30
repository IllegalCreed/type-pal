import { expect, test, vi } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { ensurePermission } from './handle-store.js'

function directoryPermission(current: PermissionState, granted: PermissionState) {
  const { dir } = memoryAuthorDirectory()
  return Object.assign(dir, {
    queryPermission: vi.fn(async () => current),
    requestPermission: vi.fn(async () => granted),
  })
}

test('even with a user gesture an already granted directory only queries permission', async () => {
  const directory = directoryPermission('granted', 'denied')
  expect(await ensurePermission(directory, { withRequest: true })).toBe('granted')
  expect(directory.queryPermission).toHaveBeenCalledExactlyOnceWith({ mode: 'readwrite' })
  expect(directory.requestPermission).not.toHaveBeenCalled()
})

test('without a user gesture a directory that needs approval only reports prompt', async () => {
  const directory = directoryPermission('prompt', 'granted')
  expect(await ensurePermission(directory, { withRequest: false })).toBe('prompt')
  expect(directory.requestPermission).not.toHaveBeenCalled()
})

test('reconnecting by user gesture requests read-write permission and returns the new grant', async () => {
  const directory = directoryPermission('prompt', 'granted')
  expect(await ensurePermission(directory, { withRequest: true })).toBe('granted')
  expect(directory.requestPermission).toHaveBeenCalledExactlyOnceWith({ mode: 'readwrite' })
})

test('a denied permission query is returned without reopening the permission prompt', async () => {
  const directory = directoryPermission('denied', 'granted')
  expect(await ensurePermission(directory, { withRequest: false })).toBe('denied')
  expect(directory.requestPermission).not.toHaveBeenCalled()
})

test('a permission query failure reaches the caller without requesting permission', async () => {
  const directory = directoryPermission('prompt', 'granted')
  const failure = new DOMException('permission query failed', 'NotReadableError')
  directory.queryPermission.mockRejectedValueOnce(failure)
  await expect(ensurePermission(directory, { withRequest: false })).rejects.toBe(failure)
  expect(directory.requestPermission).not.toHaveBeenCalled()
})
