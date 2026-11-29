// @vitest-environment jsdom
import { act, useState } from 'react'
import { createPortal } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { unmountHost } from '../../__tests__/react-host-cleanup.js'
import { DsTag as DsTagControls } from './controls.js'
import {
  DsButton,
  DsInspectorHost,
  DsInspectorPortal,
  DsInspectorSection,
  DsInspectorTabs,
  DsObjectHero,
  DsObjectWorkspace,
  DsPropertyGrid,
  DsPropertyRow,
  DsReadoutList,
  DsReadoutRow,
  DsTag,
  DsWorkbench,
  DsWorkbenchSection,
} from './index.js'
import { DsTag as DsTagModule } from './status-values.js'

function InspectorTabsHarness() {
  const [activeId, setActiveId] = useState('properties')
  return (
    <DsInspectorTabs
      id="entity-inspector"
      label="实体属性分区"
      activeId={activeId}
      onChange={setActiveId}
      items={[
        { id: 'properties', label: '属性', panel: <span>属性内容</span> },
        { id: 'lifecycle', label: '生命周期', count: 79, panel: <span>生命周期内容</span> },
        { id: 'behavior', label: '行为', panel: <span>行为内容</span> },
      ]}
    />
  )
}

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

describe('workbench and Inspector', () => {
  test('keeps hero domain differences in slots while retaining one heading contract', async () => {
    await act(async () =>
      root.render(
        <DsObjectHero
          eyebrow="技能"
          title="梦蛇"
          objectId="295"
          media={<img src="/fixtures/meng-she.png" alt="梦蛇形象" />}
          summary="改变战斗形态"
          meta={<DsTag tone="neutral">自身</DsTag>}
          actions={<DsButton variant="secondary">试放</DsButton>}
        />,
      ),
    )
    expect(host.querySelectorAll('h1')).toHaveLength(1)
    expect(host.querySelector('.ds-object-hero__title')?.textContent).toBe('梦蛇')
    expect(host.querySelector('.ds-object-hero__media img')?.getAttribute('alt')).toBe('梦蛇形象')
    expect(host.querySelector('.ds-object-hero__actions')?.textContent).toBe('试放')
    expect(DsTag).toBe(DsTagModule)
    expect(DsTagControls).toBe(DsTagModule)
    const heroTag = host.querySelector('.ds-object-hero__meta .ds-tag')
    expect(heroTag?.tagName).toBe('SPAN')
    expect(heroTag?.className).toBe('ds-tag ds-tag--neutral')
    expect(heroTag?.textContent).toBe('自身')
    expect(host.querySelector('.ds-object-hero__actions .ds-button')).not.toBeNull()
  })

  test('owns one constrained scroll content region below the object hero', async () => {
    const releaseWorkspace = vi.fn()
    const workspaceRef = vi.fn((node: HTMLElement | null) => (node ? releaseWorkspace : undefined))
    await act(async () =>
      root.render(
        <DsObjectWorkspace
          ref={workspaceRef}
          label="音乐工作区"
          className="domain-workspace"
          contentClassName="domain-scroll"
          hero={<DsObjectHero eyebrow="音乐" title="开场" />}
        >
          <DsWorkbenchSection title="基本信息">内容</DsWorkbenchSection>
        </DsObjectWorkspace>,
      ),
    )
    const workspace = host.querySelector('.ds-object-workspace.domain-workspace')!
    expect(workspaceRef).toHaveBeenCalledExactlyOnceWith(workspace)
    expect(workspace.getAttribute('aria-label')).toBe('音乐工作区')
    expect((workspace as HTMLElement).dataset.dsScrollScope).toBe('main')
    expect(workspace.querySelectorAll(':scope > .ds-object-hero')).toHaveLength(1)
    const content = workspace.querySelector<HTMLElement>(
      ':scope > .ds-object-workspace__content.domain-scroll',
    )!
    expect(content.dataset.dsScrollOwner).toBe('main')
    expect(content.dataset.dsScrollAxis).toBe('y')
    expect(content.querySelectorAll(':scope > .ds-workbench-section')).toHaveLength(1)
    await act(async () => root.render(null))
    expect(workspace.isConnected).toBe(false)
    expect(releaseWorkspace).toHaveBeenCalledOnce()
  })

  test('central and inspector sections use separate semantic recipes', async () => {
    await act(async () =>
      root.render(
        <>
          <DsWorkbenchSection title="基础">字段</DsWorkbenchSection>
          <DsInspectorSection title="引用">2 处</DsInspectorSection>
        </>,
      ),
    )
    expect(host.querySelector('.ds-workbench-section')?.textContent).toContain('字段')
    expect(host.querySelector('.ds-inspector-section')?.textContent).toContain('2 处')
    expect(
      host.querySelector('.ds-inspector-section')?.hasAttribute('data-ds-inspector-host'),
    ).toBe(false)
  })

  test('inspector properties share one compact label/value row contract', async () => {
    await act(async () =>
      root.render(
        <DsInspectorHost>
          <DsInspectorSection title="属性">
            <DsPropertyGrid>
              <DsPropertyRow label="名称" labelFor="property-name">
                <input id="property-name" aria-label="名称" />
              </DsPropertyRow>
              <DsPropertyRow label="稳定 ID" help="创建后保持不变。">
                <code>shared/example</code>
              </DsPropertyRow>
            </DsPropertyGrid>
          </DsInspectorSection>
        </DsInspectorHost>,
      ),
    )
    expect(
      host.querySelector('.ds-property-grid')?.closest('[data-ds-inspector-host]'),
    ).not.toBeNull()
    const rows = host.querySelectorAll('.ds-property-row')
    expect(rows).toHaveLength(2)
    expect(rows[0]?.getAttribute('data-property-label')).toBe('名称')
    expect(rows[0]?.querySelector('label')?.getAttribute('for')).toBe('property-name')
    expect(rows[1]?.querySelector('.ds-property-row__help')?.textContent).toContain('保持不变')
  })

  test('property grids outside an Inspector host fail fast in development', () => {
    expect(() =>
      renderToStaticMarkup(
        <DsPropertyGrid className="main-property-grid-fixture">
          <DsPropertyRow label="主工作区">单列回退</DsPropertyRow>
        </DsPropertyGrid>,
      ),
    ).toThrow('DsPropertyGrid must render inside a real DsInspector host')
  })

  test('property grids cannot inherit Inspector context through an ordinary portal', async () => {
    const outside = document.createElement('div')
    document.body.append(outside)
    try {
      await expect(
        act(async () =>
          root.render(
            <DsInspectorHost>
              {createPortal(
                <DsPropertyGrid>
                  <DsPropertyRow label="越界">错误目标</DsPropertyRow>
                </DsPropertyGrid>,
                outside,
              )}
            </DsInspectorHost>,
          ),
        ),
      ).rejects.toThrow('DsPropertyGrid must render under a real Inspector DOM host')
    } finally {
      outside.remove()
    }
  })

  test('Inspector portals reject non-Inspector targets and preserve the compact context', async () => {
    const invalidTarget = document.createElement('div')
    expect(() =>
      renderToStaticMarkup(<DsInspectorPortal host={invalidTarget}>属性</DsInspectorPortal>),
    ).toThrow('DsInspectorPortal target must be inside a DsInspector host')

    const workbench = (portalHost?: HTMLElement) => (
      <DsWorkbench
        kind="object"
        label="组合工作区"
        main={
          portalHost ? (
            <DsInspectorPortal host={portalHost}>
              <DsPropertyGrid className="portal-property-grid">
                <DsPropertyRow label="名称">组合</DsPropertyRow>
              </DsPropertyGrid>
            </DsInspectorPortal>
          ) : null
        }
        inspector={<div className="property-outlet" />}
      />
    )
    await act(async () => root.render(workbench()))
    const target = host.querySelector<HTMLElement>('aside .property-outlet')!
    await act(async () => root.render(workbench(target)))
    expect(target.querySelector('.portal-property-grid')?.textContent).toContain('组合')
    expect(host.querySelector('main')?.textContent).toBe('')
  })

  test('main readouts keep semantic description-list markup outside the Inspector track', async () => {
    await act(async () =>
      root.render(
        <DsReadoutList>
          <DsReadoutRow label="资源">music.pal.001</DsReadoutRow>
          <DsReadoutRow label="引用">3 处</DsReadoutRow>
        </DsReadoutList>,
      ),
    )
    const list = host.querySelector('dl.ds-readout-list')
    expect(list).not.toBeNull()
    expect(list?.querySelectorAll('dt.ds-readout-row__label')).toHaveLength(2)
    expect(list?.querySelectorAll('dd.ds-readout-row__value')).toHaveLength(2)
    expect(list?.querySelector('.ds-property-grid')).toBeNull()
  })

  test('inspector tabs keep one visible scroll panel and expose linked tab semantics', async () => {
    await act(async () => root.render(<InspectorTabsHarness />))
    const tabs = [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
    expect(tabs).toHaveLength(3)
    expect(tabs[1]?.querySelector('.ds-tab__label')?.textContent).toBe('生命周期')
    expect(tabs[1]?.querySelector('.ds-tab__count')?.textContent).toBe('79')
    expect(tabs[1]?.textContent).toBe('生命周期 79')
    expect(tabs[0]?.getAttribute('aria-controls')).toBe('entity-inspector-panel-properties')
    expect(
      host.querySelector('#entity-inspector-panel-properties')?.getAttribute('aria-labelledby'),
    ).toBe('entity-inspector-tab-properties')
    expect(host.querySelectorAll('[role="tabpanel"]:not([hidden])')).toHaveLength(1)
    expect(host.querySelectorAll('[role="tabpanel"][hidden]')).toHaveLength(2)
    expect(
      host.querySelectorAll('[role="tabpanel"][data-ds-scroll-owner="inspector"]'),
    ).toHaveLength(1)
    expect(host.querySelector('[role="tabpanel"]:not([hidden])')?.textContent).toBe('属性内容')

    await act(async () => tabs[1]!.click())
    expect(tabs[1]?.getAttribute('aria-selected')).toBe('true')
    expect(host.querySelector('[role="tabpanel"]:not([hidden])')?.textContent).toBe('生命周期内容')

    await act(async () =>
      tabs[1]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true })),
    )
    expect(tabs[2]?.getAttribute('aria-selected')).toBe('true')
    expect(document.activeElement).toBe(tabs[2])

    await act(async () =>
      tabs[2]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })),
    )
    expect(document.activeElement).toBe(tabs[0])
    expect(tabs[0]?.getAttribute('aria-selected')).toBe('true')

    await act(async () =>
      tabs[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })),
    )
    expect(document.activeElement).toBe(tabs[2])

    await act(async () =>
      tabs[2]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true })),
    )
    expect(document.activeElement).toBe(tabs[0])
  })

  test('workbench section owns one header, action, description, and content contract', async () => {
    await act(async () =>
      root.render(
        <DsWorkbenchSection
          eyebrow="战斗"
          title="基础能力"
          description="编辑角色的基础战斗数值。"
          actions={<DsButton variant="secondary">管理</DsButton>}
          contentClassName="domain-layout"
        >
          <span>内容</span>
        </DsWorkbenchSection>,
      ),
    )
    const section = host.querySelector('.ds-workbench-section')!
    expect(section.querySelectorAll(':scope > .ds-workbench-section__header')).toHaveLength(1)
    expect(section.querySelector('.ds-workbench-section__eyebrow')?.textContent).toBe('战斗')
    expect(section.querySelector('.ds-workbench-section__title')?.tagName).toBe('H2')
    expect(section.querySelector('.ds-workbench-section__description')?.textContent).toContain(
      '基础战斗数值',
    )
    expect(section.querySelector('.ds-workbench-section__actions .ds-button')).not.toBeNull()
    const content = section.querySelector('.ds-workbench-section__content.domain-layout')
    expect(content?.textContent).toBe('内容')
    expect(content?.getAttribute('data-content-layout')).toBe('form')

    await act(async () =>
      root.render(
        <DsWorkbenchSection title="列表" contentLayout="list">
          <span>贴边列表</span>
        </DsWorkbenchSection>,
      ),
    )
    expect(
      host.querySelector('.ds-workbench-section__content')?.getAttribute('data-content-layout'),
    ).toBe('list')
  })
})
