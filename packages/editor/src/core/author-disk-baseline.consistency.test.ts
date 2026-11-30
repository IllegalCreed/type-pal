import { fsaSource } from '@type-pal/reforge'
import { expect, test } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { observeAuthorSource, verifyOpenedAuthorBaseline } from './author-disk-baseline.js'
import { openLocalProject } from './open-local.js'
import { buildBlankProject } from './seed.js'

test('a repeated read accepts identical bytes and rejects a later changed read', async () => {
  const path = 'content/locale.json'
  const disk = memoryAuthorDirectory(await buildBlankProject('repeated-author-read'))
  const source = observeAuthorSource(fsaSource(disk.dir)).source
  const first = await source.readBytes(path)
  await expect(source.readBytes(path)).resolves.toEqual(first)

  disk.set(path, { 'name.hero': '剑客' })
  await expect(source.readBytes(path)).rejects.toThrow(/content\/locale\.json/)
})

test('opening baseline distinguishes a missing saved file from a refused read', async () => {
  const disk = memoryAuthorDirectory(await buildBlankProject('initial-author-baseline'))
  const opened = await openLocalProject(disk.dir)
  const path = 'content/locale.json'
  const before = disk.files.get(path)
  if (!before) throw new Error(`Fixture file is missing: ${path}`)
  disk.files.delete(path)
  await expect(verifyOpenedAuthorBaseline(opened.authorBaseline, disk.dir)).rejects.toThrow(
    /content\/locale\.json/,
  )

  disk.set(path, before)
  await verifyOpenedAuthorBaseline(opened.authorBaseline, disk.dir)
  const readFailure = new Error('injected author read failure')
  disk.hooks.afterRead = (name) => {
    if (name === 'content/actors.json') throw readFailure
  }
  await expect(verifyOpenedAuthorBaseline(opened.authorBaseline, disk.dir)).rejects.toBe(
    readFailure,
  )
  expect(disk.changes).toEqual({ creates: [], closes: [], removes: [] })
})

test('an opening baseline remains bound to the original directory even if another has the same bytes', async () => {
  const files = await buildBlankProject('baseline-directory')
  const original = memoryAuthorDirectory(files)
  const copy = memoryAuthorDirectory(files)
  const { authorBaseline } = await openLocalProject(original.dir)

  await expect(verifyOpenedAuthorBaseline(authorBaseline, original.dir)).resolves.toBeUndefined()
  await expect(verifyOpenedAuthorBaseline(authorBaseline, copy.dir)).rejects.toThrow('目录不一致')
  expect(copy.changes).toEqual({ creates: [], closes: [], removes: [] })
})
