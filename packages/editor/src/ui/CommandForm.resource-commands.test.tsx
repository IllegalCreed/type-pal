// @vitest-environment jsdom
import { validateCurrentManifestStartup } from '@type-pal/content'
import { expect, test, vi } from 'vitest'
import { encodeWavPcm16, midiSmf0 } from '../__tests__/audio-fixtures.js'
import { readPackagedSoundfont } from '../__tests__/packaged-soundfont.js'
import {
  choose,
  click,
  commandForm,
  input,
  row,
} from './__tests__/script-command-dialog-fixture.js'
import { addCommandProjectAsset } from './__tests__/script-command-project-assets.js'

async function soundProject(files: Record<string, unknown>) {
  for (const { id, label, sample } of [
    { id: 'sound-bell', label: '铃声', sample: 0.25 },
    { id: 'sound-drum', label: '鼓点', sample: 0.5 },
  ]) {
    await addCommandProjectAsset(files, {
      id,
      label,
      kind: 'sound',
      extension: 'wav',
      mediaType: 'audio/wav',
      bytes: encodeWavPcm16([0, sample, 0]),
    })
  }
}

async function musicProject(files: Record<string, unknown>) {
  for (const { id, label, note } of [
    { id: 'music-theme', label: '主题曲', note: 60 },
    { id: 'music-battle', label: '战斗曲', note: 67 },
  ]) {
    await addCommandProjectAsset(files, {
      id,
      label,
      kind: 'music',
      extension: 'mid',
      mediaType: 'audio/midi',
      bytes: midiSmf0([{ tick: 0, length: 48, note, velocity: 100 }]),
    })
  }
  const soundfont = 'soundfont-test'
  await addCommandProjectAsset(files, {
    id: soundfont,
    kind: 'soundfont',
    label: '项目音色库',
    extension: 'sf3',
    mediaType: 'audio/sf3',
    bytes: await readPackagedSoundfont(),
  })
  const { manifest } = validateCurrentManifestStartup(files['manifest.json'])
  files['manifest.json'] = {
    ...manifest,
    assets: {
      ...manifest.assets,
      roles: {
        ...manifest.assets.roles,
        'audio.midiSoundfont': soundfont,
        'audio.defaultBattleMusic': 'music-battle',
        'audio.bossVictoryMusic': 'music-theme',
        'audio.normalVictoryMusic': 'music-theme',
        'audio.openingMenuMusic': 'music-theme',
      },
    },
  }
}

test('选中合法音效时，资源库导航与提交使用同一资产 ID', async () => {
  const onOpenSound = vi.fn()
  const form = await commandForm(
    { kind: 'playSound', asset: 'sound-bell' },
    { prepareProject: soundProject, onOpenSound },
  )
  expect(row('音效').textContent).toContain('铃声 (sound-bell)')
  await choose('音效', '鼓点 (sound-drum)')
  await click('在音效库打开 sound-drum')
  expect(onOpenSound).toHaveBeenCalledExactlyOnceWith('sound-drum')
  await form.finish({ kind: 'playSound', asset: 'sound-drum' })
})

test('悬空音效显示问题原因，并可改绑合法音效', async () => {
  const form = await commandForm(
    { kind: 'playSound', asset: 'sound-missing' },
    { prepareProject: soundProject },
  )
  expect(row('音效').textContent).toContain('sound-missing（缺失或类型错误）')
  await choose('音效', '铃声 (sound-bell)')
  await form.finish({ kind: 'playSound', asset: 'sound-bell' })
})

test('从加载后的 MIDI 目录选另一首曲目，以实际资产 ID 提交', async () => {
  const form = await commandForm(
    { kind: 'playMusic', asset: 'music-theme' },
    { prepareProject: musicProject },
  )
  expect(row('音乐').textContent).toContain('主题曲 (music-theme)')
  await choose('音乐', '战斗曲 (music-battle)')
  await form.finish({ kind: 'playMusic', asset: 'music-battle' })
})

test.each([
  { kind: 'playSound', asset: 'sound-missing', label: '音效' },
  { kind: 'playMusic', asset: 'music-missing', label: '音乐' },
] as const)('空目录的 $label 占位项不能覆盖已有引用', async ({ kind, asset, label }) => {
  const form = await commandForm({ kind, asset })
  await choose(label, `项目没有可用${label}`)
  expect(row(label).textContent).toContain(asset)
  await form.finishUnchanged()
})

test('真实氛围目录允许按名称选择并提交稳定 ID', async () => {
  const form = await commandForm(
    { kind: 'setAmbience', ambience: 'night' },
    {
      prepareProject: (files) => {
        const { manifest } = validateCurrentManifestStartup(files['manifest.json'])
        const ambiencePath = 'content/ambiences.json'
        files['manifest.json'] = {
          ...manifest,
          content: { ...manifest.content, ambiences: ambiencePath },
        }
        files[ambiencePath] = [
          { id: 'night', name: '夜晚', tint: [117, 230, 255] },
          { id: 'dusk', name: '黄昏', tint: [255, 150, 80] },
        ]
      },
    },
  )
  expect(row('氛围').textContent).toContain('夜晚')
  await choose('氛围', '黄昏')
  await input('渐变等待（毫秒）', 3200)
  await form.finish({ kind: 'setAmbience', ambience: 'dusk', fadeMs: 3200 })
})

test('取消氛围渐变等待时保留目标并移除显式时长', async () => {
  const form = await commandForm({ kind: 'setAmbience', ambience: 'dusk', fadeMs: 3200 })
  expect(row('渐变等待（毫秒）').querySelector('input')?.value).toBe('3200')
  await input('渐变等待（毫秒）', 0)
  await form.finish({ kind: 'setAmbience', ambience: 'dusk' })
})

test('没有氛围目录时可编辑原有脚本草稿中的文本 ID', async () => {
  const form = await commandForm({ kind: 'setAmbience', ambience: 'legacy-007' })
  expect(row('氛围').querySelector('input')?.value).toBe('legacy-007')
  await input('氛围', 'underwater')
  // The authoring field edits the shape; save preflight checks the reference.
  await form.finish({ kind: 'setAmbience', ambience: 'underwater' })
})

test('空店铺表沿现有数值身份输入，模式与店铺号一起提交', async () => {
  const form = await commandForm({ kind: 'openShop', shop: 3, mode: 'buy' }, { shops: [] })
  expect(row('店铺').querySelector('[role="combobox"]')).toBeNull()
  expect(row('店铺').querySelector('input')?.value).toBe('3')
  await choose('模式', '卖(当铺收购)')
  await input('店铺', 7)
  await form.finish({ kind: 'openShop', shop: 7, mode: 'sell' })
})

test('shop selection serializes numeric identity and changes buy to sell', async () => {
  const f = await commandForm({ kind: 'openShop', shop: 2, mode: 'buy' })
  await choose('店铺', '店 9(0 货)')
  await choose('模式', '卖(当铺收购)')
  await f.finish({ kind: 'openShop', shop: 9, mode: 'sell' })
})
