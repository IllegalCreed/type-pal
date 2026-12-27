// @vitest-environment jsdom
import {
  emptyWorldScriptState,
  palMagicEffectSpriteAssetId,
  type SkillAnimation,
  validateBattleFields,
} from '@type-pal/content'
import { afterEach, expect, test, vi } from 'vitest'
import { installBattleBackgroundCanvas } from '../__tests__/battle-background-canvas.js'
import { battleHostFixture } from '../__tests__/battle-host-fixture.js'
import { indexedBackgroundPng } from '../__tests__/indexed-background-fixture.js'
import { correctionRuntime } from '../__tests__/pal-corrections-harness.js'
import { restoredWorld } from '../__tests__/pal-interaction-fixture.js'
import { sha256Bytes } from '../hash.js'
import { compressGzip, encodeSpriteChunk, loadStandardPalette } from '../index.js'
import { palScene } from '../pal-scene-fixture.js'
import { loadCurrentProjectFrom } from '../project-loader.js'
import { projectItemsView } from '../runtime-project-view.js'
import type { BattleLaunchOptions, BattlePreparationPorts } from './battle-launch-preparation.js'
import { BattleLaunchPreparation } from './battle-launch-preparation.js'

const backdropPath = 'assets/generated/bg.wave.png'

let f: Awaited<ReturnType<typeof battleHostFixture>> | undefined
afterEach(async () => {
  await f?.close()
  f = undefined
})

async function fieldedFixture(
  animation: Pick<SkillAnimation, 'speed' | 'effectTimes'> = {},
  scene?: ReturnType<BattlePreparationPorts['readScene']>,
) {
  const fixture = await battleHostFixture({ scenario: { withBattleMusic: true } })
  f = fixture
  // 战场表 + 背景 + 投掷法术呈现物品 + 对应特效精灵。
  const manifest = fixture.fixture.files['manifest.json'] as {
    content: Record<string, unknown>
  }
  manifest.content.battleFields = 'content/battle-fields.json'
  const fields = [
    {
      id: 7,
      name: 'Wave field',
      screenWave: 128,
      magicEffect: { wind: 0, thunder: 0, water: 0, fire: 0, earth: 0 },
      background: 'bg.wave',
    },
  ]
  validateBattleFields(fields)
  fixture.fixture.files['content/battle-fields.json'] = fields
  const catalog = structuredClone(fixture.fixture.project.assetCatalog)
  const battleMusic = catalog.assets['battle-music']
  if (!battleMusic) throw new Error('missing battle music fixture')
  const musicBytes = fixture.fixture.binaries.get(battleMusic.path)
  if (!musicBytes) throw new Error('missing MIDI fixture bytes')
  const encounterMusicPath = 'assets/generated/encounter-music.mid'
  fixture.fixture.binaries.set(encounterMusicPath, musicBytes.slice())
  catalog.assets['encounter-music'] = { ...battleMusic, path: encounterMusicPath }
  const indices = new Uint8Array(320 * 200).fill(5)
  indices[1] = 27
  indices[indices.length - 1] = 41
  const bgBytes = indexedBackgroundPng(320, 200, indices)
  fixture.fixture.binaries.set(backdropPath, bgBytes)
  installBattleBackgroundCanvas(bgBytes)
  catalog.assets['bg.wave'] = {
    kind: 'battle-background',
    path: backdropPath,
    mediaType: 'image/png',
    bytes: bgBytes.byteLength,
    sha256: await sha256Bytes(bgBytes),
    origin: { kind: 'generated' },
  }
  const frames = encodeSpriteChunk(
    Array.from({ length: 4 }, () => ({
      width: 1,
      height: 1,
      pixels: new Uint8Array([1]),
      opaque: new Uint8Array([1]),
    })),
  )
  const compressed = await compressGzip(frames)
  fixture.fixture.binaries.set('assets/generated/fire.0.rle', compressed)
  catalog.assets[palMagicEffectSpriteAssetId(0)] = {
    kind: 'effect-sprite',
    path: 'assets/generated/fire.0.rle',
    mediaType: 'application/vnd.type-pal.rle',
    bytes: compressed.byteLength,
    sha256: await sha256Bytes(compressed),
    origin: { kind: 'generated' },
  }
  fixture.fixture.files['assets/index.json'] = catalog
  const items = [
    {
      // battleHostFixture 的开局背包引用 tonic，保留其定义。
      id: 'tonic',
      name: 'tonic',
      desc: [],
      buyPrice: 0,
      sellPrice: 0,
      sellable: false,
      use: { target: 'oneAlly', consuming: true, effects: [{ kind: 'healHp', amount: 10 }] },
    },
    {
      id: 'vial',
      name: 'vial',
      desc: [],
      buyPrice: 1,
      sellPrice: 0,
      sellable: false,
      throw: {
        target: 'oneEnemy',
        effects: [{ kind: 'fixedDamage', amount: 5 }],
        presentation: { kind: 'magic', animation: { effectSprite: 0, ...animation } },
      },
    },
  ]
  fixture.fixture.files['content/items.json'] = items
  fixture.fixture.project = await loadCurrentProjectFrom(fixture.fixture.source)
  fixture.replaceWorld()
  const world = fixture.world()
  world.inventory = [{ itemId: 'vial', count: 2 }]
  // battleHostFixture 的 prep 在旧 content 上构造；用重载后的 content 重建本测专用 prep。
  const project = fixture.fixture.project
  const palette = await loadStandardPalette(project.assetBase)
  const battleContent = { ...project, items: projectItemsView(project.items) }
  const loadedInputs = {
    actors: battleContent.actorsById,
    enemies: battleContent.enemiesById,
    items: battleContent.items,
  }
  const before = structuredClone(loadedInputs)
  const prep = new BattleLaunchPreparation(
    battleContent,
    {
      assetBase: project.assetBase,
      reader: project.assetResolver,
      imageCache: project.imageCache,
      spriteCache: project.battleSpriteCache,
      soundRoles: project.manifest.assets.roles,
      portraits: new Map(),
      faces: new Map(),
      palette: () => palette,
      chrome: { glyphs: { has: () => false, get: () => undefined } },
      sfx: fixture.sfx,
      loadEffect: async () => undefined,
    },
    {
      readWorld: () => world,
      readScene: () => scene ?? project.entryScene,
      debugLeaders: () => ({ dualLeader: null, allLeader: null }),
    },
  )
  return {
    ...fixture,
    prep,
    assertInputs() {
      fixture.assertInputs()
      expect(loadedInputs).toEqual(before)
    },
  }
}

test('遭遇指定的配乐优先于工程默认曲目', async () => {
  const fixture = await fieldedFixture()
  const options: BattleLaunchOptions = { music: 'encounter-music' }
  const selected: string[] = []
  expect(fixture.fixture.project.manifest.assets.roles['audio.defaultBattleMusic']).toBe(
    'battle-music',
  )
  const prepared = await fixture.prep
    .prepare(
      'encounter',
      options,
      new AbortController().signal,
      () => {},
      vi.fn(),
      (track) => {
        selected.push(track)
      },
    )
    .then((result) => ({ ...result, ...result.commit() }))
  expect(prepared.battleTrack).toBe('encounter-music')
  expect(selected).toEqual(['encounter-music'])
  fixture.assertInputs()
})

test('隐龙窟普通战斗随蛇妖男触发进度选曲，单场指定曲目仍优先', async () => {
  const { id, battleMusic, battleMusicStage } = palScene('s041')
  const fixture = await fieldedFixture({}, { id, battleMusic, battleMusicStage })
  const world = fixture.world()
  const prepare = async (options: BattleLaunchOptions = {}) => {
    const result = await fixture.prep.prepare(
      'encounter',
      options,
      new AbortController().signal,
      () => {},
      vi.fn(),
    )
    return result.battleTrack
  }
  expect(await prepare()).toBe('battle-music')
  expect(await prepare({ music: 'music.pal.039' })).toBe('music.pal.039')
  const script = emptyWorldScriptState()
  world.script = script
  const cursor = { behavior: 'default', at: { kind: 'stage' as const, stage: 'legacy-002' } }
  script.behaviors.entities = { s041: { e671: { trigger: { cursor } } } }
  const before = structuredClone(script)
  expect(await prepare()).toBe('music.pal.040')
  expect(await prepare({ music: null })).toBeNull()
  expect(script).toEqual(before)
  fixture.assertInputs()
})

test('血池的普通遭遇在赤鬼王触发提交后换曲，首领显式选曲不受影响', async () => {
  const { id, battleMusic, battleMusicStage } = palScene('s059')
  const fixture = await fieldedFixture({}, { id, battleMusic, battleMusicStage })
  const world = fixture.world()
  const script = emptyWorldScriptState()
  world.script = script
  const prepare = async (options: BattleLaunchOptions = {}) => {
    const result = await fixture.prep.prepare(
      'encounter',
      options,
      new AbortController().signal,
      () => {},
      vi.fn(),
    )
    return result.battleTrack
  }
  const cursor = { behavior: 'default', at: { kind: 'stage' as const, stage: 'initial' } }
  script.behaviors.entities = { s059: { e1048: { auto: { cursor } } } }
  // The ambient animation has its own cursor from the moment the pool opens.
  expect(await prepare()).toBe('music.pal.045')
  expect(await prepare({ music: 'music.pal.044' })).toBe('music.pal.044')
  script.behaviors.entities = { s059: { e1048: { trigger: { cursor } } } }
  const before = structuredClone(script)
  expect(await prepare()).toBe('music.pal.039')
  expect(await prepare({ music: null })).toBeNull()
  expect(script).toEqual(before)
  fixture.assertInputs()
})

test.each([
  '走出山洞',
  '土灵珠',
] as const)('山口洞道首次进洞保留 040，经%s抵达山道再返回才用 037', async (path) => {
  const { id, battleMusic, battleMusicStage } = palScene('s070')
  const fixture = await fieldedFixture({}, { id, battleMusic, battleMusicStage })
  const route = correctionRuntime(id)
  const track = async () => {
    const request = await fixture.prep.prepare(
      'encounter',
      {},
      new AbortController().signal,
      () => {},
      vi.fn(),
    )
    return request.battleTrack
  }
  expect(await track()).toBe('music.pal.040')
  // The same exit is also reachable without stepping on e1379.
  if (path === '走出山洞') {
    expect(await route.activate('e1379')).toBe(true)
  } else {
    expect(
      await route.runtime.runSceneHook(palScene(id), 'onTeleport', { signal: route.signal }),
    ).toBe(true)
    expect(route.world.script?.behaviors.entities?.[id]?.e1379?.trigger?.cursor).toBeUndefined()
  }
  expect(route.effects.find((command) => command.kind === 'loadScene')?.scene).toBe('s068')
  const saved = await restoredWorld(route.world, 's068')
  fixture.world().script = saved.script
  expect(await track()).toBe('music.pal.037')
  fixture.assertInputs()
})

test('战场背景、常驻波幅与背包投掷特效在开战前备齐', async () => {
  const fixture = await fieldedFixture()
  const options: BattleLaunchOptions = { fieldId: 7 }
  const prepared = await fixture.prep
    .prepare('encounter', options, new AbortController().signal, () => {}, vi.fn())
    .then((result) => ({ ...result, ...result.commit() }))
  expect(prepared.sessionOptions.fieldWave).toBe(128)
  expect(prepared.sessionAssets.bg).toBeTruthy()
  const indexed = prepared.sessionAssets.bgIndexed
  expect(indexed?.w).toBe(320)
  expect(indexed?.h).toBe(200)
  expect(indexed?.indices.length).toBe(320 * 200)
  expect([indexed?.indices[0], indexed?.indices[1], indexed?.indices.at(-1)]).toEqual([5, 27, 41])
  // 背包投掷物品的 magic 呈现 → fire chunk 0 已加载。
  expect(prepared.sessionAssets.fireSprites?.[0]?.frames).toHaveLength(4)
  fixture.assertInputs()
})

test('工程未提供默认战场时不加载战场背景', async () => {
  const fixture = await fieldedFixture()
  const readBytes = vi.spyOn(fixture.fixture.source, 'readBytes')
  const prepared = await fixture.prep
    .prepare('encounter', undefined, new AbortController().signal, () => {}, vi.fn())
    .then((result) => ({ ...result, ...result.commit() }))
  expect(prepared.sessionOptions.fieldWave).toBe(0)
  expect(prepared.sessionAssets.bg).toBeUndefined()
  expect(prepared.sessionAssets.bgIndexed).toBeUndefined()
  expect(readBytes).not.toHaveBeenCalledWith(backdropPath)
  fixture.assertInputs()
})

test.each([
  { animation: { speed: -4, effectTimes: 256 }, expected: '1028 帧超过 1024 帧' },
  { animation: { speed: 746 }, expected: '30040 毫秒超过 30000 毫秒' },
])('battle preparation rejects a throw exceeding its decoded FIRE budget: $expected', async ({
  animation,
  expected,
}) => {
  const fixture = await fieldedFixture(animation)
  await expect(
    fixture.prep.prepare('encounter', undefined, new AbortController().signal, () => {}, vi.fn()),
  ).rejects.toThrow(`物品 "vial" 的投掷特效: ${expected}`)
  expect(fixture.host.active).toBeNull()
  expect(fixture.world().inventory).toEqual([{ itemId: 'vial', count: 2 }])
})

test.each([
  { speed: -4, effectTimes: 255 },
  { speed: 745 },
])('battle preparation accepts a throw at the exact FIRE limit with $speed speed', async (animation) => {
  const fixture = await fieldedFixture(animation)
  const ready = await fixture.prep.prepare(
    'encounter',
    undefined,
    new AbortController().signal,
    () => {},
    vi.fn(),
  )
  expect(ready.commit().sessionAssets.fireSprites?.[0]?.frames).toHaveLength(4)
})
