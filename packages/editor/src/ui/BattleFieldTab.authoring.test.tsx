// @vitest-environment jsdom

import { validateAssetCatalog } from '@type-pal/content'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import {
  battleBackgroundFixture,
  createBattleFieldTestHost,
  battleField as field,
  TEST_BACKGROUND,
} from '../__tests__/battle-field-workspace-fixture.js'
import { waitForReact } from '../__tests__/react-io-wait.js'
import { UpsertAssetCommand } from '../core/asset-commands.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import {
  chooseComboboxOption,
  clickButton,
  comboboxByAriaLabel,
  fieldControlByLabel,
  setInputValue,
} from './__tests__/dom-gestures.js'

let workspace: ReturnType<typeof createBattleFieldTestHost>
let host: HTMLElement

beforeEach(() => {
  workspace = createBattleFieldTestHost()
  host = workspace.host
})

afterEach(async () => workspace.dispose())

function input(label: string): HTMLInputElement {
  return fieldControlByLabel<HTMLInputElement>(host, label)
}

async function selectBattleField(label: string): Promise<void> {
  const row = [...host.querySelectorAll<HTMLButtonElement>('.bf-catalog .ds-catalog-row')].find(
    (candidate) => candidate.querySelector('.ds-catalog-row__meta')?.textContent === label,
  )
  if (!row) throw new Error(`Missing battlefield catalog row ${label}`)
  await act(async () => row.click())
}

function previewContext(): CanvasRenderingContext2D {
  const canvas = host.querySelector('.bf-tab-preview')
  if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Missing battlefield preview canvas')
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Missing 2D context for battlefield preview')
  return context
}

describe('战场目录编辑', () => {
  test('删除无引用的战场会回退焦点，单次撤销还原完整定义', async () => {
    const focus: Array<string | undefined> = []
    const onObjectFocus = (id: string | undefined) => focus.push(id)
    const fields = [field(6, '云海'), { ...field(7, '荒原'), screenWave: 2 }]
    const { session } = await workspace.mount({ fields }, { focusObjectId: '7', onObjectFocus })
    expect(host.querySelector('.ds-object-hero__id')?.textContent).toBe('#007')
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const before = session.getHistoryVersion()

    await clickButton(host, '删除战场')
    expect(confirm).toHaveBeenCalledWith('删除“荒原”？此操作可以撤销。')
    expect(session.getState().battleFields).toEqual([field(6, '云海')])
    expect(session.getHistoryVersion()).toBe(before + 1)
    expect(host.querySelector('[role="alert"]')).toBeNull()
    expect(host.querySelector('.ds-object-hero__id')?.textContent).toBe('#006')
    expect(focus.at(-1)).toBe('6')
    assertProjectSaveValid(session.getState())

    act(() => expect(session.undo()).toBe(true))
    expect(session.getState().battleFields).toEqual(fields)
    expect(host.querySelector('.ds-object-hero__id')?.textContent).toBe('#007')
    assertProjectSaveValid(session.getState())
  })

  test('创建中收到深链会聚焦指定战场，且没有创建记录', async () => {
    const focus: Array<string | undefined> = []
    const onObjectFocus = (id: string | undefined) => focus.push(id)
    const fields = [field(6, '云海'), field(7, '荒原')]
    const { session, render } = await workspace.mount({ fields }, { onObjectFocus })
    expect(host.querySelector('.ds-object-hero__id')?.textContent).toBe('#006')
    const before = session.getHistoryVersion()

    await clickButton(host, '新建战场')
    expect(host.querySelector('.bf-create-card')).not.toBeNull()
    expect(focus.at(-1)).toBeUndefined()
    await render({ focusObjectId: '7', onObjectFocus })

    expect(host.querySelector('.bf-create-card')).toBeNull()
    expect(host.querySelector('.ds-object-hero__id')?.textContent).toBe('#007')
    expect(session.getHistoryVersion()).toBe(before)
    expect(session.getState().battleFields).toEqual(fields)
  })

  test('复制分配一个新编号，共享原背景并且用一步撤销', async () => {
    const fields = [
      { ...field(6), screenWave: 3, background: TEST_BACKGROUND.id },
      field(24, '默认战场'),
    ]
    const { session } = await workspace.mount({ fields, withBackground: true })
    const catalog = session.getState().assetCatalog
    const blobs = session.getState().assetBlobs
    const before = session.getHistoryVersion()

    await clickButton(host, '复制当前战场')
    expect(session.getState().battleFields).toMatchObject([
      fields[0],
      fields[1],
      { ...field(6), id: 25, screenWave: 3, background: TEST_BACKGROUND.id },
    ])
    expect(session.getState().assetCatalog).toBe(catalog)
    expect(session.getState().assetBlobs).toBe(blobs)
    assertProjectSaveValid(session.getState())
    expect(session.getHistoryVersion()).toBe(before + 1)
    expect(host.querySelector('.ds-object-hero__id')?.textContent).toBe('#025')
    act(() => expect(session.undo()).toBe(true))
    expect(session.getState().battleFields).toEqual(fields)
  })

  test('最大编号不妨碍编辑和手填空号，复制与无效新建不写历史', async () => {
    const fields = [field(Number.MAX_SAFE_INTEGER, '远山')]
    const { session } = await workspace.mount({ fields })
    await setInputValue(input('名称'), '新远山')
    expect(session.getState().battleFields?.[0]?.name).toBe('新远山')
    const before = session.getHistoryVersion()
    await clickButton(host, '复制当前战场')
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('已超出安全整数范围')
    expect(host.querySelector('.bf-create-card')).toBeNull()
    expect(session.getHistoryVersion()).toBe(before)

    await clickButton(host, '新建战场')
    expect(input('编号').value).toBe('')
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('手动')
    await clickButton(host, '创建战场')
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('非负安全整数')
    await setInputValue(input('编号'), String(Number.MAX_SAFE_INTEGER))
    await clickButton(host, '创建战场')
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('战场 id 已存在')
    expect(session.getHistoryVersion()).toBe(before)

    await setInputValue(input('编号'), '0')
    await clickButton(host, '创建战场')
    expect(session.getState().battleFields?.map((row) => row.id)).toEqual([
      Number.MAX_SAFE_INTEGER,
      0,
    ])
    expect(session.getHistoryVersion()).toBe(before + 1)
    assertProjectSaveValid(session.getState())
    act(() => expect(session.undo()).toBe(true))
    expect(session.getState().battleFields).toEqual([{ ...fields[0], name: '新远山' }])
  })

  test('取消创建或提交非法编号都保持原目录和历史', async () => {
    const fields = [field(6)]
    const { session } = await workspace.mount({ fields })
    const before = session.getHistoryVersion()

    await clickButton(host, '新建战场')
    expect(input('编号').value).toBe('7')
    await clickButton(host, '取消')
    expect(session.getHistoryVersion()).toBe(before)
    expect(session.getState().battleFields).toEqual(fields)

    await clickButton(host, '新建战场')
    await setInputValue(input('编号'), '-3')
    await clickButton(host, '创建战场')
    expect(session.getHistoryVersion()).toBe(before)
    expect(session.getState().battleFields).toEqual(fields)
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('非负安全整数')
  })
})

describe('战场属性与预览', () => {
  test('常驻波动失焦提交精确值，兄弟战场保留，撤销恢复', async () => {
    const fields = [field(6), field(24)]
    const { session } = await workspace.mount({ fields })
    const before = session.getHistoryVersion()

    await setInputValue(input('强度'), '3')
    expect(session.getState().battleFields).toEqual([{ ...field(6), screenWave: 3 }, field(24)])
    expect(session.getHistoryVersion()).toBe(before + 1)
    act(() => expect(session.undo()).toBe(true))
    expect(session.getState().battleFields).toEqual(fields)
  })

  test('五灵编辑只提交当前元素，保留其它键的非零值', async () => {
    const original = {
      ...field(1, '云海'),
      magicEffect: { wind: 1, thunder: -2, water: 2, fire: 3, earth: -1 },
    }
    const { session } = await workspace.mount({ fields: [original] })
    const before = session.getHistoryVersion()

    await setInputValue(input('水'), '-3')
    expect(session.getState().battleFields).toEqual([
      { ...original, magicEffect: { wind: 1, thunder: -2, water: -3, fire: 3, earth: -1 } },
    ])
    expect(session.getHistoryVersion()).toBe(before + 1)
  })

  test('清空名称会省略可选键并显示未命名占位', async () => {
    const { session } = await workspace.mount({ fields: [field(1, '云海')] })

    await setInputValue(input('名称'), '')
    expect(session.getState().battleFields?.[0]).not.toHaveProperty('name')
    expect(input('名称').placeholder).toBe('未命名战场')
  })

  test('选择已登记的背景会写入键和画面，改选无背景会清掉两者', async () => {
    const { session } = await workspace.mount({ fields: [field(1)], withBackground: true })
    const backgroundPicker = comboboxByAriaLabel(host, '战场 1 背景')
    const before = session.getHistoryVersion()

    await chooseComboboxOption(backgroundPicker, `${TEST_BACKGROUND.name} (${TEST_BACKGROUND.id})`)
    expect(session.getState().battleFields?.[0]?.background).toBe(TEST_BACKGROUND.id)
    expect(session.getHistoryVersion()).toBe(before + 1)
    const context = previewContext()
    await waitForReact(() => {
      expect(host.querySelector('.bf-preview-error')).toBeNull()
      expect(context.getImageData(0, 0, 1, 1).data[3]).toBe(255)
    })

    await chooseComboboxOption(backgroundPicker, '(无)')
    expect(session.getState().battleFields?.[0]).not.toHaveProperty('background')
    expect(session.getHistoryVersion()).toBe(before + 2)
    expect(host.querySelector('.bf-preview-empty')?.textContent).toBe('黑底战场')
    expect(context.getImageData(0, 0, 1, 1).data[3]).toBe(0)
  })

  test('大预览读取当前会话导入和替换的同一背景', async () => {
    const { session } = await workspace.mount({ fields: [field(1)] })
    // The blank project's palette has distinct entries at 1 and 7, while high indices are black.
    const asset = await battleBackgroundFixture(1)
    await act(async () => {
      expect(
        session.dispatch(new UpsertAssetCommand(TEST_BACKGROUND.id, asset.record, asset.bytes)),
      ).toBe(true)
    })
    const state = session.getState()
    expect(validateAssetCatalog(state.assetCatalog).assets[TEST_BACKGROUND.id]).toEqual(
      asset.record,
    )
    expect(state.assetBlobs[asset.record.path]).toEqual(asset.bytes)

    await chooseComboboxOption(
      comboboxByAriaLabel(host, '战场 1 背景'),
      `${TEST_BACKGROUND.name} (${TEST_BACKGROUND.id})`,
    )
    expect(session.getState().battleFields?.[0]?.background).toBe(TEST_BACKGROUND.id)
    assertProjectSaveValid(session.getState())
    const context = previewContext()
    const pixel = () => [...context.getImageData(0, 0, 1, 1).data]
    await waitForReact(() => {
      expect(host.querySelector('.bf-preview-error')?.textContent ?? null).toBeNull()
      expect(pixel()).toEqual([104, 158, 74, 255])
    })

    const next = await battleBackgroundFixture(7)
    await act(async () => {
      expect(
        session.dispatch(new UpsertAssetCommand(TEST_BACKGROUND.id, next.record, next.bytes)),
      ).toBe(true)
    })
    await waitForReact(() => expect(pixel()).toEqual([74, 108, 176, 255]))
    act(() => expect(session.undo()).toBe(true))
    await waitForReact(() => expect(pixel()).toEqual([104, 158, 74, 255]))
  })

  test('已登记但丢失的背景会报错，战场仍可编辑并可切到黑底', async () => {
    const fields = [field(1), { ...field(6), background: TEST_BACKGROUND.id }]
    const { session, removeBackgroundFromDisk } = await workspace.mount({
      fields,
      withBackground: true,
    })
    expect(removeBackgroundFromDisk()).toBe(true)
    await selectBattleField('#006')
    await waitForReact(() => {
      expect(host.querySelector('.bf-preview-error')?.textContent).toContain(TEST_BACKGROUND.path)
    })
    const before = session.getHistoryVersion()

    await setInputValue(input('名称'), '改名战场')
    expect(session.getHistoryVersion()).toBe(before + 1)
    expect(session.getState().battleFields?.[1]?.name).toBe('改名战场')
    expect(host.querySelector('.bf-preview-error')).not.toBeNull()

    await selectBattleField('#001')
    expect(host.querySelector('.bf-preview-empty')?.textContent).toBe('黑底战场')
    expect(host.querySelector('.bf-preview-error')).toBeNull()
  })
})
