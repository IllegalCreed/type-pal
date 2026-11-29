// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { unmountHost } from '../../__tests__/react-host-cleanup.js'
import {
  DsButton,
  DsCatalogControls,
  DsCatalogFilter,
  DsCatalogGroupEmpty,
  DsCatalogGroupHeader,
  DsCatalogGroupList,
  DsCatalogRow,
  DsCatalogWorkspace,
  DsSelect,
} from './index.js'

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  try {
    await unmountHost({ host, root })
  } finally {
    vi.unstubAllGlobals()
  }
})

describe('catalog surfaces', () => {
  test('catalog row owns selected state, density, and the optional leading slot', async () => {
    const onClick = vi.fn()
    await act(async () =>
      root.render(
        <DsCatalogRow
          selected
          title="李逍遥"
          meta="li-xiaoyao"
          leading={<img src="/fixtures/li-xiaoyao.png" alt="" />}
          onClick={onClick}
        />,
      ),
    )
    const row = host.querySelector<HTMLButtonElement>('.ds-catalog-row')!
    expect(row.getAttribute('aria-pressed')).toBe('true')
    expect(row.dataset.selected).toBe('true')
    expect(row.dataset.density).toBe('standard')
    expect(row.dataset.leading).toBe('present')
    expect(row.querySelector('.ds-catalog-row__leading img')?.getAttribute('src')).toBe(
      '/fixtures/li-xiaoyao.png',
    )
    await act(async () => row.click())
    expect(onClick).toHaveBeenCalledOnce()

    await act(async () => root.render(<DsCatalogRow density="compact" title="紧凑项" />))
    const compact = host.querySelector<HTMLButtonElement>('.ds-catalog-row')!
    expect(compact.dataset.density).toBe('compact')
    expect(compact.dataset.leading).toBe('none')
  })

  test('catalog selection exposes the appropriate ARIA state as the row changes context', async () => {
    const view = (asOption: boolean, selected: boolean) => (
      <section role={asOption ? 'listbox' : undefined} aria-label="精灵候选">
        <DsCatalogRow title="金蟾" role={asOption ? 'option' : undefined} selected={selected} />
      </section>
    )
    await act(async () => root.render(view(false, true)))
    const row = host.querySelector('button')!
    expect(row.getAttribute('aria-pressed')).toBe('true')
    expect(row.hasAttribute('aria-selected')).toBe(false)

    await act(async () => root.render(view(true, true)))
    expect(row.closest('[role="listbox"]')).not.toBeNull()
    expect(row.getAttribute('aria-selected')).toBe('true')
    expect(row.hasAttribute('aria-pressed')).toBe(false)

    await act(async () => root.render(view(false, false)))
    expect(row.getAttribute('aria-pressed')).toBe('false')
    expect(row.hasAttribute('aria-selected')).toBe(false)
  })

  test('catalog filter owns one shrink-safe compact search shell', async () => {
    await act(async () =>
      root.render(<DsCatalogFilter aria-label="搜索地图" placeholder="搜索名称或 ID" />),
    )
    const shell = host.querySelector('.ds-catalog-filter')!
    const input = shell.querySelector<HTMLInputElement>('.ds-input')!
    expect(input.getAttribute('aria-label')).toBe('搜索地图')
    expect(input.classList.contains('ds-input--compact')).toBe(true)
    expect(shell.parentElement).toBe(host)
  })

  test('catalog controls compose the header, optional scope, search, and adaptive filters', async () => {
    const onCreate = vi.fn()
    await act(async () =>
      root.render(
        <DsCatalogControls
          title="组合库"
          count={12}
          unit="项"
          actions={[{ id: 'create', label: '新建组合', icon: 'add', onClick: onCreate }]}
          scope={<div data-testid="scope">来源域</div>}
          search={{ 'aria-label': '搜索组合模板', placeholder: '搜索名称或 ID' }}
          filters={[
            <div key="category">分类</div>,
            <div key="origin">来源</div>,
            <div key="usage">用途</div>,
          ]}
        />,
      ),
    )

    expect(host.querySelector('.ds-list-header__title')?.textContent).toBe('组合库')
    expect(host.querySelector('.ds-list-header__count')?.textContent).toBe('12 项')
    expect(host.querySelector('.ds-catalog-controls__scope')?.textContent).toBe('来源域')
    expect(
      host
        .querySelector<HTMLInputElement>('.ds-catalog-controls__search input')
        ?.getAttribute('aria-label'),
    ).toBe('搜索组合模板')
    const filters = host.querySelector('.ds-catalog-controls__filters')
    expect(filters?.getAttribute('data-filter-count')).toBe('3')
    expect(filters?.querySelectorAll('.ds-catalog-controls__filter')).toHaveLength(3)

    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="新建组合"]')?.click())
    expect(onCreate).toHaveBeenCalledOnce()
  })

  test('catalog controls omit the body when no scope, search, or filters exist', async () => {
    await act(async () => root.render(<DsCatalogControls title="角色" count={6} unit="位" />))
    expect(host.querySelector('.ds-catalog-controls__body')).toBeNull()
  })

  test('catalog workspace keeps fixed chrome outside one labelled scroll owner', async () => {
    const workspaceRef = vi.fn()
    await act(async () =>
      root.render(
        <DsCatalogWorkspace
          ref={workspaceRef}
          label="物品目录"
          className="domain-catalog"
          contentClassName="domain-catalog__content"
          header={<DsCatalogControls title="物品" count={2} unit="项" />}
        >
          <DsCatalogRow title="观音符" meta="61" />
          <DsCatalogRow title="圣灵符" meta="62" />
        </DsCatalogWorkspace>,
      ),
    )

    const workspace = host.querySelector<HTMLElement>('.ds-catalog-workspace.domain-catalog')!
    expect(workspaceRef).toHaveBeenCalledWith(workspace)
    expect(workspace.dataset.dsScrollScope).toBe('catalog')
    expect(workspace.querySelectorAll(':scope > .ds-catalog-controls')).toHaveLength(1)
    const content = workspace.querySelector<HTMLElement>(
      ':scope > nav.ds-catalog-workspace__content.domain-catalog__content',
    )!
    expect(content.getAttribute('aria-label')).toBe('物品目录')
    expect(content.dataset.dsScrollOwner).toBe('catalog')
    expect(content.dataset.dsScrollAxis).toBe('y')
    expect(content.querySelectorAll(':scope > .ds-catalog-row')).toHaveLength(2)
    expect(content.getAttribute('tabindex')).toBeNull()
  })

  test('catalog controls keep one, two, and three filters in the same adaptive grid contract', async () => {
    for (const count of [1, 2, 3]) {
      await act(async () =>
        root.render(
          <DsCatalogControls
            title="筛选合同"
            count={count}
            unit="项"
            filters={Array.from({ length: count }, (_, index) => (
              <button key={`filter-${index}`} aria-label={`筛选 ${index + 1}`} type="button" />
            ))}
          />,
        ),
      )
      const filters = host.querySelector('.ds-catalog-controls__filters')
      expect(filters?.getAttribute('data-filter-count')).toBe(String(count))
      expect(filters?.querySelectorAll('.ds-catalog-controls__filter')).toHaveLength(count)
    }
  })

  test('catalog controls give a conditional filter cell only to a rendered control', async () => {
    const view = (showOrigin: boolean) => (
      <DsCatalogControls
        title="组合库"
        count={3}
        unit="项"
        filters={[
          showOrigin && (
            <DsSelect
              key="origin"
              aria-label="筛选组合来源"
              value="all"
              options={[{ value: 'all', label: '全部来源' }]}
              onValueChange={() => {}}
            />
          ),
          <DsSelect
            key="category"
            aria-label="筛选组合标签"
            value="all"
            options={[{ value: 'all', label: '全部标签' }]}
            onValueChange={() => {}}
          />,
        ]}
      />
    )
    await act(async () => root.render(view(false)))
    const grid = host.querySelector('.ds-catalog-controls__filters')!
    const cells = () =>
      [...grid.children].map((cell) => cell.querySelector('[role="combobox"]')?.ariaLabel)
    expect(grid.getAttribute('data-filter-count')).toBe('1')
    expect(cells()).toEqual(['筛选组合标签'])

    const category = grid.querySelector('[aria-label="筛选组合标签"]')
    await act(async () => root.render(view(true)))
    expect(grid.getAttribute('data-filter-count')).toBe('2')
    expect(cells()).toEqual(['筛选组合来源', '筛选组合标签'])
    expect(grid.querySelector('[aria-label="筛选组合标签"]')).toBe(category)
  })

  test('catalog controls render search without an empty filter container', async () => {
    await act(async () =>
      root.render(
        <DsCatalogControls
          title="变量"
          count={2}
          unit="项"
          search={{ 'aria-label': '过滤变量名字' }}
        />,
      ),
    )
    expect(host.querySelector('.ds-catalog-controls__body')).not.toBeNull()
    expect(host.querySelector('.ds-catalog-controls__search input')).not.toBeNull()
    expect(host.querySelector('.ds-catalog-controls__filters')).toBeNull()
  })

  test('catalog group header separates collection actions from nested category labels', async () => {
    await act(async () =>
      root.render(
        <>
          <DsCatalogGroupHeader
            title="实体"
            count={32}
            actions={<DsButton variant="secondary">新增</DsButton>}
          />
          <DsCatalogGroupHeader title="预制人物" count={6} level="secondary" />
        </>,
      ),
    )
    const headers = host.querySelectorAll('.ds-catalog-group-header')
    expect(headers).toHaveLength(2)
    expect(headers[0]?.getAttribute('data-level')).toBe('primary')
    expect(headers[0]?.querySelector('.ds-catalog-group-header__title')?.tagName).toBe('H3')
    expect(headers[0]?.querySelector('.ds-catalog-group-header__actions .ds-button')).not.toBeNull()
    expect(headers[1]?.getAttribute('data-level')).toBe('secondary')
    expect(headers[1]?.querySelector('.ds-catalog-group-header__title')?.tagName).toBe('H4')
  })

  test('catalog group list owns nested-row indentation and empty-group rhythm', async () => {
    await act(async () =>
      root.render(
        <DsCatalogGroupList label="问题分组">
          <DsCatalogGroupHeader title="警告" count={1} />
          <DsCatalogRow level="secondary" title="音乐" meta="unused-asset" />
          <DsCatalogGroupEmpty>暂无错误</DsCatalogGroupEmpty>
        </DsCatalogGroupList>,
      ),
    )
    const list = host.querySelector('.ds-catalog-group-list')
    const row = host.querySelector('.ds-catalog-row')
    expect(list?.getAttribute('aria-label')).toBe('问题分组')
    expect(row?.getAttribute('data-level')).toBe('secondary')
    expect(row?.classList.contains('ds-catalog-row--secondary')).toBe(true)
    expect(host.querySelector('.ds-catalog-group-list__empty')?.textContent).toBe('暂无错误')
  })
})
