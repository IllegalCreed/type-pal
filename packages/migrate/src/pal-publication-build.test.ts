import {
  validateActors,
  validateAuthorItems,
  validateAuthorScenes,
  validateMapIndex,
  validateSceneIndex,
  validateShops,
  validateSprites,
} from '@type-pal/content'
import { expect, test } from 'vitest'
import {
  baselineFromEntries,
  syntheticBaselineFiles,
} from './__tests__/pal-publication-baseline.js'
import { syntheticSupply } from './__tests__/pal-publication-sources.js'
import {
  buildPalCurrentPublication,
  type PalCurrentPublication,
} from './pal-current-publication.js'

// A valid change must survive the pre-merge checks and produce the intended replacement.
function publishChange(
  baseline: ReturnType<typeof baselineFromEntries>,
  sources: ReturnType<typeof syntheticSupply>,
) {
  let publication: PalCurrentPublication | undefined
  expect(() => {
    publication = buildPalCurrentPublication(baseline, sources)
  }).not.toThrow()
  return publication!
}

test('adds the generated catalog even when no catalog was previously managed', () => {
  const baseline = baselineFromEntries()
  baseline.files.delete('assets/index.json')
  baseline.managedFiles.delete('assets/index.json')
  const sources = syntheticSupply()
  const expected = structuredClone(sources.assetCatalog)
  const publication = buildPalCurrentPublication(baseline, sources)
  expect(publication.files.get('assets/index.json')).toEqual(expected)
  expect(publication.managedFiles.has('assets/index.json')).toBe(true)
})

test('refreshes six original actors by stable id and keeps the complete author record', () => {
  const entries = syntheticBaselineFiles()
  const authored = { id: 'author-npc', name: 'name.author-npc', spriteId: 'li-xiaoyao' }
  entries.set('content/actors.json', [
    ...validateActors(entries.get('content/actors.json')).reverse(),
    authored,
  ])
  const sources = syntheticSupply()
  sources.migrate.roles[0]!.level = 2
  const publication = buildPalCurrentPublication(baselineFromEntries(entries), sources)
  const actors = validateActors(publication.files.get('content/actors.json'))
  expect(actors.map((a) => a.id)).toEqual([
    'li-xiaoyao',
    'zhao-linger',
    'lin-yueru',
    'wu-hou',
    'anu',
    'gai-luojiao',
    'author-npc',
  ])
  expect(actors[0]?.battler?.baseStats.level).toBe(2)
  expect(actors.at(-1)).toEqual(authored)
  expect(publication.managedFiles.has('content/actors.json')).toBe(true)
})

test('replaces the old crafting and pool messages while preserving author item data', () => {
  const baseline = baselineFromEntries()
  const old = validateAuthorItems(baseline.files.get('content/items.json'))
  for (const item of old)
    for (const effect of item.use?.effects ?? [])
      if (effect.kind === 'craftRecipe' || effect.kind === 'drawFromResourcePool')
        effect.unavailableMessage = '旧的作者提示'
  const { files } = publishChange(baseline, syntheticSupply())
  const items = validateAuthorItems(files.get('content/items.json'))
  const vessel = items.find((item) => item.id === '268')
  expect(vessel).toMatchObject({ name: '炼蛊皿', buyPrice: 10 })
  expect(vessel?.use?.effects.find((e) => e.kind === 'craftRecipe')).toMatchObject({
    unavailableMessage: '炼蛊的材料不足',
  })
  const gourd = items.find((item) => item.id === '270')
  expect(gourd?.use?.effects.find((e) => e.kind === 'drawFromResourcePool')).toMatchObject({
    unavailableMessage: '无任何效果',
    maxRoll: 9,
  })
})

test('applies the three-turn Hidden Gu restriction to a previously inert item', () => {
  const { files } = buildPalCurrentPublication(baselineFromEntries(), syntheticSupply())
  const hermit = validateAuthorItems(files.get('content/items.json')).find(
    (item) => item.id === '141',
  )
  expect(hermit?.use).toStrictEqual({
    target: 'allAllies',
    consuming: true,
    battleOnly: true,
    effects: [{ kind: 'hideParty', turns: 3 }],
  })
})

test('seeds all twenty stores from the source and keeps stock order and repeated items', () => {
  const sources = syntheticSupply()
  sources.stores[7]!.items = [141, 117, 141]
  const { files } = publishChange(baselineFromEntries(), sources)
  const shops = validateShops(files.get('content/shops.json'))
  expect(shops).toEqual(
    Array.from({ length: 20 }, (_, index) => ({
      id: index + 1,
      items: index === 6 ? ['141', '117', '141'] : ['141'],
    })),
  )
})

test('rejects an out-of-order source store before merging with author shops', () => {
  const sources = syntheticSupply()
  const [first] = sources.stores.splice(1, 1)
  sources.stores.splice(2, 0, first!)
  expect(() => buildPalCurrentPublication(baselineFromEntries(), sources)).toThrow(
    'PAL Store0 invariant: 源真实商店 id/顺序漂移 2,1,3',
  )
})

function build() {
  return buildPalCurrentPublication(baselineFromEntries(), syntheticSupply())
}
test('移除两份等价的旧精灵定义，将场景中角色的引用指向稳定编号', () => {
  const publication = build()
  const sprites = validateSprites(publication.files.get('content/sprites.json'))
  const ids = new Set(sprites.map(({ id }) => id))
  expect(ids.has('sprite-2')).toBe(false)
  expect(ids.has('sprite-525')).toBe(false)
  expect(ids.has('li-xiaoyao')).toBe(true)
  expect(ids.has('wu-hou')).toBe(true)
  const [scene] = validateAuthorScenes([publication.files.get('content/scenes/s020.json')])
  expect(scene?.entities.find(({ id }) => id === 'e344')).toMatchObject({ sprite: 'li-xiaoyao' })
})

test('拒绝用静态布局替换旧角色的方向布局', () => {
  const sources = syntheticSupply()
  const entries = syntheticBaselineFiles()
  const sprites = validateSprites(entries.get('content/sprites.json'))
  const legacy = sprites.find(({ id }) => id === 'sprite-2')
  if (!legacy) throw new Error('Missing legacy sprite-2')
  legacy.layout = { kind: 'static' }
  entries.set('content/sprites.json', sprites)
  expect(() => buildPalCurrentPublication(baselineFromEntries(entries), sources)).toThrow(
    'sprite-2: 资源、布局或动作容器不严格等价',
  )
})

test('生成地图、瓦片集和索引指向同一编号', () => {
  const publication = build()
  expect(publication.files.has('content/maps/map-001.json')).toBe(true)
  const mapIndex = validateMapIndex(publication.files.get('content/maps/index.json'))
  expect(mapIndex.maps.map((m) => [m.id, m.path])).toEqual([
    ['map-001', 'content/maps/map-001.json'],
  ])
  expect(publication.files.get('content/tilesets.json')).toEqual([
    { id: 'tileset-001', name: 'PAL 瓦片集 1', category: 'builtin', asset: 'tileset.pal.001' },
  ])
})

test('移除已退役的旧地图及托管登记', () => {
  const sources = syntheticSupply()
  const entries = syntheticBaselineFiles()
  entries.set('content/maps/map-999.json', build().files.get('content/maps/map-001.json'))
  const publication = buildPalCurrentPublication(baselineFromEntries(entries), sources)
  expect(publication.files.has('content/maps/map-999.json')).toBe(false)
  expect(publication.managedFiles.has('content/maps/map-999.json')).toBe(false)
})

test('单张地图转换后语义一致，发布报告记录零差异', () => {
  const publication = build()
  expect(publication.mapReport).toMatchObject({ mapCount: 1, semanticRoundTripMismatchCount: 0 })
})

test('拒绝基线中的旧迁移、过渡与脚本目录', () => {
  const sources = syntheticSupply()
  for (const path of [
    'content/migrations/old.json',
    '_transitions/t.json',
    'content/scripts/s.json',
  ]) {
    const entries = syntheticBaselineFiles()
    entries.set(path, { stale: true })
    expect(() => buildPalCurrentPublication(baselineFromEntries(entries), sources)).toThrow(
      `current baseline 含历史发布路径: ${path}`,
    )
  }
})

test('重复角色编号导致生成数量不符时拒绝发布', () => {
  const baseline = baselineFromEntries()
  const sources = syntheticSupply()
  sources.migrate.roles = [...sources.migrate.roles, { ...sources.migrate.roles[0]! }]
  expect(() => buildPalCurrentPublication(baseline, sources)).toThrow(
    'PAL 原始角色分区数量漂移: actors=6 roles=7',
  )
})

test('拒绝重号的源地图', () => {
  const baseline = baselineFromEntries()
  const sources = syntheticSupply()
  sources.tilemaps = [...sources.tilemaps, ...sources.tilemaps]
  expect(() => buildPalCurrentPublication(baseline, sources)).toThrow('重复源地图编号 1')
})

test('基线索引漏掉原盘场景时指出具体场景', () => {
  const sources = syntheticSupply()
  const entries = syntheticBaselineFiles()
  const index = validateSceneIndex(entries.get('content/scenes/index.json'))
  index.scenes = index.scenes.filter((scene) => scene.id !== 's020')
  entries.set('content/scenes/index.json', index)
  entries.delete('content/scenes/s020.json')
  expect(() => buildPalCurrentPublication(baselineFromEntries(entries), sources)).toThrow(
    /PAL SceneIndex 缺 raw-owned 场景: s020/,
  )
})

test('已登记场景缺正文时指出基线和路径', () => {
  const sources = syntheticSupply()
  const entries = syntheticBaselineFiles()
  entries.delete('content/scenes/s003.json')
  expect(() => buildPalCurrentPublication(baselineFromEntries(entries), sources)).toThrow(
    'PAL current baseline: SceneIndex s003 缺正文 content/scenes/s003.json',
  )
})

test('基线物品表必须是数组', () => {
  const sources = syntheticSupply()
  const entries = syntheticBaselineFiles()
  entries.set('content/items.json', { broken: true })
  expect(() => buildPalCurrentPublication(baselineFromEntries(entries), sources)).toThrow(
    'PAL current baseline: content/items.json 期望数组',
  )
})

test('物品效果列坏掉时指出具体作者字段，不能把实现细节当错误原因', () => {
  const entries = syntheticBaselineFiles()
  const items = validateAuthorItems(entries.get('content/items.json'))
  const index = items.findIndex((item) => item.id === '268')
  expect(index).toBeGreaterThanOrEqual(0)
  const broken = items.map((item, i) =>
    i === index ? { ...item, use: { ...item.use, effects: null } } : item,
  )
  entries.set('content/items.json', broken)
  expect(() => buildPalCurrentPublication(baselineFromEntries(entries), syntheticSupply())).toThrow(
    `items[${index}].use.effects: 期望数组`,
  )
})

test('基线缺角色表时指出文件路径', () => {
  const sources = syntheticSupply()
  const entries = syntheticBaselineFiles()
  entries.delete('content/actors.json')
  expect(() => buildPalCurrentPublication(baselineFromEntries(entries), sources)).toThrow(
    'PAL current publication 缺文件 content/actors.json',
  )
})

test('leaves both the loaded baseline and the extraction inputs unchanged', () => {
  const baseline = baselineFromEntries()
  const sources = syntheticSupply()
  const before = structuredClone({ baseline, sources })
  buildPalCurrentPublication(baseline, sources)
  expect({ baseline, sources }).toStrictEqual(before)
})
