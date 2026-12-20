import { renameSync, unlinkSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, test } from 'vitest'
import {
  assertSources,
  json,
  portraitsPath,
  put,
  staticFixture,
} from './__tests__/pal-asset-fixtures.js'

describe('PAL portrait sparse extraction', () => {
  test('an unlisted hole does not renumber portrait IDs or provenance', () => {
    const f = staticFixture()
    json(f.repo, portraitsPath, {
      count: 90,
      portraits: f.portraits.map((row) => ({ ...row, chunkIndex: row.chunkIndex + 1 })),
    })
    unlinkSync(resolve(f.repo, 'data/extracted/images/portraits/01.png'))
    put(f.repo, 'data/extracted/images/portraits/89.png', f.image)
    const result = f.run()
    assertSources(result.binaries)
    const portraits = result.binaries.filter((s) => s.record.kind === 'portrait')
    expect(portraits.map((s) => s.id)).toEqual(
      Array.from({ length: 88 }, (_, i) => `portrait.pal.${String(i + 2).padStart(3, '0')}`),
    )
    expect(portraits[0]!.record).toMatchObject({
      path: 'assets/migrated/portraits/002.png',
      origin: { kind: 'legacy-migrated', ref: 'images/portraits/02.png' },
    })
    expect(portraits.at(-1)?.record.origin).toEqual({
      kind: 'legacy-migrated',
      ref: 'images/portraits/89.png',
    })
    expect(result.report.portraitBytes).toBe(portraits.reduce((sum, s) => sum + s.record.bytes, 0))
  })
  test.each([undefined, 0, -1, 88.5, '88'])('rejects nonpositive/noninteger count %j', (count) => {
    const f = staticFixture()
    json(f.repo, portraitsPath, { count })
    expect(f.run).toThrow('PAL portraits manifest 期望正整数 count')
  })
  test('does not silently accept 87 successfully decoded portraits', () => {
    const f = staticFixture()
    unlinkSync(resolve(f.repo, 'data/extracted/images/portraits/88.png'))
    expect(f.run).toThrow('PAL 立绘缺少 88.png')
  })
  test('cannot substitute the first out-of-range file for the last registered portrait', () => {
    const f = staticFixture()
    const dir = resolve(f.repo, 'data/extracted/images/portraits')
    renameSync(resolve(dir, '88.png'), resolve(dir, '89.png'))
    expect(f.run).toThrow('PAL 立绘缺少 88.png')
  })
  test('rejects a file at an unlisted position even when all 88 listed files are present', () => {
    const f = staticFixture()
    put(f.repo, 'data/extracted/images/portraits/00.png', f.image)
    expect(f.run).toThrow('PAL 立绘未登记 00.png')
  })
  test.each([
    0, 1.5, 89,
  ])('rejects chunk %s outside the positive indices below count', (chunkIndex) => {
    const f = staticFixture()
    f.portraits[1]!.chunkIndex = chunkIndex
    json(f.repo, portraitsPath, { count: 89, portraits: f.portraits })
    expect(f.run).toThrow('portraits[1].chunkIndex')
  })
  test('rejects duplicate entries even when the number of PNGs is correct', () => {
    const f = staticFixture()
    f.portraits[1]!.chunkIndex = 1
    json(f.repo, portraitsPath, { count: 89, portraits: f.portraits })
    expect(f.run).toThrow('PAL 立绘编号重复 1')
  })
  test('requires the full manifest even if the file count happens to match', () => {
    const f = staticFixture()
    json(f.repo, portraitsPath, { count: 89, portraits: f.portraits.slice(1) })
    expect(f.run).toThrow('PAL 立绘期望 88 张，收到 87')
  })
})
