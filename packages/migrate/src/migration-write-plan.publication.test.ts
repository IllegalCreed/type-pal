import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { PNG } from 'pngjs'
import { afterEach, describe, expect, test } from 'vitest'
import { tree } from './__tests__/migration-guard-fixture.js'
import { projectFixture } from './__tests__/migration-project-fixture.js'
import { syntheticCatalog } from './__tests__/pal-publication-sources.js'
import { plannedChanges } from './__tests__/planned-changes-fixture.js'
import { baselineWrites, type MigrationSnapshot, sha256 } from './migration-baseline.js'
import type { MigrationJson } from './migration-files.js'
import { commitMigrationTransaction } from './migration-transaction.js'
import { planPalAssetRetirements } from './pal-asset-output.js'

const roots: string[] = []
const tempRepo = (): string => {
  const root = mkdtempSync(resolve(tmpdir(), 'type-pal-write-plan-'))
  roots.push(root)
  return root
}
const snapshot = (files: Record<string, MigrationJson>): MigrationSnapshot => ({
  files: new Map(Object.entries(files)),
  managedFiles: new Set(Object.keys(files)),
})
const put = (repo: string, path: string, content: string | Uint8Array): void => {
  const full = resolve(repo, path)
  mkdirSync(dirname(full), { recursive: true })
  writeFileSync(full, content)
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

const catalog: MigrationJson = JSON.parse(JSON.stringify(syntheticCatalog()))
const publish = { writes: new Map([['assets/index.json', catalog]]), deletes: [] }
const preconditions = [{ target: 'projects/pal/assets/migrated/a.png', hash: sha256('image') }]

describe('PAL 发布事务规划', () => {
  test('refuses catalog replacement without binary preconditions', () => {
    expect(() =>
      plannedChanges({ repo: tempRepo(), plan: publish, nextBaseline: snapshot({}) }),
    ).toThrow('catalog 变更缺资源闭包前置条件')
  })
  test('identical baseline and an empty resource plan require no journal', () => {
    const repo = tempRepo()
    const nextBaseline = snapshot({ 'assets/index.json': catalog })
    for (const [path, content] of baselineWrites(nextBaseline)) put(repo, path, content)
    expect(
      plannedChanges({
        repo,
        plan: { writes: new Map(), deletes: [] },
        previousBaseline: nextBaseline,
        nextBaseline,
      }),
    ).toEqual([])
  })
  test('writes the catalog last, with the previous bytes and required asset hashes', () => {
    const repo = tempRepo()
    put(repo, 'projects/pal/assets/index.json', '{}')
    const changes = plannedChanges({
      repo,
      plan: { ...publish, writes: new Map([...publish.writes, ['content/shops.json', []]]) },
      nextBaseline: snapshot({ 'content/shops.json': [{ id: 1, items: [] }] }),
      catalogPreconditions: preconditions,
    })
    expect(changes.map((change) => change.target)).toEqual([
      'projects/pal/content/shops.json',
      'packages/migrate/baselines/pal/content/shops.json',
      'packages/migrate/baselines/pal/_state.json',
      'projects/pal/assets/index.json',
    ])
    expect(JSON.parse(changes[0]!.content!)).toEqual([])
    expect(JSON.parse(changes[1]!.content!)).toEqual([{ id: 1, items: [] }])
    expect(changes.at(-1)).toEqual({
      target: 'projects/pal/assets/index.json',
      scope: 'catalog',
      content: `${JSON.stringify(catalog, null, 2)}\n`,
      expectedPreviousHash: sha256('{}'),
      preconditions,
    })
  })
  test('退役迁移资源作为 project delete 进入同一事务且重放为空', () => {
    const repo = tempRepo()
    const bytes = PNG.sync.write(new PNG({ width: 1, height: 1 }))
    const path = 'assets/migrated/faces/retired.png'
    put(repo, `projects/pal/${path}`, bytes)
    const previousCatalog = {
      version: 1 as const,
      assets: {
        'face.pal.retired': {
          kind: 'face' as const,
          path,
          mediaType: 'image/png',
          bytes: bytes.byteLength,
          sha256: sha256(bytes),
          origin: { kind: 'legacy-migrated' as const },
        },
      },
    }
    const targetCatalog = { version: 1 as const, assets: {} }
    const retiredAssets = planPalAssetRetirements({ repo, previousCatalog, targetCatalog })
    const changes = plannedChanges({
      repo,
      plan: { writes: new Map(), deletes: [] },
      nextBaseline: snapshot({}),
      retiredAssets,
    })
    expect(changes).toContainEqual({
      target: `projects/pal/${path}`,
      scope: 'project',
      expectedPreviousHash: sha256(bytes),
    })
    commitMigrationTransaction(repo, changes)
    expect(existsSync(resolve(repo, 'projects/pal', path))).toBe(false)
    expect(planPalAssetRetirements({ repo, previousCatalog, targetCatalog })).toEqual([])
  })
})

test.each([
  'projects/pal/assets/index.json',
  'packages/migrate/baselines/pal/content/new.json',
  'packages/migrate/baselines/pal/content/old.json',
])('refuses linked %s when comparing files for publication', (path) => {
  const { root, repo, outside } = projectFixture()
  const expected = path.endsWith('assets/index.json') ? catalog : []
  put(outside, 'other.json', `${JSON.stringify(expected, null, 2)}\n`)
  mkdirSync(dirname(resolve(repo, path)), { recursive: true })
  symlinkSync(resolve(outside, 'other.json'), resolve(repo, path))
  const before = tree(root)
  expect(() =>
    plannedChanges({
      repo,
      plan: publish,
      previousBaseline: snapshot({ 'content/old.json': [] }),
      nextBaseline: snapshot({ 'content/new.json': [] }),
      catalogPreconditions: preconditions,
    }),
  ).toThrow(`不得经过符号链接: ${path}`)
  expect(tree(root)).toEqual(before)
})
