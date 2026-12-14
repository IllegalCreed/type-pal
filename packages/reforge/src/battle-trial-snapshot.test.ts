import { expect, test } from 'vitest'
import { deferred, nextTestTask } from './__tests__/deferred.js'
import { abortableTrial, createTrialFileSnapshot } from './battle-trial-assets.js'
import type { FileSource } from './file-source.js'

const utf8 = (text: string): ArrayBuffer => new TextEncoder().encode(text).buffer

function memorySource(files: Record<string, string>): FileSource {
  const read = (path: string) => {
    const value = Object.hasOwn(files, path) ? files[path] : undefined
    if (value === undefined) throw new DOMException(`missing ${path}`, 'NotFoundError')
    return value
  }
  return {
    readBytes: async (path) => utf8(read(path)),
    readText: async (path) => read(path),
    readJson: async <T>(path: string): Promise<T> => JSON.parse(read(path)) as T,
    urlFor: async () => 'blob:x',
  }
}
test.each([
  'pre-aborted',
  'in-flight',
] as const)('abortableTrial %s rejects before its original source is released', async (mode) => {
  const controller = new AbortController()
  const source = deferred<string>()
  if (mode === 'pre-aborted') controller.abort()
  const outcome = abortableTrial(source.promise, controller.signal).then(
    (value) => ({ value }),
    (error: unknown) => ({ error }),
  )
  try {
    if (mode === 'in-flight') controller.abort()
    const observed = await Promise.race([outcome, nextTestTask().then(() => 'still pending')])
    expect(observed).toMatchObject({ error: { name: 'AbortError' } })
  } finally {
    controller.abort()
    source.resolve('late')
    await outcome
  }
  expect(await outcome).toMatchObject({ error: { name: 'AbortError' } })
})
test('abortableTrial preserves success and the exact source rejection', async () => {
  const value = { answer: 42 },
    failure = new Error('source failed')
  await expect(abortableTrial(Promise.resolve(value), new AbortController().signal)).resolves.toBe(
    value,
  )
  await expect(abortableTrial(Promise.reject(failure), new AbortController().signal)).rejects.toBe(
    failure,
  )
})
test('readText/readJson use frozen bytes after source mutation and seal rejects uncached paths', async () => {
  const files = { 'a.txt': 'hello', 'b.json': '{"n":7}' }
  const snapshot = createTrialFileSnapshot(memorySource(files), new AbortController().signal)
  try {
    expect(await snapshot.source.readText('a.txt')).toBe('hello')
    expect(await snapshot.source.readJson('b.json')).toEqual({ n: 7 })
    files['a.txt'] = 'changed'
    files['b.json'] = '{"n":99}'
    snapshot.seal()
    const cachedBytes = await snapshot.source.readBytes('a.txt').then(
      (bytes) => ({ value: new TextDecoder().decode(bytes) }),
      (error) => ({ error: error.message }),
    )
    expect(cachedBytes).toEqual({ value: 'hello' })
    expect(await snapshot.source.readText('a.txt')).toBe('hello')
    expect(await snapshot.source.readJson('b.json')).toEqual({ n: 7 })
    await expect(snapshot.source.readText('new.txt')).rejects.toThrow('未冻结资源 new.txt')
    await expect(snapshot.source.readJson('new.json')).rejects.toThrow('未冻结资源 new.json')
  } finally {
    snapshot.dispose()
  }
  await expect(snapshot.source.readText('a.txt')).rejects.toMatchObject({ name: 'AbortError' })
})
test('readText aborts while the same byte read is pending and late bytes never restore access', async () => {
  const controller = new AbortController(),
    gate = deferred<ArrayBuffer>(),
    entered = deferred<void>()
  const events: string[] = []
  const sourceRead = gate.promise.then((bytes) => {
    events.push('read-completed')
    return bytes
  })
  const source: FileSource = {
    ...memorySource({}),
    readBytes: () => {
      events.push('read-entered')
      entered.resolve()
      return sourceRead
    },
  }
  const snapshot = createTrialFileSnapshot(source, controller.signal)
  const outcome = snapshot.source.readText('slow.txt').then(
    (value) => ({ value }),
    (error: unknown) => ({ error }),
  )
  try {
    expect(await Promise.race([entered.promise.then(() => 'entered'), nextTestTask()])).toBe(
      'entered',
    )
    controller.abort()
    const observed = await Promise.race([outcome, nextTestTask().then(() => 'still pending')])
    expect(events).toEqual(['read-entered'])
    expect(observed).toMatchObject({ error: { name: 'AbortError' } })
  } finally {
    controller.abort()
    snapshot.dispose()
    gate.resolve(utf8('late'))
    await sourceRead
    await outcome
  }
  expect(events).toEqual(['read-entered', 'read-completed'])
  expect(await outcome).toMatchObject({ error: { name: 'AbortError' } })
  await expect(snapshot.source.readText('slow.txt')).rejects.toMatchObject({ name: 'AbortError' })
})
