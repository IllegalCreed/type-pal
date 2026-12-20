// @vitest-environment jsdom
import { act } from 'react'
import { expect, test, vi } from 'vitest'
import {
  applyHistoryAction,
  buttonByText as button,
  pickCombobox as chooseSelectOption,
  typeDraft as input,
} from '../__tests__/form-gestures.js'
import {
  originalPortrait,
  pngBytes,
  replacementPortrait,
} from '../core/__tests__/portrait-bytes.js'
import { EditSession } from '../core/edit-session.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import {
  addPartner,
  chooseAddPickerOption,
  installProjectWorkbench,
  nextAnimationFrame,
} from './__tests__/project-workbench-fixture.js'
import { seedImage } from './__tests__/static-image-fixtures.js'

const ui = installProjectWorkbench()

test('[add-picker:project/startup-inventory] 库存确认添加 count=1，数量 Enter + blur 只产生一条命令', async () => {
  const state = ui.state()
  state.items = [
    { id: 'herb', name: '止血草', desc: [], buyPrice: 0, sellPrice: 0, sellable: false },
    { id: 'pill', name: '还神丹', desc: [], buyPrice: 0, sellPrice: 0, sellable: false },
  ]
  const session = new EditSession(state)
  await ui.render('entrypoint', session)

  expect(ui.host.querySelector('[aria-label="初始道具数量：0 项"]')?.textContent).toBe('0 项')
  expect(ui.host.textContent).not.toContain('无初始道具。')
  const adder = button(ui.host, '添加道具')
  const inventorySection = adder.closest<HTMLElement>('.project-card')!
  expect(inventorySection.querySelector('.ds-empty-state--embedded')?.textContent).toContain(
    '暂无初始道具',
  )
  expect(
    adder.closest('[data-ds-add-picker-adoption]')?.getAttribute('data-ds-add-picker-adoption'),
  ).toBe('project/startup-inventory')
  const cancelledInventoryDialog = await chooseAddPickerOption(adder, '还神丹')
  await act(async () => button(cancelledInventoryDialog, '取消').click())
  await nextAnimationFrame()
  expect(session.getHistoryVersion()).toBe(0)
  expect(document.activeElement).toBe(adder)

  const inventoryDialog = await chooseAddPickerOption(adder, '还神丹')
  expect(session.getHistoryVersion()).toBe(0)
  await act(async () => button(inventoryDialog, '添加道具').click())
  await nextAnimationFrame()
  expect(session.getHistoryVersion()).toBe(1)
  expect(session.getState().manifest.entryPoints[0]!.startWorld.inventory).toEqual([
    { itemId: 'pill', count: 1 },
  ])
  expect(document.activeElement).toBe(adder)
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(session.getState().manifest.entryPoints[0]!.startWorld.inventory).toEqual([])
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect(session.getState().manifest.entryPoints[0]!.startWorld.inventory).toEqual([
    { itemId: 'pill', count: 1 },
  ])

  expect(ui.host.querySelector('[aria-label="初始道具数量：1 项"]')?.textContent).toBe('1 项')
  const filteredDialog = await chooseAddPickerOption(button(ui.host, '添加道具'), '止血草')
  expect(filteredDialog.textContent).not.toContain('还神丹')
  await act(async () => button(filteredDialog, '取消').click())
  const count = ui.host.querySelector<HTMLInputElement>('[aria-label="还神丹的初始数量"]')!
  const inventoryRow = count.closest('.project-inventory-row')!
  const countField = count.closest('.project-inventory-count')!
  const countLabel = countField.querySelector<HTMLLabelElement>('.ds-field__label')!
  expect(countLabel.textContent).toBe('数量')
  expect(countLabel.htmlFor).toBe(count.id)
  const inventoryActions = inventoryRow.querySelector('.project-inventory-actions')!
  expect(inventoryActions.parentElement).toBe(inventoryRow)
  expect(inventoryActions.querySelectorAll('button')).toHaveLength(3)
  expect(inventoryRow.children).toHaveLength(4)
  const addHeader = button(ui.host, '添加道具').closest('.project-title-row')!
  expect(
    addHeader.compareDocumentPosition(inventoryRow) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  const beforeCount = session.getHistoryVersion()
  await act(async () => count.focus())
  await input(count, '6')
  await act(async () =>
    count.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })),
  )
  expect(session.getHistoryVersion()).toBe(beforeCount + 1)
  await act(async () => count.blur())
  expect(session.getHistoryVersion()).toBe(beforeCount + 1)
  expect(session.getState().manifest.entryPoints[0]!.startWorld.inventory).toEqual([
    { itemId: 'pill', count: 6 },
  ])

  const startWorld = () => session.getState().manifest.entryPoints[0]!.startWorld
  const switchHistory = session.getHistoryVersion()
  await chooseSelectOption(
    ui.host.querySelector<HTMLButtonElement>('[aria-label="第 1 项初始道具"]')!,
    '止血草',
  )
  expect(session.getHistoryVersion()).toBe(switchHistory + 1)
  expect(startWorld().inventory).toEqual([{ itemId: 'herb', count: 6 }])
  assertProjectSaveValid(session.getState())

  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(startWorld().inventory).toEqual([{ itemId: 'pill', count: 6 }])
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(startWorld().inventory).toEqual([{ itemId: 'pill', count: 1 }])
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(startWorld().inventory).toEqual([])
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect(startWorld().inventory).toEqual([{ itemId: 'herb', count: 6 }])

  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(startWorld().inventory).toEqual([{ itemId: 'pill', count: 6 }])
  const beforeDelete = session.getHistoryVersion()
  await act(async () =>
    ui.host.querySelector<HTMLButtonElement>('[aria-label="删除初始道具还神丹"]')!.click(),
  )
  expect(session.getHistoryVersion()).toBe(beforeDelete + 1)
  expect(session.getState().manifest.entryPoints[0]!.startWorld.inventory).toEqual([])
  expect(ui.host.querySelector('[aria-label="初始道具数量：0 项"]')?.textContent).toBe('0 项')
  expect(ui.host.textContent).not.toContain('无初始道具。')
  expect(
    button(ui.host, '添加道具')
      .closest<HTMLElement>('.project-card')
      ?.querySelector('.ds-empty-state--embedded')?.textContent,
  ).toContain('暂无初始道具')
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(session.getState().manifest.entryPoints[0]!.startWorld.inventory).toEqual([
    { itemId: 'pill', count: 6 },
  ])
})

test('[reorder-family:startup-inventory] 初始库存 handle 重排只提交一次并可单步 undo/redo', async () => {
  const state = ui.state()
  state.items = [
    { id: 'herb', name: '止血草', desc: [], buyPrice: 0, sellPrice: 0, sellable: false },
    { id: 'pill', name: '还神丹', desc: [], buyPrice: 0, sellPrice: 0, sellable: false },
  ]
  state.manifest.entryPoints[0]!.startWorld.inventory = [
    { itemId: 'herb', count: 2 },
    { itemId: 'pill', count: 3 },
  ]
  const session = new EditSession(state)
  await ui.render('entrypoint', session)
  const handle = [...ui.host.querySelectorAll<HTMLButtonElement>('[data-ds-reorder-handle]')].find(
    (candidate) => candidate.getAttribute('aria-label')?.includes('还神丹'),
  )!
  await act(async () => {
    for (let index = 0; index < 20; index += 1)
      handle.dispatchEvent(new MouseEvent('pointermove', { bubbles: true }))
  })
  expect(session.getHistoryVersion()).toBe(0)
  await act(async () => {
    handle.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
    handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
    handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  })
  expect(session.getHistoryVersion()).toBe(1)

  const order = () => session.getState().manifest.entryPoints[0]!.startWorld.inventory
  const herb = { itemId: 'herb', count: 2 }
  const pill = { itemId: 'pill', count: 3 }
  expect(order()).toEqual([pill, herb])
  expect(await applyHistoryAction(session, 'undo')).toBe(true)
  expect(order()).toEqual([herb, pill])
  expect(await applyHistoryAction(session, 'redo')).toBe(true)
  expect(order()).toEqual([pill, herb])
  assertProjectSaveValid(session.getState())
})

// 只替换浏览器的 URL 注册表。用实际送进 img 的 blob 验证选图与释放。
function recordThumbnailUrls() {
  const live = new Map<string, Blob>()
  let sequence = 0
  vi.stubGlobal(
    'URL',
    class extends URL {
      static override createObjectURL(blob: Blob) {
        const url = `blob:picker-${sequence++}`
        live.set(url, blob)
        return url
      }
      static override revokeObjectURL(url: string) {
        live.delete(url)
      }
    },
  )
  return live
}

async function expectThumbnail(option: HTMLElement, urls: Map<string, Blob>, expected: string) {
  const image = option.querySelector<HTMLImageElement>(
    '.image-asset-thumb.ds-add-picker-option__thumbnail img',
  )
  if (!image) throw new Error('缩略图没有挂到选项')
  const blob = urls.get(image.src)
  expect(blob?.type).toBe('image/png')
  expect(new Uint8Array(await blob!.arrayBuffer())).toEqual(new Uint8Array(pngBytes(expected)))
}

test('队员候选优先头像，无头像时回退到默认立绘，取消后释放两张图', async () => {
  const state = ui.state()
  const friend = addPartner(state)
  friend.portraits = { default: 'portrait.friend' }
  const hero = state.actors[0]!
  hero.face = 'face.hero'
  hero.portraits = { default: 'portrait.friend' }
  Object.assign(hero.battler!.baseStats, { level: 3, hp: 120, maxHP: 150, mp: 40, maxMP: 80 })
  state.manifest.entryPoints[0]!.startWorld.party = []
  const session = new EditSession(state)
  await seedImage(session, {
    id: 'face.hero',
    kind: 'face',
    png: new Uint8Array(pngBytes(originalPortrait)),
  })
  await seedImage(session, {
    id: 'portrait.friend',
    kind: 'portrait',
    png: new Uint8Array(pngBytes(replacementPortrait)),
  })
  const urls = recordThumbnailUrls()
  await ui.render('entrypoint', session)
  await nextAnimationFrame()
  expect(urls.size).toBe(0)
  const partyDialog = await chooseAddPickerOption(button(ui.host, '添加队员'), '主角')

  const options = Array.from(partyDialog.querySelectorAll<HTMLElement>('[role="option"]'))
  const partyOption = options.find((row) => row.textContent?.includes('主角'))!
  await expectThumbnail(partyOption, urls, originalPortrait)
  await expectThumbnail(
    options.find((row) => row.textContent?.includes('伙伴'))!,
    urls,
    replacementPortrait,
  )
  expect(
    partyOption.querySelector('.ds-add-picker-option__identity .ds-control--monospace')
      ?.textContent,
  ).toBe('hero')
  expect(partyOption.querySelector('.ds-add-picker-option__detail')?.textContent).toBe(
    'HP 120/150 · MP 40/80',
  )
  expect(partyOption.querySelector('.ds-add-picker-option__trailing')?.textContent).toBe('等级 3')
  await act(async () => button(partyDialog, '取消').click())
  await nextAnimationFrame()

  expect(urls.size).toBe(0)
})

test('物品显示最后一行非空说明，较早的说明仍能搜到同一图标', async () => {
  const state = ui.state()
  state.items = [
    {
      id: '61',
      name: '观音符',
      desc: ['以观音圣水书写的灵符。', ' HP+150 ', '   '],
      icon: 'item-icon.test.61',
      buyPrice: 150,
      sellPrice: 75,
      sellable: true,
      use: {
        target: 'oneAlly',
        consuming: true,
        effects: [{ kind: 'healHp', amount: 150 }],
      },
    },
  ]

  const session = new EditSession(state)
  await seedImage(session, {
    id: 'item-icon.test.61',
    kind: 'item-icon',
    png: new Uint8Array(pngBytes(replacementPortrait)),
  })
  const urls = recordThumbnailUrls()
  await ui.render('entrypoint', session)
  const itemDialog = await chooseAddPickerOption(button(ui.host, '添加道具'), '观音符')

  const search = itemDialog.querySelector<HTMLInputElement>('input')!
  await input(search, '不存在的词')
  expect(itemDialog.querySelector('[role="option"]')).toBeNull()
  await input(search, '圣水')
  await nextAnimationFrame()
  const options = Array.from(itemDialog.querySelectorAll<HTMLElement>('[role="option"]'))
  expect(options.map((option) => option.querySelector('strong')?.textContent)).toEqual(['观音符'])
  const itemOption = options[0]!
  await expectThumbnail(itemOption, urls, replacementPortrait)
  expect(
    itemOption.querySelector('.ds-add-picker-option__identity .ds-control--monospace')?.textContent,
  ).toBe('61')
  expect(itemOption.querySelector('.ds-add-picker-option__detail')?.textContent).toBe('HP+150')
  expect(itemOption.querySelector('.ds-add-picker-option__trailing')?.textContent).toBe('使用')

  await act(async () => button(itemDialog, '取消').click())
  await nextAnimationFrame()
  expect(urls.size).toBe(0)
})
