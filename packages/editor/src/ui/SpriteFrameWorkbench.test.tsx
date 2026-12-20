// @vitest-environment jsdom

import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import {
  inspectSpriteFrameDragPayload,
  SemanticFrameShelf,
  SPRITE_FRAME_DRAG_MIME,
  type SpriteFrameView,
  SpriteSourceFramePicker,
} from './SpriteFrameWorkbench.js'

describe('SemanticFrameShelf', () => {
  let host: HTMLDivElement
  let root: Root
  let scrollDescriptor: PropertyDescriptor | undefined

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
    scrollDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView')
  })

  afterEach(async () => {
    try {
      await act(async () => root.unmount())
    } finally {
      host.remove()
      if (scrollDescriptor)
        Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', scrollDescriptor)
      else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView')
      vi.unstubAllGlobals()
      vi.useRealTimers()
    }
  })

  test('单帧行只有具体帧，多帧行首格动画后跟完整帧序', async () => {
    const frames: SpriteFrameView[] = Array.from({ length: 4 }, () => {
      const canvas = document.createElement('canvas')
      canvas.width = 20
      canvas.height = 30
      return { canvas, width: 20, height: 30 }
    })
    const onFrameSelect = vi.fn()
    await act(async () => {
      root.render(
        <SemanticFrameShelf
          frames={frames}
          groups={[
            {
              id: 'fighter',
              label: '战士',
              typeLabel: '玩家战斗',
              active: true,
              rows: [
                { id: 'defend', label: '防御', frames: [3] },
                {
                  id: 'attack',
                  label: '普通攻击',
                  frames: [1, 2, 0],
                  playbackFrames: [1, 2, 0],
                },
              ],
            },
          ]}
          onFrameSelect={onFrameSelect}
        />,
      )
    })
    const rows = host.querySelectorAll('.semantic-frame-row')
    expect(rows).toHaveLength(2)
    expect(rows[0]?.querySelector('.animated')).toBeNull()
    expect(rows[0]?.querySelectorAll('.sprite-frame-cell')).toHaveLength(1)
    expect(rows[1]?.querySelector('.sprite-frame-cell:first-child')?.classList).toContain(
      'animated',
    )
    expect(rows[1]?.querySelectorAll('.sprite-frame-cell')).toHaveLength(4)
    expect(rows[1]?.textContent).toContain('#1')
    expect(rows[1]?.textContent).toContain('#2')
    expect(rows[1]?.textContent).toContain('#0')

    await act(async () =>
      rows[1]?.querySelector<HTMLButtonElement>('[aria-label^="选择源帧 2"]')?.click(),
    )
    expect(onFrameSelect).toHaveBeenCalledWith(2)
  })

  test('单用途嵌入式动作架不重复外层标题和用途身份头', async () => {
    const canvas = document.createElement('canvas')
    canvas.width = 20
    canvas.height = 30
    await act(async () => {
      root.render(
        <SemanticFrameShelf
          presentation="embedded"
          ariaLabel="自定义动作预览"
          frames={[{ canvas, width: 20, height: 30 }]}
          groups={[
            {
              id: 'fighter',
              label: '战士',
              typeLabel: '玩家战斗',
              active: true,
              rows: [{ id: 'idle', label: '待机', frames: [0] }],
            },
          ]}
        />,
      )
    })

    expect(host.querySelector('.semantic-frame-shelf--embedded')).not.toBeNull()
    expect(host.querySelector('.semantic-frame-shelf')?.getAttribute('aria-label')).toBe(
      '自定义动作预览',
    )
    expect(host.querySelector('.semantic-frame-shelf > header')).toBeNull()
    expect(host.querySelector('.semantic-frame-group-head')).toBeNull()
    expect(host.querySelector('.semantic-frame-row-label')?.textContent).toBe('待机')
  })

  test('共享源帧选择器只有一个 Tab 停靠点，并统一键盘与拖拽 payload', async () => {
    const frames: SpriteFrameView[] = Array.from({ length: 4 }, () => ({
      canvas: undefined,
      width: 20,
      height: 30,
    }))
    const scrollIntoView = vi.fn()
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: scrollIntoView,
    })
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] })
    function Harness() {
      const [selected, setSelected] = useState(1)
      return (
        <SpriteSourceFramePicker
          asset="sprite.test"
          frames={frames}
          selectedFrame={selected}
          onSelect={setSelected}
          transferEnabled
          presentation="rail"
        />
      )
    }
    await act(async () => root.render(<Harness />))
    const buttons = [...host.querySelectorAll<HTMLButtonElement>('.sprite-frame-cell')]
    expect(buttons.map((button) => button.tabIndex)).toEqual([-1, 0, -1, -1])
    const end = new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true })
    await act(async () => buttons[1]!.dispatchEvent(end))
    await act(async () => vi.advanceTimersToNextFrame())
    expect(end.defaultPrevented).toBe(true)
    expect(
      [...host.querySelectorAll<HTMLButtonElement>('.sprite-frame-cell')].map(
        (button) => button.tabIndex,
      ),
    ).toEqual([-1, -1, -1, 0])
    expect(scrollIntoView).toHaveBeenCalled()
    expect(document.activeElement).toBe(buttons[3])
    expect(host.querySelector('[role="status"]')?.textContent).toContain('源帧 3')
    const boundary = new KeyboardEvent('keydown', {
      key: 'ArrowRight',
      bubbles: true,
      cancelable: true,
    })
    await act(async () =>
      host.querySelectorAll<HTMLButtonElement>('.sprite-frame-cell')[3]!.dispatchEvent(boundary),
    )
    expect(boundary.defaultPrevented).toBe(true)

    const values = new Map<string, string>()
    const transfer = {
      effectAllowed: 'none',
      setData: (type: string, value: string) => values.set(type, value),
      getData: (type: string) => values.get(type) ?? '',
    }
    const drag = new Event('dragstart', { bubbles: true, cancelable: true })
    Object.defineProperty(drag, 'dataTransfer', { value: transfer })
    await act(async () => buttons[2]!.dispatchEvent(drag))
    expect(transfer.effectAllowed).toBe('copy')
    expect(JSON.parse(values.get(SPRITE_FRAME_DRAG_MIME)!)).toEqual({
      asset: 'sprite.test',
      frame: 2,
    })
    expect(inspectSpriteFrameDragPayload(transfer)).toEqual({
      kind: 'payload',
      value: { asset: 'sprite.test', frame: 2 },
    })
  })
})
