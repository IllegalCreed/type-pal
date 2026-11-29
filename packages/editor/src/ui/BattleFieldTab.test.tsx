// @vitest-environment jsdom

import { act } from 'react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import {
  createBattleFieldTestHost,
  battleField as field,
} from '../__tests__/battle-field-workspace-fixture.js'
import { collectCurrentProjectReferenceIndex } from '../core/project-reference-adapters.js'
import type { ScriptEditorState } from '../core/script-editor.js'
import { buttonByLabel, setInputValue } from './__tests__/dom-gestures.js'
import { setCatalogSearch } from './catalog-controls-test-utils.js'
import { verifyCanonicalObjectWorkspace } from './object-workspace-test-utils.js'

let workspace: ReturnType<typeof createBattleFieldTestHost>
let host: HTMLElement

beforeEach(() => {
  workspace = createBattleFieldTestHost()
  host = workspace.host
})

afterEach(async () => workspace.dispose())

const button = (label: string) => buttonByLabel(host, label)

describe('战场目录与删除保护', () => {
  test('目录行将名称、稳定 ID 与默认状态分槽且全族省略媒体位', async () => {
    await workspace.mount(
      { fields: [field(6, '初遇战场'), field(24, '默认战场')] },
      { focusObjectId: '24' },
    )

    const rows = [...host.querySelectorAll<HTMLElement>('.bf-catalog .ds-catalog-row')]
    expect(rows).toHaveLength(2)
    expect(rows.every((row) => row.dataset.leading === 'none')).toBe(true)
    expect(rows[0]!.querySelector('.ds-catalog-row__title')?.textContent).toBe('初遇战场')
    expect(rows[0]!.querySelector('.ds-catalog-row__meta')?.textContent).toBe('#006')
    expect(rows[0]!.querySelector('.ds-catalog-row__trailing')).toBeNull()
    expect(rows[1]!.querySelector('.ds-catalog-row__title')?.textContent).toBe('默认战场')
    expect(rows[1]!.querySelector('.ds-catalog-row__meta')?.textContent).toBe('#024')
    expect(rows[1]!.querySelector('.ds-catalog-row__trailing .ds-tag')?.textContent).toBe('默认')
  })

  test('目录搜索覆盖命中、空结果与清空恢复，且不会偷换深链选择', async () => {
    await workspace.mount(
      { fields: [field(1, '前置战场'), field(24, '默认战场')] },
      { focusObjectId: '24' },
    )
    const search = host.querySelector<HTMLInputElement>('input[aria-label="搜索战场"]')!
    expect(host.querySelectorAll('.bf-catalog .ds-catalog-row')).toHaveLength(2)

    await setCatalogSearch(search, '前置')
    expect(host.querySelectorAll('.bf-catalog .ds-catalog-row')).toHaveLength(1)
    expect(host.querySelector('.bf-catalog .ds-catalog-row[data-selected="true"]')).toBeNull()
    expect(host.querySelector('.ds-object-hero__title')?.textContent).toBe('默认战场')

    await setCatalogSearch(search, '不存在')
    expect(host.querySelectorAll('.bf-catalog .ds-catalog-row')).toHaveLength(0)
    expect(host.textContent).toContain('没有匹配的战场')
    await setCatalogSearch(search, '')
    expect(host.querySelectorAll('.bf-catalog .ds-catalog-row')).toHaveLength(2)
    expect(
      host.querySelector('.bf-catalog .ds-catalog-row[data-selected="true"]')?.textContent,
    ).toContain('默认战场')
  })

  test('显示全部已声明编号，不再把小于 6 的合法作者数据过滤掉', async () => {
    await workspace.mount(
      { fields: [field(1, '自定义前置战场'), field(24, '默认战场')] },
      { focusObjectId: '1' },
    )
    expect(host.textContent).toContain('#001')
    expect(host.textContent).toContain('自定义前置战场')
    expect(host.querySelector('.ds-object-hero__eyebrow')?.textContent).toBe('战场')
    expect(host.querySelector('.ds-object-hero__title')?.textContent).toBe('自定义前置战场')
    expect(host.querySelector('.ds-object-hero__id')?.textContent).toBe('#001')
  })

  test('对象标题固定在工作区顶层，正文使用独立滚动层', async () => {
    await workspace.mount({ fields: [field(6, '')] }, { focusObjectId: '6' })

    const { workspace: objectWorkspace, content } = verifyCanonicalObjectWorkspace(
      host,
      '战场工作区',
    )
    const hero = objectWorkspace.querySelector<HTMLElement>(':scope > .ds-object-hero')

    expect(hero).not.toBeNull()
    expect(content.classList.contains('bf-editor-scroll')).toBe(true)
    expect(content?.contains(hero ?? null)).toBe(false)
    expect(hero?.querySelector('h1')?.textContent).toBe('战场 #006')
    expect(hero?.querySelector('.ds-object-hero__eyebrow')?.textContent).toBe('战场')
    expect(hero?.querySelector('.ds-object-hero__id')?.textContent).toBe('#006')
    expect(hero?.querySelector('.ds-object-hero__actions .ds-button--danger')).not.toBeNull()
    expect(content?.querySelectorAll(':scope > .ds-workbench-section')).toHaveLength(1)
    expect(content?.querySelectorAll('.bf-card-grid > .ds-workbench-section')).toHaveLength(2)
    expect(content?.querySelector('.bf-card')).toBeNull()
  })

  test('空项目先编辑编号/名称再提交，首次创建同时登记 manifest', async () => {
    const { session } = await workspace.mount({ fields: [] })
    expect(host.textContent).toContain('还没有战场')
    const empty = verifyCanonicalObjectWorkspace(host, '战场工作区', { hero: false })
    const emptyCreate = button('创建第一个战场')
    await act(async () => {
      emptyCreate.focus()
      emptyCreate.click()
    })
    const creating = verifyCanonicalObjectWorkspace(host, '战场工作区', { hero: false })
    expect(creating.content).toBe(empty.content)
    expect(document.activeElement).toBe(creating.content.querySelector('input'))
    const inputs = host.querySelectorAll<HTMLInputElement>('.bf-create-grid input')
    expect(inputs[0]!.value).toBe('24')
    await setInputValue(inputs[0]!, '30')
    await setInputValue(inputs[1]!, '云海')
    await act(async () => button('创建战场').click())
    expect(session.getState().battleFields).toEqual([field(30, '云海')])
    expect(session.getState().manifest.content.battleFields).toBe('content/battle-fields.json')
    expect(host.textContent).toContain('缺少项目默认战场 #024')
  })

  test('引用面板展示系统/场景引用，精确场景引用可跳转', async () => {
    const open = vi.fn()
    await workspace.mount(
      { fields: [field(24, '默认战场')], sceneBattleField: 24 },
      { onOpenReference: open },
    )
    expect(host.textContent).toContain('2 处引用会阻断删除')
    expect(host.textContent).toContain('系统默认')
    expect(host.textContent).toContain('场景 start')
    await act(async () =>
      host.querySelector<HTMLButtonElement>('.ds-reference-row[data-actionable="true"]')?.click(),
    )
    expect(open).toHaveBeenCalledWith(
      expect.objectContaining({
        relation: { kind: 'battle-field-use', use: 'scene-default' },
        locator: {
          kind: 'object',
          object: { kind: 'scene', id: 'start' },
          section: 'battle-field',
        },
      }),
    )
  })

  test.each([
    ['checking', 'loading'],
    ['stale', 'partial'],
    ['failed', 'error'],
  ] as const)('%s 引用快照不冒充零引用并禁用删除', async (status, panelState) => {
    await workspace.mount({ fields: [field(6, '待检查战场')] }, { referenceStatus: status })

    expect(host.querySelector('.ds-reference-panel')?.getAttribute('data-state')).toBe(panelState)
    expect(host.textContent).toContain('数量未知')
    expect(button('删除战场').disabled).toBe(true)
  })

  test('current 但索引缺失时仍按失败态关闭删除', async () => {
    await workspace.mount({ fields: [field(6, '缺失索引')] }, { omitReferenceIndex: true })
    expect(host.querySelector('.ds-reference-panel')?.getAttribute('data-state')).toBe('error')
    expect(host.textContent).toContain('数量未知')
    expect(button('删除战场').disabled).toBe(true)
  })

  test('展示为零后删除仍以 live canonical oracle 为准', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const canonical: ScriptEditorState = {
      scenes: [],
      items: [],
      sharedScripts: {
        'shared/live': {
          name: '实时开战',
          self: 'none',
          body: [{ kind: 'startBattle', enemyTeamId: 'team-live', fieldId: 25 }],
        },
      },
    }
    const { session } = await workspace.mount(
      { fields: [field(24, '默认战场'), field(25, '实时引用战场')] },
      {
        focusObjectId: '25',
        getCurrentReferenceIndex: (current) =>
          collectCurrentProjectReferenceIndex(current, canonical),
      },
    )
    expect(button('删除战场').disabled).toBe(false)
    await act(async () => button('删除战场').click())
    expect(session.getState().battleFields?.some((candidate) => candidate.id === 25)).toBe(true)
    expect(host.textContent).toContain('仍有 1 处引用')
  })

  test('live oracle 失败时保留战场并显示可恢复错误', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const provider = vi.fn(() => {
      throw new Error('oracle down')
    })
    const { session } = await workspace.mount(
      { fields: [field(24, '默认战场'), field(25, '待删除战场')] },
      { focusObjectId: '25', getCurrentReferenceIndex: provider },
    )
    await act(async () =>
      host.querySelector<HTMLButtonElement>('.ds-object-hero__actions button')?.click(),
    )
    expect(confirm).toHaveBeenCalledWith('删除“待删除战场”？此操作可以撤销。')
    expect(session.getState().battleFields?.some((candidate) => candidate.id === 25)).toBe(true)
    expect(host.textContent).toContain('oracle down')
  })
})
