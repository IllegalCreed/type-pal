import {
  validateAssetCatalog,
  validateAuthorItems,
  validateAuthorScenes,
  validateSceneIndex,
  validateShops,
} from '@type-pal/content'
import { expect, test } from 'vitest'
import { baselineFromEntries } from './__tests__/pal-publication-baseline.js'
import { syntheticSupply } from './__tests__/pal-publication-sources.js'
import type { MigrationJson } from './migration-files.js'
import {
  buildPalCurrentPublication,
  validatePalCurrentPublication,
} from './pal-current-publication.js'
import { buildPalCurrentManifest } from './pal-manifest.js'

function validPublication() {
  const sources = syntheticSupply()
  const manifest = buildPalCurrentManifest(sources.assetCatalog)
  const publication = buildPalCurrentPublication(baselineFromEntries(), sources)
  return { publication, sources, manifest }
}

function jsonObject(value: MigrationJson | undefined) {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Expected a JSON record in the fixture')
  return value
}

test('合法发布通过并返回精确计数（场景/地图/资源/托管文件）', () => {
  const { publication, sources, manifest } = validPublication()
  const before = structuredClone({ publication, manifest, sources })
  const validation = validatePalCurrentPublication({ publication, manifest, sources })
  expect({ publication, manifest, sources }).toStrictEqual(before)
  expect(validation.scenes).toBe(40)
  expect(validation.maps).toBe(1)
  expect(validation.assets).toBe(Object.keys(sources.assetCatalog.assets).length)

  expect(validation.referenceWarnings).toBe(1)
  expect(validation.assetWarnings).toBe(0)
  expect(validation.managedFiles).toBe(publication.managedFiles.size)
})

test.each(['contentVersion', 'minimumSaveVersion'] as const)('rejects a different %s', (key) => {
  const args = validPublication()
  const { contentVersion, minimumSaveVersion } = args.manifest
  // Deliberately break a runtime version literal at the manifest input boundary.
  Reflect.set(args.manifest, key, args.manifest[key] + 1)
  expect(() => validatePalCurrentPublication(args)).toThrow(
    `PAL current publication 只接受 content${contentVersion} / SAVE${minimumSaveVersion}`,
  )
})

test('rejects the retired migration manifest field', () => {
  const args = validPublication()
  const manifest = { ...args.manifest, migrations: {} }
  expect(() => validatePalCurrentPublication({ ...args, manifest })).toThrow(
    'manifest.migrations: 未知字段',
  )
})

test('rejects the retired script directory before reading any publication files', () => {
  const args = validPublication()
  args.manifest.content.scripts = 'content/scripts/'
  expect(() => validatePalCurrentPublication(args)).toThrow(
    'PAL current manifest 禁止 migrations/content.scripts',
  )
})
test('发布文件含历史路径前缀时拒绝', () => {
  const { publication, sources, manifest } = validPublication()
  const poisoned = {
    ...publication,
    managedFiles: new Set([...publication.managedFiles, 'content/migrations/x.json']),
  }
  expect(() => validatePalCurrentPublication({ publication: poisoned, manifest, sources })).toThrow(
    'PAL current publication 含历史路径 content/migrations/x.json',
  )
})

test('manifest 缺少角色表时指出该路径', () => {
  const { publication, sources, manifest } = validPublication()
  const { actors: _actors, ...content } = manifest.content
  expect(() =>
    validatePalCurrentPublication({
      publication,
      manifest: { ...manifest, content },
      sources,
    }),
  ).toThrow('PAL current manifest 缺 actors 路径')
})

test('组合模板引用未知瓦片集时拒绝', () => {
  const { publication, sources, manifest } = validPublication()
  const map = jsonObject(publication.files.get('content/maps/map-001.json'))
  publication.files.set('content/stamps.json', [
    {
      ...map,
      id: 'stamp-1',
      name: '测试组合',
      origin: 'authored',
      anchor: { row: 0, col: 0 },
      tilesetRefs: ['tileset-does-not-exist'],
    },
  ])
  expect(() =>
    validatePalCurrentPublication({
      publication,
      manifest,
      sources,
    }),
  ).toThrow('组合 stamp-1 引用未知瓦片集 tileset-does-not-exist')
})

test('地图数量与源数量不符时拒绝', () => {
  const { publication, manifest, sources } = validPublication()
  sources.tilemaps = []
  expect(() => validatePalCurrentPublication({ publication, manifest, sources })).toThrow(
    'PAL current 地图数量 1 != 源 0',
  )
})

test('地图引用未知瓦片集时拒绝', () => {
  const { publication, sources, manifest } = validPublication()
  const tilesets = publication.files.get('content/tilesets.json')
  if (!Array.isArray(tilesets)) throw new Error('Expected tilesets')
  jsonObject(tilesets[0]).id = 'tileset-other'
  expect(() => validatePalCurrentPublication({ publication, manifest, sources })).toThrow(
    /content\/maps\/map-001\.json 引用未知瓦片集 tileset-001/,
  )
})

test('场景正文 id 与 SceneIndex 不符时拒绝', () => {
  const { publication, sources, manifest } = validPublication()
  const [scene] = validateAuthorScenes([publication.files.get('content/scenes/s000.json')])
  if (!scene) throw new Error('Missing entry scene')
  scene.id = 's999'
  expect(() => validatePalCurrentPublication({ publication, manifest, sources })).toThrow(
    '场景 index/id 不符 s000',
  )
})

test('场景引用未知地图时拒绝', () => {
  const { publication, sources, manifest } = validPublication()
  const [scene] = validateAuthorScenes([publication.files.get('content/scenes/s000.json')])
  if (!scene) throw new Error('Missing entry scene')
  scene.mapId = 'map-does-not-exist'
  expect(() => validatePalCurrentPublication({ publication, manifest, sources })).toThrow(
    '场景 s000 引用未知地图 map-does-not-exist',
  )
})

test('rejects an unreported removal even when both the scheme and its only edge disappear', () => {
  const args = validPublication()
  const files = args.publication.files
  const [scene] = validateAuthorScenes([files.get('content/scenes/s000.json')])
  const trigger = scene!.entities[0]!.behaviors!.trigger!
  expect(Reflect.deleteProperty(trigger, 'scheme-00')).toBe(true)
  const vessel = validateAuthorItems(files.get('content/items.json')).find(
    (item) => item.id === '268',
  )!
  const script = vessel.use!.effects.find((e) => e.kind === 'itemPrivateScript')!.script
  expect(script.body[0]).toMatchObject({ selection: { value: 'scheme-00' } })
  script.body.shift()
  expect(() => validatePalCurrentPublication(args)).toThrow('PAL 物品剧情方案数量漂移: 48 != 49')
})

test('rejects the wrong material even when its id names an existing ingredient', () => {
  const args = validPublication()
  const vessel = validateAuthorItems(args.publication.files.get('content/items.json')).find(
    (item) => item.id === '268',
  )!
  const craft = vessel.use!.effects.find((e) => e.kind === 'craftRecipe')!
  craft.recipes[0]!.ingredients[0]!.itemId = '118'
  expect(() => validatePalCurrentPublication(args)).toThrow(
    'PAL Store0 invariant: item268 recipes drift',
  )
})

test('rejects a double reward for one resource-pool tier', () => {
  const args = validPublication()
  const gourd = validateAuthorItems(args.publication.files.get('content/items.json')).find(
    (item) => item.id === '270',
  )!
  const pool = gourd.use!.effects.find((e) => e.kind === 'drawFromResourcePool')!
  pool.rewards[0]!.count = 2
  expect(() => validatePalCurrentPublication(args)).toThrow(
    'PAL Store0 invariant: item270 奖励档位漂移',
  )
})

test('checks inParty references inside a scene trigger against actors', () => {
  const args = validPublication()
  const scene = validateAuthorScenes([args.publication.files.get('content/scenes/s000.json')])[0]!
  const flow = scene.entities[0]!.behaviors!.trigger!['shop-counter']!.flow
  if (flow.kind !== 'stages') throw new Error('expected a staged trigger')
  flow.stages[0]!.body.push({
    kind: 'branch',
    cond: { kind: 'inParty', actorId: 'ghost-actor' },
    then: [],
  })
  expect(() => validatePalCurrentPublication(args)).toThrow(
    /PAL inParty 引用未知 ActorId: .*ghost-actor/,
  )
})

test('reports the exact shop and stock position of an unknown author item', () => {
  const args = validPublication()
  const shops = validateShops(args.publication.files.get('content/shops.json'))
  shops[0]!.items[0] = 'item.不存在'
  expect(() => validatePalCurrentPublication(args)).toThrow(
    'PAL current 跨引用失败:\nshops[0](1).items[0]: 商店物品 "item.不存在" 不在 items',
  )
})

test('rejects a catalog that lost the video for the opening scene', () => {
  const args = validPublication()
  const catalog = args.publication.files.get('assets/index.json')
  const assets = validateAssetCatalog(catalog).assets
  delete assets['video.pal.003']
  expect(() => validatePalCurrentPublication(args)).toThrow(
    /PAL current 资源闭包失败:\n.*video\.pal\.003/,
  )
})

test('rejects a missing entry scene at the manifest lookup', () => {
  const args = validPublication()
  const files = args.publication.files
  files.delete('content/scenes/s000.json')
  const index = validateSceneIndex(files.get('content/scenes/index.json'))
  files.set('content/scenes/index.json', {
    version: index.version,
    scenes: index.scenes
      .filter((scene) => scene.id !== 's000')
      .map(({ id, name, path }) => ({ id, name, path })),
  })
  expect(() => validatePalCurrentPublication(args)).toThrow(
    'manifest.entryPoints[new-game].scene: 场景 "s000" 不在 scenes/index.json',
  )
})
test('publishes finite fractional channels but rejects out-of-range night tint before writing', () => {
  const args = validPublication()
  const tint = [0.5, 0, 255]
  args.publication.files.set('content/ambiences.json', [{ id: 'night', name: '夜晚', tint }])
  validatePalCurrentPublication(args)
  tint[0] = 256
  expect(() => validatePalCurrentPublication(args)).toThrow(
    'content/ambiences.json[0].tint[0]: 期望 0 到 255 之间的有限数值',
  )
})
