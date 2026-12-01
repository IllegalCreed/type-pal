// @vitest-environment jsdom
import { compressGzip, encodeSpriteChunk } from '@type-pal/reforge'
import { act } from 'react'
import { expect, test, vi } from 'vitest'
import { solidAtlasPng } from '../__tests__/png-fixtures.js'
import { waitForReact } from '../__tests__/react-io-wait.js'
import { AddActorCommand, CopyActorCommand, UpdateActorCommand } from '../core/actor-commands.js'
import { AddBattleSpriteCommand } from '../core/battle-sprite-asset-commands.js'
import { EditSession } from '../core/edit-session.js'
import { UpdateLocaleCommand } from '../core/locale-commands.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import { AddSpriteCommand } from '../core/sprite-asset-commands.js'
import { mountActorWorkbench } from './__tests__/actor-workbench-fixture.js'
import {
  createAssetSeedCommand,
  createAuthoringSession,
  dispatchFixtureCommands,
} from './__tests__/authoring-session-fixture.js'
import {
  buttonByLabel,
  catalogRowByTitle,
  chooseComboboxOption,
  clickButton,
  comboboxByAriaLabel,
  fieldControlByLabel,
} from './__tests__/dom-gestures.js'
import { seedImage } from './__tests__/static-image-fixtures.js'

test('人物换绑战斗精灵后，嵌入预览读取实际帧并跳转同一资源定义', async () => {
  const bundle = await createAuthoringSession('actor-battle-appearance')
  const { session, reader } = bundle
  const original = session.getState().battleSprites[0]
  if (original?.profile.kind !== 'player-fighter') throw new Error('starter fighter is missing')
  const record = reader.record(original.asset, 'battle-sprite')
  if (!record) throw new Error('starter battle sprite record is missing')
  const bytes = await reader.readBytes(original.asset, 'battle-sprite')
  await dispatchFixtureCommands(session, [
    new AddBattleSpriteCommand(
      {
        ...original,
        id: 'alternate-fighter',
        label: '备用战斗形象',
        profile: { ...original.profile, frames: { ...original.profile.frames, attackStrike: 4 } },
      },
      record,
      bytes,
      10,
    ),
  ])
  const onOpenBattleSprite = vi.fn()
  const { host } = await mountActorWorkbench(bundle, {
    focusSection: 'battle',
    onOpenBattleSprite,
  })
  const binding = host.querySelector('.actor-battle-sprite-binding')
  if (!binding) throw new Error('battle sprite binding is missing')
  const picker = comboboxByAriaLabel(binding, '角色战斗精灵')
  expect(fieldControlByLabel(binding, '战斗精灵')).toBe(picker)
  expect(picker.classList).not.toContain('ds-select--compact')
  const open = buttonByLabel(binding, '在资源库编辑')
  expect(open.classList).not.toContain('ds-button--compact')
  const help = buttonByLabel(binding, '战斗精灵说明')
  expect(document.getElementById(help.getAttribute('aria-describedby') ?? '')?.textContent).toBe(
    '这里只更换角色引用；帧、动作与源资源请在战斗精灵库管理。',
  )
  expect(host.querySelector('.actor-battle-appearance-preview input[type="file"]')).toBeNull()

  async function attackFrames(expected: string[]) {
    await waitForReact(() => {
      const preview = host.querySelector('[aria-label="战斗动作预览"]')
      expect(preview?.getAttribute('data-presentation')).toBe('embedded')
      const row = [...(preview?.querySelectorAll('.semantic-frame-row') ?? [])].find(
        (candidate) =>
          candidate.querySelector('.semantic-frame-row-label b')?.textContent === '普通攻击',
      )
      expect(row?.querySelector('.sprite-frame-cell.missing')).toBeNull()
      expect(
        [
          ...(row?.querySelectorAll('figure:not(.animated) .sprite-frame-cell-caption b') ?? []),
        ].map((frame) => frame.textContent),
      ).toEqual(expected)
    })
  }
  await attackFrames(['#7', '#8', '#9', '#0'])
  await chooseComboboxOption(picker, '备用战斗形象')
  expect(session.getState().actors[0]?.battler?.battleSprite).toBe('alternate-fighter')
  await attackFrames(['#7', '#8', '#4', '#0'])
  await clickButton(binding, '在资源库编辑')
  expect(onOpenBattleSprite).toHaveBeenCalledExactlyOnceWith('alternate-fighter')
  assertProjectSaveValid(session.getState())
})

test('行走精灵绑定提供资源库入口，并在更换、撤销和重做时使用对应定义', async () => {
  const bundle = await createAuthoringSession('actor-world-appearance')
  const bytes = await compressGzip(
    encodeSpriteChunk([
      {
        width: 2,
        height: 2,
        pixels: new Uint8Array(4).fill(10),
        opaque: new Uint8Array(4).fill(1),
      },
    ]),
  )
  const asset = await createAssetSeedCommand({
    id: 'sprite.authoring-alternate',
    kind: 'sprite',
    extension: 'rle',
    mediaType: 'application/vnd.type-pal.rle',
    directory: 'sprites',
    label: '备用行走图像',
    ref: 'alternate.rle',
    bytes,
  })
  const { session, reader } = bundle
  await dispatchFixtureCommands(session, [
    new AddSpriteCommand(
      { id: 'alternate', label: '备用行走图', asset: asset.id, layout: { kind: 'static' } },
      asset.record,
      Uint8Array.from(bytes).buffer,
    ),
  ])
  const onOpenSprite = vi.fn()
  const read = vi.spyOn(reader, 'readBytes')
  const { host } = await mountActorWorkbench(bundle, { focusSection: 'appearance', onOpenSprite })
  const binding = host.querySelector('.actor-world-sprite-binding')
  if (!binding) throw new Error('world sprite binding is missing')
  const picker = fieldControlByLabel(binding, '行走精灵')
  expect(picker.textContent).toContain('占位主角')
  expect(picker.classList).not.toContain('ds-select--compact')
  const help = buttonByLabel(binding, '行走精灵说明')
  expect(document.getElementById(help.getAttribute('aria-describedby') ?? '')?.textContent).toBe(
    '这里只更换角色引用；帧、布局与动作请在资源库编辑。',
  )
  expect(host.querySelector('.actor-frame-card input[type="file"]')).toBeNull()
  await chooseComboboxOption(picker, '备用行走图')
  await waitForReact(() => expect(read).toHaveBeenCalledWith(asset.id, 'sprite'))
  expect(session.getState().actors[0]?.spriteId).toBe('alternate')
  expect(picker.textContent).toContain('alternate')
  await clickButton(binding, '在资源库编辑')
  expect(onOpenSprite).toHaveBeenCalledExactlyOnceWith('alternate')
  await act(async () => expect(session.undo()).toBe(true))
  expect(session.getState().actors[0]?.spriteId).toBe('hero')
  await act(async () => expect(session.redo()).toBe(true))
  expect(session.getState().actors[0]?.spriteId).toBe('alternate')
  assertProjectSaveValid(session.getState())
})

test('作者发现损坏的行走精灵绑定时能在界面修复真实引用', async () => {
  const bundle = await createAuthoringSession('actor-broken-image-binding')
  const legal = bundle.session.getState()
  // Model a broken author record after an external edit. The normal command rejects this input.
  const session = new EditSession({
    ...legal,
    actors: legal.actors.map((actor) => ({ ...actor, spriteId: 'missing-sprite' })),
  })
  expect(() => assertProjectSaveValid(session.getState())).toThrow('missing-sprite')
  const onOpenSprite = vi.fn()
  const { host } = await mountActorWorkbench(
    { ...bundle, session },
    { focusSection: 'appearance', onOpenSprite },
  )
  const binding = host.querySelector('.actor-world-sprite-binding')
  if (!binding) throw new Error('world sprite binding is missing')
  const picker = fieldControlByLabel(binding, '行走精灵')
  expect(picker.textContent).toContain('missing-sprite')
  expect(picker.textContent).toContain('当前引用缺失')
  expect(buttonByLabel(binding, '在资源库编辑').disabled).toBe(true)
  await chooseComboboxOption(picker, '占位主角')
  expect(session.getState().actors[0]?.spriteId).toBe('hero')
  assertProjectSaveValid(session.getState())
  await clickButton(binding, '在资源库编辑')
  expect(onOpenSprite).toHaveBeenCalledExactlyOnceWith('hero')
  await act(async () => expect(session.undo()).toBe(true))
  expect(session.getState().actors[0]?.spriteId).toBe('missing-sprite')
  expect(buttonByLabel(binding, '在资源库编辑').disabled).toBe(true)
})

test('小头像的实际字节用于人物目录与标题，立绘不替代未绑定的头像', async () => {
  const bundle = await createAuthoringSession('actor-portrait-and-avatar')
  const { session } = bundle
  const face = await seedImage(session, {
    id: 'face.hero',
    kind: 'face',
    png: solidAtlasPng(12, 12, [[255, 0, 0, 255]]).bytes,
  })
  await seedImage(session, {
    id: 'portrait.guard',
    kind: 'portrait',
    png: solidAtlasPng(16, 16, [[0, 0, 255, 255]]).bytes,
  })
  await dispatchFixtureCommands(session, [
    new UpdateLocaleCommand('name.guard', '守护者'),
    new CopyActorCommand('hero', 'guard', 'name.guard'),
    new UpdateLocaleCommand('name.npc', '路人'),
    new AddActorCommand({ id: 'npc', name: 'name.npc', spriteId: 'hero' }),
    new UpdateActorCommand('hero', { face: 'face.hero' }),
    new UpdateActorCommand('guard', { portraits: { default: 'portrait.guard' } }),
  ])
  assertProjectSaveValid(session.getState())
  const imageBlobs = new Map<string, Blob>()
  let nextUrlId = 0
  vi.stubGlobal(
    'URL',
    class extends URL {
      static override createObjectURL(blob: Blob) {
        const url = `blob:actor-thumbnail-${++nextUrlId}`
        imageBlobs.set(url, blob)
        return url
      }

      static override revokeObjectURL(url: string) {
        imageBlobs.delete(url)
      }
    },
  )
  const { host } = await mountActorWorkbench(bundle)
  const renderedFaces = () => [
    ...host.querySelectorAll<HTMLImageElement>('.actor-avatar--face img'),
  ]
  await waitForReact(() => expect(renderedFaces()).toHaveLength(2))
  for (const { src } of renderedFaces()) {
    const bytes = await imageBlobs.get(src)?.arrayBuffer()
    expect(bytes).toEqual(face.bytes)
  }
  expect(catalogRowByTitle(host, '路人').querySelector('.actor-avatar')?.textContent).toBe('👤')
  await act(async () => catalogRowByTitle(host, '守护者').click())
  expect(host.querySelector('.actor-avatar--hero.actor-avatar--fallback')?.textContent).toBe('🧑')
  expect(host.querySelector('.actor-avatar--hero img')).toBeNull()
})
