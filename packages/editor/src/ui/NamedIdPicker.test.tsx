// @vitest-environment jsdom
import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { unmountHost } from '../__tests__/react-host-cleanup.js'
import { installReactActEnvironment } from '../__tests__/react-io-wait.js'
import { setCatalogSearch } from './catalog-controls-test-utils.js'
import { NamedIdPicker } from './NamedIdPicker.js'

const CHOICES = [
  { id: '290', name: '天书' },
  { id: '293', name: '手卷' },
]

function Harness(props: { onChange: (id: string) => void; initialId?: string }) {
  const [value, setValue] = useState(props.initialId ?? '290')
  return (
    <NamedIdPicker
      value={value}
      choices={CHOICES}
      kindLabel="物品"
      inputName="test-item"
      onChange={(id) => {
        setValue(id)
        props.onChange(id)
      }}
    />
  )
}

let root: Root
let host: HTMLDivElement
let restoreAct: () => void

beforeEach(() => {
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
  }
})

function listbox(trigger: HTMLButtonElement): HTMLElement {
  const id = trigger.getAttribute('aria-controls')
  const element = id ? document.getElementById(id) : null
  if (!element || element.getAttribute('role') !== 'listbox') throw new Error('Missing choice list')
  return element
}

describe('NamedIdPicker', () => {
  test('以名称与稳定 id 显示当前引用', async () => {
    await act(async () => root.render(<Harness onChange={() => undefined} />))

    const trigger = host.querySelector<HTMLButtonElement>('[role="combobox"]')!
    expect(trigger.textContent).toContain('天书')
    expect(trigger.textContent).toContain('290')
    expect(host.querySelector('datalist, input[list]')).toBeNull()

    await act(async () => trigger.click())
    expect(
      [...listbox(trigger).querySelectorAll<HTMLElement>('[role="option"]')].map((option) =>
        option.textContent?.trim(),
      ),
    ).toEqual(['天书290', '手卷293'])
  })

  test('可按名称或 id 选择引用', async () => {
    const onChange = vi.fn()
    await act(async () => root.render(<Harness onChange={onChange} />))
    const trigger = host.querySelector<HTMLButtonElement>('[role="combobox"]')!

    await act(async () => trigger.click())
    const searchById = document.querySelector<HTMLInputElement>('.ds-select-popover__search-input')!
    await setCatalogSearch(searchById, '293')
    const idMatches = [...listbox(trigger).querySelectorAll<HTMLElement>('[role="option"]')]
    expect(idMatches).toHaveLength(1)
    const handscroll = idMatches[0]!
    expect(handscroll.textContent).toContain('手卷')
    await act(async () => handscroll.click())
    expect(onChange).toHaveBeenLastCalledWith('293')
    expect(trigger.textContent).toContain('手卷')
    expect(trigger.textContent).toContain('293')

    await act(async () => trigger.click())
    const searchByName = document.querySelector<HTMLInputElement>(
      '.ds-select-popover__search-input',
    )!
    await setCatalogSearch(searchByName, '天书')
    const nameMatches = [...listbox(trigger).querySelectorAll<HTMLElement>('[role="option"]')]
    expect(nameMatches).toHaveLength(1)
    const tome = nameMatches[0]!
    await act(async () => tome.click())
    expect(onChange).toHaveBeenLastCalledWith('290')
    expect(trigger.textContent).toContain('天书')
    expect(trigger.textContent).toContain('290')
    expect(onChange.mock.calls).toEqual([['293'], ['290']])
  })

  test('悬空引用不会伪装成有效选项', async () => {
    const onChange = vi.fn()
    await act(async () => root.render(<Harness initialId="missing" onChange={onChange} />))

    const trigger = host.querySelector<HTMLButtonElement>('[role="combobox"]')!
    expect(trigger.textContent).toContain('未知物品')
    expect(trigger.textContent).toContain('missing')
    expect(trigger.getAttribute('aria-invalid')).toBe('true')
    await act(async () => trigger.click())
    const replacement = [...listbox(trigger).querySelectorAll<HTMLElement>('[role="option"]')].find(
      (option) => option.textContent === '天书290',
    )
    if (!replacement) throw new Error('Missing replacement item')
    await act(async () => replacement.click())
    expect(onChange).toHaveBeenCalledExactlyOnceWith('290')
    expect(trigger.getAttribute('aria-invalid')).not.toBe('true')
  })
})
