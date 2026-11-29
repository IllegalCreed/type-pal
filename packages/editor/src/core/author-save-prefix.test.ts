import { expect, test } from 'vitest'
import { type AuthorSavePlan, parseAuthorSavePlan } from './author-save-plan.js'
import {
  advanceSavePrefix,
  assertSaveTargetBeforeIO,
  reconcileSaveCursor,
  type SaveDiskState,
} from './author-save-prefix.js'

const old = `bin:1:${'a'.repeat(64)}` as const
const next = `bin:2:${'b'.repeat(64)}` as const
const empty = 'bin:0:e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' as const
const authoredPlan: AuthorSavePlan = {
  kind: 'type-pal-author-save-plan',
  version: 1,
  contentVersion: 23,
  operationId: 'cf448da8-601d-4c9c-bbdc-235b7d61d483',
  identity: {
    workspaceId: 'cf448da8-601d-4c9c-bbdc-235b7d61d483',
    projectId: 'demo',
    mode: 'local-project',
    source: 'blank-project',
  },
  before: { 'kept.json': old, 'new.json': null, 'remove.json': old, 'catalog.json': old },
  directories: { empty: false },
  steps: [
    { kind: 'write', path: 'new.json', signature: next },
    { kind: 'write', path: 'catalog.json', signature: next },
    { kind: 'remove', path: 'remove.json' },
    { kind: 'mkdir', path: 'empty' },
    { kind: 'write', path: 'catalog.json', signature: old },
    { kind: 'write', path: 'catalog.json', signature: old },
  ],
}
const plan = parseAuthorSavePlan(authoredPlan, authoredPlan.identity)
const observedPrefixes = [
  [null, old, old, false],
  [next, old, old, false],
  [next, next, old, false],
  [next, next, null, false],
  [next, next, null, true],
  [next, old, null, true],
  [next, old, null, true],
] as const

// Each row is the observed on-disk state after a particular close, independent of savePrefix.
function observedAt(completed: number) {
  const snapshot = observedPrefixes[completed]
  if (!snapshot) throw new Error('No disk fixture for this cursor')
  const [created, catalog, removed, directory] = snapshot
  return {
    files: new Map<string, AuthorSavePlan['before'][string]>([
      ['kept.json', old],
      ['new.json', created],
      ['remove.json', removed],
      ['catalog.json', catalog],
    ]),
    directories: new Map([['empty', directory]]),
  } satisfies SaveDiskState
}

test.each([0, 1, 2, 3, 4, 5, 6])('accepts exact idle prefix %i', (completed) => {
  const cursor = { completed, issued: false }
  expect(reconcileSaveCursor(plan, cursor, observedAt(completed))).toEqual(cursor)
})
test.each([
  0, 1, 2, 3, 4,
])('reconciles before/after issued step %i, without replaying an observed close', (completed) => {
  const cursor = { completed, issued: true }
  expect(reconcileSaveCursor(plan, cursor, observedAt(completed))).toEqual(cursor)
  expect(reconcileSaveCursor(plan, cursor, observedAt(completed + 1))).toEqual({
    completed: completed + 1,
    issued: false,
  })
})
test('entry recovery settles an issued same-bytes overwrite without requiring another write', () => {
  const cursor = { completed: 5, issued: true }
  expect(reconcileSaveCursor(plan, cursor, observedAt(5))).toEqual({
    completed: 6,
    issued: false,
  })
  expect(() => assertSaveTargetBeforeIO(plan, cursor, observedAt(5), old)).toThrow('catalog.json')
})
test('updates the incremental guard only after each confirmed author step', () => {
  const prefix = observedAt(0)
  for (const [completed, step] of plan.steps.entries()) {
    expect(prefix).toEqual(observedAt(completed))
    const before = observedAt(completed)
    const after = observedAt(completed + 1)
    const actualBefore =
      step.kind === 'mkdir' ? before.directories.get(step.path) : before.files.get(step.path)
    const actualAfter =
      step.kind === 'mkdir' ? after.directories.get(step.path) : after.files.get(step.path)
    const idle = { completed, issued: false }
    expect(() => assertSaveTargetBeforeIO(plan, idle, prefix, actualBefore)).not.toThrow()
    if (actualAfter !== actualBefore) {
      const issued = { completed, issued: true }
      expect(() => assertSaveTargetBeforeIO(plan, issued, prefix, actualBefore)).not.toThrow()
      expect(() => assertSaveTargetBeforeIO(plan, issued, prefix, actualAfter)).toThrow(step.path)
    }
    expect(() => assertSaveTargetBeforeIO(plan, idle, prefix, undefined)).toThrow(step.path)
    advanceSavePrefix(prefix, step)
  }
  expect(prefix).toEqual(observedAt(6))
})
test('accepts an empty create placeholder ONLY at the issued new write', () => {
  const disk = observedAt(0)
  disk.files.set('new.json', empty)
  expect(reconcileSaveCursor(plan, { completed: 0, issued: true }, disk)).toEqual({
    completed: 0,
    issued: true,
  })
  expect(() => reconcileSaveCursor(plan, { completed: 0, issued: false }, disk)).toThrow('new.json')
  const existing = observedAt(1)
  existing.files.set('catalog.json', empty)
  expect(() => reconcileSaveCursor(plan, { completed: 1, issued: true }, existing)).toThrow(
    'catalog.json',
  )
})
test.each([
  'kept.json',
  'new.json',
  'catalog.json',
  'remove.json',
])('rejects foreign changes to %s', (path) => {
  const disk = observedAt(1)
  disk.files.set(path, `bin:3:${'c'.repeat(64)}`)
  expect(() => reconcileSaveCursor(plan, { completed: 1, issued: true }, disk)).toThrow(path)
})
test('rejects a future target, missing observation and unexpected directory, not just current file mismatch', () => {
  const future = observedAt(0)
  future.files.set('catalog.json', next)
  expect(() => reconcileSaveCursor(plan, { completed: 0, issued: true }, future)).toThrow(
    'catalog.json',
  )
  const missing = observedAt(0)
  missing.files.delete('new.json')
  expect(() => reconcileSaveCursor(plan, { completed: 0, issued: false }, missing)).toThrow(
    'new.json',
  )
  const directory = observedAt(0)
  directory.directories.set('empty', true)
  expect(() => reconcileSaveCursor(plan, { completed: 0, issued: false }, directory)).toThrow(
    'empty',
  )
  const unobserved = observedAt(3)
  unobserved.directories.delete('empty')
  expect(() => reconcileSaveCursor(plan, { completed: 3, issued: true }, unobserved)).toThrow(
    'empty',
  )
})
test('rejects missing/wrong directory observations and malformed cursors', () => {
  const missing = observedAt(0)
  missing.directories.delete('empty')
  expect(() => reconcileSaveCursor(plan, { completed: 0, issued: false }, missing)).toThrow('empty')
  expect(() => reconcileSaveCursor(plan, { completed: 6, issued: true }, observedAt(6))).toThrow(
    '已完成',
  )
  expect(() =>
    reconcileSaveCursor(plan, { completed: 0, issued: 1 as unknown as boolean }, observedAt(0)),
  ).toThrow('issued')
  expect(() => reconcileSaveCursor(plan, { completed: -1, issued: false }, observedAt(0))).toThrow(
    '游标',
  )
})
