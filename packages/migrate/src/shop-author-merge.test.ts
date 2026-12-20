import { validateShops } from '@type-pal/content'
import { expect, test } from 'vitest'
import { createMigrationPlan, snapshotOf } from './migration-plan.js'

const path = 'content/shops.json'
type Stock = { id: number; items: string[] }
const first = { id: 1, items: ['a', 'b'] }
const second = { id: 2, items: ['c'] }
const reordered = { id: 1, items: ['b', 'a', 'b'] }
function snapshot(shops: Stock[]) {
  validateShops(shops)
  return { files: new Map([[path, shops]]), managedFiles: new Set([path]) }
}
const base = snapshot([first, second])

test.each([
  { change: 'an additional empty shop', shops: [first, second, { id: 3, items: [] }] },
  {
    change: 'an author-defined shop zero',
    shops: [first, second, { id: 0, items: ['b', 'a', 'b'] }],
  },
  { change: 'one revised stock list and a deleted shop', shops: [reordered] },
  { change: 'an empty directory', shops: [] },
])('preserves $change on first import and replay', ({ shops }) => {
  const expected = structuredClone(shops)
  const plan = createMigrationPlan(base, snapshot(shops), base)
  expect(plan.target.get(path)).toEqual(expected)
  expect(plan.summary).toMatchObject({ kept: 1, writes: 0, deletes: 0, conflicts: 0 })
  const replay = createMigrationPlan(
    snapshotOf(base),
    snapshotOf({ files: plan.target, managedFiles: new Set(plan.target.keys()) }),
    base,
  )
  expect(replay.target.get(path)).toEqual(expected)
  expect(replay.summary).toMatchObject({ kept: 1, writes: 0, deletes: 0, conflicts: 0 })
})

test('merges independent shops and proposes only the changed directory', () => {
  const plan = createMigrationPlan(
    base,
    snapshot([reordered, second]),
    snapshot([first, { id: 2, items: ['d'] }]),
  )
  expect(plan.conflicts).toEqual([])
  const expected = [
    { id: 1, items: ['b', 'a', 'b'] },
    { id: 2, items: ['d'] },
  ]
  expect(plan.target.get(path)).toEqual(expected)
  expect([...plan.writes]).toEqual([[path, expected]])
  expect(plan.deletes).toEqual([])
})

test.each([
  {
    type: 'value',
    pointer: '/@number:1/items',
    ours: [reordered, second],
    theirs: [{ id: 1, items: ['z'] }, second],
  },
  {
    type: 'delete-modify',
    pointer: '/@number:2',
    ours: [first],
    theirs: [first, { id: 2, items: ['d'] }],
  },
  {
    type: 'add-add',
    pointer: '/@number:3',
    ours: [first, second, { id: 3, items: ['x'] }],
    theirs: [first, second, { id: 3, items: ['y'] }],
  },
])('rejects $type at $pointer without scheduling any writes', ({ type, pointer, ours, theirs }) => {
  const plan = createMigrationPlan(base, snapshot(ours), snapshot(theirs))
  expect(plan.conflicts).toMatchObject([{ file: path, type, path: pointer }])
  expect(plan.writes.size).toBe(0)
  expect(plan.deletes).toEqual([])
})

test('reports an invalid shop identity at the array root when two rows have the same id', () => {
  // A malformed JSON snapshot reaches the merge phase before validation of the merged directory.
  const duplicate = { files: new Map([[path, [first, first]]]), managedFiles: new Set([path]) }
  const plan = createMigrationPlan(base, duplicate, base)
  expect(plan.conflicts).toMatchObject([{ file: path, type: 'invalid-identity', path: '/' }])
  expect(plan.writes.size).toBe(0)
  expect(plan.deletes).toEqual([])
})
