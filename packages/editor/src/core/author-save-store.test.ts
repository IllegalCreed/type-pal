import { afterEach, expect, test, vi } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import {
  type AuthorSaveReceipt,
  deleteStagingAuthorSaveReceipt,
  findAuthorSaveReceipt,
  loadAuthorSaveReceipt,
  parseAuthorSaveReceipt,
  storeAuthorSaveReceipt,
} from './author-save-store.js'

afterEach(() => vi.unstubAllGlobals())
function receipt(): AuthorSaveReceipt {
  const handle = memoryAuthorDirectory().dir
  const workspaceId = 'cf448da8-601d-4c9c-bbdc-235b7d61d483'
  return {
    version: 1,
    contentVersion: 23,
    workspaceId,
    identity: { workspaceId, projectId: 'p', mode: 'local-project', source: 'blank-project' },
    operationId: 'b174d84c-6e57-4479-a5b6-84b1c25e6c71',
    ownerNonce: '7bbeab6e-02ef-4d34-b825-8a4a3e2c0d80',
    handle,
    phase: 'staging',
    planHash: null,
    previousState: 'null',
    completed: 0,
    issued: false,
    metadata: { '.type-pal/workspace.json': null, '.type-pal/pal-development.json': null },
    staged: {},
    registrationName: null,
  }
}

/** Thousands of immutable blob signatures accompany every cursor update in a full clone. */
function largeReceipt(): AuthorSaveReceipt {
  const staged: AuthorSaveReceipt['staged'] = Object.create(null)
  for (let i = 0; i < 2048; i++) {
    const hash = i.toString(16).padStart(64, '0')
    staged[`blobs/${hash}`] = `bin:${i}:${hash}`
  }
  const hash = 'f'.repeat(64)
  staged['plan.json'] = `bin:999:${hash}`
  return { ...receipt(), phase: 'ready', planHash: hash, staged }
}

test.each([
  'staging',
  'ready',
  'applying',
  'data-complete',
  'committed',
] as const)('large %s receipt validates every entry and returns detached null-prototype tables', (phase) => {
  const input = { ...largeReceipt(), phase }
  if (phase === 'staging') input.planHash = null
  const result = parseAuthorSaveReceipt(input)
  expect(result).toEqual(input)
  expect(Object.keys(result.staged)).toHaveLength(2049)
  expect(Object.getPrototypeOf(result.staged)).toBeNull()
  expect(Object.getPrototypeOf(result.metadata)).toBeNull()
  expect(result.staged).not.toBe(input.staged)
  expect(result.metadata).not.toBe(input.metadata)
  const last = `blobs/${(2047).toString(16).padStart(64, '0')}`
  input.staged[last] = null
  input.metadata['.type-pal/workspace.json'] = `bin:1:${'a'.repeat(64)}`
  expect(result.staged[last]).toBe(`bin:2047:${(2047).toString(16).padStart(64, '0')}`)
  expect(result.metadata['.type-pal/workspace.json']).toBeNull()
})

test.each([
  'hash-mismatch',
  'malformed-signature',
  'unsafe-size',
  'null',
  'path',
] as const)('large receipt cannot hide a %s in its final blob entry', (fault) => {
  const input = largeReceipt()
  const path = `blobs/${(2047).toString(16).padStart(64, '0')}`
  expect(parseAuthorSaveReceipt(input)).toEqual(input)
  if (fault === 'hash-mismatch') input.staged[path] = `bin:2047:${'a'.repeat(64)}`
  if (fault === 'malformed-signature')
    input.staged[path] = `bin:02047:${path.slice('blobs/'.length)}`
  if (fault === 'unsafe-size')
    input.staged[path] = `bin:9007199254740992:${path.slice('blobs/'.length)}`
  if (fault === 'null') input.staged[path] = null
  if (fault === 'path') input.staged['blobs/../outside'] = input.staged[path]!
  expect(() => parseAuthorSaveReceipt(input)).toThrow(
    fault === 'hash-mismatch'
      ? 'payload 路径与签名不符'
      : fault === 'null'
        ? '尚未完整封存'
        : fault === 'path'
          ? '含越界路径'
          : '文件签名无效',
  )
})

test('a large receipt is revalidated on every call; a prior valid result cannot hide later tampering', () => {
  const input = largeReceipt()
  const parsed = parseAuthorSaveReceipt(input)
  parsed.staged['plan.json'] = `bin:999:${'e'.repeat(64)}`
  expect(() => parseAuthorSaveReceipt(parsed)).toThrow('缺少匹配的封存计划')
  expect(parseAuthorSaveReceipt(input)).toEqual(input)
})

/** Minimal IDB event-boundary model, not a structured-clone or native persistence substitute. */
function database() {
  const records = new Map<string, unknown>()
  const events: string[] = []
  const fault: {
    abort?: boolean
    requestError?: boolean
    syncError?: boolean
    openError?: boolean
    blocked?: boolean
    transactionError?: boolean
  } = {}
  let upgraded = false
  const close = vi.fn(() => events.push('close'))
  const db = {
    createObjectStore: vi.fn(),
    close,
    transaction: vi.fn(
      (_store: string, _mode: IDBTransactionMode, options: IDBTransactionOptions) => {
        expect(options.durability).toBe('strict')
        if (fault.transactionError) throw new Error('transaction creation failed')
        const tx = {
          oncomplete: null as (() => void) | null,
          onabort: null as (() => void) | null,
          onerror: null as (() => void) | null,
          error: null as Error | null,
          abort: () => {
            queueMicrotask(() => tx.onabort?.())
          },
          objectStore: (_name: string) => store,
        }
        const request = (read: () => unknown, commit?: () => void) => {
          if (fault.syncError) throw new Error('synchronous put failure')
          const req = { result: undefined as unknown, onsuccess: null as (() => void) | null }
          queueMicrotask(() => {
            if (fault.requestError) {
              tx.error = new Error('request failed')
              tx.onerror?.()
              tx.onabort?.()
              return
            }
            req.result = read()
            events.push('request-success')
            req.onsuccess?.()
            queueMicrotask(() => {
              if (fault.abort) {
                events.push('abort')
                tx.onabort?.()
              } else {
                commit?.()
                events.push('complete')
                tx.oncomplete?.()
              }
            })
          })
          return req
        }
        const store = {
          get: (key: string) => request(() => records.get(key)),
          getAll: () => request(() => [...records.values()]),
          delete: (key: string) =>
            request(
              () => undefined,
              () => {
                records.delete(key)
              },
            ),
          put: (value: AuthorSaveReceipt) =>
            request(
              () => value.workspaceId,
              () => records.set(value.workspaceId, value),
            ),
        }
        return tx
      },
    ),
  }
  vi.stubGlobal('indexedDB', {
    open: vi.fn((name: string, version: number) => {
      expect(name).toBe('type-pal-editor-save-recovery')
      expect(version).toBe(1)
      const req = {
        result: db,
        error: new Error('open failed'),
        onupgradeneeded: null as (() => void) | null,
        onsuccess: null as (() => void) | null,
        onerror: null as (() => void) | null,
        onblocked: null as (() => void) | null,
      }
      queueMicrotask(() => {
        if (fault.openError) {
          req.onerror?.()
          return
        }
        if (fault.blocked) {
          req.onblocked?.()
          queueMicrotask(() => req.onsuccess?.())
          return
        }
        if (!upgraded) {
          upgraded = true
          req.onupgradeneeded?.()
        }
        req.onsuccess?.()
      })
      return req
    }),
  })
  return { records, events, fault, db }
}

test('isolates receipts from recent/player DBs and resolves only at transaction complete', async () => {
  const d = database(),
    r = receipt()
  await storeAuthorSaveReceipt(r)
  expect(d.events).toEqual(['request-success', 'complete', 'close'])
  expect(await loadAuthorSaveReceipt(r.workspaceId)).toEqual(r)
  expect(await loadAuthorSaveReceipt('missing')).toBeNull()
  expect(await findAuthorSaveReceipt(r.handle)).toEqual(r)
  expect(await findAuthorSaveReceipt(receipt().handle)).toBeNull()
  expect(d.db.createObjectStore).toHaveBeenCalledTimes(1)
  expect(d.db.createObjectStore).toHaveBeenCalledWith('operations', { keyPath: 'workspaceId' })
})
test('request success followed by abort does not publish a receipt', async () => {
  const d = database()
  d.fault.abort = true
  await expect(storeAuthorSaveReceipt(receipt())).rejects.toThrow('已中止')
  expect(d.events).toEqual(['request-success', 'abort', 'close'])
  expect(d.records.size).toBe(0)
})
test.each([
  ['requestError', 'request failed', 1],
  ['syncError', 'synchronous put failure', 1],
  ['openError', 'open failed', 0],
  ['blocked', '数据库被其他页面阻塞', 1],
  ['transactionError', 'transaction creation failed', 1],
] as const)('rejects %s and releases any database it received', async (fault, error, closes) => {
  const d = database()
  d.fault[fault] = true
  await expect(storeAuthorSaveReceipt(receipt())).rejects.toThrow(error)
  expect(d.records.size).toBe(0)
  expect(d.db.close).toHaveBeenCalledTimes(closes)
})
test('rejects conflicting receipt identities for the same native directory', async () => {
  const d = database(),
    r = receipt()
  const workspaceId = 'b174d84c-6e57-4479-a5b6-84b1c25e6c71'
  d.records.set(r.workspaceId, r)
  d.records.set(workspaceId, { ...r, workspaceId, identity: { ...r.identity, workspaceId } })
  await expect(findAuthorSaveReceipt(r.handle)).rejects.toThrow('多个')
})
const invalidReceipt = '保存恢复凭据无效，已停止恢复并保留目录'
test.each<[key: string, value: unknown, reason: string]>([
  ['version', 0, invalidReceipt],
  ['contentVersion', 19, invalidReceipt],
  ['extra', true, '保存恢复凭据字段不符'],
  ['workspaceId', 'mismatch', invalidReceipt],
  ['handle', null, invalidReceipt],
  ['phase', 'future', invalidReceipt],
  ['planHash', 'bad', invalidReceipt],
  ['completed', -1, invalidReceipt],
  ['issued', 'yes', invalidReceipt],
  ['registrationName', 1, invalidReceipt],
  ['metadata', null, '恢复凭据文件表无效'],
  ['metadata', {}, '恢复凭据缺少身份文件证据'],
  ['metadata', { wrong: null }, '恢复凭据含越界路径'],
  ['staged', [], '恢复凭据文件表无效'],
  ['staged', { '../escape': null }, '恢复凭据含越界路径'],
])('rejects malformed receipt %s = %j', (key, value, reason) => {
  // Applying permits issued writes and a nonzero cursor, so staging rules cannot mask a bad field.
  const valid = {
    ...receipt(),
    phase: 'applying',
    planHash: 'a'.repeat(64),
    staged: { 'plan.json': `bin:5:${'a'.repeat(64)}` },
  }
  expect(parseAuthorSaveReceipt(valid)).toEqual(valid)
  expect(() => parseAuthorSaveReceipt({ ...valid, [key]: value })).toThrow(new Error(reason))
})

test('deletes only the same staging receipt and waits for its transaction', async () => {
  const d = database(),
    r = receipt()
  await storeAuthorSaveReceipt(r)
  await deleteStagingAuthorSaveReceipt(r)
  expect(d.records.size).toBe(0)
  await expect(deleteStagingAuthorSaveReceipt(r)).rejects.toThrow('已变化')
  await storeAuthorSaveReceipt(r)
  await expect(deleteStagingAuthorSaveReceipt({ ...r, operationId: r.ownerNonce })).rejects.toThrow(
    '已变化',
  )
  await expect(deleteStagingAuthorSaveReceipt({ ...r, ownerNonce: r.operationId })).rejects.toThrow(
    '已变化',
  )
  await expect(deleteStagingAuthorSaveReceipt({ ...r, handle: receipt().handle })).rejects.toThrow(
    '已变化',
  )
  await storeAuthorSaveReceipt({ ...r, phase: 'committed', planHash: 'a'.repeat(64) })
  await expect(deleteStagingAuthorSaveReceipt(r)).rejects.toThrow('已变化')
})
test('checks phase/cursor and payload metadata consistency', () => {
  const r = receipt()
  expect(() => parseAuthorSaveReceipt(null)).toThrow('保存恢复凭据损坏')
  expect(() => parseAuthorSaveReceipt([])).toThrow('保存恢复凭据损坏')
  expect(() => parseAuthorSaveReceipt({ ...r, phase: 'ready' })).toThrow(invalidReceipt)
  expect(() => parseAuthorSaveReceipt({ ...r, completed: 1 })).toThrow(invalidReceipt)
  expect(() =>
    parseAuthorSaveReceipt({ ...r, phase: 'committed', planHash: 'a'.repeat(64), issued: true }),
  ).toThrow(invalidReceipt)
  const ready = {
    ...r,
    phase: 'ready',
    planHash: 'a'.repeat(64),
    staged: {
      [`blobs/${'a'.repeat(64)}`]: `bin:1:${'a'.repeat(64)}`,
      'plan.json': `bin:5:${'a'.repeat(64)}`,
    },
  }
  expect(parseAuthorSaveReceipt(ready)).toEqual(ready)
  expect(() => parseAuthorSaveReceipt({ ...ready, staged: {} })).toThrow('封存计划')
  expect(() => parseAuthorSaveReceipt({ ...ready, staged: { 'plan.json': null } })).toThrow(
    '完整封存',
  )
  expect(() =>
    parseAuthorSaveReceipt({ ...ready, staged: { 'plan.json': `bin:5:${'b'.repeat(64)}` } }),
  ).toThrow('封存计划')
  expect(() =>
    parseAuthorSaveReceipt({
      ...r,
      staged: { [`blobs/${'b'.repeat(64)}`]: `bin:1:${'a'.repeat(64)}` },
    }),
  ).toThrow('payload')
})

test('previous generation must be committed and different; cleaned committed receipts need no payload list', () => {
  const r = receipt()
  const previous = {
    kind: 'type-pal-author-save',
    version: 1,
    operationId: r.ownerNonce,
    phase: 'committed',
    planHash: 'a'.repeat(64),
  }
  expect(
    parseAuthorSaveReceipt({ ...r, previousState: JSON.stringify(previous) }).previousState,
  ).toBe(JSON.stringify(previous))
  expect(() =>
    parseAuthorSaveReceipt({
      ...r,
      previousState: JSON.stringify({ ...previous, phase: 'pending' }),
    }),
  ).toThrow('前一提交')
  expect(() =>
    parseAuthorSaveReceipt({
      ...r,
      previousState: JSON.stringify({ ...previous, operationId: r.operationId }),
    }),
  ).toThrow('前一提交')
  expect(() => parseAuthorSaveReceipt({ ...r, previousState: 'bad JSON' })).toThrow(SyntaxError)
  expect(
    parseAuthorSaveReceipt({ ...r, phase: 'committed', planHash: 'a'.repeat(64) }).staged,
  ).toEqual({})
})

test.each([
  'sandbox',
  'pal-development',
] as const)('identity evidence cannot be omitted or mixed for %s', (mode) => {
  const r = receipt()
  const marker = mode === 'sandbox' ? '.type-pal/workspace.json' : '.type-pal/pal-development.json'
  const restricted = {
    ...r,
    identity: { ...r.identity, mode, source: mode === 'sandbox' ? 'ui-samples' : 'dev-http' },
  }
  expect(() => parseAuthorSaveReceipt(restricted)).toThrow('模式')
  expect(
    parseAuthorSaveReceipt({
      ...restricted,
      metadata: { ...r.metadata, [marker]: `bin:1:${'a'.repeat(64)}` },
    }).identity.mode,
  ).toBe(mode)
  expect(() =>
    parseAuthorSaveReceipt({
      ...r,
      metadata: { ...r.metadata, [marker]: `bin:1:${'a'.repeat(64)}` },
    }),
  ).toThrow('模式')
})
