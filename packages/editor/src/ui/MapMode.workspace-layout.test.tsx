// @vitest-environment jsdom

import { act } from 'react'
import { describe, expect, test } from 'vitest'
import { stampTemplate, stampTemplates } from './__tests__/map-workspace-project.js'
import {
  activateStamp,
  button,
  inspectorTab,
  mountMapMode,
  openSelectionMenu,
  pointer,
  runSelectionCommand,
  selectFloor,
  setInputValue,
  stampMiniPreviewRender,
} from './__tests__/map-workspace-test-host.js'
import { verifyInspectorTabs } from './inspector-tabs-test-utils.js'

describe('地图工作台布局', () => {
  test('共享 Inspector Tab 完整键盘合同仍触发原有打开与组合按需访问副作用', async () => {
    const { host, onRequestInspectorOpen } = await mountMapMode({ stamps: [stampTemplate()] })
    await verifyInspectorTabs(host, '地图右侧面板', ['属性', '绘制', '引用 1'])
    expect(onRequestInspectorOpen).toHaveBeenCalled()
    expect(host.querySelector('[aria-label="搜索地图组合"]')).not.toBeNull()
  })

  test('地图与选中图层使用同级 Inspector 分区', async () => {
    const { host } = await mountMapMode()
    const sections = [
      ...host.querySelectorAll<HTMLElement>('.map-properties-section > .ds-inspector-section'),
    ]

    expect(sections.map((section) => section.querySelector('h2')?.textContent)).toEqual([
      '地图',
      '选中图层',
    ])
    expect(sections[0]?.querySelector('[aria-label="地图名称"]')).not.toBeNull()
    expect(sections[1]?.querySelector('[aria-label="图层名称"]')).not.toBeNull()
    expect(host.querySelector('.map-properties-section .in')).toBeNull()
    expect(host.querySelectorAll('.map-properties-section .ds-input--compact')).toHaveLength(4)
  })

  test('右栏三 Tab 关联完整且键盘循环，切换不改地图、选区或组合筛选状态', async () => {
    const { host, canvas, session } = await mountMapMode({ stamps: [stampTemplate()] })
    await selectFloor(host, canvas)
    const beforeMap = session.getState().maps['map-a']
    const tabs = [
      ...host.querySelectorAll<HTMLButtonElement>(
        '[role="tablist"][aria-label="地图右侧面板"] [role="tab"]',
      ),
    ]
    expect(tabs.map((tab) => tab.textContent?.trim())).toEqual(['属性', '绘制', '引用 1'])
    expect(tabs.map((tab) => tab.tabIndex)).toEqual([0, -1, -1])
    for (const tab of tabs) {
      const panel = document.getElementById(tab.getAttribute('aria-controls')!)
      expect(panel).not.toBeNull()
      expect(panel?.getAttribute('aria-labelledby')).toBe(tab.id)
    }

    await act(async () => {
      tabs[0]?.focus()
      tabs[0]?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
      )
    })
    expect(document.activeElement).toBe(tabs[1])
    expect(tabs[1]?.getAttribute('aria-selected')).toBe('true')
    expect(host.querySelectorAll('.tile-picker-item')).toHaveLength(2)
    expect(host.querySelector('.map-stamp-palette')).not.toBeNull()

    const search = host.querySelector<HTMLInputElement>('[aria-label="搜索地图组合"]')!
    await setInputValue(search, '树')
    expect(host.querySelectorAll('.map-stamp-card')).toHaveLength(1)

    await act(async () => {
      tabs[1]?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }),
      )
    })
    expect(document.activeElement).toBe(tabs[2])
    expect(host.querySelector('.map-references-panel .ds-reference-panel')).not.toBeNull()
    expect(host.querySelector('.map-properties-panel .ds-reference-panel')).toBeNull()
    await act(async () => tabs[0]?.click())
    expect(host.querySelector('.map-selection-head')).not.toBeNull()
    await act(async () => tabs[1]?.click())
    expect(host.querySelector<HTMLInputElement>('[aria-label="搜索地图组合"]')?.value).toBe('树')
    expect(session.getState().maps['map-a']).toBe(beforeMap)
    expect(session.getMapRevision('map-a')).toBe(0)
    expect(session.isDirty()).toBe(false)
    expect(button(host, '选择').getAttribute('aria-pressed')).toBe('true')
  })

  test('右栏选择组合即进入直接放置态，不出现映射或确认面板', async () => {
    const { host } = await mountMapMode({ stamps: [stampTemplate()] })
    expect(
      [...host.querySelectorAll('button')].some((candidate) =>
        candidate.textContent?.includes('放置组合'),
      ),
    ).toBe(false)
    expect(inspectorTab(host, '属性').getAttribute('aria-selected')).toBe('true')

    await activateStamp(host)
    expect(host.querySelector('.map-stamp-card[aria-pressed="true"]')).not.toBeNull()
    expect(host.querySelector('.stamp-placement-inspector')).toBeNull()
    expect(host.querySelector('.stamp-mapping-list')).toBeNull()
    await act(async () => button(host, '笔刷').click())
    await act(async () => inspectorTab(host, '属性').click())
    expect(inspectorTab(host, '属性').getAttribute('aria-selected')).toBe('true')
    expect(inspectorTab(host, '绘制').getAttribute('aria-selected')).toBe('false')

    await activateStamp(host)
    expect(inspectorTab(host, '绘制').getAttribute('aria-selected')).toBe('true')
    expect(host.querySelector('.map-stamp-card[aria-pressed="true"]')).not.toBeNull()
    expect(host.querySelector('.stamp-placement-inspector')).toBeNull()
  })

  test('工具栏只保留主工具，选区命令进入右键菜单，画布显示进入视图菜单', async () => {
    const { host } = await mountMapMode()
    expect(host.querySelector('.map-viewport-status--context')?.textContent).toBe('地板 · 平移')
    const optionGroup = (label: string): HTMLFieldSetElement | undefined =>
      [...host.querySelectorAll<HTMLFieldSetElement>('fieldset.map-inline-option')].find(
        (candidate) => candidate.querySelector('legend')?.textContent === label,
      )
    expect(optionGroup('选择工具选项')).toBeUndefined()
    expect(optionGroup('碰撞工具选项')).toBeUndefined()
    expect(host.querySelector('.map-transform-tools')).toBeNull()
    expect(host.querySelector('[role="menubar"][aria-label="画布显示"]')).not.toBeNull()
    expect(host.querySelector('[aria-label="笔刷面积"]')).toBeNull()
    expect(host.querySelector('[aria-label="绘制高度"]')).toBeNull()

    const contextMenu = await openSelectionMenu(host)
    expect(contextMenu.textContent).toContain('复制')
    expect(contextMenu.textContent).toContain('移动')
    expect(contextMenu.textContent).not.toContain('包含碰撞')

    await act(async () => button(host, '选择').click())
    expect(host.querySelector('.map-viewport-status--context')?.textContent).toContain('活动层选择')
    expect(optionGroup('选择工具选项')?.textContent).toContain('跨层')
    expect(optionGroup('选择工具选项')?.textContent).toContain('包含碰撞')
    const includeCollision = [...host.querySelectorAll<HTMLLabelElement>('.ds-check-label')]
      .find((label) => label.textContent?.includes('包含碰撞'))
      ?.querySelector<HTMLInputElement>('input')
    expect(includeCollision?.checked).toBe(false)
    await act(async () => includeCollision?.click())
    expect(includeCollision?.checked).toBe(true)
    expect((await openSelectionMenu(host)).textContent).not.toContain('包含碰撞')
    expect(includeCollision?.checked).toBe(true)
    await act(async () => button(host, '碰撞').click())
    expect(optionGroup('选择工具选项')).toBeUndefined()
    expect(optionGroup('碰撞工具选项')?.textContent).toContain('标记')
    expect(optionGroup('碰撞工具选项')?.textContent).toContain('清除')
    await act(async () => button(host, '笔刷').click())
    expect(optionGroup('碰撞工具选项')).toBeUndefined()
    expect(host.querySelector('[aria-label="笔刷面积"]')).not.toBeNull()
    expect(host.querySelector('[aria-label="绘制高度"]')).not.toBeNull()
    await act(async () => button(host, '矩形').click())
    expect(host.querySelector('[aria-label="笔刷面积"]')).toBeNull()
    expect(host.querySelectorAll('[aria-label="绘制高度"]')).toHaveLength(1)
    await act(async () => button(host, '填充').click())
    expect(host.querySelector('[aria-label="笔刷面积"]')).toBeNull()
    expect(host.querySelectorAll('[aria-label="绘制高度"]')).toHaveLength(1)
    expect(host.querySelector('[role="combobox"][aria-label="绘制高度"]')).toBeNull()
    const paintHeight = host.querySelector<HTMLButtonElement>('[aria-label="绘制高度"]')!
    expect(paintHeight.textContent).toBe('H0')
    expect(paintHeight.querySelector('i')).toBeNull()
    await act(async () => button(host, '擦除').click())
    expect(host.querySelector('[aria-label="绘制高度"]')).toBeNull()
  })

  test('左侧承载层高控件，瓦片/组合在右栏绘制页上下挂载，中央画布无 DOM 遮挡', async () => {
    const { host, canvas } = await mountMapMode({ stamps: [stampTemplate()] })
    const viewport = host.querySelector<HTMLElement>('.viewport')!
    const paintContext = host.querySelector<HTMLElement>('.map-paint-context')!
    const outliner = paintContext.closest<HTMLElement>('.map-outliner')!
    const layerStack = paintContext.closest<HTMLElement>('.layer-stack-controls')!
    expect(outliner).not.toBeNull()
    expect(outliner.lastElementChild).toBe(layerStack)
    expect(layerStack.lastElementChild).toBe(paintContext)
    expect(paintContext.textContent).toContain('绘制层级')
    expect(viewport.querySelector('.map-paint-context')).toBeNull()
    expect(viewport.querySelector('.canvas-note')).toBeNull()
    expect(viewport.querySelector('.map-transform-bar')).toBeNull()
    expect(viewport.querySelector('.map-candidate-menu')).toBeNull()
    expect(viewport.querySelector('.map-canvas-context-menu')).toBeNull()
    expect(viewport.firstElementChild?.tagName).toBe('CANVAS')
    expect(viewport.querySelectorAll('.map-viewport-status')).toHaveLength(3)
    expect(viewport.querySelector('.map-viewport-status--coordinate')?.textContent).toBe('R— · C—')
    await act(async () => pointer(canvas, 'pointermove', { clientX: 1, clientY: 1 }))
    expect(viewport.querySelector('.map-viewport-status--coordinate')?.textContent).toMatch(
      /^R\d+ · C\d+$/,
    )
    expect(host.querySelectorAll('.tile-picker-item')).toHaveLength(0)
    expect(host.querySelector('.map-stamp-palette')).toBeNull()

    await act(async () => inspectorTab(host, '绘制').click())
    const tilePalette = host.querySelector('.map-inspector .tile-palette-picker')!
    expect(tilePalette.querySelector(':scope > .ds-select')).not.toBeNull()
    expect(tilePalette.querySelector(':scope > .tile-picker-grid')).not.toBeNull()
    expect(host.querySelector('.map-outliner .tile-picker-grid')).toBeNull()
    expect(host.querySelector('.map-inspector .map-stamp-palette')).not.toBeNull()
    const sections = [...host.querySelectorAll<HTMLElement>('.map-draw-section')]
    expect(sections.map((section) => section.querySelector('.pane-h')?.textContent)).toEqual([
      expect.stringContaining('瓦片'),
      expect.stringContaining('组合'),
    ])
    expect(host.textContent).not.toContain('图章')
  })

  test('600 个组合只挂载首批 60 个，真实画布 hover 不重渲染缩略图', async () => {
    const { host, canvas } = await mountMapMode({ stamps: stampTemplates(600) })
    await act(async () => inspectorTab(host, '绘制').click())
    expect(host.querySelectorAll('.map-stamp-card')).toHaveLength(60)
    expect(host.querySelectorAll('[data-stamp-preview]')).toHaveLength(60)

    await act(async () => host.querySelector<HTMLButtonElement>('.map-stamp-card')!.click())
    const renderCount = stampMiniPreviewRender.mock.calls.length
    await act(async () => {
      for (let index = 0; index < 300; index++)
        pointer(canvas, 'pointermove', {
          clientX: 1 + (index % 20) * 16,
          clientY: 1 + (index % 12) * 8,
        })
    })
    expect(host.querySelectorAll('.map-stamp-card')).toHaveLength(60)
    expect(stampMiniPreviewRender).toHaveBeenCalledTimes(renderCount)
  })

  test('候选与变换自动回到右侧属性，不在画布内生成浮层', async () => {
    const { host, canvas, onRequestInspectorOpen } = await mountMapMode()
    await act(async () => inspectorTab(host, '绘制').click())
    await selectFloor(host, canvas)
    await runSelectionCommand(host, '复制')
    await runSelectionCommand(host, '粘贴')
    expect(inspectorTab(host, '属性').getAttribute('aria-selected')).toBe('true')
    expect(host.querySelector('.map-properties-panel .map-transform-bar')).not.toBeNull()
    expect(host.querySelector('.viewport .map-transform-bar')).toBeNull()
    expect(onRequestInspectorOpen).toHaveBeenCalled()

    await act(async () => button(host, '平移').click())
    await act(async () => inspectorTab(host, '绘制').click())
    await act(async () => button(host, '选择').click())
    await act(async () => {
      pointer(canvas, 'pointerdown', { altKey: true })
      pointer(canvas, 'pointerup', { altKey: true })
      pointer(canvas, 'click', { altKey: true })
      await new Promise((resolve) => window.setTimeout(resolve, 0))
    })
    expect(inspectorTab(host, '属性').getAttribute('aria-selected')).toBe('true')
    expect(host.querySelector('.map-properties-panel .map-candidate-menu')).not.toBeNull()
    expect(host.querySelector('.viewport .map-candidate-menu')).toBeNull()
  })
})
