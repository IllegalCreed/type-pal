import { afterEach, expect, test, vi } from 'vitest'
import { listRecentWorkspaces, loadWorkspaceRecord } from './handle-store.js'

afterEach(() => vi.unstubAllGlobals())

function installRecentRead(transactionError?: DOMException) {
  const request: {
    result: []
    error: DOMException
    onsuccess?: () => void
    onerror?: () => void
  } = { result: [], error: new DOMException('recent request failed', 'UnknownError') }
  const transaction: {
    error: DOMException
    objectStore: () => { getAll: () => typeof request; get: () => typeof request }
    oncomplete?: () => void
    onabort?: () => void
  } = {
    error: new DOMException('recent read aborted', 'AbortError'),
    objectStore: () => ({ getAll: () => request, get: () => request }),
  }
  const close = vi.fn()
  const database = {
    close,
    transaction() {
      if (transactionError) throw transactionError
      return transaction
    },
  }
  vi.stubGlobal('indexedDB', {
    open() {
      const opening: { result: typeof database; onsuccess?: () => void } = { result: database }
      queueMicrotask(() => opening.onsuccess?.())
      return opening
    },
  })
  return { request, transaction, close }
}

test.each([
  'complete',
  'abort',
] as const)('a recent-workspace read releases its connection after %s', async (terminal) => {
  const { request, transaction, close } = installRecentRead()
  const result = listRecentWorkspaces().then(
    (workspaces) => ({ workspaces }),
    (error: unknown) => ({ error }),
  )
  await vi.waitFor(() => expect(request.onsuccess).toBeTypeOf('function'))
  request.onsuccess?.()
  await Promise.resolve()
  expect(close).not.toHaveBeenCalled()

  if (terminal === 'complete') {
    transaction.oncomplete?.()
    await expect(result).resolves.toEqual({ workspaces: [] })
  } else {
    transaction.onabort?.()
    await expect(result).resolves.toEqual({ error: transaction.error })
  }
  expect(close).toHaveBeenCalledExactlyOnceWith()
})

test('a connection is released when opening its transaction throws', async () => {
  const error = new DOMException('cannot open recent transaction', 'InvalidStateError')
  const { close } = installRecentRead(error)
  await expect(listRecentWorkspaces()).rejects.toBe(error)
  expect(close).toHaveBeenCalledExactlyOnceWith()
})

test('an IndexedDB open failure reaches the recent-workspace caller', async () => {
  const error = new DOMException('recent database could not open', 'UnknownError')
  vi.stubGlobal('indexedDB', {
    open() {
      const opening: { error: DOMException; onerror?: () => void } = { error }
      queueMicrotask(() => opening.onerror?.())
      return opening
    },
  })
  await expect(listRecentWorkspaces()).rejects.toBe(error)
})

test('an individual read failure keeps its original error and releases its connection', async () => {
  const { request, close } = installRecentRead()
  const result = expect(loadWorkspaceRecord('workspace')).rejects.toBe(request.error)
  await vi.waitFor(() => expect(request.onerror).toBeTypeOf('function'))
  request.onerror?.()
  await result
  expect(close).toHaveBeenCalledExactlyOnceWith()
})
