// @vitest-environment jsdom
import type { StampTemplate } from '@type-pal/content'
import { act, type ComponentProps } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { installBrowserHardwarePorts } from '../__tests__/bitmap-test-port.js'
import { controlByAriaLabel, typeDraft } from '../__tests__/form-gestures.js'
import { waitForReact } from '../__tests__/react-io-wait.js'
import { EditSession } from '../core/edit-session.js'
import { createEditorAssetReader } from '../core/editor-asset-reader.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import { ReplaceStampTemplateCommand } from '../core/stamp-commands.js'
import { loadLegalUiProject } from './__tests__/authoring-project-fixture.js'
import { StampContentEditor } from './StampContentEditor.js'

let root: Root
let host: HTMLDivElement
let properties: HTMLDivElement
let layers: HTMLDivElement

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  installBrowserHardwarePorts()
  // These tests drive editor IO and gestures. Pixel rendering uses its own native canvas suite.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  host = document.createElement('div')
  properties = document.createElement('div')
  properties.setAttribute('data-ds-inspector-host', '')
  layers = document.createElement('div')
  document.body.append(host, properties, layers)
  root = createRoot(host)
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  properties.remove()
  layers.remove()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const stamp: StampTemplate = {
  id: 'stamp-ground',
  name: '地形组',
  origin: 'authored',
  anchor: { row: 0, col: 0 },
  width: 2,
  height: 1,
  tilesetRefs: ['starter'],
  layers: [
    {
      id: 'floor',
      name: '地板',
      tiles: [
        [1, null],
        [null, null],
      ],
      sources: [
        [0, null],
        [null, null],
      ],
    },
  ],
  collision: [
    [null, null],
    [null, null],
  ],
}

async function mount(template = stamp) {
  const legal = await loadLegalUiProject('stamp-editing')
  const state = { ...legal.state, stamps: [template] }
  assertProjectSaveValid(state)
  const session = new EditSession(state)
  const reader = createEditorAssetReader(legal.source, () => session.getState())
  const onChange: ComponentProps<typeof StampContentEditor>['onChange'] = (next, takeOwnership) => {
    session.dispatch(new ReplaceStampTemplateCommand(next, { takeOwnership }))
  }
  await act(async () =>
    root.render(
      <StampContentEditor
        template={template}
        tilesets={state.tilesets ?? []}
        assetCatalog={state.assetCatalog}
        assetReader={reader}
        assetBase={legal.assetBase}
        onOpenTilePalette={() => undefined}
        onChange={onChange}
        propertiesHost={properties}
        layersHost={layers}
      />,
    ),
  )
  const label = 'canvas[aria-label="组合地图编辑画布"]'
  await waitForReact(() => expect(host.querySelector(label)).not.toBeNull())
  const canvas = host.querySelector<HTMLCanvasElement>(label)
  if (!canvas) throw new Error('Missing stamp canvas')
  return { canvas, session }
}

function field(label: string) {
  return controlByAriaLabel(properties, label)
}

async function dispatchPointer(
  canvas: HTMLCanvasElement,
  type: string,
  pointerId: number,
  buttons: number,
) {
  // With the 120px viewport and 2×1 fixture, this hits the empty (row 0, col 1) slot.
  const event = new MouseEvent(type, { bubbles: true, clientX: 60, clientY: 64, buttons })
  Object.defineProperty(event, 'pointerId', { value: pointerId })
  await act(async () => canvas.dispatchEvent(event))
}

function installCapture(canvas: HTMLCanvasElement): void {
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, canvas.width, canvas.height),
  )
  const ids = new Set<number>()
  Object.defineProperties(canvas, {
    setPointerCapture: { value: (id: number) => ids.add(id) },
    hasPointerCapture: { value: (id: number) => ids.has(id) },
    releasePointerCapture: { value: (id: number) => ids.delete(id) },
  })
}

describe('组合内容编辑与会话历史', () => {
  test('名称和标签只在失焦时提交独立历史，稳定 ID、画布与来源不变', async () => {
    const { session } = await mount()
    const history = session.getHistoryVersion()
    const name = field('组合名称')
    await typeDraft(name, '地形新')
    await typeDraft(name, '地形新名称')
    expect(name.value).toBe('地形新名称')
    expect(session.getState().stamps).toEqual([stamp])
    expect(session.getHistoryVersion()).toBe(history)
    await act(async () => name.blur())
    const category = field('组合标签')
    await typeDraft(category, '道路')
    expect(session.getState().stamps).toEqual([{ ...stamp, name: '地形新名称' }])
    await act(async () => category.blur())
    expect(host.querySelector('.stamp-error')?.textContent).toBeUndefined()
    expect(session.getState().stamps).toEqual([{ ...stamp, name: '地形新名称', category: '道路' }])
    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().stamps).toEqual([{ ...stamp, name: '地形新名称' }])
    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().stamps).toEqual([stamp])
  })

  test('预置只读，经实际接管命令可编辑并可撤销', async () => {
    const original = { ...stamp, origin: 'migrated' as const }
    const { session } = await mount(original)
    expect(field('组合名称').disabled).toBe(true)
    const takeover = properties.querySelector<HTMLInputElement>('input[type="checkbox"]')
    if (!takeover) throw new Error('Missing takeover checkbox')
    await act(async () => takeover.click())
    expect(host.querySelector('.stamp-error')?.textContent).toBeUndefined()
    expect(field('组合名称').disabled).toBe(false)
    expect(session.getState().stamps).toEqual([stamp])
    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().stamps).toEqual([original])
  })

  test('图层可见性和锁定只影响工具，保持项目历史', async () => {
    const { session } = await mount()
    const history = session.getHistoryVersion()
    const toggle = (prefix: string) => {
      const button = layers.querySelector<HTMLButtonElement>(`button[aria-label^="${prefix}"]`)
      if (!button) throw new Error(`Missing layer button: ${prefix}`)
      return button
    }
    await act(async () => toggle('图层可见').click())
    expect(host.textContent).toContain('已隐藏')
    await act(async () => toggle('图层可见').click())
    await act(async () => toggle('图层锁定').click())
    expect(host.textContent).toContain('已锁定')
    expect(session.getState().stamps).toEqual([stamp])
    expect(session.getHistoryVersion()).toBe(history)
  })

  test('pointercancel 回滚画布草稿，下一次笔画独立提交', async () => {
    const { canvas, session } = await mount()
    installCapture(canvas)
    const history = session.getHistoryVersion()
    await dispatchPointer(canvas, 'pointerdown', 11, 1)
    await dispatchPointer(canvas, 'pointercancel', 11, 0)
    expect(session.getHistoryVersion()).toBe(history)
    expect(session.getState().stamps).toEqual([stamp])
    await dispatchPointer(canvas, 'pointerdown', 12, 1)
    await dispatchPointer(canvas, 'pointerup', 12, 0)
    expect(host.querySelector('.stamp-error')?.textContent).toBeUndefined()
    expect(session.getState().stamps[0]?.layers[0]?.tiles[0]).toEqual([1, 0])
    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().stamps).toEqual([stamp])
  })

  test('拖入画布的外部指针无权留下笔画', async () => {
    const { canvas, session } = await mount()
    installCapture(canvas)
    const history = session.getHistoryVersion()
    await dispatchPointer(canvas, 'pointermove', 42, 1)
    await dispatchPointer(canvas, 'pointerup', 42, 0)
    expect(session.getHistoryVersion()).toBe(history)
    expect(session.getState().stamps).toEqual([stamp])
  })
})
