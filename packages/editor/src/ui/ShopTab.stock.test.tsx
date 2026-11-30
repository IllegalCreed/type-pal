// @vitest-environment jsdom
import { validateAssetCatalog } from '@type-pal/content'
import { act } from 'react'
import { expect, test, vi } from 'vitest'
import { originalPortrait, pngBytes } from '../core/__tests__/portrait-bytes.js'
import { sha256Hex } from '../core/binary-signature.js'
import {
  installShopWorkbenchHost,
  shopButton,
  shopItem,
  shopWorkbenchProject,
} from './__tests__/shop-workbench-fixture.js'

const ui = installShopWorkbenchHost()

test('[add-picker:shop/stock] selects a real item thumbnail and writes the stock only on confirmation', async () => {
  const path = 'assets/authored/icons/herb.png'
  const icon = 'item-icon.herb'
  const bytes = pngBytes(originalPortrait)
  const digest = await sha256Hex(bytes)
  const project = await shopWorkbenchProject({
    shops: [{ id: 0, items: [] }],
    items: [{ ...shopItem('herb', '金创药'), icon, desc: ['恢复体力', 'HP+200'] }],
    configure(files) {
      const catalog = validateAssetCatalog(files['assets/index.json'])
      catalog.assets[icon] = {
        kind: 'item-icon',
        path,
        mediaType: 'image/png',
        bytes: bytes.byteLength,
        sha256: digest,
        origin: { kind: 'authored' },
      }
      files['assets/index.json'] = catalog
      files[path] = bytes
    },
  })
  const objectURL = 'blob:shop-item-thumbnail'
  let thumbnail: Blob | undefined
  vi.stubGlobal(
    'URL',
    class extends URL {
      static override createObjectURL(blob: Blob) {
        thumbnail = blob
        return objectURL
      }
      static override revokeObjectURL() {
        thumbnail = undefined
      }
    },
  )
  await ui.render(project)
  const trigger = shopButton(ui.host, '上架物品')
  expect(
    trigger.closest('[data-ds-add-picker-adoption]')?.getAttribute('data-ds-add-picker-adoption'),
  ).toBe('shop/stock')
  trigger.focus()
  await act(async () => trigger.click())
  let dialog = ui.host.querySelector<HTMLDialogElement>('dialog[open]')!
  let option = dialog.querySelector<HTMLElement>('[role="option"]')!
  expect(option.textContent).toContain('金创药')
  expect(
    option.querySelector('.ds-add-picker-option__identity .ds-control--monospace')?.textContent,
  ).toBe('herb')
  expect(option.querySelector('.ds-add-picker-option__detail')?.textContent).toBe('HP+200')
  expect(option.querySelector('.ds-add-picker-option__trailing')?.textContent).toBe('买价 80 文')
  expect(option.querySelector('.ds-add-picker-option__thumbnail img')?.getAttribute('src')).toBe(
    objectURL,
  )
  if (!thumbnail) throw new Error('The shop did not create the item thumbnail')
  expect(await sha256Hex(await thumbnail.arrayBuffer())).toBe(digest)
  await act(async () => option.click())
  expect(project.session.getHistoryVersion()).toBe(0)
  await act(async () => shopButton(dialog, '取消').click())
  expect(project.session.getState().shops).toEqual([{ id: 0, items: [] }])
  expect(document.activeElement).toBe(trigger)

  await act(async () => trigger.click())
  dialog = ui.host.querySelector<HTMLDialogElement>('dialog[open]')!
  option = dialog.querySelector<HTMLElement>('[role="option"]')!
  await act(async () => option.click())
  await act(async () => shopButton(dialog, '上架物品').click())
  expect(project.session.getHistoryVersion()).toBe(1)
  expect(project.session.getState().shops?.[0]?.items).toEqual(['herb'])
  expect(trigger.disabled).toBe(true)
  expect(thumbnail).toBeUndefined()
  await act(async () => expect(project.session.undo()).toBe(true))
  expect(project.session.getState().shops?.[0]?.items).toEqual([])
  expect(trigger.disabled).toBe(false)
  await act(async () => expect(project.session.redo()).toBe(true))
  expect(project.session.getState().shops?.[0]?.items).toEqual(['herb'])
})

test('the virtualized catalog finds an unrendered item by stable ID without writing stock', async () => {
  const project = await shopWorkbenchProject({
    shops: [{ id: 0, items: [] }],
    items: Array.from({ length: 234 }, (_, index) =>
      shopItem(`item-${index}`, `测试物品 ${index}`, index),
    ),
  })
  await ui.render(project)
  await act(async () => shopButton(ui.host, '上架物品').click())
  const dialog = ui.host.querySelector<HTMLDialogElement>('dialog[open]')!
  expect(dialog.querySelectorAll('[role="option"]').length).toBeGreaterThan(0)
  expect(dialog.querySelectorAll('[role="option"]').length).toBeLessThanOrEqual(16)
  expect(dialog.textContent).not.toContain('测试物品 233')
  const search = dialog.querySelector<HTMLInputElement>('input[type="search"]')!
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    if (!setter) throw new Error('Missing native input setter')
    setter.call(search, 'item-233')
    search.dispatchEvent(new Event('input', { bubbles: true }))
  })
  expect(dialog.querySelectorAll('[role="option"]')).toHaveLength(1)
  expect(dialog.querySelector('[role="option"]')?.textContent).toContain('测试物品 233')
  await act(async () => shopButton(dialog, '取消').click())
  expect(project.session.getHistoryVersion()).toBe(0)
  expect(project.session.getState().shops?.[0]?.items).toEqual([])
})

test('selecting another shop through the current route discards unconfirmed stock', async () => {
  const shops = [
    { id: 0, items: [] },
    { id: 1, items: [] },
  ]
  const project = await shopWorkbenchProject({ shops })
  await ui.render(project, { focusObjectId: '0' })
  await act(async () => shopButton(ui.host, '上架物品').click())
  const dialog = ui.host.querySelector<HTMLDialogElement>('dialog[open]')!
  await act(async () => dialog.querySelector<HTMLElement>('[role="option"]')?.click())
  expect(dialog.querySelector('[role="option"][aria-selected="true"]')).not.toBeNull()

  await ui.render(project, { focusObjectId: '1' })
  expect(ui.host.querySelector('dialog[open]')).toBeNull()
  expect(ui.host.querySelector('.ds-object-hero__id')?.textContent).toBe('#1')
  expect(project.session.getHistoryVersion()).toBe(0)
  expect(project.session.getState().shops).toEqual(shops)
})

test('[reorder-family:shop-stock] reorders duplicate occurrences and does not commit a same-value move', async () => {
  const project = await shopWorkbenchProject({
    shops: [{ id: 0, items: ['a', 'b', 'a'] }],
    items: [shopItem('a', '金创药'), shopItem('b', '还神丹')],
  })
  await ui.render(project)
  const rows = () => [...ui.host.querySelectorAll<HTMLElement>('[data-ds-reorder-item]')]
  const token = rows()[0]?.dataset.itemKey
  expect(rows()[0]?.querySelector('.shop-stock-actions')?.getAttribute('data-density')).toBe(
    'compact',
  )
  expect(shopButton(rows()[0]!, '下架 金创药').classList).toContain('ds-icon-button--danger')
  const handle = rows()[0]!.querySelector<HTMLButtonElement>('[data-ds-reorder-handle]')!
  await act(async () => {
    handle.focus()
    for (const key of [' ', 'ArrowDown', 'Enter'])
      handle.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
  })
  expect(project.session.getHistoryVersion()).toBe(1)
  expect(project.session.getState().shops?.[0]?.items).toEqual(['b', 'a', 'a'])
  expect(rows()[1]?.dataset.itemKey).toBe(token)
  await act(async () => shopButton(rows()[1]!, '下移 金创药').click())
  expect(project.session.getHistoryVersion()).toBe(1)
  expect(project.session.getState().shops?.[0]?.items).toEqual(['b', 'a', 'a'])
  await act(async () => expect(project.session.undo()).toBe(true))
  expect(project.session.getState().shops?.[0]?.items).toEqual(['a', 'b', 'a'])
  await act(async () => expect(project.session.redo()).toBe(true))
  expect(project.session.getState().shops?.[0]?.items).toEqual(['b', 'a', 'a'])
})

test('delisting the later duplicate removes that occurrence and undo restores its original slot', async () => {
  const project = await shopWorkbenchProject({
    shops: [{ id: 0, items: ['a', 'b', 'a'] }],
    items: [shopItem('a', '金创药'), shopItem('b', '还神丹')],
  })
  await ui.render(project)
  const later = ui.host.querySelectorAll<HTMLElement>('[data-ds-reorder-item]')[2]!
  await act(async () => shopButton(later, '下架 金创药').click())
  expect(project.session.getHistoryVersion()).toBe(1)
  expect(project.session.getState().shops?.[0]?.items).toEqual(['a', 'b'])
  await act(async () => expect(project.session.undo()).toBe(true))
  expect(project.session.getState().shops?.[0]?.items).toEqual(['a', 'b', 'a'])
})
