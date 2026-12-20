// @vitest-environment jsdom

import { act, useState } from 'react'
import type { Root } from 'react-dom/client'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { ManualAnimationFrames } from '../../__tests__/animation-frames.js'
import { buttonByText } from '../../__tests__/form-gestures.js'
import { entries, mountReorderHost, ReorderList } from '../../__tests__/reorder-host.js'
import { LayerStackControls } from '../LayerStackControls.js'
import {
  DsReorderCollection,
  type DsReorderIntent,
  DsReorderItem,
  DsReorderMoveButton,
  reorderDsItems,
} from './reorder.js'

function StatefulHarness(props: {
  onReorder(intent: DsReorderIntent): boolean | undefined
  orientation?: 'vertical' | 'horizontal'
  disabled?: boolean
  dropDisabledKey?: string
}) {
  const [items, setItems] = useState(entries)
  return (
    <>
      <button
        type="button"
        onClick={() => setItems((current) => current.filter(({ key }) => key !== 'c'))}
      >
        移除丙
      </button>
      <DsReorderCollection
        adoptionId="test/stateful"
        scopeKey="test-stateful"
        orientation={props.orientation}
        disabled={props.disabled}
        entries={items.map((entry) => ({
          ...entry,
          dropDisabled: entry.key === props.dropDisabledKey,
        }))}
        revision={items.map((item) => item.key).join('|')}
        onReorder={(intent) => {
          if (props.onReorder(intent) === false) return false
          setItems((current) => [...reorderDsItems(current, intent)])
        }}
      >
        {items.map((entry) => (
          <DsReorderItem itemKey={entry.key} key={entry.key}>
            <div data-content={entry.key}>{entry.label}内容</div>
            <DsReorderMoveButton itemKey={entry.key} direction="backward" />
            <DsReorderMoveButton itemKey={entry.key} direction="forward" />
            <DsReorderMoveButton itemKey={entry.key} direction="first" />
            <DsReorderMoveButton itemKey={entry.key} direction="last" />
          </DsReorderItem>
        ))}
      </DsReorderCollection>
    </>
  )
}

describe('DsReorderCollection', () => {
  let root: Root
  let host: HTMLDivElement
  let frames: ManualAnimationFrames
  beforeEach(() => {
    ;({ host, root, frames } = mountReorderHost())
  })
  test('renders one first-slot handle per item inside the item boundary without nesting controls', async () => {
    await act(async () => root.render(<ReorderList onReorder={() => {}} />))
    const rows = host.querySelectorAll<HTMLElement>('[data-ds-reorder-item]')
    expect(rows).toHaveLength(3)
    for (const row of rows) {
      expect(row.firstElementChild?.getAttribute('data-ds-reorder-rail')).toBe('true')
      expect(row.querySelector('[data-ds-reorder-handle]')?.closest('[data-content]')).toBeNull()
    }
    expect(host.querySelector('[data-reorder-key="a"]')?.getAttribute('aria-label')).toBe(
      '调整甲顺序，第 1 项，共 3 项',
    )
  })

  test('keyboard pick, move, Home/End, drop and cancel commit at most once with live feedback', async () => {
    const onReorder = vi.fn()
    await act(async () => root.render(<ReorderList onReorder={onReorder} />))
    const handle = host.querySelector<HTMLButtonElement>('[data-reorder-key="a"]')!

    await act(async () => {
      handle.focus()
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
    })
    expect(handle.getAttribute('aria-pressed')).toBe('true')
    expect(onReorder).not.toHaveBeenCalled()
    expect(host.querySelector('[aria-live="polite"]')?.textContent).toContain('第 3 项，共 3 项')

    await act(async () => {
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      handle.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, repeat: true }),
      )
    })
    expect(onReorder).toHaveBeenCalledOnce()
    expect(onReorder.mock.calls[0]?.[0]).toMatchObject({
      sourceKey: 'a',
      targetKey: 'c',
      fromIndex: 0,
      toIndex: 2,
      input: 'keyboard',
    })
    expect(host.querySelector('[aria-live="polite"]')?.textContent).toContain('已移动甲到第 3 项')
    expect(handle.getAttribute('aria-pressed')).toBe('false')

    await act(async () => {
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(onReorder).toHaveBeenCalledOnce()
    expect(handle.getAttribute('aria-pressed')).toBe('false')

    const lastHandle = host.querySelector<HTMLButtonElement>('[data-reorder-key="c"]')!
    await act(async () => {
      lastHandle.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
      lastHandle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
      lastHandle.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
    })
    expect(onReorder).toHaveBeenCalledTimes(2)
    expect(onReorder.mock.calls[1]?.[0]).toMatchObject({
      sourceKey: 'c',
      targetKey: 'a',
      fromIndex: 2,
      toIndex: 0,
      input: 'keyboard',
    })
  })

  test('domain-level canonical no-op returns false, announces unchanged and skips settle motion', async () => {
    const onReorder = vi.fn(() => false)
    await act(async () => root.render(<ReorderList onReorder={onReorder} />))
    const handle = host.querySelector<HTMLButtonElement>('[data-reorder-key="a"]')!
    await act(async () => {
      handle.focus()
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    expect(onReorder).toHaveBeenCalledOnce()
    expect(host.querySelector('[aria-live="polite"]')?.textContent).toContain('甲顺序未改变')
    expect(host.querySelector('[data-reorder-settling]')).toBeNull()
    expect(host.querySelector('[data-picked="true"]')).toBeNull()
  })

  test('horizontal keys, disabled targets, canReorder and fallback buttons share target resolution', async () => {
    const onReorder = vi.fn()
    const canReorder = vi.fn((_intent: DsReorderIntent) => false)
    await act(async () =>
      root.render(
        <ReorderList
          onReorder={onReorder}
          orientation="horizontal"
          dropDisabledKey="b"
          fallback
          canReorder={canReorder}
        />,
      ),
    )
    const handle = host.querySelector<HTMLButtonElement>('[data-reorder-key="a"]')!
    await act(async () => {
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    expect(canReorder).toHaveBeenCalledOnce()
    expect(canReorder.mock.calls[0]?.[0]).toMatchObject({ fromIndex: 0, toIndex: 2 })
    expect(onReorder).not.toHaveBeenCalled()

    const move = host.querySelector<HTMLButtonElement>('[aria-label="下移甲"]')!
    expect(move.disabled).toBe(false)
    expect(move.classList).toContain('ds-icon-button--secondary')
    await act(async () => move.click())
    expect(canReorder).toHaveBeenCalledTimes(2)
    expect(canReorder.mock.calls[1]?.[0]).toMatchObject({ fromIndex: 0, toIndex: 2 })
    expect(onReorder).not.toHaveBeenCalled()
  })

  test('real rerender restores focus and scrolls the same logical handle into view', async () => {
    const onReorder = vi.fn()
    const order = () =>
      [...host.querySelectorAll('[data-item-key]')].map((item) =>
        item.getAttribute('data-item-key'),
      )
    await act(async () => root.render(<StatefulHarness onReorder={onReorder} />))
    const handle = host.querySelector<HTMLButtonElement>('[data-reorder-key="a"]')!
    const remove = host.querySelector<HTMLButtonElement>('button')!
    const scrollIntoView = vi.fn()
    handle.scrollIntoView = scrollIntoView
    await act(async () => {
      handle.focus()
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    expect(onReorder).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ toIndex: 2 }))
    expect(order()).toEqual(['b', 'c', 'a'])
    await act(async () => {
      remove.focus()
      remove.click()
    })
    expect(order()).toEqual(['b', 'a'])
    expect(document.activeElement).toBe(remove)
    expect(scrollIntoView).not.toHaveBeenCalled()
    await act(async () => frames.pump())
    expect(document.activeElement).toBe(handle)
    expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({
      block: 'nearest',
      inline: 'nearest',
      behavior: 'auto',
    })
    await act(async () => frames.pump())
    expect(frames.pending).toBe(0)
  })

  const order = () =>
    [...host.querySelectorAll<HTMLElement>('[data-item-key]')].map((item) => item.dataset.itemKey)
  const button = (label: string) => buttonByText(host, label)

  test('moving the middle item down applies one adjacent intent and renders the new order', async () => {
    const onReorder = vi.fn()
    await act(async () => root.render(<StatefulHarness onReorder={onReorder} />))
    expect(button('上移甲').disabled).toBe(true)
    expect(button('下移丙').disabled).toBe(true)
    await act(async () => button('下移乙').click())
    expect(order()).toEqual(['a', 'c', 'b'])
    expect(onReorder).toHaveBeenCalledExactlyOnceWith({
      adoptionId: 'test/stateful',
      scopeKey: 'test-stateful',
      sourceKey: 'b',
      targetKey: 'c',
      fromIndex: 1,
      toIndex: 2,
      placement: 'after',
      input: 'button',
    })
    expect(button('下移乙').disabled).toBe(true)
  })

  test('horizontal first and forward buttons show their direction and skip forbidden destinations', async () => {
    const onReorder = vi.fn()
    await act(async () =>
      root.render(
        <StatefulHarness orientation="horizontal" dropDisabledKey="b" onReorder={onReorder} />,
      ),
    )
    expect(host.querySelector('[data-orientation="horizontal"]')).not.toBeNull()
    expect(button('上移乙').disabled).toBe(false)
    expect(button('下移甲').querySelector('path')?.getAttribute('d')).toBe('m6 4 4 4-4 4')
    expect(button('将丙移到最前').querySelector('path')?.getAttribute('d')).toBe('m10 4-4 4 4 4')
    await act(async () => button('下移甲').click())
    expect(order()).toEqual(['b', 'c', 'a'])
    expect(onReorder).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        sourceKey: 'a',
        targetKey: 'c',
        fromIndex: 0,
        toIndex: 2,
        input: 'button',
      }),
    )
    await act(async () => button('将甲移到最前').click())
    expect(order()).toEqual(['b', 'a', 'c'])
    expect(onReorder).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        sourceKey: 'a',
        targetKey: 'c',
        fromIndex: 2,
        toIndex: 1,
        placement: 'before',
      }),
    )
    expect(onReorder).toHaveBeenCalledTimes(2)
  })

  test('first button takes the last row to the front and restores focus on that row', async () => {
    const onReorder = vi.fn()
    await act(async () => root.render(<StatefulHarness onReorder={onReorder} />))
    await act(async () => button('将丙移到最前').click())
    expect(order()).toEqual(['c', 'a', 'b'])
    expect(onReorder).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        sourceKey: 'c',
        targetKey: 'a',
        fromIndex: 2,
        toIndex: 0,
        input: 'button',
      }),
    )
    await act(async () => frames.pump())
    expect(document.activeElement).toBe(host.querySelector('[data-reorder-key="c"]'))
  })

  test('a disabled collection locks every handle and action; domain rejection keeps order', async () => {
    const onReorder = vi.fn(() => false)
    await act(async () => root.render(<StatefulHarness disabled onReorder={onReorder} />))
    const controls = host.querySelectorAll<HTMLButtonElement>('[data-ds-reorder-item] button')
    expect(controls).toHaveLength(15)
    for (const control of controls) expect(control.disabled).toBe(true)
    await act(async () => button('下移甲').click())
    expect(onReorder).not.toHaveBeenCalled()
    await act(async () => root.render(<StatefulHarness onReorder={onReorder} />))
    await act(async () => button('下移甲').click())
    expect(onReorder).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ fromIndex: 0, toIndex: 1, input: 'button' }),
    )
    expect(order()).toEqual(['a', 'b', 'c'])
    expect(host.querySelector('[aria-live="polite"]')?.textContent).toContain('甲顺序未改变')
  })

  test('keyboard blur abandons a valid move after one accepted button change', async () => {
    const onReorder = vi.fn()
    const canReorder = vi.fn(() => true)
    await act(async () =>
      root.render(<ReorderList onReorder={onReorder} disabled fallback canReorder={canReorder} />),
    )
    expect(host.querySelector<HTMLButtonElement>('[data-reorder-key="a"]')?.disabled).toBe(true)

    await act(async () =>
      root.render(<ReorderList onReorder={onReorder} fallback canReorder={canReorder} />),
    )
    const moveButton = host.querySelector<HTMLButtonElement>('[aria-label="下移甲"]')!
    await act(async () => moveButton.click())
    expect(canReorder).toHaveBeenCalledOnce()
    expect(onReorder).toHaveBeenCalledOnce()
    expect(onReorder.mock.calls[0]?.[0]).toMatchObject({
      adoptionId: 'test/list',
      scopeKey: 'test-list',
      fromIndex: 0,
      toIndex: 1,
      input: 'button',
    })

    const handle = host.querySelector<HTMLButtonElement>('[data-reorder-key="a"]')!

    await act(async () => handle.focus())
    await act(async () => {
      for (const key of [' ', 'End'])
        handle.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
    })
    expect(handle.getAttribute('aria-pressed')).toBe('true')
    await act(async () => moveButton.focus())
    expect(handle.getAttribute('aria-pressed')).toBe('false')
    expect(onReorder).toHaveBeenCalledOnce()
  })
  test('duplicate item keys identify the conflicting adoption and key', () => {
    expect(() =>
      act(() =>
        root.render(
          <DsReorderCollection
            adoptionId="test/duplicate"
            scopeKey="scope"
            revision={1}
            entries={[
              { key: 'dup', label: '甲' },
              { key: 'dup', label: '乙' },
            ]}
            onReorder={() => {}}
          >
            <DsReorderItem itemKey="dup">甲</DsReorderItem>
          </DsReorderCollection>,
        ),
      ),
    ).toThrow('DsReorderCollection(test/duplicate) requires unique item keys: dup')
  })
  test('a queued focus cannot jump into another layer stack with the same IDs', async () => {
    const onReorder = vi.fn()
    const stack = (scope: string) => (
      <LayerStackControls
        items={[
          { id: 'objects', name: '物件' },
          { id: 'floor', name: '地板' },
        ]}
        activeId="objects"
        onAdd={() => {}}
        onDelete={() => {}}
        onSelect={() => {}}
        onToggleLocked={() => {}}
        onToggleVisible={() => {}}
        reorderScopeKey={scope}
        reorderRevision={1}
        stackOrder="top-first"
        onReorder={onReorder}
      />
    )
    await act(async () => root.render(stack('map:inn:layers')))
    await act(async () => button('下移图层：物件').click())
    expect(onReorder).toHaveBeenCalledExactlyOnceWith('objects', 1)
    await act(async () => root.render(stack('map:town:layers')))
    const selection = button('选择图层：地板（floor）')
    await act(async () => selection.focus())
    expect(document.activeElement).toBe(selection)
    await act(async () => frames.pump())
    expect(document.activeElement).toBe(selection)
  })
})
