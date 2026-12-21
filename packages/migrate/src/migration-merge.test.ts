import { validateAssetCatalog } from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import type { MigrationJson } from './migration-files.js'
import {
  type FileMergeResult,
  jsonAbsent,
  jsonPresent,
  mergeManagedFile,
} from './migration-merge.js'
import { createMigrationPlan } from './migration-plan.js'

// These are low-level JSON merge fixtures, not complete current-project documents. Identity,
// ordering and ownership policies are selected by the real managed path; catalog output is
// additionally schema-checked by mergeManagedFile itself.

const mapIndex = (name: string) => ({
  version: 1,
  maps: [{ id: 'map-001', name, path: 'content/maps/map-001.json' }],
})

// Keep this DTO structurally JSON-compatible; no cast to a runtime/content object is needed.
const musicAsset = (path: string, hash: string) => ({
  kind: 'music',
  path,
  mediaType: 'audio/midi',
  bytes: 1,
  sha256: hash.repeat(64),
  label: path,
  origin: { kind: 'legacy-migrated' },
})

describe('mergeManagedFile', () => {
  test('对象独立字段修改合并到同一结果', () => {
    expect(
      mergeManagedFile(
        'content/locale.json',
        jsonPresent({ a: 1, b: 2 }),
        jsonPresent({ a: 3, b: 2 }),
        jsonPresent({ a: 1, b: 4 }),
      ),
    ).toEqual({ value: { present: true, value: { a: 3, b: 4 } }, conflicts: [] })
  })

  test('同一路径双改保留作者值和精确三侧冲突快照', () => {
    expect(
      mergeManagedFile(
        'content/locale.json',
        jsonPresent({ a: 1 }),
        jsonPresent({ a: 2 }),
        jsonPresent({ a: 3 }),
      ),
    ).toEqual({
      value: { present: true, value: { a: 2 } },
      conflicts: [
        {
          file: 'content/locale.json',
          path: '/a',
          type: 'value',
          base: { present: true, value: 1 },
          ours: { present: true, value: 2 },
          theirs: { present: true, value: 3 },
        },
      ],
    })
  })

  test('同路径双方新增不同对象保持整项 add-add，不能杂交字段', () => {
    expect(
      mergeManagedFile(
        'content/locale.json',
        jsonPresent({}),
        jsonPresent({ newValue: { ours: true } }),
        jsonPresent({ newValue: { theirs: true } }),
      ),
    ).toEqual({
      value: { present: true, value: { newValue: { ours: true } } },
      conflicts: [
        {
          file: 'content/locale.json',
          path: '/newValue',
          type: 'add-add',
          base: { present: false },
          ours: { present: true, value: { ours: true } },
          theirs: { present: true, value: { theirs: true } },
        },
      ],
    })
  })

  test('只在迁移侧新增的文件进入结果', () => {
    expect(
      mergeManagedFile('content/new.json', jsonAbsent(), jsonAbsent(), jsonPresent({ a: 1 })),
    ).toEqual({ value: { present: true, value: { a: 1 } }, conflicts: [] })
  })

  test('作者未改时接受迁移侧删除文件', () => {
    expect(
      mergeManagedFile(
        'content/old.json',
        jsonPresent({ a: 1 }),
        jsonPresent({ a: 1 }),
        jsonAbsent(),
      ),
    ).toEqual({ value: { present: false }, conflicts: [] })
  })

  test('迁移删除作者已改文件时保留作者并记录根冲突', () => {
    expect(
      mergeManagedFile(
        'content/old.json',
        jsonPresent({ a: 1 }),
        jsonPresent({ a: 2 }),
        jsonAbsent(),
      ),
    ).toEqual({
      value: { present: true, value: { a: 2 } },
      conflicts: [
        {
          file: 'content/old.json',
          path: '/',
          type: 'delete-modify',
          base: { present: true, value: { a: 1 } },
          ours: { present: true, value: { a: 2 } },
          theirs: { present: false },
        },
      ],
    })
  })

  test('稳定 id 数组按字段合并并固定 ours-only 顺序', () => {
    expect(
      mergeManagedFile(
        'content/actors.json',
        jsonPresent([
          { id: 'a', x: 1 },
          { id: 'b', x: 1 },
        ]),
        jsonPresent([
          { id: 'a', x: 2 },
          { id: 'local', x: 1 },
          { id: 'b', x: 1 },
        ]),
        jsonPresent([
          { id: 'b', x: 3 },
          { id: 'a', x: 1 },
        ]),
      ),
    ).toEqual({
      value: {
        present: true,
        value: [
          { id: 'b', x: 3 },
          { id: 'a', x: 2 },
          { id: 'local', x: 1 },
        ],
      },
      conflicts: [],
    })
  })

  test('稳定 id 数组双方新增同 id 不同值时整项冲突', () => {
    expect(
      mergeManagedFile(
        'content/actors.json',
        jsonPresent([]),
        jsonPresent([{ id: 'new', ours: true }]),
        jsonPresent([{ id: 'new', theirs: true }]),
      ),
    ).toEqual({
      value: { present: true, value: [{ id: 'new', ours: true }] },
      conflicts: [
        {
          file: 'content/actors.json',
          path: '/@string:new',
          type: 'add-add',
          base: { present: false },
          ours: { present: true, value: { id: 'new', ours: true } },
          theirs: { present: true, value: { id: 'new', theirs: true } },
        },
      ],
    })
  })

  test('map index 的 /maps 按不同稳定 id 合并双方新增', () => {
    const ours = { id: 'ours', name: '作者图', path: 'content/maps/ours.json' }
    const theirs = { id: 'theirs', name: '迁移图', path: 'content/maps/theirs.json' }
    expect(
      mergeManagedFile(
        'content/maps/index.json',
        jsonPresent({ version: 1, maps: [] }),
        jsonPresent({ version: 1, maps: [ours] }),
        jsonPresent({ version: 1, maps: [theirs] }),
      ),
    ).toEqual({
      value: { present: true, value: { version: 1, maps: [theirs, ours] } },
      conflicts: [],
    })
  })

  test('map index 双方新增同 id 时保留作者整项并记录冲突', () => {
    const ours = { id: 'same', name: '作者图', path: 'content/maps/ours.json' }
    const theirs = { id: 'same', name: '迁移图', path: 'content/maps/theirs.json' }
    expect(
      mergeManagedFile(
        'content/maps/index.json',
        jsonPresent({ version: 1, maps: [] }),
        jsonPresent({ version: 1, maps: [ours] }),
        jsonPresent({ version: 1, maps: [theirs] }),
      ),
    ).toEqual({
      value: { present: true, value: { version: 1, maps: [ours] } },
      conflicts: [
        {
          file: 'content/maps/index.json',
          path: '/maps/@string:same',
          type: 'add-add',
          base: { present: false },
          ours: { present: true, value: ours },
          theirs: { present: true, value: theirs },
        },
      ],
    })
  })

  test.each([
    ['上游单改', 'PAL 地图 1', 'PAL 地图 1', '盛渔村', '盛渔村'],
    ['作者单改', '盛渔村', '作者命名', '盛渔村', '作者命名'],
  ])('map index 名称%s', (_title, base, ours, theirs, expected) => {
    expect(
      mergeManagedFile(
        'content/maps/index.json',
        jsonPresent(mapIndex(base)),
        jsonPresent(mapIndex(ours)),
        jsonPresent(mapIndex(theirs)),
      ),
    ).toEqual({ value: { present: true, value: mapIndex(expected) }, conflicts: [] })
  })

  test('map index 名称双改冲突定位到该 id 的 name 字段', () => {
    expect(
      mergeManagedFile(
        'content/maps/index.json',
        jsonPresent(mapIndex('PAL 地图 1')),
        jsonPresent(mapIndex('作者命名')),
        jsonPresent(mapIndex('盛渔村')),
      ),
    ).toEqual({
      value: { present: true, value: mapIndex('作者命名') },
      conflicts: [
        {
          file: 'content/maps/index.json',
          path: '/maps/@string:map-001/name',
          type: 'value',
          base: { present: true, value: 'PAL 地图 1' },
          ours: { present: true, value: '作者命名' },
          theirs: { present: true, value: '盛渔村' },
        },
      ],
    })
  })

  test('未登记有序数组整体冲突，不按数组下标合并', () => {
    expect(
      mergeManagedFile(
        'content/actors.json',
        jsonPresent([{ id: 'a', desc: ['x'] }]),
        jsonPresent([{ id: 'a', desc: ['ours'] }]),
        jsonPresent([{ id: 'a', desc: ['theirs'] }]),
      ),
    ).toEqual({
      value: { present: true, value: [{ id: 'a', desc: ['ours'] }] },
      conflicts: [
        {
          file: 'content/actors.json',
          path: '/@string:a/desc',
          type: 'value',
          base: { present: true, value: ['x'] },
          ours: { present: true, value: ['ours'] },
          theirs: { present: true, value: ['theirs'] },
        },
      ],
    })
  })

  test('catalog 按 AssetId 合并，首次 authored 接管后整条归作者', () => {
    const a = musicAsset('assets/migrated/music/a.mid', 'a')
    const b = musicAsset('assets/migrated/music/b.mid', 'b')
    const authored = {
      kind: 'music',
      path: 'assets/authored/replacement.mid',
      mediaType: 'audio/midi',
      bytes: 2,
      sha256: 'c'.repeat(64),
      label: '作者替换曲',
      origin: { kind: 'authored' },
    }
    const nextB = { ...musicAsset('assets/migrated/music/b.mid', 'e'), label: '迁移更新' }
    const c = musicAsset('assets/migrated/music/c.mid', 'f')
    expect(
      mergeManagedFile(
        'assets/index.json',
        jsonPresent({ version: 1, assets: { a, b } }),
        jsonPresent({ version: 1, assets: { a: authored, b } }),
        jsonPresent({
          version: 1,
          assets: { a: musicAsset('assets/migrated/music/a-v2.mid', 'd'), b: nextB, c },
        }),
      ),
    ).toEqual({
      value: { present: true, value: { version: 1, assets: { a: authored, b: nextB, c } } },
      conflicts: [],
    })
  })
})

describe('获批三方合并边界', () => {
  test('JSON 字段：双方新增 constructor 保留作者值与真实缺席基线', () => {
    let result: FileMergeResult | undefined
    expect(() => {
      result = mergeManagedFile(
        'content/locale.json',
        jsonPresent({}),
        jsonPresent({ constructor: 'author' }),
        jsonPresent({ constructor: 'upstream' }),
      )
    }).not.toThrow()
    expect(result).toEqual({
      value: { present: true, value: { constructor: 'author' } },
      conflicts: [
        {
          file: 'content/locale.json',
          path: '/constructor',
          type: 'add-add',
          base: { present: false },
          ours: { present: true, value: 'author' },
          theirs: { present: true, value: 'upstream' },
        },
      ],
    })
  })

  test('JSON 字段：作者单侧新增 constructor 不被另一侧继承属性遮住', () => {
    expect(
      mergeManagedFile(
        'content/locale.json',
        jsonPresent({}),
        jsonPresent({ constructor: 'author' }),
        jsonPresent({ other: 1 }),
      ),
    ).toEqual({
      value: { present: true, value: { other: 1, constructor: 'author' } },
      conflicts: [],
    })
  })

  test('JSON 字段：__proto__ 是可枚举自有数据，结果仍有普通对象原型', () => {
    // Computed syntax creates an own JSON field rather than invoking object-literal prototype syntax.
    const base = { ['__proto__']: { safe: 0 }, other: 0 }
    const ours = { ['__proto__']: { safe: 0 }, other: 1 }
    const theirs = { ['__proto__']: { safe: 1 }, other: 0 }
    const result = mergeManagedFile(
      'content/locale.json',
      jsonPresent(base),
      jsonPresent(ours),
      jsonPresent(theirs),
    )
    expect(result).toEqual({
      value: { present: true, value: { ['__proto__']: { safe: 1 }, other: 1 } },
      conflicts: [],
    })
    expect(Object.getOwnPropertyDescriptor(result.value.value, '__proto__')).toEqual({
      value: { safe: 1 },
      enumerable: true,
      configurable: true,
      writable: true,
    })
    expect(Object.getPrototypeOf(result.value.value)).toBe(Object.prototype)
  })

  test('JSON 字段：constructor 删除对修改的冲突保留作者缺席而非继承函数', () => {
    let result: FileMergeResult | undefined
    expect(() => {
      result = mergeManagedFile(
        'content/locale.json',
        jsonPresent({ constructor: 'base', other: 0 }),
        jsonPresent({ other: 1 }),
        jsonPresent({ constructor: 'upstream', other: 0 }),
      )
    }).not.toThrow()
    expect(result).toEqual({
      value: { present: true, value: { other: 1 } },
      conflicts: [
        {
          file: 'content/locale.json',
          path: '/constructor',
          type: 'delete-modify',
          base: { present: true, value: 'base' },
          ours: { present: false },
          theirs: { present: true, value: 'upstream' },
        },
      ],
    })
  })

  test('JSON 字段：真实计划的 target 与 writes 保留作者 __proto__ 字段', () => {
    const file = 'content/locale.json'
    const snapshot = (value: MigrationJson) => ({
      files: new Map([[file, value]]),
      managedFiles: new Set([file]),
    })
    const plan = createMigrationPlan(
      snapshot({}),
      snapshot({ ['__proto__']: { safe: true } }),
      snapshot({ other: 1 }),
    )
    const expected = { other: 1, ['__proto__']: { safe: true } }
    expect(plan).toEqual({
      target: new Map([[file, expected]]),
      writes: new Map([[file, expected]]),
      deletes: [],
      conflicts: [],
      summary: {
        managed: 1,
        generated: 0,
        kept: 0,
        merged: 1,
        writes: 1,
        deletes: 0,
        conflicts: 0,
      },
    })
  })

  test('已接管 catalog：基线已有作者项时继续保留，普通迁移项仍可更新', () => {
    const authored = {
      ...musicAsset('assets/authored/music.mid', 'a'),
      origin: { kind: 'authored' },
    }
    const generated = musicAsset('assets/migrated/generated.mid', 'b')
    const base = { version: 1, assets: { music: authored, generated } }
    const ours = structuredClone(base)
    const updated = musicAsset('assets/migrated/generated-v2.mid', 'c')
    const theirs = {
      version: 1,
      assets: { music: musicAsset('assets/migrated/music.mid', 'd'), generated: updated },
    }
    // Both sides are valid catalogs; the failure must come from ownership selection, not validation.
    validateAssetCatalog(base)
    validateAssetCatalog(ours)
    validateAssetCatalog(theirs)
    expect(
      mergeManagedFile(
        'assets/index.json',
        jsonPresent(base),
        jsonPresent(ours),
        jsonPresent(theirs),
      ),
    ).toEqual({
      value: {
        present: true,
        value: { version: 1, assets: { music: authored, generated: updated } },
      },
      conflicts: [],
    })
  })
})
