/** Authorship and validation for asset catalog records. */
import { validateAssetCatalog } from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import { jsonPresent, mergeManagedFile } from './migration-merge.js'

describe('mergeManagedFile · 内容记录所有权', () => {
  test('双方首次增加同 AssetId 时，authored 整条优先于 generated', () => {
    const ours = {
      version: 1,
      assets: {
        'a.x': {
          kind: 'portrait',
          path: 'assets/authored/a.png',
          mediaType: 'image/png',
          bytes: 1,
          sha256: 'a'.repeat(64),
          origin: { kind: 'authored' },
        },
      },
    }
    const theirs = {
      version: 1,
      assets: {
        'a.x': {
          kind: 'sprite',
          path: 'assets/generated/a.png',
          mediaType: 'image/png',
          bytes: 2,
          sha256: 'b'.repeat(64),
          origin: { kind: 'generated' },
        },
      },
    }
    validateAssetCatalog(ours)
    validateAssetCatalog(theirs)
    expect(
      mergeManagedFile(
        'assets/index.json',
        jsonPresent({ version: 1, assets: {} }),
        jsonPresent(ours),
        jsonPresent(theirs),
      ),
    ).toEqual({ value: { present: true, value: ours }, conflicts: [] })
  })

  test('catalog 删除版本字段后必须由真实目标校验器拒绝', () => {
    const empty = { version: 1, assets: {} }
    const ours = {
      version: 1,
      assets: {
        'a.x': {
          kind: 'portrait',
          path: 'assets/authored/a.png',
          mediaType: 'image/png',
          bytes: 1,
          sha256: 'a'.repeat(64),
          origin: { kind: 'authored' },
        },
      },
    }
    validateAssetCatalog(ours)
    expect(() =>
      mergeManagedFile(
        'assets/index.json',
        jsonPresent(empty),
        jsonPresent(ours),
        jsonPresent({ assets: {} }),
      ),
    ).toThrow(new Error('MG2 assets/index.json target.version: 期望 1'))
  })
})

test('removing an upstream asset cannot delete a previously authored takeover', () => {
  const asset = {
    kind: 'music',
    path: 'assets/authored/a.mid',
    mediaType: 'audio/midi',
    bytes: 1,
    sha256: 'a'.repeat(64),
    origin: { kind: 'authored' },
  }
  const previous = { version: 1, assets: { music: asset } }
  expect(
    mergeManagedFile(
      'assets/index.json',
      jsonPresent(previous),
      jsonPresent(previous),
      jsonPresent({ version: 1, assets: {} }),
    ),
  ).toEqual({ value: jsonPresent(previous), conflicts: [] })
})
