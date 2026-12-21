import { validateMapIndex } from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import type { MigrationSnapshot } from './migration-baseline.js'
import type { MigrationJson } from './migration-files.js'
import { createMigrationPlan, snapshotOf } from './migration-plan.js'

const snapshot = (files: Record<string, MigrationJson>): MigrationSnapshot => ({
  files: new Map(Object.entries(files)),
  managedFiles: new Set(Object.keys(files)),
})
describe('authors and sources in the migration plan', () => {
  test('base 等于 theirs 时保留 ours，推进 baseline 后重放仍严格零计划', () => {
    const path = 'content/locale.json'
    const base = snapshot({ [path]: { 'dlg.opening': '原文' } })
    const ours = snapshot({ [path]: { 'dlg.opening': '作者改文' } })
    const theirs = snapshot({ [path]: { 'dlg.opening': '原文' } })

    const first = createMigrationPlan(base, ours, theirs)
    expect(first.target.get(path)).toEqual({ 'dlg.opening': '作者改文' })
    expect(first.conflicts).toEqual([])
    expect(first.writes.size).toBe(0)
    expect(first.deletes).toEqual([])
    expect(first.summary).toMatchObject({ kept: 1, writes: 0, deletes: 0, conflicts: 0 })

    const replay = createMigrationPlan(
      snapshotOf(theirs),
      snapshotOf(snapshot({ [path]: first.target.get(path)! })),
      theirs,
    )
    expect(replay.target.get(path)).toEqual({ 'dlg.opening': '作者改文' })
    expect(replay.conflicts).toEqual([])
    expect(replay.writes.size).toBe(0)
    expect(replay.deletes).toEqual([])
    expect(replay.summary).toMatchObject({ kept: 1, writes: 0, deletes: 0, conflicts: 0 })
  })

  test('四类静态图 AssetId 被 authored 整条接管，迁移更新不抢回且二次严格零计划', () => {
    const families = [
      ['portrait.pal.001', 'portrait'],
      ['face.pal.li-xiaoyao', 'face'],
      ['item-icon.pal.001', 'item-icon'],
      ['battle-background.pal.006', 'battle-background'],
    ] as const
    const migratedCatalog = (revision: 'a' | 'b'): MigrationJson => ({
      version: 1,
      assets: Object.fromEntries(
        families.map(([id, kind], index) => [
          id,
          {
            kind,
            path: `assets/migrated/${kind}/${revision}-${index}.png`,
            mediaType: 'image/png',
            bytes: revision === 'a' ? index + 1 : index + 11,
            sha256: (revision === 'a' ? 'a' : 'b').repeat(64),
            origin: { kind: 'legacy-migrated' },
          },
        ]),
      ),
    })
    const authoredCatalog: MigrationJson = {
      version: 1,
      assets: Object.fromEntries(
        families.map(([id, kind], index) => [
          id,
          {
            kind,
            path: `assets/authored/static-${index}.png`,
            mediaType: 'image/png',
            bytes: 101 + index,
            sha256: String(index + 1).repeat(64),
            label: `作者替换 ${kind}`,
            origin: { kind: 'authored' },
          },
        ]),
      ),
    }
    const path = 'assets/index.json'
    const base = snapshot({ [path]: migratedCatalog('a') })
    const ours = snapshot({ [path]: authoredCatalog })
    const nextGenerated = snapshot({ [path]: migratedCatalog('b') })

    const first = createMigrationPlan(base, ours, nextGenerated)
    expect(first.conflicts).toEqual([])
    expect(first.target.get(path)).toEqual(authoredCatalog)
    expect(first.writes.size).toBe(0)

    const nextBaseline = snapshot({ [path]: migratedCatalog('b') })
    const second = createMigrationPlan(nextBaseline, ours, nextGenerated)
    expect(second.conflicts).toEqual([])
    expect(second.target.get(path)).toEqual(authoredCatalog)
    expect(second.writes.size).toBe(0)
    expect(second.deletes).toEqual([])
  })

  test('地图名称双方同改时冲突并保持零写盘计划', () => {
    const path = 'content/maps/index.json'
    const index = (name: string): MigrationJson => {
      const value = {
        version: 1,
        maps: [{ id: 'map-001', name, path: 'content/maps/map-001.json' }],
      }
      validateMapIndex(value)
      return value
    }
    const plan = createMigrationPlan(
      snapshot({ [path]: index('PAL 地图 1') }),
      snapshot({ [path]: index('作者命名') }),
      snapshot({ [path]: index('盛渔村') }),
    )
    expect(plan.conflicts).toMatchObject([
      { file: path, path: expect.stringContaining('/maps/@string:map-001/name') },
    ])
    expect(plan.writes.size).toBe(0)
    expect(plan.deletes).toEqual([])
  })
})
