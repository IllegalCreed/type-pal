// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { unmountHost } from '../../__tests__/react-host-cleanup.js'
import {
  DsActionGroup,
  DsButton,
  DsFieldMeasure,
  DsIconButton,
  DsInlineComposer,
  DsNumberFieldGrid,
  DsRepeatRow,
  DsSelectField,
  DsSequenceIndex,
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

describe('composed field layout', () => {
  test('inline composer owns default and compact density plus bounded number measure', async () => {
    for (const density of ['default', 'compact'] as const) {
      await act(async () =>
        root.render(
          <DsInlineComposer
            density={density}
            control={
              <DsSelectField
                label="添加队员"
                aria-label="添加队员"
                value=""
                options={[]}
                onValueChange={() => {}}
              />
            }
            action={<DsButton icon="add">加入队伍</DsButton>}
          />,
        ),
      )

      const composer = host.querySelector<HTMLElement>('.ds-inline-composer')!
      const select = composer.querySelector('.ds-inline-composer__control .ds-select')!
      const action = composer.querySelector('.ds-inline-composer__action .ds-button')!
      expect(composer.dataset.density).toBe(density)
      expect(select.classList.contains('ds-select--compact')).toBe(density === 'compact')
      expect(action.classList.contains('ds-button--compact')).toBe(density === 'compact')
    }

    await act(async () =>
      root.render(
        <DsRepeatRow density="compact">
          <span>物品</span>
          <DsButton>删除</DsButton>
        </DsRepeatRow>,
      ),
    )
    expect(host.querySelector<HTMLElement>('.ds-repeat-row')?.dataset.density).toBe('compact')

    await act(async () =>
      root.render(
        <DsActionGroup density="compact">
          <DsButton>移除</DsButton>
          <DsButton>删除</DsButton>
        </DsActionGroup>,
      ),
    )
    const actions = host.querySelector<HTMLElement>('.ds-action-group')!
    expect(actions.dataset.density).toBe('compact')
    expect(actions.querySelectorAll('.ds-button')).toHaveLength(2)

    await act(async () =>
      root.render(
        <DsActionGroup density="default">
          <DsButton>上移</DsButton>
          <DsButton>删除</DsButton>
        </DsActionGroup>,
      ),
    )
    expect(host.querySelector<HTMLElement>('.ds-action-group')?.dataset.density).toBe('default')

    await act(async () =>
      root.render(
        <DsActionGroup density="compact">
          <DsIconButton label="上移当前项目" icon="chevron-up" />
          <DsIconButton label="删除当前项目" icon="delete" variant="danger" />
        </DsActionGroup>,
      ),
    )
    const iconActions = host.querySelector<HTMLElement>('.ds-action-group')!
    expect(iconActions.getAttribute('role')).toBeNull()
    const iconButtons = [...iconActions.querySelectorAll<HTMLButtonElement>('.ds-icon-button')]
    expect(iconButtons.map((button) => button.getAttribute('aria-label'))).toEqual([
      '上移当前项目',
      '删除当前项目',
    ])
    expect(iconButtons.every((button) => button.type === 'button')).toBe(true)
    expect(iconButtons.every((button) => button.getAttribute('aria-describedby'))).toBe(true)
    expect(
      iconButtons.every(
        (button) =>
          button.querySelector('svg')?.getAttribute('aria-hidden') === 'true' &&
          button.querySelector('svg')?.getAttribute('focusable') === 'false',
      ),
    ).toBe(true)

    await act(async () =>
      root.render(
        <DsFieldMeasure measure="short-number">
          <span>当前 HP</span>
        </DsFieldMeasure>,
      ),
    )
    expect(host.querySelector('.ds-field-measure--short-number')?.textContent).toBe('当前 HP')
  })

  test('number field grid owns responsive columns without page-level breakpoints', async () => {
    await act(async () =>
      root.render(
        <DsNumberFieldGrid>
          <span>HP</span>
          <span>MP</span>
        </DsNumberFieldGrid>,
      ),
    )
    const grid = host.querySelector<HTMLElement>('[data-ds-number-field-grid]')!
    expect(grid.classList).toContain('ds-number-field-grid')
    expect(grid.children).toHaveLength(2)
  })

  test('inline composer rejects child-level density overrides', () => {
    expect(() =>
      renderToStaticMarkup(
        <DsInlineComposer
          density="compact"
          control={
            <DsSelectField
              label="添加队员"
              aria-label="添加队员"
              value=""
              options={[]}
              size="default"
              onValueChange={() => {}}
            />
          }
          action={<DsButton>加入队伍</DsButton>}
        />,
      ),
    ).toThrow(/density 只能由 DsInlineComposer 设置/)

    expect(() =>
      renderToStaticMarkup(
        <DsInlineComposer
          density="compact"
          control={
            <DsSelectField
              label="添加队员"
              aria-label="添加队员"
              value=""
              options={[]}
              onValueChange={() => {}}
            />
          }
          action={<DsButton size="compact">加入队伍</DsButton>}
        />,
      ),
    ).toThrow(/density 只能由 DsInlineComposer 设置/)

    expect(() =>
      renderToStaticMarkup(
        <DsRepeatRow density="compact">
          <DsButton size="compact">删除</DsButton>
        </DsRepeatRow>,
      ),
    ).toThrow(/density 只能由 DsRepeatRow 设置/)
  })

  test('sequence index gives ordered rows a centered numeric marker and accessible label', async () => {
    await act(async () => root.render(<DsSequenceIndex value={12} accessibleLabel="第 12 回合" />))
    const index = host.querySelector('.ds-sequence-index')!
    expect(index.querySelector('[aria-hidden="true"]')?.textContent).toBe('12')
    expect(index.querySelector('.ds-visually-hidden')?.textContent).toBe('第 12 回合')
  })

  test('sequence index can be decorative inside a control with its own accessible name', async () => {
    await act(async () =>
      root.render(
        <button type="button" aria-label="选中攻击阶段">
          <DsSequenceIndex value={3} decorative />
        </button>,
      ),
    )
    const index = host.querySelector('.ds-sequence-index')!
    expect(index.getAttribute('aria-hidden')).toBe('true')
    expect(index.querySelector('.ds-visually-hidden')).toBeNull()
  })
})
