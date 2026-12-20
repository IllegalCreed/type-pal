// @vitest-environment jsdom

import { validateProjectMap } from '@type-pal/content'
import { act } from 'react'
import type { Root } from 'react-dom/client'
import { beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest'
import type { ManualAnimationFrames } from '../../__tests__/animation-frames.js'
import { mountReorderHost, ReorderList } from '../../__tests__/reorder-host.js'
import { LayerStackControls } from '../LayerStackControls.js'
import { DsReorderCollection, DsReorderItem } from './reorder.js'

function pointerEvent(
  type: string,
  options: { x: number; y: number; pointerId?: number; pointerType?: string },
): Event {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    button: 0,
    clientX: options.x,
    clientY: options.y,
  })
  Object.defineProperties(event, {
    pointerId: { value: options.pointerId ?? 7 },
    pointerType: { value: options.pointerType ?? 'mouse' },
    isPrimary: { value: true },
  })
  return event
}

describe('reorder pointer sessions', () => {
  let root: Root
  let host: HTMLDivElement
  let frames: ManualAnimationFrames
  beforeEach(() => {
    const originalHit = Object.getOwnPropertyDescriptor(document, 'elementFromPoint')
    const proto = HTMLElement.prototype
    const saved = ['setPointerCapture', 'hasPointerCapture', 'releasePointerCapture'].map(
      (name) => ({ name, descriptor: Object.getOwnPropertyDescriptor(proto, name) }),
    )
    const captured = new Map<number, HTMLElement>()
    proto.setPointerCapture = vi.fn(function (this: HTMLElement, id: number) {
      captured.set(id, this)
    })
    proto.hasPointerCapture = vi.fn(function (this: HTMLElement, id: number) {
      return captured.get(id) === this
    })
    proto.releasePointerCapture = vi.fn(function (this: HTMLElement, id: number) {
      if (captured.get(id) !== this) throw new Error('Cannot release another handle')
      captured.delete(id)
    })
    onTestFinished(() => {
      if (originalHit) Object.defineProperty(document, 'elementFromPoint', originalHit)
      else Reflect.deleteProperty(document, 'elementFromPoint')
      for (const { name, descriptor } of saved) {
        if (descriptor) Object.defineProperty(proto, name, descriptor)
        else Reflect.deleteProperty(proto, name)
      }
    })
    ;({ host, root, frames } = mountReorderHost())
  })

  function layoutRows(step = 40) {
    const rows = host.querySelectorAll<HTMLElement>('[data-ds-reorder-item]')
    expect(rows).toHaveLength(3)
    rows.forEach((row, i) => {
      vi.spyOn(row, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, i * step, 300, 40))
    })
  }

  async function send(handle: HTMLButtonElement, type: string, x: number, y: number) {
    // The first event queues a microtask so a field blur can finish before the drag baseline is read.
    await act(async () => {
      handle.dispatchEvent(pointerEvent(type, { x, y }))
    })
  }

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
    await act(async () =>
      root.render(
        <LayerStackControls
          activeId="objects"
          items={[...map.layers].reverse()}
          onAdd={() => {}}
          onDelete={() => {}}
          onSelect={() => {}}
          onToggleLocked={() => {}}
          onToggleVisible={() => {}}
          reorderScopeKey="map:start:layers"
          reorderRevision={map}
          stackOrder="top-first"
          onReorder={dropped}
        />,
      ),
    )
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
    'mouse',
    'touch',
    'pen',
  ])('%s pointer hover stays local and valid drop commits once', async (pointerType) => {
    const onReorder = vi.fn()
    await act(async () => root.render(<ReorderList onReorder={onReorder} />))
    const handle = host.querySelector<HTMLButtonElement>('[data-reorder-key="a"]')!
    const target = host.querySelector<HTMLElement>('[data-ds-reorder-item][data-item-key="c"]')!
    layoutRows()
    document.elementFromPoint = vi.fn(() => target)

    await act(async () => {
      handle.dispatchEvent(pointerEvent('pointerdown', { x: 10, y: 10, pointerType }))
    })
    expect(HTMLElement.prototype.setPointerCapture).toHaveBeenCalledWith(7)
    await act(async () => {
      handle.dispatchEvent(pointerEvent('pointermove', { x: 12, y: 12, pointerType }))
      for (let index = 0; index < 20; index += 1)
        handle.dispatchEvent(pointerEvent('pointermove', { x: 20 + index, y: 110, pointerType }))
    })
    expect(onReorder).not.toHaveBeenCalled()
    expect(handle.getAttribute('data-dragging')).toBe('true')

    await act(async () => {
      handle.dispatchEvent(pointerEvent('pointerup', { x: 40, y: 110, pointerType }))
    })
    expect(onReorder).toHaveBeenCalledOnce()
    expect(onReorder.mock.calls[0]?.[0]).toMatchObject({
      sourceKey: 'a',
      targetKey: 'c',
      fromIndex: 0,
      toIndex: 2,
      input: 'pointer',
    })
    expect(HTMLElement.prototype.releasePointerCapture).toHaveBeenCalledWith(7)
  })

  test('one live insertion gap stays stable while peers reflow, scroll shifts it, and no-op stays dark', async () => {
    const onReorder = vi.fn()
    await act(async () => root.render(<ReorderList onReorder={onReorder} />))
    const handle = host.querySelector<HTMLButtonElement>('[data-reorder-key="c"]')!
    const first = host.querySelector<HTMLElement>('[data-item-key="a"]')!
    const second = host.querySelector<HTMLElement>('[data-item-key="b"]')!
    const last = host.querySelector<HTMLElement>('[data-item-key="c"]')!
    layoutRows(60)
    // display:contents gaps hit the visual parent, not either adjacent item.
    const wrapper = host.querySelector<HTMLElement>('[data-test-reorder-wrapper]')!
    document.elementFromPoint = vi.fn(() => wrapper)

    await send(handle, 'pointerdown', 10, 130)
    await send(handle, 'pointermove', 20, 35)
    const firstBoundary = document.body.querySelector<HTMLElement>('.ds-reorder-indicator')!
    expect(firstBoundary.style.top).toBe('49px')
    expect(document.body.querySelectorAll('.ds-reorder-indicator')).toHaveLength(1)
    expect(second.style.transform).toBe('translate3d(0px, 60px, 0)')
    expect(last.style.transform).toBe('translate3d(10px, -95px, 0)')
    expect(second.dataset.reorderPreview).toBe('true')
    expect(last.dataset.dragPreview).toBe('true')
    expect(onReorder).not.toHaveBeenCalled()

    await send(handle, 'pointermove', 20, 65)
    const sameBoundary = document.body.querySelector<HTMLElement>('.ds-reorder-indicator')!
    expect(sameBoundary.style.top).toBe('49px')
    expect(document.body.querySelectorAll('.ds-reorder-indicator')).toHaveLength(1)
    expect(second.style.transform).toBe('translate3d(0px, 60px, 0)')
    expect(last.style.transform).toBe('translate3d(10px, -65px, 0)')
    expect(onReorder).not.toHaveBeenCalled()

    host.scrollTop = 10
    await send(handle, 'pointermove', 20, 65)
    expect(document.body.querySelector<HTMLElement>('.ds-reorder-indicator')!.style.top).toBe(
      '39px',
    )
    expect(second.style.transform).toBe('translate3d(0px, 60px, 0)')
    expect(last.style.transform).toBe('translate3d(10px, -55px, 0)')
    expect(onReorder).not.toHaveBeenCalled()

    await send(handle, 'pointercancel', 20, 65)
    host.scrollTop = 0
    await send(handle, 'pointerdown', 10, 130)
    await send(handle, 'pointermove', 20, 150)
    expect(document.body.querySelector('.ds-reorder-indicator')).toBeNull()
    expect(first.dataset.reorderPreview).toBeUndefined()
    expect(second.dataset.reorderPreview).toBeUndefined()
    expect(last.style.transform).toBe('translate3d(10px, 20px, 0)')
    await send(handle, 'pointerup', 20, 150)
    expect(onReorder).not.toHaveBeenCalled()
  })

  test('swap preview moves only the source and exchanged peer before one final commit', async () => {
    const onReorder = vi.fn()
    await act(async () => root.render(<ReorderList onReorder={onReorder} strategy="swap" />))
    const handle = host.querySelector<HTMLButtonElement>('[data-reorder-key="a"]')!
    const first = host.querySelector<HTMLElement>('[data-item-key="a"]')!
    const second = host.querySelector<HTMLElement>('[data-item-key="b"]')!
    const last = host.querySelector<HTMLElement>('[data-item-key="c"]')!
    layoutRows(60)
    const wrapper = host.querySelector<HTMLElement>('[data-test-reorder-wrapper]')!
    document.elementFromPoint = vi.fn(() => wrapper)

    await send(handle, 'pointerdown', 10, 10)
    await send(handle, 'pointermove', 20, 130)

    expect(first.style.transform).toBe('translate3d(10px, 120px, 0)')
    expect(second.style.transform).toBe('translate3d(0px, 0px, 0)')
    expect(last.style.transform).toBe('translate3d(0px, -120px, 0)')
    expect(onReorder).not.toHaveBeenCalled()

    await send(handle, 'pointerup', 20, 130)
    expect(onReorder).toHaveBeenCalledOnce()
    expect(onReorder.mock.calls[0]?.[0]).toMatchObject({
      sourceKey: 'a',
      targetKey: 'c',
      fromIndex: 0,
      toIndex: 2,
      input: 'pointer',
    })
  })

  test('pointer threshold is inclusive at six CSS pixels', async () => {
    const onReorder = vi.fn()
    await act(async () => root.render(<ReorderList onReorder={onReorder} />))
    const handle = host.querySelector<HTMLButtonElement>('[data-reorder-key="a"]')!
    layoutRows()
    document.elementFromPoint = () => handle
    await send(handle, 'pointerdown', 10, 10)
    await send(handle, 'pointermove', 13, 14)
    expect(handle.dataset.dragging).toBeUndefined()
    await send(handle, 'pointermove', 16, 10)
    expect(handle.dataset.dragging).toBe('true')
    await send(handle, 'pointerup', 16, 10)
    expect(handle.dataset.dragging).toBeUndefined()
    expect(onReorder).not.toHaveBeenCalled()
  })

  test.each([
    'lostpointercapture',
    'pointercancel',
    'Escape',
    'blur',
    'hidden',
    'disabled',
    'revision',
    'scope',
    'unmount',
  ])('cancels an active projection on %s', async (reason) => {
    const onReorder = vi.fn()
    await act(async () => root.render(<ReorderList onReorder={onReorder} />))
    const handle = host.querySelector<HTMLButtonElement>('[data-reorder-key="a"]')!
    layoutRows()
    document.elementFromPoint = () => host.querySelector('[data-item-key="c"]')
    await send(handle, 'pointerdown', 10, 10)
    await send(handle, 'pointermove', 20, 110)
    expect(handle.dataset.dragging).toBe('true')
    expect(document.querySelector('.ds-reorder-indicator')).not.toBeNull()
    expect(handle.hasPointerCapture(7)).toBe(true)
    switch (reason) {
      case 'pointercancel':
      case 'lostpointercapture':
        if (reason === 'lostpointercapture') handle.releasePointerCapture(7)
        await send(handle, reason, 20, 110)
        break
      case 'Escape': {
        const escapeKey = new KeyboardEvent('keydown', {
          key: 'Escape',
          cancelable: true,
          bubbles: true,
        })
        await act(async () => {
          window.dispatchEvent(escapeKey)
        })
        expect(escapeKey.defaultPrevented).toBe(true)
        break
      }
      case 'blur':
        await act(async () => {
          window.dispatchEvent(new Event('blur'))
        })
        break
      case 'hidden':
        vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
        await act(async () => {
          document.dispatchEvent(new Event('visibilitychange'))
        })
        break
      case 'disabled':
        await act(async () => root.render(<ReorderList onReorder={onReorder} disabledKey="a" />))
        expect(handle.disabled).toBe(true)
        await send(handle, 'pointerup', 20, 110)
        break
      case 'scope':
        await act(async () => root.render(<ReorderList onReorder={onReorder} scopeKey="another" />))
        break
      case 'revision':
        await act(async () => root.render(<ReorderList onReorder={onReorder} revision={2} />))
        break
      case 'unmount':
        await act(async () => root.render(null))
        break
    }
    expect(handle.hasPointerCapture(7)).toBe(false)
    expect(document.querySelector('.ds-reorder-indicator')).toBeNull()
    expect(frames.pending).toBe(0)
    if (reason !== 'unmount') {
      expect(handle.dataset.dragging).toBeUndefined()
      await send(handle, 'pointerup', 20, 110)
    }
    expect(onReorder).not.toHaveBeenCalled()
  })

  test('leaving the collection or entering a disabled target clears the last valid projection', async () => {
    const onReorder = vi.fn()
    await act(async () => root.render(<ReorderList onReorder={onReorder} dropDisabledKey="b" />))
    const handle = host.querySelector<HTMLButtonElement>('[data-reorder-key="a"]')!
    const blocked = host.querySelector<HTMLElement>('[data-item-key="b"]')!
    const valid = host.querySelector<HTMLElement>('[data-item-key="c"]')!
    layoutRows()
    document.elementFromPoint = (_x, y) => (y > 100 ? valid : y >= 0 ? blocked : null)
    // After A moves to the end, B occupies 0..40. Crossing its midpoint chooses the disabled slot.
    for (const y of [35, -5]) {
      await send(handle, 'pointerdown', 10, 10)
      await send(handle, 'pointermove', 20, 110)
      expect(blocked.style.transform).toBe('translate3d(0px, -40px, 0)')
      expect(document.querySelector('.ds-reorder-indicator')).not.toBeNull()
      await send(handle, 'pointermove', 20, y)
      expect(document.querySelector('.ds-reorder-indicator')).toBeNull()
      await send(handle, 'pointerup', 20, y)
      expect(onReorder).not.toHaveBeenCalled()
    }
  })

  test('auto-scroll uses the nearest modal owner and never escapes to the outer page', async () => {
    const onReorder = vi.fn()
    await act(async () =>
      root.render(
        <div data-outer-scroll="true" style={{ overflowY: 'auto' }}>
          <div role="dialog" aria-modal="true">
            <div data-modal-scroll="true" style={{ overflowY: 'auto' }}>
              <ReorderList onReorder={onReorder} />
            </div>
          </div>
        </div>,
      ),
    )
    const outer = host.querySelector<HTMLElement>('[data-outer-scroll]')!
    const modal = host.querySelector<HTMLElement>('[data-modal-scroll]')!
    for (const element of [outer, modal]) {
      Object.defineProperties(element, {
        scrollHeight: { configurable: true, value: 300 },
        clientHeight: { configurable: true, value: 100 },
      })
      vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 300, 100))
    }
    const handle = host.querySelector<HTMLButtonElement>('[data-reorder-key="a"]')!
    layoutRows()
    document.elementFromPoint = () => host.querySelector('[data-item-key="c"]')
    await send(handle, 'pointerdown', 10, 10)
    await send(handle, 'pointermove', 20, 95)
    expect(frames.pending).toBe(1)
    await act(async () => frames.pump())
    expect(modal.scrollTop).toBe(14)
    expect(outer.scrollTop).toBe(0)
    expect(
      host.querySelector('.ds-reorder-indicator')?.closest('[aria-modal="true"]'),
    ).not.toBeNull()
    await send(handle, 'pointercancel', 20, 95)
    expect(onReorder).not.toHaveBeenCalled()
    expect(frames.pending).toBe(0)
  })

  test('drag with no scroll owner runs the queued frame without scrolling or committing, then drop commits once', async () => {
    const onReorder = vi.fn()
    await act(async () => root.render(<ReorderList onReorder={onReorder} />))
    const handle = host.querySelector<HTMLButtonElement>('[data-reorder-key="a"]')!
    layoutRows()
    document.elementFromPoint = () => host.querySelector('[data-item-key="c"]')
    await send(handle, 'pointerdown', 10, 10)
    await send(handle, 'pointermove', 20, 110)
    await send(handle, 'pointermove', 22, 112)
    expect(frames.pending).toBe(1)
    expect(handle.dataset.dragging).toBe('true')
    expect(onReorder).not.toHaveBeenCalled()
    await act(async () => frames.pump())
    expect(frames.pending).toBe(0)
    expect(document.body.scrollTop).toBe(0)
    expect(document.documentElement.scrollTop).toBe(0)
    expect(onReorder).not.toHaveBeenCalled()
    expect(handle.dataset.dragging).toBe('true')
    await send(handle, 'pointerup', 40, 110)
    expect(onReorder).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        sourceKey: 'a',
        targetKey: 'c',
        fromIndex: 0,
        toIndex: 2,
        input: 'pointer',
      }),
    )
  })

  test('composition blocks pointer capture and leaves the field interaction owner untouched', async () => {
    const onReorder = vi.fn()
    await act(async () => root.render(<ReorderList onReorder={onReorder} />))
    const collection = host.querySelector<HTMLElement>('[data-ds-reorder-scope]')!
    const handle = host.querySelector<HTMLButtonElement>('[data-reorder-key="a"]')!
    await act(async () => {
      collection.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
      handle.dispatchEvent(pointerEvent('pointerdown', { x: 10, y: 10 }))
      collection.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }))
    })
    expect(HTMLElement.prototype.setPointerCapture).not.toHaveBeenCalled()
    expect(onReorder).not.toHaveBeenCalled()
  })

  test('outer collection resolves its own item through a nested collection', async () => {
    const outerReorder = vi.fn()
    await act(async () =>
      root.render(
        <DsReorderCollection
          adoptionId="test/outer"
          scopeKey="outer"
          entries={[
            { key: 'outer-a', label: '外甲' },
            { key: 'outer-b', label: '外乙' },
          ]}
          revision={1}
          onReorder={outerReorder}
        >
          <DsReorderItem itemKey="outer-a">
            <DsReorderCollection
              adoptionId="test/inner"
              scopeKey="inner"
              entries={[
                { key: 'inner-a', label: '内甲' },
                { key: 'inner-b', label: '内乙' },
              ]}
              revision={1}
              onReorder={() => {}}
            >
              <DsReorderItem itemKey="inner-a">内甲</DsReorderItem>
              <DsReorderItem itemKey="inner-b">内乙</DsReorderItem>
            </DsReorderCollection>
          </DsReorderItem>
          <DsReorderItem itemKey="outer-b">外乙</DsReorderItem>
        </DsReorderCollection>,
      ),
    )
    const handle = host.querySelector<HTMLButtonElement>('[data-reorder-key="outer-b"]')!
    const inner = host.querySelector<HTMLElement>('[data-item-key="inner-a"]')!
    const outer = host.querySelector<HTMLElement>('[data-item-key="outer-a"]')!
    vi.spyOn(outer, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 300, 80))
    document.elementFromPoint = vi.fn(() => inner)
    await send(handle, 'pointerdown', 10, 100)
    await act(async () => {
      handle.dispatchEvent(pointerEvent('pointermove', { x: 20, y: 10 }))
      handle.dispatchEvent(pointerEvent('pointerup', { x: 20, y: 10 }))
    })
    expect(outerReorder).toHaveBeenCalledOnce()
    expect(outerReorder.mock.calls[0]?.[0]).toMatchObject({ fromIndex: 1, toIndex: 0 })
  })
})
