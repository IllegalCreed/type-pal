import { expect, test } from 'vitest'
import { audioProjectAssetFixture } from './__tests__/asset-catalog-fixtures.js'
import { expectRejectUnchanged } from './__tests__/validation-assertions.js'
import {
  CONTENT_VERSION,
  CURRENT_PROJECT_MINIMUM_SAVE_VERSION,
  type CurrentManifest,
} from './character.js'
import { validateCurrentManifestStartup } from './validate.js'

function startupManifest(): CurrentManifest {
  return {
    id: 'campaign',
    name: '仙灵岛',
    contentVersion: CONTENT_VERSION,
    minimumSaveVersion: CURRENT_PROJECT_MINIMUM_SAVE_VERSION,
    defaultEntryId: 'main',
    content: { scenes: 'content/scenes/' },
    assets: audioProjectAssetFixture().assets,
    entryPoints: [
      {
        id: 'main',
        label: '开始',
        scene: 'arrival',
        startWorld: { party: ['hero'], money: 0, inventory: [] },
      },
    ],
  }
}

function alternateEntry(manifest: CurrentManifest) {
  return {
    ...manifest.entryPoints[0],
    id: 'island',
    label: '仙灵岛',
    scene: 'landing',
    startWorld: { party: ['hero'], money: 21, inventory: [] },
  }
}

test('requires the main manifest identity', () => {
  const { id: _id, ...withoutId } = startupManifest()
  expectRejectUnchanged(validateCurrentManifestStartup, withoutId, 'manifest: 缺键 "id"')
})

test('rejects a stale minimum save version independently of the current content version', () => {
  expectRejectUnchanged(
    validateCurrentManifestStartup,
    { ...startupManifest(), minimumSaveVersion: CURRENT_PROJECT_MINIMUM_SAVE_VERSION - 1 },
    `manifest.minimumSaveVersion: 期望 ${CURRENT_PROJECT_MINIMUM_SAVE_VERSION}`,
  )
})

test.each([
  [{ ' ': 'content/scenes/' }, 'manifest.content: 内容键不能为空'],
  [{ scenes: '' }, 'manifest.content.scenes: 期望非空工程相对路径'],
])('reports malformed content directory registration %j', (content, error) => {
  expectRejectUnchanged(validateCurrentManifestStartup, { ...startupManifest(), content }, error)
})

test('locates a missing entry scene identity at its index', () => {
  const manifest = startupManifest()
  const { scene: _scene, ...invalid } = manifest.entryPoints[0]
  expectRejectUnchanged(
    validateCurrentManifestStartup,
    { ...manifest, entryPoints: [invalid] },
    'manifest.entryPoints[0]: 缺键 "scene"',
  )
})

test('rejects an otherwise valid entry with padded identity before selecting a default', () => {
  const manifest = startupManifest()
  expectRejectUnchanged(
    validateCurrentManifestStartup,
    {
      ...manifest,
      defaultEntryId: ' main',
      entryPoints: [{ ...manifest.entryPoints[0], id: ' main' }],
    },
    'manifest.entryPoints[0].id: 不得包含首尾空格',
  )
})

test('chooses the declared default by identity, including its own starting world', () => {
  const manifest = startupManifest()
  const entry = alternateEntry(manifest)
  const input = {
    ...manifest,
    defaultEntryId: entry.id,
    entryPoints: [manifest.entryPoints[0], entry],
  }
  const result = validateCurrentManifestStartup(input, ['arrival', 'landing'])
  expect(result.manifest).toBe(input)
  expect(result.defaultEntry).toEqual(entry)
})

test('preserves the declared hostile victory transition and leaves the default absent', () => {
  const runtime = (input: unknown) => validateCurrentManifestStartup(input).manifest
  expect(runtime(startupManifest())).not.toHaveProperty('hostileVictoryTransition')
  for (const hostileVictoryTransition of ['fade', 'direct'] as const)
    expect(
      runtime({ ...startupManifest(), hostileVictoryTransition }).hostileVictoryTransition,
    ).toBe(hostileVictoryTransition)
  expectRejectUnchanged(
    validateCurrentManifestStartup,
    { ...startupManifest(), hostileVictoryTransition: 'black' },
    'manifest.hostileVictoryTransition: 期望 direct|fade',
  )
})

test('rejects an empty startup entry list', () => {
  expectRejectUnchanged(
    validateCurrentManifestStartup,
    { ...startupManifest(), entryPoints: [] },
    'manifest.entryPoints: 至少需要一个真实入口',
  )
})

test('rejects a default entry that is absent from the entry list', () => {
  expectRejectUnchanged(
    validateCurrentManifestStartup,
    { ...startupManifest(), defaultEntryId: 'missing' },
    'manifest.defaultEntryId: 入口 "missing" 不存在',
  )
})

test('rejects a repeated entry identity even when the scenes differ', () => {
  const manifest = startupManifest()
  expectRejectUnchanged(
    validateCurrentManifestStartup,
    {
      ...manifest,
      entryPoints: [manifest.entryPoints[0], { ...manifest.entryPoints[0], scene: 'landing' }],
    },
    'manifest.entryPoints[1].id: 入口 id "main" 重复',
  )
})

test('rejects a stale content version independently of the current minimum save version', () => {
  expectRejectUnchanged(
    validateCurrentManifestStartup,
    { ...startupManifest(), contentVersion: CONTENT_VERSION - 1 },
    `manifest.contentVersion: 期望 ${CONTENT_VERSION}`,
  )
})

test.each(['entryScene', 'startWorld'] as const)('rejects the retired root field %s', (key) => {
  const manifest = startupManifest()
  const entry = manifest.entryPoints[0]
  expectRejectUnchanged(
    validateCurrentManifestStartup,
    { ...manifest, [key]: key === 'entryScene' ? entry.scene : entry.startWorld },
    `manifest.${key}: 未知字段`,
  )
})

test('rejects old learned skill overrides at the entry start world', () => {
  const manifest = startupManifest()
  const entry = manifest.entryPoints[0]
  expectRejectUnchanged(
    validateCurrentManifestStartup,
    {
      ...manifest,
      entryPoints: [
        {
          ...entry,
          startWorld: { ...entry.startWorld, learnedSkills: { hero: ['296'] } },
        },
      ],
    },
    'manifest.entryPoints[main].startWorld.learnedSkills: 未知字段',
  )
})

test('finds an invalid non-default entry by identity after either ordering', () => {
  const manifest = startupManifest()
  const entry = alternateEntry(manifest)
  const invalid = { ...entry, startWorld: { ...entry.startWorld, seedStats: [] } }
  for (const entryPoints of [
    [manifest.entryPoints[0], invalid],
    [invalid, manifest.entryPoints[0]],
  ]) {
    expectRejectUnchanged(
      validateCurrentManifestStartup,
      { ...manifest, entryPoints },
      'manifest.entryPoints[island].startWorld.seedStats: 期望对象',
    )
  }
})

test('requires a non-default entry scene to be registered', () => {
  const manifest = startupManifest()
  const entry = alternateEntry(manifest)
  expect(() =>
    validateCurrentManifestStartup({ ...manifest, entryPoints: [manifest.entryPoints[0], entry] }, [
      'arrival',
    ]),
  ).toThrow(new Error('manifest.entryPoints[island].scene: 场景 "landing" 不在 scenes/index.json'))
})
