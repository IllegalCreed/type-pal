import {
  type AssetCatalogV1,
  type AssetKind,
  validateAssetCatalog,
  validateCurrentManifestStartup,
} from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import { buildPalCurrentManifest } from './pal-manifest.js'

// Stable author-project IDs are independent of the migration naming helpers.
const expectedRoles = {
  'audio.midiSoundfont': 'soundfont.default',
  'audio.defaultBattleMusic': 'music.pal.037',
  'audio.defeatMusic': 'music.pal.001',
  'audio.bossVictoryMusic': 'music.pal.002',
  'audio.normalVictoryMusic': 'music.pal.003',
  'audio.openingMenuMusic': 'music.pal.004',
  'audio.battleItemUseSound': 'sound.pal.028',
  'audio.battleCoopCastSound': 'sound.pal.029',
  'audio.battleEscapeSound': 'sound.pal.045',
  'audio.battleEnemyTransformSound': 'sound.pal.047',
  'audio.battleEnemySummonSound': 'sound.pal.212',
  'video.startupTrademark': 'video.pal.001',
  'video.startupSplash': 'video.pal.002',
  'visual.standardColorTable': 'color.project-standard',
}

function kindOf(id: string): AssetKind {
  if (id === 'color.project-standard') return 'color-table'
  if (id.startsWith('video.')) return 'video'
  if (id.startsWith('music.')) return 'music'
  if (id.startsWith('soundfont.')) return 'soundfont'
  return 'sound'
}

function catalog(): AssetCatalogV1 {
  return validateAssetCatalog({
    version: 1,
    assets: Object.fromEntries(
      [...Object.values(expectedRoles), 'video.pal.003'].map((id) => [
        id,
        {
          kind: kindOf(id),
          path: `assets/generated/${id}`,
          mediaType: 'application/octet-stream',
          bytes: 1,
          sha256: 'a'.repeat(64),
          origin: { kind: 'generated' },
        },
      ]),
    ),
  })
}

describe('PAL current manifest', () => {
  test('只生成 canonical content23/SAVE12，且没有旧顶层启动字段或 legacy 通道', () => {
    const source = catalog()
    const before = structuredClone(source)
    const { manifest, defaultEntry } = validateCurrentManifestStartup(
      buildPalCurrentManifest(source),
      ['s000'],
    )
    expect(manifest.contentVersion).toBe(23)
    expect(manifest.minimumSaveVersion).toBe(12)
    expect(manifest.defaultEntryId).toBe('new-game')
    expect(manifest.entryPoints).toEqual([defaultEntry])
    expect(defaultEntry).toEqual({
      id: 'new-game',
      scene: 's000',
      label: '新的故事',
      introVideo: 'video.pal.003',
      startWorld: { party: ['li-xiaoyao'], money: 0, inventory: [] },
    })
    expect(manifest).not.toHaveProperty('entryScene')
    expect(manifest).not.toHaveProperty('startWorld')
    expect(manifest.entryPoints[0]?.startWorld).not.toHaveProperty('learnedSkills')
    expect(manifest.assets).toEqual({ catalog: 'assets/index.json', roles: expectedRoles })
    expect(manifest).not.toHaveProperty('migrations')
    expect(manifest.assets).not.toHaveProperty('legacy')
    expect(manifest.content).not.toHaveProperty('scripts')
    expect(source).toEqual(before)
  })

  test('必需资源角色必须全部存在于 catalog', () => {
    expect(() => buildPalCurrentManifest({ version: 1, assets: {} })).toThrow('不存在')
  })

  test('没有死亡曲资源时省略可选角色', () => {
    const source = catalog()
    delete source.assets['music.pal.001']
    expect(buildPalCurrentManifest(source).assets.roles).not.toHaveProperty(['audio.defeatMusic'])
    expect(buildPalCurrentManifest(catalog()).assets.roles['audio.defeatMusic']).toBe(
      'music.pal.001',
    )
  })

  test('死亡曲资产存在但类型错误时拒绝发布', () => {
    const source = catalog()
    const record = source.assets['music.pal.001']
    if (!record) throw new Error('死亡曲资源夹具缺失')
    record.kind = 'sound'
    expect(() => buildPalCurrentManifest(source)).toThrow(
      'PAL current manifest.assets.roles.audio.defeatMusic: 期望 music，实际 sound',
    )
  })
})
