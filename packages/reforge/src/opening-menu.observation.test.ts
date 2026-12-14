// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest'
import { key, until } from './__tests__/runtime-shell/driver.js'
import { createOpeningMenuFixture } from './__tests__/runtime-shell/opening-menu-fixture.js'
import { expectDefined } from './defined.js'

let fixture: Awaited<ReturnType<typeof createOpeningMenuFixture>> | undefined
afterEach(async () => {
  await fixture?.h.close()
  fixture = undefined
})

test('frame observations follow menu and load selection without allowing observers to write it', async () => {
  const items = [
    { id: 'first', label: 'A' },
    { id: 'second', label: 'B' },
  ]
  const before = structuredClone(items)
  const o = await createOpeningMenuFixture({ items })
  fixture = o
  expect(o.snapshots).toEqual([])
  await o.h.frame()
  expect(o.snapshots.at(-1)).toEqual({ phase: 'menu', cursor: 0, selectedId: 'first' })
  expect(Reflect.set(expectDefined(o.snapshots[0]), 'cursor', 1)).toBe(false)
  await key(o.h, 'ArrowDown')
  expect(o.snapshots.at(-1)).toEqual({ phase: 'menu', cursor: 1, selectedId: 'second' })
  await key(o.h, 'ArrowDown')
  expect(o.snapshots.at(-1)?.selectedId).toBe('__load__')
  await key(o.h, 'Enter')
  await until(o.h, () => o.snapshots.at(-1)?.phase === 'load')
  expect(o.snapshots.at(-1)).toEqual({ phase: 'load', cursor: 0, selectedId: null })
  await key(o.h, 'Escape')
  await key(o.h, 'ArrowUp')
  expect(o.snapshots.at(-1)).toEqual({ phase: 'menu', cursor: 1, selectedId: 'second' })
  await key(o.h, 'Enter')
  await expect(o.done).resolves.toEqual({ kind: 'new', entryId: 'second' })
  const count = o.snapshots.length
  await o.h.frame()
  expect(o.snapshots).toHaveLength(count)
  expect(items).toEqual(before)
})
