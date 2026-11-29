import { expect, vi } from 'vitest'
import type { WorkspaceHandleRecord } from '../handle-store.js'

/** Copy persisted metadata while retaining the browser handle's directory identity. */
export function copyWorkspaceRecord(value: WorkspaceHandleRecord): WorkspaceHandleRecord {
  const { handle, ...metadata } = value
  return { ...structuredClone(metadata), handle }
}

/** Database port for current local/recovery workflows. Request success precedes publication. */
export function memoryWorkspaceRecords() {
  const records = new Map<string, WorkspaceHandleRecord>()
  const commits: string[] = []

  const install = () => {
    records.clear()
    commits.length = 0
    vi.stubGlobal('indexedDB', {
      open(name: string, version: number) {
        expect([name, version]).toEqual(['type-pal-editor', 2])
        let closed = false
        const opening = {
          onsuccess: null as (() => void) | null,
          result: {
            close() {
              closed = true
            },
            transaction(store: string, mode: IDBTransactionMode) {
              if (closed) throw new DOMException('Connection closed', 'InvalidStateError')
              expect(store).toBe('project-handles')
              let ended = false
              const transaction = {
                oncomplete: null as (() => void) | null,
                onabort: null as (() => void) | null,
                abort() {
                  if (ended) return
                  ended = true
                  queueMicrotask(() => transaction.onabort?.())
                },
                objectStore() {
                  function request<T>(read: () => T, commit = () => {}) {
                    const result = {
                      result: undefined as T | undefined,
                      onsuccess: null as (() => void) | null,
                    }
                    queueMicrotask(() => {
                      if (ended) return
                      result.result = read()
                      result.onsuccess?.()
                      queueMicrotask(() => {
                        if (ended) return
                        ended = true
                        commit()
                        transaction.oncomplete?.()
                      })
                    })
                    return result
                  }
                  return {
                    get: (id: string) =>
                      request(() => {
                        const value = records.get(id)
                        return value && copyWorkspaceRecord(value)
                      }),
                    getAll: () => request(() => [...records.values()].map(copyWorkspaceRecord)),
                    put(value: WorkspaceHandleRecord) {
                      expect(mode).toBe('readwrite')
                      const saved = copyWorkspaceRecord(value)
                      return request(
                        () => saved.workspaceId,
                        () => {
                          records.set(saved.workspaceId, saved)
                          commits.push(saved.workspaceId)
                        },
                      )
                    },
                  }
                },
              }
              return transaction
            },
          },
        }
        queueMicrotask(() => opening.onsuccess?.())
        return opening
      },
    })
  }

  return { records, commits, install }
}
