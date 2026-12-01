// @vitest-environment jsdom

import { act } from 'react'
import { describe, expect, test } from 'vitest'
import { solidAtlasPng } from '../__tests__/png-fixtures.js'
import { choose, click, commandForm, row } from './__tests__/script-command-dialog-fixture.js'

import { addCommandProjectAsset } from './__tests__/script-command-project-assets.js'

describe('作者指令的角色形象', () => {
  test('actor and sprite selectors commit stable identities rather than display labels', async () => {
    const f = await commandForm({ kind: 'setActorSprite', actor: 'hero', sprite: 'hero' })
    await choose('角色', '队员2')
    await choose('大世界精灵', '备用精灵')
    await f.finish({ kind: 'setActorSprite', actor: 'ally-2', sprite: 'alternate' })
  })
  test('adding an appearance override and then clearing it preserves the other override', async () => {
    const f = await commandForm({
      kind: 'setActorAppearance',
      actor: 'hero',
      battleSprite: 'starter-fighter',
    })
    await choose('大世界精灵', '备用精灵')
    await click('不修改')
    await choose('角色', '队员2')
    await f.finish({
      kind: 'setActorAppearance',
      actor: 'ally-2',
      battleSprite: 'starter-fighter',
      spriteId: undefined,
    })
  })
  test('battle appearance can be cleared while world sprite remains explicit', async () => {
    const f = await commandForm({
      kind: 'setActorAppearance',
      actor: 'hero',
      spriteId: 'hero',
      battleSprite: 'starter-fighter',
    })
    await click('打开战斗精灵 starter-fighter')
    expect(f.onOpenBattleSprite).toHaveBeenCalledExactlyOnceWith('starter-fighter')
    await choose('战斗形象', '（不改战斗形象）')
    await f.finish({
      kind: 'setActorAppearance',
      actor: 'hero',
      spriteId: 'hero',
      battleSprite: undefined,
    })
  })
  test('appearance profile picker accepts only player fighter definitions', async () => {
    const f = await commandForm({ kind: 'setActorAppearance', actor: 'hero', spriteId: 'hero' })
    const picker = row('战斗形象').querySelector<HTMLButtonElement>('[role="combobox"]')
    if (!picker) throw new Error('missing appearance picker')
    await act(async () => picker.click())
    const options = [...document.querySelectorAll('[role="option"]')].map((e) => e.textContent)
    expect(options.some((text) => text?.includes('starter-fighter'))).toBe(true)
    expect(options.some((text) => text?.includes('dummy-fighter'))).toBe(false)
    expect(f.context.battleSprites.some((definition) => definition.id === 'dummy-fighter')).toBe(
      true,
    )
    await choose('战斗形象', '占位主角战斗形象')
    await f.finish({
      kind: 'setActorAppearance',
      actor: 'hero',
      spriteId: 'hero',
      battleSprite: 'starter-fighter',
    })
  })
})

async function loadPortraitChoices(files: Record<string, unknown>) {
  for (const { id, label, shade } of [
    { id: 'author-portrait-calm', label: '沉静', shade: 70 },
    { id: 'author-portrait-firm', label: '坚毅', shade: 180 },
  ]) {
    await addCommandProjectAsset(files, {
      id,
      label,
      kind: 'portrait',
      extension: 'png',
      mediaType: 'image/png',
      bytes: solidAtlasPng(16, 16, [[shade, 49, 200, 255]]).bytes,
    })
  }
}

describe('作者指令的对话立绘覆盖', () => {
  test('选择真实 portrait 资产保留角色、世界精灵与战斗形象', async () => {
    const f = await commandForm(
      {
        kind: 'setActorAppearance',
        actor: 'hero',
        spriteId: 'hero',
        battleSprite: 'starter-fighter',
      },
      { prepareProject: loadPortraitChoices },
    )
    await choose('对话立绘', '坚毅 (author-portrait-firm)')
    await f.finish({
      kind: 'setActorAppearance',
      actor: 'hero',
      spriteId: 'hero',
      battleSprite: 'starter-fighter',
      portrait: 'author-portrait-firm',
    })
  })

  test('用 (无) 清空 portrait 保留其余三个身份字段', async () => {
    const f = await commandForm(
      {
        kind: 'setActorAppearance',
        actor: 'hero',
        spriteId: 'hero',
        battleSprite: 'starter-fighter',
        portrait: 'author-portrait-calm',
      },
      { prepareProject: loadPortraitChoices },
    )
    await choose('对话立绘', '(无)')
    await f.finish({
      kind: 'setActorAppearance',
      actor: 'hero',
      spriteId: 'hero',
      battleSprite: 'starter-fighter',
      portrait: undefined,
    })
  })
})
