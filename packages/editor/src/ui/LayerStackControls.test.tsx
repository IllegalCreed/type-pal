// @vitest-environment jsdom

import { validateProjectMap } from '@type-pal/content'
import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { installManualAnimationFrames } from '../__tests__/animation-frames.js'
import { unmountHost } from '../__tests__/react-host-cleanup.js'
import { installReactActEnvironment } from '../__tests__/react-io-wait.js'
import { installPointerCapture, pointerEvent } from '../__tests__/reorder-host.js'
import { buttonByLabel, setInputValue } from './__tests__/dom-gestures.js'
import {
  LayerPaintContext,
  type LayerStackControlItem,
  LayerStackControls,
} from './LayerStackControls.js'

let host: HTMLDivElement
let root: Root
let restoreAct: () => void

const items: readonly LayerStackControlItem[] = [
  { id: 'objects', name: '上层', detail: '12 格' },
  { id: 'floor', name: '地板', hidden: true, locked: true },
]

beforeEach(() => {
  restoreAct = installReactActEnvironment()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  try {
    await unmountHost({ root, host })
  } finally {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    restoreAct()
  }
})

function renderControls(
  overrides: Partial<Parameters<typeof LayerStackControls>[0]> = {},
): Promise<void> {
  return act(async () => {
    root.render(
      <LayerStackControls
        items={items}
        activeId="objects"
        onSelect={() => undefined}
        onAdd={() => undefined}
        onDelete={() => undefined}
        onToggleVisible={() => undefined}
        onToggleLocked={() => undefined}
        reorderScopeKey="fixture:layers"
        reorderRevision={items}
        stackOrder="top-first"
        onReorder={() => false}
        {...overrides}
      />,
    )
  })
}

function tooltipFor(button: HTMLButtonElement): HTMLElement | undefined {
  return button
    .getAttribute('aria-describedby')
    ?.split(/\s+/)
    .map((id) => document.getElementById(id))
    .find((element): element is HTMLElement => element?.getAttribute('role') === 'tooltip')
}

function StatefulLayerStack() {
  const [layers, setLayers] = useState(items)
  const [activeId, setActiveId] = useState('objects')
  return (
    <LayerStackControls
      items={layers}
      activeId={activeId}
      onSelect={setActiveId}
      onAdd={() => undefined}
      onDelete={() => undefined}
      onToggleVisible={(id) =>
        setLayers((current) =>
          current.map((layer) => (layer.id === id ? { ...layer, hidden: !layer.hidden } : layer)),
        )
      }
      onToggleLocked={(id) =>
        setLayers((current) =>
          current.map((layer) => (layer.id === id ? { ...layer, locked: !layer.locked } : layer)),
        )
      }
      reorderScopeKey="fixture:stateful-layers"
      reorderRevision={layers}
      stackOrder="top-first"
      onReorder={() => false}
    />
  )
}

describe('LayerStackControls', () => {
  test('uses three compact action-group owners with stable contextual names and IDs', async () => {
    const onSelect = vi.fn()
    const onToggleVisible = vi.fn()
    const onToggleLocked = vi.fn()
    await renderControls({ onSelect, onToggleVisible, onToggleLocked })

    const header = host.querySelector<HTMLElement>('.map-layer-header-actions')!
    expect(header.dataset.density).toBe('compact')
    expect(header.querySelectorAll(':scope > .ds-tooltip')).toHaveLength(2)
    expect(header.querySelectorAll('.ds-icon-button--compact')).toHaveLength(0)
    expect(
      header.querySelector<HTMLButtonElement>('[aria-label="删除选中图层：上层"]'),
    ).not.toBeNull()
    expect(
      header
        .querySelector<HTMLButtonElement>('[aria-label="删除选中图层：上层"]')
        ?.classList.contains('ds-icon-button--danger'),
    ).toBe(true)

    const stateGroups = host.querySelectorAll<HTMLElement>('.layer-state-actions')
    expect(stateGroups).toHaveLength(2)
    expect([...stateGroups].every((group) => group.dataset.density === 'compact')).toBe(true)
    const floorRow = host
      .querySelector<HTMLButtonElement>('[data-layer-id="floor"]')!
      .closest<HTMLElement>('.map-layer-row')!
    const floorVisible = floorRow.querySelector<HTMLButtonElement>('[aria-label="图层可见：地板"]')!
    const floorLocked = floorRow.querySelector<HTMLButtonElement>('[aria-label="图层锁定：地板"]')!
    expect(floorVisible.getAttribute('aria-pressed')).toBe('false')
    expect(floorLocked.getAttribute('aria-pressed')).toBe('true')
    await act(async () => {
      floorVisible.click()
      floorLocked.click()
    })
    expect(onToggleVisible).toHaveBeenCalledWith('floor')
    expect(onToggleLocked).toHaveBeenCalledWith('floor')

    const selection = host.querySelector<HTMLButtonElement>('[data-layer-id="objects"]')!
    expect(selection.getAttribute('aria-label')).toBe('选择图层：上层（objects）')
    expect(selection.getAttribute('aria-pressed')).toBe('true')
    await act(async () => selection.click())
    expect(onSelect).toHaveBeenCalledWith('objects')

    const order = host.querySelector<HTMLElement>('.layer-order')!
    expect(order.dataset.density).toBe('compact')
    expect(host.querySelectorAll('.layer-order')).toHaveLength(1)
    expect(order.querySelector('[aria-label="上移图层：上层"]')).not.toBeNull()
    expect(order.querySelector('[aria-label="下移图层：上层"]')).not.toBeNull()
    const icons = [...host.querySelectorAll('svg.ds-icon')]
    expect(icons.length).toBeGreaterThan(0)
    expect(
      icons.every(
        (icon) =>
          icon.getAttribute('aria-hidden') === 'true' && icon.getAttribute('focusable') === 'false',
      ),
    ).toBe(true)
    for (const button of host.querySelectorAll<HTMLButtonElement>('.ds-icon-button'))
      expect(tooltipFor(button)?.textContent).toBe(button.getAttribute('aria-label'))
  })

  test('keeps state names stable while pressed state and active identity change', async () => {
    await act(async () => root.render(<StatefulLayerStack />))

    const visible = host.querySelector<HTMLButtonElement>('[aria-label="图层可见：地板"]')!
    const locked = host.querySelector<HTMLButtonElement>('[aria-label="图层锁定：地板"]')!
    expect(visible.getAttribute('aria-pressed')).toBe('false')
    expect(locked.getAttribute('aria-pressed')).toBe('true')
    await act(async () => {
      visible.click()
      locked.click()
    })
    expect(host.querySelector('[aria-label="图层可见：地板"]')?.getAttribute('aria-pressed')).toBe(
      'true',
    )
    expect(host.querySelector('[aria-label="图层锁定：地板"]')?.getAttribute('aria-pressed')).toBe(
      'false',
    )
    expect(host.querySelector('[aria-label="显示图层"]')).toBeNull()
    expect(host.querySelector('[aria-label="解锁图层"]')).toBeNull()

    await act(async () => host.querySelector<HTMLButtonElement>('[data-layer-id="floor"]')!.click())
    expect(host.querySelector('[data-layer-id="floor"]')?.getAttribute('aria-pressed')).toBe('true')
    expect(host.querySelector('[aria-label="删除选中图层：地板"]')).not.toBeNull()
    expect(host.querySelector('[aria-label="删除选中图层：上层"]')).toBeNull()
  })

  test.each([
    'floor',
    '__proto__',
  ])('top-first map stack accepts a drop on the bottom layer %s', async (bottomId) => {
    const map = validateProjectMap({
      version: 4,
      width: 1,
      height: 1,
      tilesetRefs: ['tiles'],
      collision: [[0], [0]],
      layers: [
        { id: bottomId, name: '地板', tiles: [[0], [0]] },
        { id: 'objects', name: '物件', tiles: [[null], [null]] },
      ],
    })
    const dropped = vi.fn()
    installPointerCapture()
    installManualAnimationFrames()
    await renderControls({
      items: [...map.layers].reverse(),
      reorderScopeKey: 'map:start:layers',
      reorderRevision: map,
      onReorder: dropped,
    })
    const rows = host.querySelectorAll<HTMLElement>('[data-ds-reorder-item]')
    expect(rows).toHaveLength(2)
    rows.forEach((row, index) => {
      vi.spyOn(row, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, index * 60, 140, 40))
    })
    const handle = rows[0]!.querySelector<HTMLButtonElement>('[data-ds-reorder-handle]')!
    document.elementFromPoint = () => rows[1]!
    for (const [type, y] of [
      ['pointerdown', 10],
      ['pointermove', 95],
      ['pointerup', 95],
    ] as const) {
      await act(async () => {
        handle.dispatchEvent(pointerEvent(type, { x: 12, y }))
      })
    }
    expect(dropped.mock.calls).toEqual([['objects', 1]])
  })

  test.each([
    { stackOrder: 'top-first' as const, up: 0, down: 2 },
    { stackOrder: 'bottom-first' as const, up: 2, down: 0 },
  ])('$stackOrder maps contextual move actions to visual indices', async ({
    stackOrder,
    up,
    down,
  }) => {
    const onReorder = vi.fn(() => true)
    const orderedItems: readonly LayerStackControlItem[] = [
      { id: 'top', name: '顶层' },
      { id: 'middle', name: '中层' },
      { id: 'bottom', name: '底层' },
    ]
    await renderControls({
      items: orderedItems,
      activeId: 'middle',
      stackOrder,
      reorderRevision: orderedItems,
      onReorder,
    })

    await act(async () =>
      host.querySelector<HTMLButtonElement>('[aria-label="上移图层：中层"]')!.click(),
    )
    expect(onReorder).toHaveBeenLastCalledWith('middle', up)
    await act(async () =>
      host.querySelector<HTMLButtonElement>('[aria-label="下移图层：中层"]')!.click(),
    )
    expect(onReorder).toHaveBeenLastCalledWith('middle', down)
    expect(onReorder).toHaveBeenCalledTimes(2)
  })

  test('shows one nearby reason for shared disabled rules and binds both header actions', async () => {
    const reason = '先接管迁移组合，才能增删或排序图层。'
    await renderControls({ addDisabledReason: reason, deleteDisabledReason: reason })

    const add = host.querySelector<HTMLButtonElement>('[aria-label="新增图层"]')!
    const remove = host.querySelector<HTMLButtonElement>('[aria-label="删除选中图层：上层"]')!
    expect(add.disabled).toBe(true)
    expect(remove.disabled).toBe(true)
    expect(host.querySelectorAll('.layer-stack-disabled-reason')).toHaveLength(1)
    const reasonElement = host.querySelector<HTMLElement>('.layer-stack-disabled-reason')!
    const addDescriptions = new Set(add.getAttribute('aria-describedby')!.split(/\s+/))
    const removeDescriptions = new Set(remove.getAttribute('aria-describedby')!.split(/\s+/))
    expect(addDescriptions.has(reasonElement.id)).toBe(true)
    expect(removeDescriptions.has(reasonElement.id)).toBe(true)
    expect(reasonElement.textContent).toBe(reason)
    expect(
      [...addDescriptions]
        .map((id) => document.getElementById(id))
        .some((element) => element?.getAttribute('role') === 'tooltip'),
    ).toBe(true)
    expect(
      [...removeDescriptions]
        .map((id) => document.getElementById(id))
        .some((element) => element?.getAttribute('role') === 'tooltip'),
    ).toBe(true)
  })

  test('新增单独受限时保留删除能力，说明由新增按钮引用', async () => {
    const reason = '组合放置期间不能增层。'
    await renderControls({ addDisabledReason: reason })
    const add = buttonByLabel(host, '新增图层')
    const remove = buttonByLabel(host, '删除选中图层：上层')
    const explanation = host.querySelector('.layer-stack-disabled-reason')
    expect(add.disabled).toBe(true)
    expect(remove.disabled).toBe(false)
    expect(explanation?.textContent).toBe(reason)
    expect(add.getAttribute('aria-describedby')?.split(/\s+/)).toContain(explanation?.id)
    expect(remove.getAttribute('aria-describedby')?.split(/\s+/)).not.toContain(explanation?.id)
  })

  test('moves the static minimum-layer rule into conceptual help without a persistent reason row', async () => {
    await renderControls({ deleteDisabledReason: '至少保留一个图层。' })

    const add = host.querySelector<HTMLButtonElement>('[aria-label="新增图层"]')!
    const remove = host.querySelector<HTMLButtonElement>('[aria-label="删除选中图层：上层"]')!
    expect(add.disabled).toBe(false)
    expect(remove.disabled).toBe(true)
    expect(host.querySelector('.layer-stack-disabled-reason')).toBeNull()
    const help = host.querySelector<HTMLButtonElement>('[aria-label="图层删除规则说明"]')!
    expect(help).not.toBeNull()
    const helpDescription = document.getElementById(help.getAttribute('aria-describedby')!)!
    expect(helpDescription.getAttribute('role')).toBe('tooltip')
    expect(helpDescription.textContent).toBe('至少保留一个图层。')
    expect(remove.getAttribute('aria-describedby')!.split(/\s+/)).not.toContain(helpDescription.id)
  })
})

function StatefulPaintContext() {
  const [focusEnabled, setFocusEnabled] = useState(false)
  const [viewHeight, setViewHeight] = useState(2)
  return (
    <LayerPaintContext
      layerName="物件"
      focusEnabled={focusEnabled}
      viewHeight={viewHeight}
      maxViewHeight={6}
      onToggleFocus={() => setFocusEnabled((value) => !value)}
      onViewHeightChange={setViewHeight}
    />
  )
}

describe('绘制层的聚焦与高度', () => {
  test('真实切换更新当前聚焦状态和可撤销的按钮文案', async () => {
    await act(async () => root.render(<StatefulPaintContext />))
    const toggle = buttonByLabel(host, '聚焦当前图层和高度')
    expect(toggle.textContent).toBe('聚焦当前')
    expect(toggle.getAttribute('aria-pressed')).toBe('false')

    await act(async () => toggle.click())
    expect(buttonByLabel(host, '关闭其他图层聚焦')).toBe(toggle)
    expect(toggle.textContent).toBe('只看当前')
    expect(toggle.getAttribute('aria-pressed')).toBe('true')
    expect(toggle.title).toBe('关闭聚焦，全部正常显示')
  })

  test('整数高度范围的受控变化更新同一个关联读数', async () => {
    await act(async () => root.render(<StatefulPaintContext />))
    const range = host.querySelector<HTMLInputElement>('input[type="range"]')
    if (!range) throw new Error('Missing display height control')
    const output = host.querySelector('output')
    expect(output?.getAttribute('for')).toBe(range.id)
    expect(output?.textContent).toBe('2')
    expect([range.min, range.max, range.step]).toEqual(['0', '6', '1'])

    await setInputValue(range, '5')
    expect(range.value).toBe('5')
    expect(output?.textContent).toBe('5')
  })
})
