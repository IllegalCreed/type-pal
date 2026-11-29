import { expect, test, vi } from 'vitest'
import { deferred } from './__tests__/author-save-fixture.js'
import { readSaveFiles } from './save-read-pool.js'

test('fresh read pool is bounded and settles already-issued reads before rejecting under its lock', async () => {
  const held = deferred(),
    entered: number[] = [],
    finished: number[] = []
  const failure = new Error('foreign source')
  let settled = false
  const result = readSaveFiles(
    Array.from({ length: 20 }, (_, i) => i),
    async (i) => {
      entered.push(i)
      if (i === 0) throw failure
      await held.promise
      finished.push(i)
    },
  ).finally(() => {
    settled = true
  })
  await Promise.resolve()
  expect(entered).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
  expect(settled).toBe(false)
  const rejection = expect(result).rejects.toBe(failure)
  held.resolve()
  await rejection
  expect(finished.sort()).toEqual([1, 2, 3, 4, 5, 6, 7])
  expect(entered).toHaveLength(8)
})

test('read pool re-reads each requested file and surfaces even an undefined rejection', async () => {
  const read = vi.fn(async (_path: string) => {})
  const paths = Array.from({ length: 25 }, (_, i) => `file-${i}`)
  await readSaveFiles(paths, read)
  await readSaveFiles(paths, read)
  expect(read.mock.calls.map(([path]) => path)).toEqual([...paths, ...paths])
  await expect(
    readSaveFiles(paths, async () => {
      throw undefined
    }),
  ).rejects.toBeUndefined()
})
