// @vitest-environment jsdom
import { validateActors } from '@type-pal/content'
import { act } from 'react'
import { expect, test } from 'vitest'
import { solidAtlasPng } from '../__tests__/png-fixtures.js'
import { checkbox, choose, commandForm, row } from './__tests__/script-command-dialog-fixture.js'
import { addCommandProjectAsset } from './__tests__/script-command-project-assets.js'

async function addGuestPortrait(files: Record<string, unknown>) {
  await addCommandProjectAsset(files, {
    id: 'portrait-guest',
    kind: 'portrait',
    label: '来客',
    extension: 'png',
    mediaType: 'image/png',
    bytes: solidAtlasPng(16, 16, [[215, 93, 54, 255]]).bytes,
  })
}

test('去掉只有立绘的未绑定身份时，提交旁白并保留台词', async () => {
  const form = await commandForm(
    {
      kind: 'dialog',
      cue: {
        identity: { kind: 'unbound', portrait: { asset: 'portrait-guest', side: 'right' } },
        rows: [{ text: '一行' }],
      },
    },
    { prepareProject: addGuestPortrait },
  )
  await expect(checkbox('立绘')).resolves.toBeUndefined()
  await form.finish({
    kind: 'dialog',
    cue: { identity: { kind: 'narration' }, rows: [{ text: '一行' }] },
  })
})

test('为有称谓的身份启用立绘，从作者目录选择图像并保存显示方向', async () => {
  const form = await commandForm(
    {
      kind: 'dialog',
      cue: { identity: { kind: 'unbound', speaker: '路人' }, rows: [{ text: '借过。' }] },
    },
    { prepareProject: addGuestPortrait },
  )
  await checkbox('立绘')
  expect(row('立绘').textContent).toContain('来客')
  await choose('立绘', '左', 1)
  await form.finish({
    kind: 'dialog',
    cue: {
      identity: {
        kind: 'unbound',
        speaker: '路人',
        portrait: { asset: 'portrait-guest', side: 'left' },
      },
      rows: [{ text: '借过。' }],
    },
  })
})

test('已有称谓时取消立绘，只移除图像绑定', async () => {
  const form = await commandForm(
    {
      kind: 'dialog',
      cue: {
        identity: {
          kind: 'unbound',
          speaker: '路人',
          portrait: { asset: 'portrait-guest', side: 'right' },
        },
        rows: [{ text: '一行' }],
      },
    },
    { prepareProject: addGuestPortrait },
  )
  await checkbox('立绘')
  await form.finish({
    kind: 'dialog',
    cue: { identity: { kind: 'unbound', speaker: '路人' }, rows: [{ text: '一行' }] },
  })
})

async function actorPortraitProject(files: Record<string, unknown>) {
  await addGuestPortrait(files)
  await addCommandProjectAsset(files, {
    id: 'portrait-hero-angry',
    kind: 'portrait',
    label: '主角怒容',
    extension: 'png',
    mediaType: 'image/png',
    bytes: solidAtlasPng(16, 16, [[96, 109, 215, 255]]).bytes,
  })
  await addCommandProjectAsset(files, {
    id: 'portrait-ally-smile',
    kind: 'portrait',
    label: '队友笑容',
    extension: 'png',
    mediaType: 'image/png',
    bytes: solidAtlasPng(16, 16, [[121, 210, 146, 255]]).bytes,
  })
  files['content/actors.json'] = validateActors(files['content/actors.json']).map((actor) =>
    actor.id === 'hero'
      ? {
          ...actor,
          portraits: {
            default: 'portrait-guest',
            expressions: { angry: 'portrait-hero-angry' },
          },
        }
      : actor.id === 'ally-2'
        ? {
            ...actor,
            portraits: {
              default: 'portrait-guest',
              expressions: { smile: 'portrait-ally-smile' },
            },
          }
        : actor,
  )
}

test('预制人物立绘启用时用主立绘，可以改为该角色实际登记的表情', async () => {
  const form = await commandForm(
    {
      kind: 'dialog',
      cue: { identity: { kind: 'actor', actor: 'hero' }, rows: [{ text: '一行' }] },
    },
    {
      prepareProject: actorPortraitProject,
    },
  )
  await checkbox('人物立绘')
  expect(row('人物立绘').textContent).toContain('主立绘')
  const trigger = row('人物立绘').querySelector<HTMLButtonElement>('button[role="combobox"]')
  if (!trigger) throw new Error('缺少人物表情选择器')
  await act(async () => trigger.click())
  const list = document.getElementById(trigger.getAttribute('aria-controls') ?? '')
  expect(
    [...(list?.querySelectorAll('[role="option"]') ?? [])].map((option) => option.textContent),
  ).toEqual(['主立绘', 'angry'])
  await choose('人物立绘', 'angry')
  await form.finish({
    kind: 'dialog',
    cue: {
      identity: {
        kind: 'actor',
        actor: 'hero',
        portrait: { kind: 'expression', expression: 'angry', side: 'right' },
      },
      rows: [{ text: '一行' }],
    },
  })
})

test('人物立绘列表只读该人物表情，改选另一人物清除旧表情并保留称谓', async () => {
  const form = await commandForm(
    {
      kind: 'dialog',
      cue: {
        identity: {
          kind: 'actor',
          actor: 'hero',
          speakerOverride: '少侠',
          portrait: { kind: 'expression', expression: 'angry', side: 'left' },
        },
        rows: [{ text: '一行' }],
      },
    },
    { prepareProject: actorPortraitProject },
  )
  const picker = row('人物立绘').querySelector<HTMLButtonElement>('[role="combobox"]')
  if (!picker) throw new Error('actor expression picker is missing')
  await act(async () => picker.click())
  const menu = document.getElementById(picker.getAttribute('aria-controls') ?? '')
  expect(
    [...(menu?.querySelectorAll('[role="option"]') ?? [])].map((option) => option.textContent),
  ).toEqual(['主立绘', 'angry'])
  expect(menu?.querySelector('[role="option"][aria-selected="true"]')?.textContent).toBe('angry')
  await act(async () => picker.click())
  await choose('人物', '队员2 (ally-2)')
  await form.finish({
    kind: 'dialog',
    cue: {
      identity: { kind: 'actor', actor: 'ally-2', speakerOverride: '少侠' },
      rows: [{ text: '一行' }],
    },
  })
})
