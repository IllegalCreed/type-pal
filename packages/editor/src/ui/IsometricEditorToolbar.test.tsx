// @vitest-environment jsdom

import { act, type ComponentProps } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { unmountHost } from '../__tests__/react-host-cleanup.js'
import { installReactActEnvironment, waitForReact } from '../__tests__/react-io-wait.js'
import { buttonByLabel } from './__tests__/dom-gestures.js'
import { IsometricEditorToolbar } from './IsometricEditorToolbar.js'

let host: HTMLDivElement
let root: Root
let restoreAct: () => void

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
    restoreAct()
  }
})

async function renderToolbar(
  overrides: Partial<ComponentProps<typeof IsometricEditorToolbar>> = {},
) {
  const props: ComponentProps<typeof IsometricEditorToolbar> = {
    activeTool: 'brush',
    onToolChange: vi.fn(),
    brushSize: 1,
    onBrushSizeChange: vi.fn(),
    paintHeight: 0,
    maxPaintHeight: 3,
    onPaintHeightChange: vi.fn(),
    collisionPaint: 'set',
    onCollisionPaintChange: vi.fn(),
    showGrid: true,
    onShowGridChange: vi.fn(),
    showCollision: false,
    onShowCollisionChange: vi.fn(),
    ...overrides,
  }
  await act(async () => root.render(<IsometricEditorToolbar {...props} />))
  return props
}

async function click(element: HTMLElement): Promise<void> {
  await act(async () => element.click())
}

async function keyDown(element: HTMLElement, key: string): Promise<void> {
  await act(async () =>
    element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })),
  )
}

function optionTray(trigger: HTMLButtonElement): HTMLElement | null {
  const id = trigger.getAttribute('aria-controls')
  return id ? document.getElementById(id) : null
}

function openOptionTray(trigger: HTMLButtonElement): HTMLElement {
  const tray = optionTray(trigger)
  if (!tray || tray.getAttribute('role') !== 'listbox')
    throw new Error(`Missing open listbox for ${trigger.getAttribute('aria-label')}`)
  return tray
}

describe('地图与组合的浮动工具托盘', () => {
  test('键盘打开，方向键在屏幕顶层移动焦点，点击只提交一次当前工具选项', async () => {
    const { onBrushSizeChange } = await renderToolbar({ brushSize: 2 })
    const trigger = buttonByLabel(host, '笔刷面积')
    await keyDown(trigger, 'ArrowDown')
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    const tray = openOptionTray(trigger)
    expect(tray.closest('.map-tool-option-layer')?.parentElement).toBe(document.body)
    const options = [...tray.querySelectorAll<HTMLButtonElement>('[role="option"]')]
    const first = buttonByLabel(tray, '1 × 1')
    const selected = buttonByLabel(tray, '2 × 2')
    const larger = buttonByLabel(tray, '4 × 4')
    const last = buttonByLabel(tray, '5 × 5')
    expect(selected.getAttribute('aria-selected')).toBe('true')

    await waitForReact(() => expect(document.activeElement).toBe(selected))
    await keyDown(selected, 'End')
    expect(document.activeElement).toBe(last)
    await keyDown(last, 'Home')
    expect(document.activeElement).toBe(first)
    await keyDown(first, 'ArrowLeft')
    expect(document.activeElement).toBe(last)
    await keyDown(last, 'ArrowRight')
    expect(document.activeElement).toBe(first)
    expect(options).toHaveLength(5)
    expect(onBrushSizeChange).not.toHaveBeenCalled()

    await click(larger)
    expect(onBrushSizeChange).toHaveBeenCalledExactlyOnceWith(4)
    expect(optionTray(trigger)).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })

  test('Enter 打开，Esc 或外部按下关闭并把焦点还给触发器', async () => {
    await renderToolbar()
    const trigger = buttonByLabel(host, '绘制高度')
    await keyDown(trigger, 'Enter')
    const tray = openOptionTray(trigger)
    await keyDown(tray, 'Escape')
    expect(optionTray(trigger)).toBeNull()
    expect(document.activeElement).toBe(trigger)

    await click(trigger)
    expect(openOptionTray(trigger).isConnected).toBe(true)
    await act(async () =>
      document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true })),
    )
    expect(optionTray(trigger)).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })

  test('快速重开托盘只把焦点交给这次打开的当前选项', async () => {
    const frames = new Map<number, FrameRequestCallback>()
    let nextFrame = 1
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      const id = nextFrame++
      frames.set(id, callback)
      return id
    })
    vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
    const focused: string[] = []
    const recordFocus = (event: FocusEvent) => {
      if (event.target instanceof HTMLElement && event.target.getAttribute('role') === 'option')
        focused.push(event.target.textContent ?? '')
    }
    document.addEventListener('focusin', recordFocus)
    try {
      await renderToolbar({ paintHeight: 0 })
      const trigger = buttonByLabel(host, '绘制高度')
      await click(trigger)
      await keyDown(openOptionTray(trigger), 'Escape')
      await renderToolbar({ paintHeight: 2 })
      await click(trigger)

      for (const callback of frames.values()) callback(performance.now())
      expect(focused).toEqual(['H2'])
      expect(document.activeElement).toBe(buttonByLabel(openOptionTray(trigger), 'H2'))
    } finally {
      document.removeEventListener('focusin', recordFocus)
      vi.unstubAllGlobals()
    }
  })

  test('绘制高度上限决定可选项，禁用后既关闭托盘也不接收键盘', async () => {
    const { onPaintHeightChange } = await renderToolbar({ maxPaintHeight: 2 })
    const trigger = buttonByLabel(host, '绘制高度')
    await click(trigger)
    const tray = openOptionTray(trigger)
    expect(
      [...tray.querySelectorAll('[role="option"]')].map((option) => option.textContent),
    ).toEqual(['H0', 'H1', 'H2'])
    await click(buttonByLabel(tray, 'H2'))
    expect(onPaintHeightChange).toHaveBeenCalledExactlyOnceWith(2)

    await click(trigger)
    openOptionTray(trigger)
    await renderToolbar({ onPaintHeightChange, paintHeightDisabled: true })
    expect(trigger.disabled).toBe(true)
    expect(optionTray(trigger)).toBeNull()
    await keyDown(trigger, 'ArrowDown')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(onPaintHeightChange).toHaveBeenCalledExactlyOnceWith(2)
  })
})

describe('工具栏对两个画布宿主的投影', () => {
  test('取样、绘制和导航按职责分组，禁用工具无法触发操作', async () => {
    const { onToolChange } = await renderToolbar({
      activeTool: 'select',
      disabledTools: { fill: true },
      selectionOptions: (
        <label>
          <input type="checkbox" /> 跨层
        </label>
      ),
      paintTileControl: <button type="button">当前瓦片</button>,
    })
    const select = buttonByLabel(host, '选择地图内容')
    const brush = buttonByLabel(host, '🖌 笔刷')
    const sample = buttonByLabel(host, '◉ 取样')
    const paintTile = buttonByLabel(host, '当前瓦片')
    const fill = buttonByLabel(host, '🪣 填充')

    expect(sample.parentElement).toBe(paintTile.parentElement)
    expect(brush.parentElement).not.toBe(paintTile.parentElement)
    expect(select.getAttribute('aria-pressed')).toBe('true')
    expect(brush.getAttribute('aria-pressed')).toBe('false')
    expect(host.querySelector('fieldset.map-inline-option legend')?.textContent).toBe(
      '选择工具选项',
    )
    expect(host.querySelector('[aria-label="笔刷面积"]')).toBeNull()
    expect(host.querySelector('[aria-label="绘制高度"]')).toBeNull()
    expect(fill.disabled).toBe(true)
    await click(fill)
    expect(onToolChange).not.toHaveBeenCalled()
    await click(brush)
    expect(onToolChange).toHaveBeenCalledExactlyOnceWith('brush')
  })

  test('碰撞绘制模式与视图显示开关发出独立操作', async () => {
    const { onCollisionPaintChange, onShowCollisionChange, onShowGridChange } = await renderToolbar(
      {
        activeTool: 'collision',
      },
    )
    const mark = buttonByLabel(host, '标记')
    const clear = buttonByLabel(host, '清除')
    expect(mark.getAttribute('aria-pressed')).toBe('true')
    expect(clear.getAttribute('aria-pressed')).toBe('false')
    await click(clear)
    expect(onCollisionPaintChange).toHaveBeenCalledExactlyOnceWith('clear')

    const trigger = buttonByLabel(host, '视图')
    await click(trigger)
    const grid = buttonByLabel(document, '显示网格')
    const collision = buttonByLabel(document, '显示碰撞')
    expect(grid.getAttribute('aria-checked')).toBe('true')
    expect(collision.getAttribute('aria-checked')).toBe('false')
    await click(collision)
    expect(onShowCollisionChange).toHaveBeenCalledExactlyOnceWith(true)

    await click(trigger)
    await click(buttonByLabel(document, '显示网格'))
    expect(onShowGridChange).toHaveBeenCalledExactlyOnceWith(false)
    expect(onCollisionPaintChange).toHaveBeenCalledTimes(1)
  })
})
