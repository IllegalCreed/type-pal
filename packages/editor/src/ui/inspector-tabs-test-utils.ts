import { act } from 'react'
import { expect } from 'vitest'

export async function verifyInspectorTabs(
  host: HTMLElement,
  label: string,
  expectedLabels: readonly (string | RegExp)[],
  options: { identity?: 'inspector' | 'workbench-hero' } = {},
): Promise<void> {
  const matches = [...host.querySelectorAll<HTMLElement>('[role="tablist"]')].filter(
    (element) => element.getAttribute('aria-label') === label,
  )
  const [tabList, duplicate] = matches
  if (!tabList || duplicate) throw new Error(`${label} 标签组应有 1 个，实际 ${matches.length} 个`)
  const inspector = tabList.closest<HTMLElement>('.inspector')
  if (!inspector) throw new Error(`${label} 标签组没有 Inspector 宿主`)
  if (options.identity === 'workbench-hero') {
    const hero = host.querySelector<HTMLElement>('.media-asset-hero.ds-object-hero')
    expect(hero, `${label} workbench hero`).not.toBeNull()
    expect(hero?.querySelector('.ds-object-hero__title')).not.toBeNull()
    expect(inspector.querySelector(':scope > .insp-head')).toBeNull()
  } else {
    const heading = inspector.querySelector<HTMLElement>(':scope > .insp-head')
    expect(heading, `${label} fixed heading`).not.toBeNull()
    expect(heading?.nextElementSibling?.contains(tabList)).toBe(true)
  }

  const tabs = [...tabList.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
  expect(tabs).toHaveLength(expectedLabels.length)
  expectedLabels.forEach((expected, index) => {
    const actual = tabs[index]?.textContent?.trim() ?? ''
    if (expected instanceof RegExp) expect(actual).toMatch(expected)
    else expect(actual).toBe(expected)
    const countedLabel = actual.match(/^(引用|问题|诊断) (\d+)$/)
    if (countedLabel) {
      expect(tabs[index]?.querySelector('.ds-tab__label')?.textContent).toBe(countedLabel[1])
      expect(tabs[index]?.querySelector('.ds-tab__count')?.textContent).toBe(countedLabel[2])
    }
  })
  expect(tabs.filter((tab) => tab.getAttribute('aria-selected') === 'true')).toHaveLength(1)

  const panels = [...inspector.querySelectorAll<HTMLElement>('[role="tabpanel"]')]
  for (const tab of tabs) {
    const panelId = tab.getAttribute('aria-controls')
    const linkedPanels = panels.filter((panel) => panel.id === panelId)
    expect(linkedPanels, `${tab.textContent} panel`).toHaveLength(1)
    const [panel] = linkedPanels
    expect(panel?.getAttribute('aria-labelledby')).toBe(tab.id)
  }
  expect(inspector?.querySelectorAll('[role="tabpanel"]:not([hidden])')).toHaveLength(1)
  expect(inspector?.querySelectorAll('[role="tabpanel"][hidden]')).toHaveLength(tabs.length - 1)

  const [first, second, third] = tabs
  const last = tabs.at(-1)
  if (!first || !second || !last) return
  const next = third ?? first
  const expectActive = (tab: HTMLButtonElement) => {
    expect(tab.getAttribute('aria-selected')).toBe('true')
    const visiblePanels = [...inspector.querySelectorAll('[role="tabpanel"]:not([hidden])')]
    expect(visiblePanels.map((panel) => panel.id)).toEqual([tab.getAttribute('aria-controls')])
  }
  await act(async () => second.click())
  expectActive(second)

  await act(async () => {
    second.focus()
    second.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
  })
  expect(document.activeElement).toBe(next)
  expectActive(next)

  await act(async () =>
    next.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })),
  )
  expect(document.activeElement).toBe(second)
  expectActive(second)

  await act(async () =>
    second.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true })),
  )
  expect(document.activeElement).toBe(first)
  expectActive(first)

  await act(async () =>
    first.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true })),
  )
  expect(document.activeElement).toBe(last)
  expectActive(last)
  expect(inspector?.querySelectorAll('[role="tabpanel"]:not([hidden])')).toHaveLength(1)
}
