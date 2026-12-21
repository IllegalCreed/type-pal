/** Deterministic transaction ordering for project, retirement and baseline changes. */

import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import { plannedChanges, projectMapValue } from './__tests__/planned-changes-fixture.js'
import type { MigrationSnapshot } from './migration-baseline.js'
import type { MigrationJson } from './migration-files.js'
import type { MigrationPlan } from './migration-plan.js'

describe('transaction change order', () => {
  const roots: string[] = []

  const snap = (paths: string[]): MigrationSnapshot => ({
    files: new Map(paths.map((path) => [path, { kind: 'stub', path }])),
    managedFiles: new Set(paths),
  })

  const emptyPlan = (): Pick<MigrationPlan, 'writes' | 'deletes'> => ({
    writes: new Map(),
    deletes: [],
  })

  afterEach(() => {
    for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
  })

  test('多 write/delete：地图先于索引、其余 localeCompare、delete 排序、源 plan/baseline 不变', () => {
    const root = mkdtempSync(join(tmpdir(), 'tb10-wp-'))
    roots.push(root)
    const plan = {
      ...emptyPlan(),
      writes: new Map<string, MigrationJson>([
        [
          'content/maps/index.json',
          {
            version: 1,
            maps: [{ id: 'map-001', name: '盛渔村', path: 'content/maps/map-001.json' }],
          },
        ],
        ['content/maps/map-001.json', projectMapValue(0)],
        ['content/tilesets.json', []],
        ['content/actors.json', []],
        ['content/shops.json', []],
      ]),
      deletes: ['content/maps/map-003.json', 'content/maps/map-002.json'],
    }
    const planSnapshot = structuredClone({
      writes: [...plan.writes],
      deletes: [...plan.deletes],
    })
    const nextBaseline = snap(['b.json', 'a.json'])
    // 深快照：structuredClone 直接持有实际 Map/Set/嵌套 JSON（浅 entries 会与输入共享 value）
    const baselineSnapshot = structuredClone(nextBaseline)
    const changes = plannedChanges({ repo: root, plan, nextBaseline })
    const targets = changes.map((change) => change.target)
    // 地图索引在正文后公布
    expect(targets.slice(0, 7)).toEqual([
      'projects/pal/content/actors.json',
      'projects/pal/content/maps/map-001.json',
      'projects/pal/content/shops.json',
      'projects/pal/content/tilesets.json',
      'projects/pal/content/maps/index.json',
      'projects/pal/content/maps/map-002.json',
      'projects/pal/content/maps/map-003.json',
    ])
    // baseline 段紧随：a/b 按序、_state 最后
    expect(targets.slice(7)).toEqual([
      'packages/migrate/baselines/pal/a.json',
      'packages/migrate/baselines/pal/b.json',
      'packages/migrate/baselines/pal/_state.json',
    ])
    // 源不变
    expect({ writes: [...plan.writes], deletes: [...plan.deletes] }).toEqual(planSnapshot)
    expect(nextBaseline).toEqual(baselineSnapshot) // 同一实际 baseline 对象深比较（嵌套 JSON 污染即红）
  })

  test('retirement 按路径排序并携带 expectedPreviousHash', () => {
    const root = mkdtempSync(join(tmpdir(), 'tb10-wp-'))
    roots.push(root)
    const changes = plannedChanges({
      repo: root,
      plan: emptyPlan(),
      nextBaseline: snap([]),
      retiredAssets: [
        { id: 'asset-b', path: 'assets/migrated/b.rle', expectedSha256: 'b'.repeat(64) },
        { id: 'asset-a', path: 'assets/migrated/a.rle', expectedSha256: 'a'.repeat(64) },
      ],
    })
    expect(changes.filter((change) => change.scope === 'project' && !change.content)).toEqual([
      {
        target: 'projects/pal/assets/migrated/a.rle',
        scope: 'project',
        expectedPreviousHash: 'a'.repeat(64),
      },
      {
        target: 'projects/pal/assets/migrated/b.rle',
        scope: 'project',
        expectedPreviousHash: 'b'.repeat(64),
      },
    ])
  })
})
