// @vitest-environment jsdom

import { type StampTemplate, validateStampTemplates } from '@type-pal/content'
import { fsaSource, loadCurrentProjectFrom } from '@type-pal/reforge'
import { act, type ComponentProps } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { installBrowserHardwarePorts } from '../__tests__/canvas-test-ports.js'
import { unmountHost } from '../__tests__/react-host-cleanup.js'
import { installReactActEnvironment } from '../__tests__/react-io-wait.js'
import { memoryAuthorDirectory } from '../core/__tests__/author-save-fixture.js'
import { createEditorAssetReader } from '../core/editor-asset-reader.js'
import { buildBlankProject } from '../core/seed.js'
import { buttonByLabel, comboboxByAriaLabel, setInputValue } from './__tests__/dom-gestures.js'
import { MapStampPalette } from './MapStampPalette.js'

vi.mock('./StampPreviewCanvas.js', () => ({
  StampMiniPreview: ({ template }: { template: StampTemplate }) => (
    <canvas data-template-id={template.id} />
  ),
}))

function templates(count: number): StampTemplate[] {
  return validateStampTemplates(
    Array.from({ length: count }, (_, index) => {
      const suffix = index.toString().padStart(4, '0')
      return {
        id: `stamp-${suffix}`,
        name: `模板 ${suffix}`,
        category: '建筑',
        origin: 'authored',
        anchor: { row: 0, col: 0 },
        width: 1,
        height: 1,
        tilesetRefs: ['starter'],
        layers: [{ id: 'floor', name: '地板', tiles: [[1], [null]] }],
        collision: [[null], [null]],
      }
    }),
  )
}

function cards(): HTMLButtonElement[] {
  return [...host.querySelectorAll<HTMLButtonElement>('.map-stamp-card')]
}

function mountedTemplateIds(): (string | undefined)[] {
  return cards().map((card) => card.querySelector('canvas')?.dataset.templateId)
}

async function chooseCategory(label: string): Promise<void> {
  const trigger = comboboxByAriaLabel(host, '筛选组合分类')
  await act(async () => trigger.click())
  const controlsId = trigger.getAttribute('aria-controls')
  const listbox = controlsId ? document.getElementById(controlsId) : null
  if (!listbox) throw new Error('Missing category listbox')
  expect(listbox.closest('.ds-select-popover')?.querySelector('input[type="search"]')).toBeNull()
  const option = [...listbox.querySelectorAll<HTMLElement>('[role="option"]')].find(
    (candidate) => candidate.textContent === label,
  )
  if (!option) throw new Error(`Unknown category ${label}`)
  await act(async () => option.click())
}

let root: Root
let host: HTMLDivElement
let restoreAct: () => void

beforeEach(() => {
  installBrowserHardwarePorts()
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
    vi.unstubAllGlobals()
  }
})

async function mountPalette(
  stamps: readonly StampTemplate[],
  props: Partial<
    Pick<
      ComponentProps<typeof MapStampPalette>,
      'onPick' | 'onOpenLibrary' | 'activeStampId' | 'recentStampIds'
    >
  > = {},
): Promise<void> {
  const seed = await buildBlankProject('map-stamp-palette')
  const starterTilesets = seed['content/tilesets.json']
  if (!Array.isArray(starterTilesets)) throw new Error('Missing project tileset seed')
  seed['content/tilesets.json'] = [
    ...starterTilesets,
    { id: 'other', name: '另一组瓦片', category: 'outdoor', asset: 'tileset.generated.starter' },
  ]
  const source = fsaSource(memoryAuthorDirectory(seed).dir)
  const { assetBase, assetCatalog, tilesets, manifest } = await loadCurrentProjectFrom(source)
  const assetReader = createEditorAssetReader(source, { assetCatalog, manifest, assetBlobs: {} })
  await act(async () =>
    root.render(
      <MapStampPalette
        stamps={stamps}
        tilesets={tilesets}
        assetCatalog={assetCatalog}
        assetReader={assetReader}
        assetBase={assetBase}
        recentStampIds={[]}
        onPick={() => undefined}
        {...props}
      />,
    ),
  )
}

describe('地图的组合选取与分页', () => {
  test('按 60 个增加可见缩略图，修改查询立即回到首页并保留选择动作', async () => {
    const onPick = vi.fn()
    await mountPalette(templates(600), { onPick })
    expect(mountedTemplateIds()).toHaveLength(60)
    expect(mountedTemplateIds().at(-1)).toBe('stamp-0059')

    const showMore = buttonByLabel(host, '再显示 60 个')
    expect(showMore.classList.contains('ds-button--quiet')).toBe(true)
    await act(async () => showMore.click())
    expect(mountedTemplateIds()).toHaveLength(120)
    expect(mountedTemplateIds().at(-1)).toBe('stamp-0119')

    const search = host.querySelector<HTMLInputElement>('[aria-label="搜索地图组合"]')
    if (!search) throw new Error('Missing template search')
    await setInputValue(search, '模板')
    expect(mountedTemplateIds()).toHaveLength(60)
    const first = cards()[0]
    if (!first) throw new Error('Missing first template')
    await act(async () => first.click())
    expect(onPick).toHaveBeenCalledExactlyOnceWith('stamp-0000')
  })

  test('按真实分类筛选并重置分页，下一页仅包含剩下的匹配项', async () => {
    const data = templates(140).map((stamp, index) => ({
      ...stamp,
      category: index < 70 ? '甲类' : '乙类',
    }))
    await mountPalette(data)
    const category = comboboxByAriaLabel(host, '筛选组合分类')
    expect(category.classList.contains('ds-select--compact')).toBe(true)
    await act(async () => buttonByLabel(host, '再显示 60 个').click())
    expect(mountedTemplateIds()).toHaveLength(120)

    await chooseCategory('乙类')
    expect(mountedTemplateIds()).toHaveLength(60)
    expect(mountedTemplateIds()[0]).toBe('stamp-0070')
    await act(async () => buttonByLabel(host, '再显示 60 个').click())
    expect(mountedTemplateIds()).toHaveLength(70)
    expect(mountedTemplateIds().at(-1)).toBe('stamp-0139')
  })

  test('最近排序、选中项、异源模板及可选管理入口按业务 ID 工作', async () => {
    const data = templates(3).map((stamp) =>
      stamp.id === 'stamp-0001' ? { ...stamp, category: '异域', tilesetRefs: ['other'] } : stamp,
    )
    const onPick = vi.fn()
    const onOpenLibrary = vi.fn()
    await mountPalette(data, {
      onPick,
      onOpenLibrary,
      activeStampId: 'stamp-0000',
      recentStampIds: ['stamp-0002'],
    })
    expect(mountedTemplateIds()).toEqual(['stamp-0002', 'stamp-0000', 'stamp-0001'])
    expect(cards()[1]?.getAttribute('aria-pressed')).toBe('true')
    expect(cards()[0]?.textContent).toContain('最近')
    const manage = buttonByLabel(host, '管理组合')
    expect(manage.classList.contains('ds-button--secondary')).toBe(true)
    await act(async () => manage.click())
    expect(onOpenLibrary).toHaveBeenCalledOnce()
    await chooseCategory('异域')
    expect(mountedTemplateIds()).toEqual(['stamp-0001'])
    const foreign = cards()[0]
    if (!foreign) throw new Error('Missing template for foreign tiles')
    expect(foreign.disabled).toBe(false)
    await act(async () => foreign.click())
    expect(onPick).toHaveBeenCalledExactlyOnceWith('stamp-0001')
  })

  test('搜索空结果可见，未提供的管理操作不会出现', async () => {
    await mountPalette(templates(2))
    expect(host.textContent).not.toContain('管理组合')
    const search = host.querySelector<HTMLInputElement>('[aria-label="搜索地图组合"]')
    if (!search) throw new Error('Missing template search')
    await setInputValue(search, '不存在')
    expect(host.textContent).toContain('没有匹配组合')
    expect(cards()).toEqual([])
  })

  test('已登记的 all 分类与全部分类各自筛选', async () => {
    const values = templates(2).map((stamp, index) => ({
      ...stamp,
      category: index === 0 ? 'all' : '建筑',
    }))
    await mountPalette(validateStampTemplates(values))
    expect(mountedTemplateIds()).toEqual(['stamp-0000', 'stamp-0001'])
    await chooseCategory('all')
    expect(mountedTemplateIds()).toEqual(['stamp-0000'])
    await chooseCategory('全部分类')
    expect(mountedTemplateIds()).toEqual(['stamp-0000', 'stamp-0001'])
  })
})
