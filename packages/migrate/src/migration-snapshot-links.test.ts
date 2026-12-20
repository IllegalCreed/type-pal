import { createHash } from 'node:crypto'
import { mkdirSync, renameSync, symlinkSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { expect, test } from 'vitest'
import { put, tree } from './__tests__/migration-guard-fixture.js'
import { projectFixture } from './__tests__/migration-project-fixture.js'
import {
  assertPalBaselineSnapshotCurrent,
  loadPalBaseline,
  PAL_BASELINE_REL,
} from './migration-baseline.js'
import {
  assertProjectSnapshotCurrent,
  discoverProjectManagedFiles,
  loadProjectMigrationSnapshot,
} from './migration-project-io.js'

const itemPath = 'content/items.json'
const bytes = '[]\n'
function fixture() {
  const f = projectFixture()
  const baseline = join(f.repo, PAL_BASELINE_REL)
  const metadata = {
    version: 1,
    managedFiles: [itemPath],
    files: { [itemPath]: createHash('sha256').update(bytes).digest('hex') },
  }
  put(join(baseline, '_state.json'), `${JSON.stringify(metadata, null, 2)}\n`)
  put(join(baseline, itemPath), bytes)
  f.write(itemPath, bytes)
  function redirect(path: string) {
    const other = join(f.outside, 'same')
    renameSync(path, other)
    symlinkSync(other, path)
  }
  return { ...f, baseline, redirect }
}

test.each([
  '_state.json',
  'content',
])('baseline load rejects a linked %s despite matching bytes', (component) => {
  const f = fixture()
  f.redirect(join(f.baseline, component))
  const before = tree(f.root)
  expect(() => loadPalBaseline(f.repo)).toThrow('不得经过符号链接')
  expect(tree(f.root)).toEqual(before)
})

test.each([
  '_state.json',
  itemPath,
])('baseline recheck detects redirection of %s after planning', (path) => {
  const f = fixture()
  const snapshot = loadPalBaseline(f.repo)!
  assertPalBaselineSnapshotCurrent(f.repo, snapshot)
  f.redirect(join(f.baseline, path))
  expect(() => assertPalBaselineSnapshotCurrent(f.repo, snapshot)).toThrow('不得经过符号链接')
})

test('discovery refuses to take ownership through an external index', () => {
  const f = fixture()
  const outside = join(f.outside, 'index.json')
  put(
    outside,
    JSON.stringify({ version: 1, maps: [{ id: 'm', name: 'One', path: 'content/maps/m.json' }] }),
  )
  const index = join(f.project, 'content/maps/index.json')
  mkdirSync(dirname(index))
  symlinkSync(outside, index)
  expect(() => discoverProjectManagedFiles(f.repo, new Set())).toThrow('不得经过符号链接')
})

test('a dangling link is not a missing managed project file', () => {
  const f = fixture()
  const absent = 'content/actors.json'
  symlinkSync(join(f.outside, 'absent.json'), join(f.project, absent))
  expect(() => loadProjectMigrationSnapshot(f.repo, new Set([absent]))).toThrow('不得经过符号链接')
})

test('project recheck refuses redirected data even with the original digest', () => {
  const f = fixture()
  const snapshot = loadProjectMigrationSnapshot(f.repo, new Set([itemPath]))
  assertProjectSnapshotCurrent(f.repo, snapshot)
  f.redirect(join(f.project, 'content'))
  const before = tree(f.root)
  expect(() => assertProjectSnapshotCurrent(f.repo, snapshot)).toThrow('不得经过符号链接')
  expect(tree(f.root)).toEqual(before)
})
