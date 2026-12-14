import { expect, test } from 'vitest'
import { audioProjectAssetFixture, spriteAssetRecord } from './__tests__/asset-catalog-fixtures.js'
import { expectAcceptsUnchanged, expectRejectUnchanged } from './__tests__/validation-assertions.js'
import { validateAssetCatalog } from './asset.js'
import type { SpriteDef } from './sprite.js'
import { validateSprites } from './validate.js'

const spriteId = 'sprite.guide'
const soundId = 'sound.pal.045'
const catalogInput = () => ({
  version: 1,
  assets: {
    [spriteId]: spriteAssetRecord(spriteId),
    ...audioProjectAssetFixture().catalog.assets,
  },
})

function sprite(): SpriteDef {
  return { id: 'guide', asset: spriteId, label: '向导', layout: { kind: 'static' } }
}

function action() {
  return {
    label: '招手',
    order: 0,
    loopFrom: 0,
    steps: [{ frame: 0, durationMs: 100, cues: [{ kind: 'sound' as const, asset: soundId }] }],
  }
}

test('retains a directional definition and its authored sound cue with valid catalog records', () => {
  const input = {
    ...sprite(),
    layout: { kind: 'directional', framesPerDir: 2 },
    poses: { wave: action() },
  } satisfies SpriteDef
  expect(validateSprites([input], validateAssetCatalog(catalogInput()))).toEqual([input])
})

test.each([
  [{ kind: 'directional' }, 'directional 缺 framesPerDir(number)'],
  [{ kind: 'directional', framesPerDir: 0 }, 'directional framesPerDir 期望正整数'],
  [{ kind: 'directional', framesPerDir: -1 }, 'directional framesPerDir 期望正整数'],
  [{ kind: 'directional', framesPerDir: 1.5 }, 'directional framesPerDir 期望正整数'],
  [{ kind: 'loop' }, 'kind 非法("loop")'],
])('rejects invalid persisted sprite layout %j', (layout, reason) => {
  expectRejectUnchanged(validateSprites, [{ ...sprite(), layout }], `sprites[0].layout: ${reason}`)
})

test('requires the definition asset to be a registered sprite', () => {
  const catalog = validateAssetCatalog(catalogInput())
  expect(validateSprites([sprite()], catalog)).toEqual([sprite()])
  const validate = (input: unknown) => validateSprites(input, catalog)
  expectRejectUnchanged(
    validate,
    [{ ...sprite(), asset: 'sprite.missing' }],
    'sprites[0].asset: AssetId "sprite.missing" 不在 catalog',
  )
  expectRejectUnchanged(
    validate,
    [{ ...sprite(), asset: 'music.pal.002' }],
    'sprites[0].asset: AssetId "music.pal.002" 期望 sprite，实际 music',
  )
})

test.each([
  {
    name: 'sprite asset',
    input: { ...sprite(), asset: 'constructor' },
    declared: () => spriteAssetRecord('constructor'),
    path: 'sprites[0].asset',
  },
  {
    name: 'action cue',
    input: {
      ...sprite(),
      poses: {
        wave: {
          ...action(),
          steps: [{ frame: 0, durationMs: 100, cues: [{ kind: 'sound', asset: 'constructor' }] }],
        },
      },
    },
    declared: () => audioProjectAssetFixture().catalog.assets[soundId],
    path: 'sprites[0].poses["wave"].steps[0].cues[0].asset',
  },
])('$name distinguishes a missing key from a declared asset of the same name', ({
  input,
  declared,
  path,
}) => {
  const base = catalogInput()
  const missing = validateAssetCatalog(base)
  const catalog = validateAssetCatalog({
    ...base,
    assets: { ...base.assets, constructor: declared() },
  })
  expectAcceptsUnchanged((value) => validateSprites(value, catalog), [input])
  expectRejectUnchanged(
    (value) => validateSprites(value, missing),
    [input],
    `${path}: AssetId "constructor" 不在 catalog`,
  )
})

test('rejects a numeric sprite address in a valid current definition', () => {
  expectRejectUnchanged(
    validateSprites,
    [{ ...sprite(), spriteNum: 3 }],
    'sprites[0].spriteNum: 已退役；请升级为 asset AssetId',
  )
})

test('rejects a non-array sprite registry', () => {
  expectRejectUnchanged(validateSprites, {}, 'sprites: 期望数组')
})

test.each(['asset', 'layout'] as const)('requires the sprite %s field', (key) => {
  const { [key]: _missing, ...input } = sprite()
  expectRejectUnchanged(validateSprites, [input], `sprites[0]: 缺键 "${key}"`)
})

test('rejects repeated sprite identities', () => {
  const first = sprite()
  expectRejectUnchanged(
    validateSprites,
    [first, { ...sprite(), label: '分身' }],
    'sprites[1]: 重复 id "guide"',
  )
})

test('rejects a retired physical path and an empty asset identity', () => {
  expectRejectUnchanged(
    validateSprites,
    [{ ...sprite(), path: 'assets/sprites/guide.rle' }],
    'sprites[0].path: 已退役；物理路径只能来自 assets/index.json',
  )
  expectRejectUnchanged(
    validateSprites,
    [{ ...sprite(), asset: '' }],
    'sprites[0].asset: 期望非空 AssetId',
  )
})

test.each([
  [{ steps: [] }, '.steps: 期望非空数组'],
  [{ loopFrom: 1 }, '.loopFrom: 期望小于 steps.length 的非负整数'],
  [{ label: ' ' }, '.label: 期望非空 string'],
  [{ mode: 'loop' }, '.mode: 未知字段'],
  [{ steps: [{ frame: 0, durationMs: 0 }] }, '.steps[0].durationMs: 期望正整数'],
])('rejects an invalid action field %j', (patch, reason) => {
  expectRejectUnchanged(
    validateSprites,
    [{ ...sprite(), poses: { wave: { ...action(), ...patch } } }],
    `sprites[0].poses["wave"]${reason}`,
  )
})

test.each([
  [{ kind: 'fade', asset: soundId }, '.kind: 首期只允许 sound'],
  [{ kind: 'sound', asset: 'sound.missing' }, '.asset: AssetId "sound.missing" 不在 catalog'],
])('reports the exact field of an invalid sprite action cue %j', (cue, reason) => {
  const catalog = validateAssetCatalog(catalogInput())
  const motion = action()
  const [step] = motion.steps
  expectRejectUnchanged(
    (input) => validateSprites(input, catalog),
    [{ ...sprite(), poses: { wave: { ...motion, steps: [{ ...step, cues: [cue] }] } } }],
    `sprites[0].poses["wave"].steps[0].cues[0]${reason}`,
  )
})
