import { afterEach, expect, test, vi } from 'vitest'
import { deferred } from './__tests__/author-save-fixture.js'
import {
  acquireAuthorSaveConnection,
  withAuthorSaveStoreSession,
} from './author-save-connection.js'
import { loadAuthorSaveReceipt } from './author-save-store.js'

afterEach(() => vi.unstubAllGlobals())

/** Native connection boundary only; no journal/policy/receipt decisions are mocked. */
function connection() {
  const close = vi.fn()
  const db = { close, onclose: null, onversionchange: null } as unknown as IDBDatabase
  const open = vi.fn(async () => db)
  return { db, close, open }
}

test('scoped leases share the in-flight open, drain before close, and never cache beyond scope', async () => {
  vi.stubGlobal('indexedDB', {})
  const c = connection(),
    ready = deferred()
  const open = vi.fn(async () => {
    await ready.promise
    return c.db
  })
  const leases = await withAuthorSaveStoreSession(async () => {
    const first = acquireAuthorSaveConnection(open),
      second = acquireAuthorSaveConnection(open)
    expect(open).toHaveBeenCalledTimes(1)
    ready.resolve()
    return Promise.all([first, second])
  })
  expect(c.close).not.toHaveBeenCalled()
  leases[0]!.release()
  expect(c.close).not.toHaveBeenCalled()
  leases[1]!.release()
  expect(c.close).toHaveBeenCalledTimes(1)
  const next = await acquireAuthorSaveConnection(open)
  expect(open).toHaveBeenCalledTimes(2)
  next.release()
  expect(c.close).toHaveBeenCalledTimes(2)
})

test('versionchange evicts the connection; a failed reopen is surfaced without an implicit retry', async () => {
  vi.stubGlobal('indexedDB', {})
  const c = connection()
  await withAuthorSaveStoreSession(async () => {
    const lease = await acquireAuthorSaveConnection(c.open)
    c.db.onversionchange?.call(c.db, new Event('versionchange') as IDBVersionChangeEvent)
    expect(c.close).toHaveBeenCalledTimes(1)
    lease.release()
    const failure = new Error('blocked upgrade')
    const failed = vi.fn(async () => {
      throw failure
    })
    await expect(acquireAuthorSaveConnection(failed)).rejects.toBe(failure)
    expect(failed).toHaveBeenCalledTimes(1)
    const retry = await acquireAuthorSaveConnection(c.open)
    expect(c.open).toHaveBeenCalledTimes(2)
    retry.release()
  })
  expect(c.close).toHaveBeenCalledTimes(2)
})

test('pooled receipt reads still wait for transaction complete and reject abort after request success', async () => {
  const transactions: Array<{ tx: IDBTransaction; request: IDBRequest }> = []
  const close = vi.fn()
  const db = {
    close,
    transaction: (_store: string, _mode: string, options: IDBTransactionOptions) => {
      expect(options.durability).toBe('strict')
      const request = { result: undefined } as IDBRequest
      const tx = {
        error: new Error('durable abort'),
        objectStore: () => ({ get: () => request }),
      } as unknown as IDBTransaction
      transactions.push({ tx, request })
      return tx
    },
  } as unknown as IDBDatabase
  const open = vi.fn(() => {
    const request = { result: db } as IDBOpenDBRequest
    queueMicrotask(() => request.onsuccess?.call(request, new Event('success')))
    return request
  })
  vi.stubGlobal('indexedDB', { open })
  await withAuthorSaveStoreSession(async () => {
    let settled = false
    const first = loadAuthorSaveReceipt('missing').finally(() => {
      settled = true
    })
    await vi.waitFor(() => expect(transactions).toHaveLength(1))
    const failed = transactions[0]!
    failed.request.onsuccess?.call(failed.request, new Event('success'))
    await Promise.resolve()
    expect(settled).toBe(false)
    const rejected = expect(first).rejects.toThrow('durable abort')
    failed.tx.onabort?.call(failed.tx, new Event('abort'))
    await rejected
    expect(close).not.toHaveBeenCalled()
    const second = loadAuthorSaveReceipt('missing')
    await vi.waitFor(() => expect(transactions).toHaveLength(2))
    const success = transactions[1]!
    success.request.onsuccess?.call(success.request, new Event('success'))
    success.tx.oncomplete?.call(success.tx, new Event('complete'))
    await expect(second).resolves.toBeNull()
    expect(open).toHaveBeenCalledTimes(1)
  })
  expect(close).toHaveBeenCalledTimes(1)
})
