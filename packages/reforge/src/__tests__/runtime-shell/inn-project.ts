import {
  type AuthorSceneDef,
  spriteDefinitionFrameDemand,
  validateAssetCatalog,
  validateAuthorScenes,
  validateCurrentManifestStartup,
  validateProjectMap,
  validateSceneIndex,
  validateSprites,
  validateTilesets,
} from '@type-pal/content'
import { encodeSpriteChunk, type RleFrame } from '@type-pal/shared'
import { expect, vi } from 'vitest'
import assetsJson from '../../../../../projects/pal/assets/index.json' with { type: 'json' }
import innMapJson from '../../../../../projects/pal/content/maps/map-010.json' with { type: 'json' }
import roomsMapJson from '../../../../../projects/pal/content/maps/map-012.json' with {
  type: 'json',
}
import sceneIndexJson from '../../../../../projects/pal/content/scenes/index.json' with {
  type: 'json',
}
import roomsJson from '../../../../../projects/pal/content/scenes/s001.json' with { type: 'json' }
import innJson from '../../../../../projects/pal/content/scenes/s003.json' with { type: 'json' }
import spritesJson from '../../../../../projects/pal/content/sprites.json' with { type: 'json' }
import tilesetsJson from '../../../../../projects/pal/content/tilesets.json' with { type: 'json' }
import manifestJson from '../../../../../projects/pal/manifest.json' with { type: 'json' }
import { compressGzip } from '../../assets.js'
import type { FileSource } from '../../file-source.js'
import { sha256Bytes } from '../../hash.js'
import { chromePng } from './dom-host.js'

// Dynamic relative values keep Vite from turning filesystem test inputs into browser asset URLs.
const projectRelative = '../../../../../projects/pal/'
const fontRelative = '../../../../../data/raw/unifont-cn.bdf'
const root = new URL(projectRelative, import.meta.url)
const font = new URL(fontRelative, import.meta.url)
const { readFile } = await vi.importActual<{
  readFile(path: URL, encoding: 'utf8'): Promise<string>
  readFile(path: URL): Promise<Uint8Array>
}>('node:fs/promises')
export type InnScenario = 'wine' | 'wrong-position' | 'kitchen' | 'serve' | 'opening' | 'inn'

export function readInnFont() {
  return readFile(font, 'utf8')
}

// One fixture invocation owns each cache. Equal frame counts share only the completed
// deterministic IO encoding; readBytes returns a fresh buffer even for two assets using the same encoding.
function makeRleFixtureEncoder(frame: () => RleFrame) {
  const encoded = new Map<number, { bytes: Uint8Array<ArrayBuffer>; sha256: string }>()
  return async (count: number) => {
    let input = encoded.get(count)
    if (!input) {
      const bytes = Uint8Array.from(
        await compressGzip(encodeSpriteChunk(Array.from({ length: count }, frame))),
      )
      input = { bytes, sha256: await sha256Bytes(bytes) }
      encoded.set(count, input)
    }
    return input
  }
}

type Catalog = ReturnType<typeof validateAssetCatalog>
type BinaryInputs = Map<string, Uint8Array<ArrayBuffer>>

function spriteFrameCounts() {
  const spriteDemands = new Map<string, number>()
  for (const sprite of validateSprites(structuredClone(spritesJson)))
    spriteDemands.set(
      sprite.asset,
      Math.max(spriteDemands.get(sprite.asset) ?? 0, spriteDefinitionFrameDemand(sprite)),
    )
  return spriteDemands
}

function tileFrameCounts() {
  const tileDemands = new Map<string, number>()
  for (const map of [validateProjectMap(innMapJson), validateProjectMap(roomsMapJson)])
    for (const layer of map.layers)
      for (const [rowIndex, row] of layer.tiles.entries())
        for (const [col, tile] of row.entries()) {
          if (tile === null || tile < 0) continue
          const id = map.tilesetRefs[layer.sources[rowIndex]?.[col] ?? 0]
          if (!id) throw new Error('map tileset IO reference missing')
          tileDemands.set(id, Math.max(tileDemands.get(id) ?? 0, tile + 1))
        }
  return tileDemands
}

// 精灵和瓦片的帧数依据不同。只共用压缩、登记和复制字节的规则。
async function installFrames(catalog: Catalog, binaryInputs: BinaryInputs) {
  const spriteInput = makeRleFixtureEncoder(() => ({
    width: 1,
    height: 1,
    pixels: new Uint8Array([2]),
    opaque: new Uint8Array([1]),
  }))
  for (const [asset, demand] of spriteFrameCounts()) {
    const record = catalog.assets[asset]
    if (!record || record.kind !== 'sprite') throw new Error('sprite IO record missing')
    const { bytes, sha256 } = await spriteInput(demand)
    record.path = `assets/authored/runtime-shell/sprites/${binaryInputs.size}.rle`
    record.bytes = bytes.byteLength
    record.sha256 = sha256
    record.origin = {
      kind: 'authored',
      ref: 'canonical sprite IO fixture matching declared frame demand',
    }
    binaryInputs.set(record.path, bytes)
  }
  const tileDemands = tileFrameCounts()
  const tileInput = makeRleFixtureEncoder(() => ({
    width: 32,
    height: 16,
    pixels: new Uint8Array(512),
    opaque: new Uint8Array(512),
  }))
  for (const tileset of validateTilesets(tilesetsJson)) {
    const demand = tileDemands.get(tileset.id)
    if (!demand) continue
    const record = catalog.assets[tileset.asset]
    if (!record || record.kind !== 'tileset') throw new Error('tileset IO record missing')
    const { bytes, sha256 } = await tileInput(demand)
    record.path = `assets/authored/runtime-shell/tiles/${binaryInputs.size}.rle`
    record.bytes = bytes.byteLength
    record.sha256 = sha256
    record.origin = {
      kind: 'authored',
      ref: 'canonical tile IO fixture covering real map frame IDs',
    }
    binaryInputs.set(record.path, bytes)
  }
}

async function projectAssets() {
  // These external image bytes are not a pixel oracle. Preserve stable IDs/kinds
  // while supplying complete PNG input and matching metadata without ignored PAL assets.
  const imageBytes = chromePng()
  const imageHash = await sha256Bytes(imageBytes)
  const catalog = validateAssetCatalog(structuredClone(assetsJson))
  const binaryInputs = new Map<string, Uint8Array<ArrayBuffer>>()
  await installFrames(catalog, binaryInputs)
  const colorTable = {
    colors: Array.from({ length: 256 }, (_, value) => [value, value, value]),
    cycles: [],
  }
  const colorBytes = new TextEncoder().encode(JSON.stringify(colorTable))
  const colorAsset = catalog.assets[manifestJson.assets.roles['visual.standardColorTable']]
  if (!colorAsset || colorAsset.kind !== 'color-table')
    throw new Error('standard color role missing')
  colorAsset.path = 'assets/authored/runtime-shell/colors.json'
  colorAsset.bytes = colorBytes.byteLength
  colorAsset.sha256 = await sha256Bytes(colorBytes)
  colorAsset.origin = { kind: 'authored', ref: 'complete grayscale IO fixture' }
  const imagePaths = new Set<string>()
  for (const record of Object.values(catalog.assets)) {
    if (
      record.mediaType !== 'image/png' ||
      !['face', 'portrait', 'item-icon', 'battle-background'].includes(record.kind)
    )
      continue
    record.bytes = imageBytes.byteLength
    record.sha256 = imageHash
    record.path = `assets/authored/runtime-shell/${imagePaths.size}.png`
    record.origin = { kind: 'authored', ref: 'runtime-shell chromePng IO fixture' }
    imagePaths.add(record.path)
  }
  return { catalog, binaryInputs, colorAsset, colorBytes, colorTable, imagePaths, imageBytes }
}

const setups: Record<
  InnScenario,
  {
    scene: string
    entry?: [number, number]
    visible: string[]
    wine?: number
  }
> = {
  wine: { scene: 's003', entry: [137, 74], visible: ['e62'], wine: 2 },
  'wrong-position': { scene: 's003', entry: [134, 74], visible: ['e62'], wine: 1 },
  kitchen: { scene: 's001', entry: [92, 52], visible: ['e19', 'e20'] },
  serve: { scene: 's001', entry: [108, 30], visible: ['e15', 'e26'] },
  opening: { scene: 's001', visible: [] },
  inn: { scene: 's003', entry: [127, 45], visible: ['e54', 'e55', 'e56', 'e59', 'e60', 'e61'] },
}

function stageScenes(scenes: AuthorSceneDef[], caseId: InnScenario) {
  const { scene: current, entry: position, visible } = setups[caseId]
  // 开场保留原入口和演出。其它情形在真实地图上隔离目标演员，音频留给独立用例。
  for (const scene of scenes) {
    scene.music = null
    if (caseId === 'opening' && scene.id === current) continue
    delete scene.hooks
    for (const entity of scene.entities) {
      entity.hidden = scene.id !== current || !visible.includes(entity.id)
      if (caseId !== 'inn' && entity.id !== 'e62')
        for (const page of entity.pages ?? []) delete page.auto
    }
  }
  const entry = scenes.find((s) => s.id === current)
  if (!entry) throw new Error(`客栈场景缺失 ${current}`)
  if (position)
    entry.entry = { pos: { col: position[0], row: position[1], height: 0 }, facing: 'up' }
  if (caseId === 'kitchen') {
    const dishes = entry.entities.find((e) => e.id === 'e20')
    const page = dishes?.pages?.find((p) => p.id === dishes.initialPage)
    if (!page) throw new Error('厨房 e20 缺初始页')
    page.trigger = 'take-dishes'
  }
  if (caseId === 'serve')
    entry.hooks = {
      onEnter: {
        initial: 'setup',
        variants: {
          setup: {
            label: 'Existing persistent tray precondition',
            order: 0,
            flow: {
              kind: 'stages',
              initial: 'once',
              stages: [
                {
                  id: 'once',
                  body: [
                    { kind: 'setActorAppearance', actor: 'li-xiaoyao', spriteId: 'sprite-208' },
                  ],
                  next: { kind: 'complete' },
                },
              ],
            },
          },
        },
      },
    }
}

export async function innProject(caseId: InnScenario) {
  const { catalog, binaryInputs, colorAsset, colorBytes, colorTable, imagePaths, imageBytes } =
    await projectAssets()
  const { scene: current, wine } = setups[caseId]
  const scenes = validateAuthorScenes(structuredClone([roomsJson, innJson]))
  stageScenes(scenes, caseId)
  // s004 真实存在于磁盘，但这里的正式场景索引只允许两个客栈场景。
  const sceneIndex = validateSceneIndex({
    ...sceneIndexJson,
    scenes: sceneIndexJson.scenes.filter((entry) => scenes.some((scene) => scene.id === entry.id)),
  })
  const manifest = validateCurrentManifestStartup(structuredClone(manifestJson)).manifest
  manifest.defaultEntryId = 'meal-test'
  manifest.entryPoints = [
    {
      id: 'meal-test',
      label: 'Isolated inn entry',
      scene: current,
      startWorld: {
        party: ['li-xiaoyao'],
        money: 0,
        inventory: wine ? [{ itemId: '272', count: wine }] : [],
      },
    },
  ]
  const documents = new Map<string, unknown>([
    ['assets/index.json', catalog],
    [colorAsset.path, colorTable],
    ['manifest.json', manifest],
    ['content/scenes/index.json', sceneIndex],
    ...scenes.map((scene) => [`content/scenes/${scene.id}.json`, scene] as const),
  ])
  const delivered: Array<{ path: string; actual: unknown; before: unknown }> = []
  const source: FileSource = {
    async readText(path) {
      if (documents.has(path)) return JSON.stringify(documents.get(path))
      try {
        return await readFile(new URL(path, root), 'utf8')
      } catch (error) {
        if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT')
          throw new DOMException(path, 'NotFoundError')
        throw error
      }
    },
    async readJson<T>(path: string): Promise<T> {
      const actual = JSON.parse(await source.readText(path))
      delivered.push({ path, actual, before: structuredClone(actual) })
      return actual
    },
    async readBytes(path) {
      const binary = binaryInputs.get(path)
      if (binary) return binary.slice().buffer
      if (imagePaths.has(path)) return imageBytes.slice().buffer
      if (path === colorAsset.path) return colorBytes.slice().buffer
      return Uint8Array.from(await readFile(new URL(path, root))).buffer
    },
    async urlFor(path) {
      return new URL(path, root).href
    },
  }
  return {
    source,
    assertPristine: () => {
      for (const { path, actual, before } of delivered) expect(actual, path).toEqual(before)
      expect(
        [
          ...new Set(
            delivered
              .filter(
                ({ path }) =>
                  path.startsWith('content/scenes/') && path !== 'content/scenes/index.json',
              )
              .map(({ path }) => path),
          ),
        ].sort(),
      ).toEqual(['content/scenes/s001.json', 'content/scenes/s003.json'])
    },
  }
}
