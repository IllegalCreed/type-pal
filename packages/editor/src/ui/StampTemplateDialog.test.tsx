// @vitest-environment jsdom

import type { StampTemplate } from '@type-pal/content'
import {
  buildBlankProjectMap,
  buildProjectMapLayer,
  insertProjectMapLayer,
  paintProjectMapCollision,
  paintProjectMapTiles,
} from '@type-pal/reforge'
import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { installBrowserHardwarePorts } from '../__tests__/bitmap-test-port.js'
import { installReactActEnvironment } from '../__tests__/react-io-wait.js'
import { referenceTilesetState } from '../core/__tests__/tileset-reference-project.js'
import { EditSession } from '../core/edit-session.js'
import type { MapSelection } from '../core/map-selection.js'
import { StampTemplateDialog } from './StampTemplateDialog.js'

function fixture(tilesetId = 'tiles-a') {
  let map = buildBlankProjectMap(3, 2, tilesetId)
  map = paintProjectMapTiles(map, [
    { layerId: 'floor', row: 0, col: 0, tileId: 1, tilesetId, height: 0 },
  ])
  const objects = buildProjectMapLayer(map, 'objects', '物件')
  map = insertProjectMapLayer(map, objects)
  map = paintProjectMapTiles(map, [
    { layerId: 'objects', row: 1, col: 0, tileId: 2, tilesetId, height: 3 },
  ])
  map = paintProjectMapCollision(map, [
    { row: 0, col: 0, value: 0 },
    { row: 1, col: 0, value: 4 },
  ])
  const selection: Extract<MapSelection, { kind: 'cells' }> = {
    kind: 'cells',
    hitScope: 'visible-unlocked-layers',
    visualSlots: [
      { layerId: 'floor', row: 0, col: 0 },
      { layerId: 'objects', row: 1, col: 0 },
    ],
    gridPoints: [
      { row: 0, col: 0 },
      { row: 1, col: 0 },
    ],
  }
  return { map, selection }
}

function template(
  id: string,
  tilesetId = 'tiles-a',
  origin: StampTemplate['origin'] = 'authored',
): StampTemplate {
  return {
    id,
    name: id,
    origin,
    anchor: { row: 0, col: 0 },
    width: 1,
    height: 1,
    tilesetRefs: [tilesetId],
    layers: [{ id: 'floor', name: '地板', tiles: [[1], [null]], sources: [[0], [null]] }],
    collision: [[null], [null]],
  }
}

async function authoringSession(
  map: ReturnType<typeof fixture>['map'],
  stamps: StampTemplate[] = [],
) {
  const state = await referenceTilesetState(undefined, { start: map }, stamps)
  return new EditSession(state)
}

function button(text: string): HTMLButtonElement {
  return [...document.querySelectorAll<HTMLButtonElement>('button')].find((candidate) =>
    candidate.textContent?.includes(text),
  )!
}

async function input(element: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    setter.call(element, value)
    element.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

let root: Root
let host: HTMLDivElement

let restoreActEnvironment = () => {}

beforeEach(() => {
  restoreActEnvironment = installReactActEnvironment()
  installBrowserHardwarePorts()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  await act(async () => root.unmount())
  vi.useRealTimers()
  vi.unstubAllGlobals()
  host.remove()
  restoreActEnvironment()
})

describe('StampTemplateDialog', () => {
  test('新建时显式保存跨层槽、anchor 与 collision 0', async () => {
    const { map, selection } = fixture()
    const session = await authoringSession(map)
    await act(async () =>
      root.render(
        <StampTemplateDialog
          map={map}
          selection={selection}
          stamps={[]}
          session={session}
          onClose={vi.fn()}
          onSaved={vi.fn()}
        />,
      ),
    )
    await input(document.querySelector<HTMLInputElement>('[name="stamp-name"]')!, '双层树')
    await input(document.querySelector<HTMLInputElement>('[name="stamp-slot-objects"]')!, '树冠槽')
    await act(async () =>
      document.querySelector<HTMLInputElement>('[name="stamp-include-collision"]')!.click(),
    )
    await act(async () => button('创建组合').click())

    const created = session.getState().stamps[0]!
    expect(created).toMatchObject({ name: '双层树', tilesetRefs: ['tiles-a'], origin: 'authored' })
    expect(created.layers.map((layer) => [layer.id, layer.name])).toEqual([
      ['floor', '地板'],
      ['objects', '树冠槽'],
    ])
    expect(
      created.layers.flatMap((layer) => layer.tiles.flat()).filter((value) => value !== null),
    ).toHaveLength(2)
    expect(created.anchor).toEqual({ row: 0, col: 0 })
    expect(created.collision).toEqual([[0], [4]])
    expect(created.layers[1]?.heights?.[1]?.[0]).toBe(3)
    expect(session.getState().maps.start).toEqual(map)
    expect(session.getState().manifest.content.stamps).toBe('content/stamps.json')
  })

  test('新建模板不会继承同 tileset 旧模板的名称、分类或局部槽名', async () => {
    const { map, selection } = fixture()
    const existing: StampTemplate = {
      ...template('old-tree'),
      name: '旧树',
      category: '旧分类',
      layers: [{ id: 'floor', name: '旧地板槽', tiles: [[1], [null]], sources: [[0], [null]] }],
    }
    const session = await authoringSession(map, [existing])
    await act(async () =>
      root.render(
        <StampTemplateDialog
          map={map}
          selection={selection}
          stamps={[existing]}
          session={session}
          onClose={vi.fn()}
          onSaved={vi.fn()}
        />,
      ),
    )

    expect(document.querySelector<HTMLInputElement>('[name="stamp-name"]')?.value).toBe('新组合')
    expect(document.querySelector<HTMLInputElement>('[name="stamp-category"]')?.value).toBe('')
    expect(document.querySelector<HTMLInputElement>('[name="stamp-slot-floor"]')?.value).toBe(
      '地板',
    )
    expect(document.querySelector<HTMLInputElement>('[name="stamp-slot-objects"]')?.value).toBe(
      '物件',
    )

    await act(async () => button('更新已有模板').click())
    expect(document.querySelector<HTMLInputElement>('[name="stamp-name"]')?.value).toBe('旧树')
    await act(async () => button('新建模板').click())
    expect(document.querySelector<HTMLInputElement>('[name="stamp-name"]')?.value).toBe('新组合')
    expect(document.querySelector<HTMLInputElement>('[name="stamp-slot-floor"]')?.value).toBe(
      '地板',
    )
  })

  test('migrated 更新未经确认拒绝，确认后整项接管且可撤销', async () => {
    const { map, selection } = fixture()
    const migrated = template('builtin-tree', 'tiles-a', 'migrated')
    const session = await authoringSession(map, [migrated])
    await act(async () =>
      root.render(
        <StampTemplateDialog
          map={map}
          selection={selection}
          stamps={session.getState().stamps}
          session={session}
          initialMode="update"
          initialTargetId="builtin-tree"
          onClose={vi.fn()}
          onSaved={vi.fn()}
        />,
      ),
    )
    await act(async () => button('替换模板内容').click())
    expect(document.body.textContent).toContain('必须先明确接管')
    expect(session.getState().stamps[0]).toEqual(migrated)

    await act(async () =>
      document.querySelector<HTMLInputElement>('[name="stamp-take-ownership"]')!.click(),
    )
    await act(async () => button('替换模板内容').click())
    expect(session.getState().stamps[0]?.origin).toBe('authored')
    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().stamps[0]).toEqual(migrated)
  })

  test('精确 update target 可接收来自其他瓦片源的当前选区', async () => {
    const { map, selection } = fixture('tiles-b')
    const stamps = [template('wanted', 'tiles-a'), template('other', 'tiles-b')]
    const session = await authoringSession(map, stamps)
    await act(async () =>
      root.render(
        <StampTemplateDialog
          map={map}
          selection={selection}
          stamps={stamps}
          session={session}
          initialMode="update"
          initialTargetId="wanted"
          onClose={vi.fn()}
          onSaved={vi.fn()}
        />,
      ),
    )
    expect(button('替换模板内容')).toBeTruthy()
    await act(async () => button('替换模板内容').click())
    expect(session.getState().stamps.find(({ id }) => id === 'wanted')?.tilesetRefs).toEqual([
      'tiles-b',
    ])
    expect(session.getState().stamps.find(({ id }) => id === 'other')).toEqual(stamps[1])
  })

  test('校验失败会标记并聚焦首个错误字段', async () => {
    const { map, selection } = fixture()
    const session = await authoringSession(map)
    vi.useFakeTimers({
      toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout', 'clearTimeout'],
    })
    await act(async () =>
      root.render(
        <StampTemplateDialog
          map={map}
          selection={selection}
          stamps={[]}
          session={session}
          onClose={vi.fn()}
          onSaved={vi.fn()}
        />,
      ),
    )
    await act(async () => vi.advanceTimersToNextFrame())
    const idInput = document.querySelector<HTMLInputElement>('[name="stamp-id"]')!
    await input(idInput, 'bad/id')
    const submit = button('创建组合')
    submit.focus()
    await act(async () => submit.click())
    await act(async () => vi.runOnlyPendingTimers())
    expect(idInput.getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(idInput)
  })

  test.each([
    ['row', '行', ''],
    ['row', '行', '1.5'],
    ['col', '列', ''],
  ])('锚点 %s 空白或非整值时保留地图和历史（%s, %j）', async (axis, label, value) => {
    const { map, selection } = fixture()
    const session = await authoringSession(map)
    vi.useFakeTimers({
      toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout', 'clearTimeout'],
    })
    const before = session.getState()
    const onClose = vi.fn()
    const onSaved = vi.fn()
    await act(async () =>
      root.render(
        <StampTemplateDialog
          map={map}
          selection={selection}
          stamps={before.stamps}
          session={session}
          onClose={onClose}
          onSaved={onSaved}
        />,
      ),
    )
    await act(async () => vi.advanceTimersToNextFrame())
    const anchor = host.querySelector<HTMLInputElement>(`[name="stamp-anchor-${axis}"]`)!
    await input(anchor, value)
    // Native constraint handling for a fractional number is also useful; call the real form
    // handler to verify it guards direct submissions independently of the browser UI.
    await act(async () =>
      anchor.form?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })),
    )
    expect(session.getState().stamps).toEqual(before.stamps)
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(`锚点${label}必须是整数。`)
    expect(anchor.getAttribute('aria-invalid')).toBe('true')
    await act(async () => vi.runOnlyPendingTimers())
    expect(document.activeElement).toBe(anchor)
    expect(session.getState()).toBe(before)
    expect(onSaved).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  test('名称空白与真正重名均原样拒绝，取消不入历史', async () => {
    const { map, selection } = fixture()
    const session = await authoringSession(map, [template('existing-stamp')])
    const before = session.getState()
    const onClose = vi.fn()
    const onSaved = vi.fn()
    await act(async () =>
      root.render(
        <StampTemplateDialog
          map={map}
          selection={selection}
          stamps={before.stamps}
          session={session}
          onClose={onClose}
          onSaved={onSaved}
        />,
      ),
    )
    const id = host.querySelector<HTMLInputElement>('[name="stamp-id"]')!
    const name = host.querySelector<HTMLInputElement>('[name="stamp-name"]')!
    const submit = () => act(async () => button('创建组合').click())
    await input(id, 'existing-stamp')
    await submit()
    expect(host.querySelector('[role="alert"]')?.textContent).toBe('ID “existing-stamp” 已存在。')
    await input(id, 'new-stamp')
    await input(name, '   ')
    await submit()
    expect(host.querySelector('[role="alert"]')?.textContent).toBe('名称不能为空。')
    await act(async () => button('取消').click())
    expect(onClose).toHaveBeenCalledOnce()
    expect(onSaved).not.toHaveBeenCalled()
    expect(session.getState()).toBe(before)
  })

  test('Esc 关闭 native dialog 并把焦点还给触发按钮', async () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] })
    const { map, selection } = fixture()
    const session = await authoringSession(map)
    function Harness() {
      const [open, setOpen] = useState(false)
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            打开
          </button>
          {open ? (
            <StampTemplateDialog
              map={map}
              selection={selection}
              stamps={[]}
              session={session}
              onClose={() => setOpen(false)}
              onSaved={vi.fn()}
            />
          ) : null}
        </>
      )
    }
    await act(async () => root.render(<Harness />))
    const trigger = button('打开')
    trigger.focus()
    await act(async () => trigger.click())
    await act(async () => vi.advanceTimersToNextFrame())
    expect(document.querySelector('dialog')!.contains(document.activeElement)).toBe(true)
    await act(async () =>
      document
        .querySelector('dialog')!
        .dispatchEvent(new Event('cancel', { bubbles: false, cancelable: true })),
    )
    expect(document.querySelector('dialog')).toBeNull()
    // DsDialog restores focus on the next frame, after React removes the dialog.
    await act(async () => vi.advanceTimersToNextFrame())
    expect(document.activeElement).toBe(trigger)
  })
})
