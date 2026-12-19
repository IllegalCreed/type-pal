import {
  type AssetCatalogV1,
  type AssetKind,
  palMagicEffectSpriteAssetId,
  validateActors,
  validateAssetCatalog,
  validateCurrentManifestStartup,
} from '@type-pal/content'
import { vi } from 'vitest'
import { battleTrialRevision } from '../battle-trial-prepare.js'
import cursorJson from '../engine-chrome/assets/dialog-icons-raw.json?raw'
import chromeImage from '../engine-chrome/assets/ui/num/1.png?inline'
import faceImage from '../engine-chrome/assets/ui/num/2.png?inline'
import {
  ENGINE_CHROME,
  ENGINE_CHROME_UI_SLOTS,
  engineChromeUiUrl,
} from '../engine-chrome/registry.js'
import { sha256Bytes } from '../hash.js'
import { compressGzip, encodeSpriteChunk } from '../index.js'
import { loadCurrentProjectFrom } from '../project-loader.js'
import { assertProjectSaveReadable } from '../project-save-state.js'
import {
  trialActor,
  trialCatalogFixture,
  trialConfig,
  trialMember,
} from './battle-trial-catalog-fixture.js'
import { memoryFileSource } from './project-loading-boundaries/memory-file-source.js'
import { indexedSceneFiles } from './project-loading-boundaries/startup-fixture.js'

async function readyFiles(): Promise<Record<string, unknown>> {
  const files = indexedSceneFiles(['s001'])
  const { manifest } = validateCurrentManifestStartup(files['manifest.json'])
  files['manifest.json'] = manifest
  manifest.content.enemies = 'content/enemies.json'
  manifest.content.enemyTeams = 'content/enemy-teams.json'
  manifest.content.battleFields = 'content/battle-fields.json'
  manifest.assets.roles = { 'visual.standardColorTable': 'color.trial' }
  const catalog: AssetCatalogV1 = { version: 1, assets: {} }
  files['assets/index.json'] = catalog
  const add = async (
    id: string,
    kind: AssetKind,
    path: string,
    bytes: Uint8Array,
    mediaType = 'application/vnd.type-pal.rle',
  ) => {
    files[path] = bytes.slice().buffer
    catalog.assets[id] = {
      kind,
      path,
      mediaType,
      bytes: bytes.byteLength,
      sha256: await sha256Bytes(bytes),
      origin: { kind: 'generated' },
    }
  }
  const frames = encodeSpriteChunk(
    Array.from({ length: 11 }, () => ({
      width: 1,
      height: 1,
      pixels: new Uint8Array([1]),
      opaque: new Uint8Array([1]),
    })),
  )
  const compressed = await compressGzip(frames)
  await add('sprite.hero', 'sprite', 'assets/generated/hero.rle', compressed)
  await add('battle.hero', 'battle-sprite', 'assets/generated/fighter.rle', compressed)
  await add(
    palMagicEffectSpriteAssetId(0),
    'effect-sprite',
    'assets/generated/fire.rle',
    compressed,
  )
  const tile = encodeSpriteChunk([
    {
      width: 32,
      height: 15,
      pixels: new Uint8Array(480).fill(1),
      opaque: new Uint8Array(480).fill(1),
    },
  ])
  await add('tiles.trial', 'tileset', 'assets/generated/tiles.rle', await compressGzip(tile))
  await add(
    'color.trial',
    'color-table',
    'assets/generated/palette.json',
    new TextEncoder().encode(
      JSON.stringify({
        colors: Array.from({ length: 256 }, (_, value) => [value, value, value]),
        cycles: [],
      }),
    ),
    'application/json',
  )
  files['content/actors.json'] = [trialActor(100, 40, [])]
  files['content/sprites.json'] = [
    { id: 'sprite.hero', label: 'Hero', asset: 'sprite.hero', layout: { kind: 'static' } },
  ]
  files['content/tilesets.json'] = [
    { id: 'tiles', name: 'Tiles', category: 'fixture', asset: 'tiles.trial' },
  ]
  files['content/maps/map-001.json'] = {
    version: 4,
    width: 1,
    height: 1,
    tilesetRefs: ['tiles'],
    layers: [{ id: 'floor', name: 'Floor', tiles: [[0], [0]], sources: [[0], [0]] }],
    collision: [[0], [0]],
  }
  files['content/battle-sprites.json'] = [
    {
      id: 'battle.hero',
      label: 'Hero fighter',
      asset: 'battle.hero',
      profile: {
        kind: 'player-fighter',
        frames: {
          idle: 0,
          dying: 1,
          dead: 2,
          defend: 3,
          hurt: 4,
          preMagic: 5,
          magic: 6,
          attackWindup: 7,
          attackRush: 8,
          attackStrike: 9,
          steal: 10,
        },
        castEffectBase: 0,
        attackEffectBase: 0,
      },
    },
    {
      id: 'battle.slime',
      label: 'Enemy',
      asset: 'battle.hero',
      profile: {
        kind: 'enemy',
        idle: { start: 0, count: 1 },
        magic: { start: 1, count: 1 },
        attack: { start: 2, count: 1 },
        idleTicksPerFrame: 1,
        actTicksPerFrame: 0,
      },
    },
  ]
  const data = trialCatalogFixture()
  files['content/enemies.json'] = Object.values(data.enemiesById)
  files['content/enemy-teams.json'] = [data.enemyTeamsById.wolves]
  files['content/battle-fields.json'] = data.battleFields
  files['content/items.json'] = []
  files['content/skills.json'] = {
    skills: [{ ...data.skills.fire, id: 'trial-spark', name: 'skill.spark' }],
    levelUp: {},
  }
  files['content/locale.json'] = {
    'name.hero': 'Hero',
    'enemy.slime': 'Slime',
    'skill.spark': 'Spark',
  }
  return files
}

function inlineImageBytes(url: string): Uint8Array {
  const prefix = 'data:image/png;base64,'
  if (!url.startsWith(prefix)) throw new Error('Expected bundled fixture PNG')
  return Uint8Array.from(atob(url.slice(prefix.length)), (char) => char.charCodeAt(0))
}

export async function readyTrialFixture() {
  const files = await readyFiles()
  // A real bundled PNG, not generated/malformed bytes. It is not drawn by these nonvisual tests.
  const faceBytes = inlineImageBytes(faceImage)
  const faceHash = await sha256Bytes(faceBytes),
    facePath = 'assets/generated/trial-face.png'
  files[facePath] = faceBytes.slice().buffer
  const actors = validateActors(files['content/actors.json'])
  const hero = actors.find((actor) => actor.id === 'hero')
  if (!hero) throw new Error('fixture hero missing')
  hero.face = 'face.trial'
  files['content/actors.json'] = actors
  const catalog = validateAssetCatalog(files['assets/index.json'])
  catalog.assets['face.trial'] = {
    kind: 'face',
    path: facePath,
    mediaType: 'image/png',
    bytes: faceBytes.byteLength,
    sha256: faceHash,
    origin: { kind: 'generated' },
  }
  files['assets/index.json'] = catalog
  const original = memoryFileSource(files),
    binaryReads: string[] = []
  const hooks: { read?: (path: string) => void | Promise<void> } = {}
  const source = {
    ...original,
    readBytes: async (path: string, signal?: AbortSignal) => {
      binaryReads.push(path)
      await hooks.read?.(path)
      return original.readBytes(path, signal)
    },
  }
  const project = await loadCurrentProjectFrom(source)
  const config = trialConfig(
    [
      trialMember({
        mp: { kind: 'value', value: 20 },
        skills: { kind: 'replace', ids: ['trial-spark'] },
      }),
    ],
    { money: 100, music: { kind: 'silent' } },
  )
  const token = await assertProjectSaveReadable(source),
    revision = await battleTrialRevision(project)
  binaryReads.length = 0
  return { files, project, config, token, revision, binaryReads, hooks, faceHash, facePath }
}

/** Browser IO boundary only: valid small chrome responses, PNG IHDR dimensions and close tracking.
 * This does not claim pixel decoding, drawing, layout or visual acceptance. */
export function installTrialChromeHost(faceHash: string, onFaceCreated?: () => void) {
  const resources = new Map<string, Uint8Array>([
    [
      ENGINE_CHROME.fontBdf,
      new TextEncoder().encode(
        'STARTFONT 2.1\nFONT fixture\nSIZE 8 75 75\nFONTBOUNDINGBOX 8 8 0 0\nSTARTPROPERTIES 2\nFONT_ASCENT 8\nFONT_DESCENT 0\nENDPROPERTIES\nCHARS 1\nSTARTCHAR U+0041\nENCODING 65\nSWIDTH 500 0\nDWIDTH 8 0\nBBX 8 8 0 0\nBITMAP\n00\n18\n24\n42\n7E\n42\n42\n00\nENDCHAR\nENDFONT\n',
      ),
    ],
    [ENGINE_CHROME.dialogCursor, new TextEncoder().encode(cursorJson)],
  ])
  for (const slot of ENGINE_CHROME_UI_SLOTS)
    resources.set(engineChromeUiUrl(slot), inlineImageBytes(chromeImage))
  const bitmaps: {
    width: number
    height: number
    close: ReturnType<typeof vi.fn>
    face: boolean
  }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = input instanceof Request ? input.url : String(input),
        bytes = resources.get(url)
      if (!bytes) throw new Error(`unexpected chrome URL ${url}`)
      return new Response(bytes.slice().buffer)
    }),
  )
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(async (blob: Blob) => {
      const bytes = new Uint8Array(await blob.arrayBuffer())
      if (
        bytes.length < 24 ||
        bytes[0] !== 137 ||
        bytes[1] !== 80 ||
        bytes[2] !== 78 ||
        bytes[3] !== 71
      )
        throw new Error('fixture bitmap host requires real PNG bytes')
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
      const face = (await sha256Bytes(bytes)) === faceHash
      const bitmap = { width: view.getUint32(16), height: view.getUint32(20), close: vi.fn(), face }
      bitmaps.push(bitmap)
      if (face) onFaceCreated?.()
      return bitmap
    }),
  )
  return { bitmaps, restore: () => vi.unstubAllGlobals() }
}
