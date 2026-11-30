// @vitest-environment jsdom
import { act } from 'react'
import { expect, test, vi } from 'vitest'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import { collectCurrentProjectReferenceIndex } from '../core/project-reference-adapters.js'
import { AddSharedScriptCommand } from '../core/script-editor.js'
import {
  installShopWorkbenchHost,
  shopButton,
  shopItem,
  shopWorkbenchProject,
} from './__tests__/shop-workbench-fixture.js'
import { verifyCatalogWorkspace } from './catalog-workspace-test-utils.js'
import { verifyInspectorTabs } from './inspector-tabs-test-utils.js'

const ui = installShopWorkbenchHost()

test('creating the first shop registers an empty stock list and undo restores the empty workspace', async () => {
  const project = await shopWorkbenchProject()
  const focused: Array<string | undefined> = []
  expect(project.session.getState().manifest.content.shops).toBeUndefined()
  await ui.render(project, { onObjectFocus: (id) => focused.push(id) })
  expect(ui.host.textContent).toContain('还没有商店')

  await act(async () => shopButton(ui.host, '新建店铺').click())
  expect(project.session.getState().shops).toEqual([{ id: 0, items: [] }])
  expect(project.session.getState().manifest.content.shops).toBe('content/shops.json')
  expect(project.session.getHistoryVersion()).toBe(1)
  expect(focused).toEqual(['0'])
  expect(ui.host.querySelector('.ds-object-hero__id')?.textContent).toBe('#0')
  expect(ui.host.textContent).toContain('暂无在售物品')
  expect(ui.host.querySelector('button[aria-label^="下架"]')).toBeNull()
  assertProjectSaveValid(project.session.getState())

  await act(async () => expect(project.session.undo()).toBe(true))
  expect(project.session.getState().manifest.content.shops).toBeUndefined()
  expect(ui.host.textContent).toContain('还没有商店')
})

test('copy keeps duplicate stock in order; cancel keeps history and delete falls back to the first shop', async () => {
  const stock = { id: 7, items: ['trial-herb', 'trial-sword', 'trial-herb'] }
  const project = await shopWorkbenchProject({ shops: [stock] })
  await ui.render(project)

  await act(async () => shopButton(ui.host, '复制店铺').click())
  expect(project.session.getState().shops).toEqual([stock, { id: 8, items: stock.items }])
  expect(ui.host.querySelector('.ds-object-hero__id')?.textContent).toBe('#8')
  expect(ui.host.querySelector('.ds-object-hero .ds-tag')?.textContent).toBe('2 种货')
  const version = project.session.getHistoryVersion()
  await act(async () => shopButton(ui.host, '删除店铺').click())
  await act(async () => shopButton(ui.host, '取消').click())
  expect(project.session.getHistoryVersion()).toBe(version)

  await act(async () => shopButton(ui.host, '删除店铺').click())
  await act(async () => shopButton(ui.host, '确认删除').click())
  expect(project.session.getState().shops).toEqual([stock])
  expect(ui.host.querySelector('.ds-object-hero__id')?.textContent).toBe('#7')
  await act(async () => expect(project.session.undo()).toBe(true))
  expect(project.session.getState().shops).toEqual([stock, { id: 8, items: stock.items }])
})

test('delete stays disabled for unready references; confirmation rejects a real late buy link', async () => {
  const project = await shopWorkbenchProject({ shops: [{ id: 0, items: ['trial-herb'] }] })
  const displayed = collectCurrentProjectReferenceIndex(project.session.getState())
  for (const referenceStatus of ['checking', 'stale', 'failed', 'current'] as const) {
    await ui.render(project, {
      referenceStatus,
      referenceIndex: referenceStatus === 'current' ? undefined : displayed,
    })
    expect(shopButton(ui.host, '删除店铺').disabled).toBe(true)
  }
  await ui.render(project)
  await act(async () => shopButton(ui.host, '删除店铺').click())
  // The author session can advance while the displayed reference snapshot is still current.
  project.author.dispatch(
    new AddSharedScriptCommand('shared/user/buy', {
      name: '采购',
      self: 'none',
      body: [{ kind: 'openShop', shop: 0, mode: 'buy' }],
    }),
  )
  await act(async () => shopButton(ui.host, '确认删除').click())
  expect(project.session.getState().shops).toEqual([{ id: 0, items: ['trial-herb'] }])
  expect(project.session.canUndo()).toBe(false)
  expect(ui.host.querySelector('dialog [role="alert"]')?.textContent).toContain('仍被 1 处买入')
})

test('an authored buy link disables delete and opens its exact script command', async () => {
  const project = await shopWorkbenchProject({
    shops: [{ id: 0, items: ['trial-herb'] }],
    configure(files) {
      files['content/shared-scripts.json'] = {
        trade: { name: '商贩', self: 'none', body: [{ kind: 'openShop', shop: 0, mode: 'buy' }] },
      }
    },
  })
  const open = vi.fn()
  await ui.render(project, { onOpenReference: open })
  expect(shopButton(ui.host, '删除店铺').disabled).toBe(true)
  await act(async () => shopButton(ui.host, '查看引用').click())
  await act(async () =>
    ui.host.querySelector<HTMLButtonElement>('.ds-reference-row[data-actionable="true"]')?.click(),
  )
  expect(open).toHaveBeenCalledWith(
    expect.objectContaining({
      where: 'sharedScripts.trade.body[0].shop',
      locator: expect.objectContaining({
        reference: expect.objectContaining({
          locator: expect.objectContaining({
            owner: { kind: 'shared-script', scriptId: 'trade' },
            commandPath: '0',
          }),
        }),
      }),
    }),
  )
})

test('trial opens the selected shop with separate money and blocks a newly dirty author project', async () => {
  const project = await shopWorkbenchProject({ shops: [{ id: 7, items: ['trial-herb'] }] })
  const open = vi.spyOn(window, 'open').mockImplementation(() => null)
  const workspaceId = '11111111-1111-4111-8111-111111111111'
  const projectId = project.session.getState().manifest.id
  await ui.render(project, { playIdentity: { projectId, workspaceId, source: 'local' } })
  await act(async () => shopButton(ui.host, '独立试买').click())
  const dialog = ui.host.querySelector('dialog[open]')!
  expect(dialog.querySelector('.ds-number-stepper')).not.toBeNull()
  expect(dialog.querySelector('label')?.textContent).toBe('初始金钱')
  expect(dialog.querySelector('input')?.value).toBe('1000')

  project.author.dispatch(
    new AddSharedScriptCommand('shared/user/note', { name: '草稿', self: 'none', body: [] }),
  )
  await act(async () => shopButton(dialog, '开始试买').click())
  expect(open).not.toHaveBeenCalled()
  expect(dialog.textContent).toContain('请先保存项目')
  project.author.markSaved()
  await act(async () => shopButton(dialog, '取消').click())
  await act(async () => shopButton(ui.host, '独立试买').click())
  await act(async () => shopButton(ui.host, '开始试买').click())
  expect(open).toHaveBeenCalledExactlyOnceWith(
    `play.html?project=${projectId}&workspace=${workspaceId}&shop-trial=7&money=1000`,
    '_blank',
    'noopener,noreferrer',
  )
  expect(project.session.getHistoryVersion()).toBe(0)
})

test('the catalog uses stock names and numeric IDs while the inspector follows the active shop', async () => {
  const project = await shopWorkbenchProject({
    shops: [
      { id: 7, items: ['a', 'b', 'a'] },
      { id: 8, items: ['a', 'a'] },
      { id: 9, items: [] },
    ],
    items: [shopItem('a', '金创药'), shopItem('b', '还魂香')],
  })
  const onObjectFocus = vi.fn()
  await ui.render(project, { onObjectFocus })
  const rows = [...ui.host.querySelectorAll<HTMLButtonElement>('.shop-catalog .ds-catalog-row')]
  expect(verifyCatalogWorkspace(ui.host, '商店目录')).toBe(rows[0]?.parentElement)
  expect(rows.map((row) => row.querySelector('.ds-catalog-row__title')?.textContent)).toEqual([
    '金创药等 2 种货品',
    '金创药',
    '空货单',
  ])
  expect(rows.map((row) => row.querySelector('.ds-catalog-row__meta')?.textContent)).toEqual([
    '7',
    '8',
    '9',
  ])
  await act(async () => rows[1]!.click())
  expect(onObjectFocus).toHaveBeenLastCalledWith('8')
  const workspace = ui.host.querySelector<HTMLElement>('.shop-main.ds-object-workspace')!
  const hero = workspace.querySelector(':scope > .ds-object-hero')
  expect(hero?.querySelector('h1')?.textContent).toBe('货单')
  expect(hero?.querySelector('.ds-object-hero__id')?.textContent).toBe('#8')
  expect(
    workspace.querySelector(':scope > .ds-object-workspace__content .shop-stock-card'),
  ).not.toBeNull()
  const inspector = ui.host.querySelector('.shop-inspector')
  expect(inspector?.textContent).toContain('引用编号')
  expect(inspector?.textContent).toContain('#8')
  expect(inspector?.textContent).toContain('1 种')
  await verifyInspectorTabs(ui.host, '商店检查器', ['摘要', '引用', '说明'])
})
