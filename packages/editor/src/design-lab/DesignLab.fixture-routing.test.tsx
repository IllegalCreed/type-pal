// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { EDITOR_DESIGN_SYSTEM_VERSION } from '../ui/design-system/index.js'
import { DesignLab } from './DesignLab.js'

let host: HTMLDivElement
let root: Root
let restoreLocation: () => void

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const url = window.location.href
  const state = window.history.state
  restoreLocation = () => window.history.replaceState(state, '', url)
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  try {
    await act(async () => root.unmount())
  } finally {
    host.remove()
    restoreLocation()
    vi.unstubAllGlobals()
  }
})

async function renderAt(search: string): Promise<void> {
  window.history.replaceState({}, '', `/design-lab.html${search}`)
  await act(async () => root.render(<DesignLab />))
}

const navLinks = (): HTMLAnchorElement[] => [
  ...host.querySelectorAll<HTMLAnchorElement>('nav.lab-fixture-nav a'),
]

async function followFixture(id: string): Promise<HTMLElement> {
  const link = navLinks().find((item) => item.textContent === id)
  if (!link) throw new Error(`Design Lab has no navigation link for ${id}`)
  await renderAt(new URL(link.href).search)
  const stage = host.querySelector<HTMLElement>('main.lab-stage')
  if (stage?.dataset.fixture !== id) throw new Error(`Fixture ${id} did not open`)
  return stage
}

describe('Design Lab fixture routing', () => {
  test('缺省 fixture 参数回显 RF-01 舞台与版本头，导航仅 RF-01 为当前页', async () => {
    await renderAt('')
    const stage = host.querySelector<HTMLElement>('main.lab-stage')
    expect(stage?.dataset.fixture).toBe('RF-01')
    expect(host.querySelector('header.lab-header')?.textContent).toContain('Type-Pal Design Lab')
    expect(host.querySelector('header.lab-header')?.textContent).toContain(
      `v${EDITOR_DESIGN_SYSTEM_VERSION}`,
    )
    const links = navLinks()
    const destinations = links.map((link) => link.href)
    expect(new Set(destinations).size).toBe(destinations.length)
    expect(destinations).toContain(new URL('?fixture=RF-25', window.location.href).href)
    const current = links.filter((link) => link.getAttribute('aria-current') === 'page')
    expect(current).toHaveLength(1)
    expect(current[0]?.textContent).toBe('RF-01')
    expect(current[0]?.getAttribute('href')).toBe('?fixture=RF-01')
  })

  test('?fixture=RF-25 切换舞台内容并把 aria-current 迁移到 RF-25', async () => {
    await renderAt('')
    const stage = await followFixture('RF-25')
    expect([...stage.querySelectorAll('h2')].map((heading) => heading.textContent)).toEqual([
      'NumberField 状态与事务',
      '1000px 自动分列',
      '720px 自动分列',
      '480px 自动分列',
      '320px 自动分列',
    ])
    expect(stage.textContent).toContain('防御')
    const negative = [...stage.querySelectorAll('label')].find(
      (label) => label.textContent === '大型负数',
    )
    expect(negative?.control).toBeInstanceOf(HTMLInputElement)
    expect(negative?.control).toHaveProperty('value', '-32768')
    const current = navLinks().filter((link) => link.getAttribute('aria-current') === 'page')
    expect(current).toHaveLength(1)
    expect(current[0]?.textContent).toBe('RF-25')
    expect(host.textContent).not.toContain('主任务区域')
  })

  test('RF-23 opens the responsive fields, required wide label and Inspector readouts', async () => {
    await renderAt('')
    const stage = await followFixture('RF-23')
    const defaultLabel = stage.querySelector<HTMLLabelElement>('label[for="lab-field-layout-name"]')
    expect(defaultLabel?.textContent).toBe('用于验证自然换行的较长中文标签')
    expect(defaultLabel?.control).toHaveProperty('value', '字段布局基准')
    const wideLabel = stage.querySelector<HTMLLabelElement>(
      '[data-label-track="wide"] label[for="lab-field-layout-wide-inline"]',
    )
    expect(wideLabel?.textContent).toBe('特殊战胜利结算音乐*')
    expect(wideLabel?.control).toHaveProperty('value', 'music.battle.victory.special')
    expect(
      stage.querySelector('[data-ds-inspector-host] .ds-property-grid')?.textContent,
    ).toContain('actor.li-xiaoyao')
    expect(stage.querySelector('[data-ds-readout-list]')?.textContent).toContain('music.pal.001')
  })

  test('RF-27 opens both action densities and explains the disabled delete button', async () => {
    await renderAt('')
    const stage = await followFixture('RF-27')
    const actions = [...stage.querySelectorAll('.ds-action-group[data-density="default"]')].map(
      (group) => [...group.querySelectorAll('button')].map((button) => button.textContent),
    )
    expect(actions).toEqual([
      ['编辑', '复制', '删除'],
      ['取消', '应用'],
    ])
    const remove = stage.querySelector<HTMLButtonElement>(
      '.ds-action-group[data-density="compact"] button[aria-label="删除当前项目"]',
    )
    expect(remove?.disabled).toBe(true)
    const descriptions = remove?.getAttribute('aria-describedby')?.split(/\s+/)
    expect(descriptions?.map((id) => document.getElementById(id)?.textContent)).toContain(
      '至少保留 1 项，当前项目不能删除。',
    )
  })

  test('RF-06 displays the text specimens and resizes them while RF-14 still opens the forms', async () => {
    await renderAt('?fixture=RF-06')
    const stage = host.querySelector('main.lab-stage')
    const specimens = [
      ...(stage?.querySelectorAll('.lab-overflow-samples .ds-overflow-text') ?? []),
    ]
    expect(specimens.map((value) => Array.from(value.textContent ?? '').length)).toEqual([
      3, 20, 40, 64, 120,
    ])
    const sample = stage?.querySelector('.lab-overflow-value[data-width]')
    expect(sample?.classList.contains('lab-overflow-value--narrow')).toBe(true)
    const toggle = [...host.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('切换为宽容器'),
    )
    if (!toggle) throw new Error('Design Lab has no overflow width control')
    await act(async () => toggle.click())
    expect(sample?.classList.contains('lab-overflow-value--wide')).toBe(true)
    expect(stage?.querySelector('.lab-overflow-value[data-width]')).toBe(sample)

    const forms = navLinks().find((link) => link.textContent === 'RF-14')
    if (!forms) throw new Error('Design Lab has no forms destination')
    await renderAt(new URL(forms.href).search)
    expect(host.querySelector('main.lab-stage')?.textContent).toContain('输入与选择')
    expect(host.querySelector('.lab-overflow-samples')).toBeNull()
  })

  test('未知 fixture 值渲染 lab-error 错误页且不设置舞台', async () => {
    await renderAt('?fixture=RF-99')
    const error = host.querySelector<HTMLElement>('main.lab-error')
    expect(error).not.toBeNull()
    expect(error?.textContent).toContain('未知 fixture')
    expect(host.querySelector('main.lab-stage')).toBeNull()
    const back = error?.querySelector<HTMLAnchorElement>('a')
    expect(back?.getAttribute('href')).toBe('?fixture=RF-01')
    expect(navLinks()).toHaveLength(0)
    if (!back) throw new Error('未知夹具页缺少返回链接')
    await renderAt(new URL(back.href).search)
    expect(host.querySelector<HTMLElement>('main.lab-stage')?.dataset.fixture).toBe('RF-01')
  })
})
