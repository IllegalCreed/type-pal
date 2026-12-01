// @vitest-environment jsdom
import type { ItemData, SkillData } from '@type-pal/content'
import { validateCurrentManifestStartup, validateSkills } from '@type-pal/content'
import { act, useMemo, useSyncExternalStore } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import palSkills from '../../../../projects/pal/content/skills.json' with { type: 'json' }
import { encodeWavPcm16 } from '../__tests__/audio-fixtures.js'
import { loadBattleSpriteProject, playerProfile } from '../__tests__/battle-sprite-project.js'
import { installBrowserHardwarePorts } from '../__tests__/canvas-test-ports.js'
import { waitForReact } from '../__tests__/react-io-wait.js'
import type { EditorState } from '../core/edit-session.js'
import { EditSession } from '../core/edit-session.js'
import { createEditorAssetReader } from '../core/editor-asset-reader.js'
import type { EditorDerivedStatus } from '../core/editor-derived-contract.js'
import { serializeProjectWithMapCopies } from '../core/project-io.js'
import type { ProjectReferenceIndex } from '../core/project-reference.js'
import {
  type CurrentProjectReferenceIndexProvider,
  collectCurrentProjectReferenceIndex,
} from '../core/project-reference-adapters.js'
import type { ScriptEditorState } from '../core/script-editor.js'
import { type LegalProject, loadLegalUiProject } from './__tests__/authoring-project-fixture.js'
import { createAssetSeedCommand } from './__tests__/authoring-session-fixture.js'
import { setInputValue } from './__tests__/dom-gestures.js'
import { setCatalogSearch } from './catalog-controls-test-utils.js'
import { verifyCatalogWorkspace } from './catalog-workspace-test-utils.js'
import { verifyInspectorTabs } from './inspector-tabs-test-utils.js'
import { SkillTab } from './SkillTab.js'

const ITEMS: ItemData[] = [
  {
    id: '148',
    name: '蛊',
    desc: [],
    buyPrice: 0,
    sellPrice: 0,
    sellable: false,
  },
  {
    id: '86',
    name: '酒',
    desc: [],
    buyPrice: 0,
    sellPrice: 0,
    sellable: false,
  },
]

function skill(cost: SkillData['cost'] = { mp: 22 }, id = '352', name = '三尸咒'): SkillData {
  return {
    id,
    name,
    desc: '',
    cost,
    usableOutsideBattle: false,
    target: 'allEnemies',
    effects: [],
    animation: { effectSprite: 0xffff },
  }
}

let project: LegalProject

function state(skills = [skill()], items: ItemData[] = ITEMS): EditorState {
  return { ...structuredClone(project.state), skills, items }
}

async function skillPreviewProject() {
  return loadBattleSpriteProject('skill-effect-previews', [
    {
      asset: 'battle-sprite.authored.skill-fighter',
      label: '守护斗士',
      definitions: [{ id: 'player-fighter-5', label: '守护斗士', profile: playerProfile() }],
      frameCount: 10,
    },
    {
      asset: 'battle-sprite.authored.skill-fox',
      label: '灵狐现身',
      definitions: [{ id: 'summon-1', label: '灵狐现身', profile: { kind: 'summon' } }],
      frameCount: 3,
      colorOffset: 10,
    },
  ])
}

function Harness(props: {
  session: EditSession
  onTrial?: (id: string) => void
  focusObjectId?: string
  referenceStatus?: EditorDerivedStatus
  referenceIndex?: ProjectReferenceIndex
  omitReferenceIndex?: boolean
  getCurrentReferenceIndex?: CurrentProjectReferenceIndexProvider
  onStatusNotice?: (notice: { kind: 'info' | 'error'; message: string } | undefined) => void
}) {
  useSyncExternalStore(
    (callback) => props.session.subscribe(callback),
    () => props.session.getVersion(),
  )
  const current = props.session.getState()
  const reader = useMemo(
    () => createEditorAssetReader(project.source, () => props.session.getState()),
    [props.session],
  )
  const referenceIndex = props.omitReferenceIndex
    ? undefined
    : (props.referenceIndex ?? collectCurrentProjectReferenceIndex(current))
  return (
    <SkillTab
      onTrial={props.onTrial}
      skills={current.skills}
      items={current.items}
      session={props.session}
      assetBase={project.assetBase}
      assetCatalog={current.assetCatalog}
      assetReader={reader}
      battleSprites={current.battleSprites}
      referenceIndex={referenceIndex}
      referenceStatus={props.referenceStatus ?? 'current'}
      getCurrentReferenceIndex={
        props.getCurrentReferenceIndex ?? ((state) => collectCurrentProjectReferenceIndex(state))
      }
      focusObjectId={props.focusObjectId}
      onStatusNotice={props.onStatusNotice}
    />
  )
}

let root: Root
let host: HTMLDivElement

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  installBrowserHardwarePorts()
  project = await loadLegalUiProject('skill-workbench')
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  try {
    await act(async () => root?.unmount())
  } finally {
    host?.remove()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  }
})

function controlByLabel<T extends HTMLElement>(text: string): T {
  const label = [...host.querySelectorAll<HTMLLabelElement>('label')].find(
    (candidate) => candidate.textContent?.trim() === text,
  )
  expect(label, `label ${text}`).toBeDefined()
  const control = label?.htmlFor ? (document.getElementById(label.htmlFor) as T | null) : null
  expect(control, `control for ${text}`).not.toBeNull()
  return control!
}

describe('SkillTab · 施法物品成本', () => {
  test('目录第二行保留原始数值 SkillId，不制造点分展示别名', async () => {
    const session = new EditSession(state([skill({ mp: 8 }, '295', '梦蛇')]))
    await act(async () => root.render(<Harness session={session} />))
    const row = host.querySelector('.ds-catalog-row')!
    expect(row.querySelector('.ds-catalog-row__title')?.textContent).toBe('梦蛇')
    expect(row.querySelector('.ds-catalog-row__meta')?.textContent).toBe('295')
    expect(row.textContent).not.toContain('skill.pal.295')
  })

  test('目录搜索覆盖命中、空结果与清空恢复，且不会偷换被过滤的选择', async () => {
    const session = new EditSession(state([skill(), skill({ mp: 8 }, '353', '另一技能')]))
    await act(async () => root.render(<Harness session={session} focusObjectId="353" />))
    const search = host.querySelector<HTMLInputElement>('input[aria-label="过滤技能"]')!
    expect(host.querySelectorAll('.ds-catalog-row')).toHaveLength(2)

    await setCatalogSearch(search, '三尸')
    expect(host.querySelectorAll('.ds-catalog-row')).toHaveLength(1)
    expect(host.querySelector('.ds-catalog-row')?.textContent).toContain('三尸咒')
    expect(host.querySelector('.ds-catalog-row[data-selected="true"]')).toBeNull()
    expect(host.querySelector('h1')?.textContent).toBe('另一技能')

    await setCatalogSearch(search, '不存在')
    expect(host.querySelectorAll('.ds-catalog-row')).toHaveLength(0)
    await setCatalogSearch(search, '')
    expect(host.querySelectorAll('.ds-catalog-row')).toHaveLength(2)
    expect(host.querySelector('.ds-catalog-row[data-selected="true"]')?.textContent).toContain(
      '另一技能',
    )
  })

  test('检查器使用共享引用/说明 Tab 完整键盘与 ARIA 合同', async () => {
    const session = new EditSession(state())
    await act(async () => root.render(<Harness session={session} />))
    verifyCatalogWorkspace(host, '技能目录')
    await verifyInspectorTabs(host, '技能检查器', [/^引用 \d+$/, '说明'])
  })

  test('可新建、编辑，并由 object 深链精确定位', async () => {
    vi.spyOn(window, 'prompt').mockReturnValue('新技能')
    const session = new EditSession(state([skill(), skill({ mp: 8 }, '353', '另一技能')]))
    await act(async () => root.render(<Harness session={session} focusObjectId="353" />))
    expect(host.querySelector('h1')?.textContent).toBe('另一技能')

    const name = controlByLabel<HTMLInputElement>('名字')
    await setInputValue(name, '另一技能·改')
    expect(session.getState().skills.find((entry) => entry.id === '353')?.name).toBe('另一技能·改')

    const create = host.querySelector<HTMLButtonElement>('button[aria-label="新建技能"]')!
    await act(async () => create.click())
    expect(session.getState().skills.at(-1)).toMatchObject({ id: '1000', name: '新技能' })
    expect(host.querySelector('h1')?.textContent).toBe('新技能')
    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().skills.some((entry) => entry.id === '1000')).toBe(false)
  })

  test('使用共享 Hero 与方角目录行，无引用时可删除并撤销', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const session = new EditSession(state())
    await act(async () => root.render(<Harness session={session} />))
    expect(host.querySelector('h1')?.textContent).toBe('三尸咒')
    expect(host.querySelectorAll('.battle-data-form > .ds-workbench-section')).toHaveLength(4)
    expect(host.querySelector('.battle-data-form > .section')).toBeNull()
    expect(host.querySelectorAll('.ds-catalog-row')).toHaveLength(1)
    expect(host.querySelectorAll('.ds-catalog-row[data-selected="true"]')).toHaveLength(1)
    const remove = [...host.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.textContent === '删除技能',
    )!
    expect([...remove.classList]).toEqual(
      expect.arrayContaining(['ds-button', 'ds-button--danger']),
    )
    expect(remove.classList.contains('tool')).toBe(false)
    expect(remove.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
    await act(async () => remove.click())
    expect(session.getState().skills).toEqual([])
    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().skills[0]?.id).toBe('352')
  })

  test('战斗中试放只把当前技能交给共享模拟器，不再拼旧授技链接', async () => {
    const session = new EditSession(state())
    const trial = vi.fn()
    await act(async () => root.render(<Harness session={session} onTrial={trial} />))

    const link = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find(
      (candidate) => candidate.textContent?.trim() === '战斗中试放',
    )
    expect(link).toBeDefined()
    expect([...(link?.classList ?? [])]).toEqual(
      expect.arrayContaining(['ds-button', 'ds-button--secondary']),
    )
    expect(link?.classList.contains('tool')).toBe(false)
    expect(link?.querySelector('svg')).toBeNull()
    expect(link?.getAttribute('href')).toBeNull()
    await act(async () => link!.click())
    expect(trial).toHaveBeenCalledExactlyOnceWith('352')
    expect(host.querySelector('a[href*="skill="]')).toBeNull()
  })

  test('显示、添加、改量、删除均保留兄弟成本并进入单步 undo/redo', async () => {
    const session = new EditSession(
      state([
        skill({
          mp: 22,
          stamina: 3,
          money: 7,
          items: [{ itemId: '148', amount: 1 }],
        }),
      ]),
    )
    await act(async () => root.render(<Harness session={session} />))

    const firstItemPicker = host.querySelector<HTMLButtonElement>(
      'button[aria-label^="物品（可按名称"]',
    )!
    expect(firstItemPicker.textContent).toContain('蛊')
    expect(firstItemPicker.textContent).toContain('148')
    expect(host.querySelector<HTMLInputElement>('input[aria-label="消耗物品数量 1"]')?.value).toBe(
      '1',
    )

    await act(async () =>
      host.querySelector<HTMLButtonElement>('button[aria-label="添加消耗物品"]')!.click(),
    )
    expect(session.getState().skills[0]!.cost.items).toEqual([
      { itemId: '148', amount: 1 },
      { itemId: '86', amount: 1 },
    ])

    await setInputValue(
      host.querySelector<HTMLInputElement>('input[aria-label="消耗物品数量 2"]')!,
      '3',
    )
    expect(session.getState().skills[0]!.cost).toEqual({
      mp: 22,
      stamina: 3,
      money: 7,
      items: [
        { itemId: '148', amount: 1 },
        { itemId: '86', amount: 3 },
      ],
    })

    await act(async () => {
      expect(session.undo()).toBe(true)
    })
    expect(session.getState().skills[0]!.cost.items?.[1]?.amount).toBe(1)
    await act(async () => {
      expect(session.undo()).toBe(true)
    })
    expect(session.getState().skills[0]!.cost.items).toEqual([{ itemId: '148', amount: 1 }])
    await act(async () => {
      expect(session.redo()).toBe(true)
      expect(session.redo()).toBe(true)
    })
    expect(session.getState().skills[0]!.cost.items?.[1]?.amount).toBe(3)

    await act(async () =>
      host.querySelector<HTMLButtonElement>('button[aria-label="删除消耗物品 2"]')!.click(),
    )
    await act(async () =>
      host.querySelector<HTMLButtonElement>('button[aria-label="删除消耗物品 1"]')!.click(),
    )
    expect(Object.hasOwn(session.getState().skills[0]!.cost, 'items')).toBe(false)
    expect(session.getState().skills[0]!.cost).toEqual({ mp: 22, stamina: 3, money: 7 })
  })

  test('悬空引用显式报警且可改选；其他行已用物品不会重复出现', async () => {
    const session = new EditSession(
      state([
        skill({
          mp: 22,
          items: [
            { itemId: 'missing', amount: 1 },
            { itemId: '148', amount: 1 },
          ],
        }),
      ]),
    )
    await act(async () => root.render(<Harness session={session} />))
    const pickers = host.querySelectorAll<HTMLButtonElement>('button[aria-label^="物品（可按名称"]')
    expect(pickers[0]!.textContent).toContain('未知物品')
    expect(pickers[0]!.textContent).toContain('missing')
    expect(pickers[0]!.getAttribute('aria-invalid')).toBe('true')

    await act(async () => pickers[0]!.click())
    const options = [...document.querySelectorAll<HTMLElement>('[role="option"]')]
    expect(options.map((option) => option.textContent?.trim())).toEqual(['未知物品missing', '酒86'])
    const wine = options.find((option) => option.textContent?.includes('酒'))!
    await act(async () => wine.click())
    expect(session.getState().skills[0]!.cost.items?.[0]).toEqual({
      itemId: '86',
      amount: 1,
    })
    expect(
      host.querySelector<HTMLButtonElement>('button[aria-label="添加消耗物品"]')!.disabled,
    ).toBe(true)
  })

  test('空物品表时添加按钮禁用，不伪造稳定 ID', async () => {
    const session = new EditSession(state([skill()], []))
    await act(async () => root.render(<Harness session={session} />))
    expect(
      host.querySelector<HTMLButtonElement>('button[aria-label="添加消耗物品"]')!.disabled,
    ).toBe(true)
    expect(session.getState().skills[0]!.cost.items).toBeUndefined()
  })
})

describe('SkillTab · 一生限用次数', () => {
  test('设置入账、清空删键恢复不限、undo/redo 复原', async () => {
    const session = new EditSession(state([skill()]))
    await act(async () => root.render(<Harness session={session} />))
    const input = controlByLabel<HTMLInputElement>('一生限用')
    expect(input.value).toBe('')
    expect(input.min).toBe('1')
    expect(input.step).toBe('1')

    await setInputValue(input, '9')
    expect(session.getState().skills[0]!.lifetimeLimit).toBe(9)

    await setInputValue(input, '')
    expect(Object.hasOwn(session.getState().skills[0]!, 'lifetimeLimit')).toBe(false)

    await act(async () => {
      expect(session.undo()).toBe(true)
    })
    expect(session.getState().skills[0]!.lifetimeLimit).toBe(9)
    await act(async () => {
      expect(session.undo()).toBe(true)
    })
    expect(Object.hasOwn(session.getState().skills[0]!, 'lifetimeLimit')).toBe(false)
  })
})

describe('SkillTab · 动画布局', () => {
  test('FIRE 参数按三组呈现，特效号写入当前技能', async () => {
    const session = new EditSession(state([skill()]))
    await act(async () => root.render(<Harness session={session} />))

    const editor = host.querySelector<HTMLElement>('.skill-animation-editor')!
    expect(
      [...editor.querySelectorAll<HTMLLegendElement>('.skill-animation-group > legend')].map(
        (legend) => legend.textContent,
      ),
    ).toEqual(['素材与落点', '播放与循环', '画面与声音'])
    expect(editor.querySelector('[data-animation-group="placement"]')?.textContent).toContain(
      '层级偏移',
    )
    expect(editor.querySelector('[data-animation-group="playback"]')?.textContent).toContain(
      '循环次数',
    )
    expect(editor.querySelector('[data-animation-group="feedback"]')?.textContent).toContain(
      '特效音',
    )
    const effectSprite = [...editor.querySelectorAll<HTMLElement>('.ds-field')]
      .find((field) => field.querySelector('.ds-field__label')?.textContent?.includes('特效号'))
      ?.querySelector<HTMLInputElement>('input')
    expect(effectSprite).toBeDefined()
    await setInputValue(effectSprite!, '42')
    expect(session.getState().skills[0]?.animation.effectSprite).toBe(42)
  })

  test('0xFFFF 特效哨兵显示为无特效，填写与清空仍写回原数据语义', async () => {
    const value = skill()
    value.animation.effectSprite = 0xffff
    const session = new EditSession(state([value]))
    await act(async () => root.render(<Harness session={session} />))

    const effectSprite = controlByLabel<HTMLInputElement>('特效号')
    expect(effectSprite.value).toBe('')
    expect(effectSprite.placeholder).toBe('无特效')
    expect(effectSprite.getAttribute('aria-describedby')).not.toBeNull()
    expect(host.querySelector('.skill-animation-preview-panel')?.textContent).toContain(
      '该技能不播放 FIRE 特效',
    )
    expect(host.querySelector('.skill-animation-preview-panel')?.textContent).not.toContain(
      'FIRE #65535',
    )

    await setInputValue(effectSprite, '12')
    expect(session.getState().skills[0]?.animation.effectSprite).toBe(12)

    await setInputValue(controlByLabel<HTMLInputElement>('特效号'), '')
    expect(session.getState().skills[0]?.animation.effectSprite).toBe(0xffff)
  })

  test('前置震屏帧可用步进按钮在关闭与 1 帧之间双向切换', async () => {
    const value = skill()
    value.animation.preShake = { frames: 1, level: 3 }
    const session = new EditSession(state([value]))
    await act(async () => root.render(<Harness session={session} />))

    await act(async () =>
      host.querySelector<HTMLButtonElement>('[aria-label="减少前置震屏帧"]')!.click(),
    )
    expect(session.getState().skills[0]?.animation.preShake).toBeUndefined()
    expect(controlByLabel<HTMLInputElement>('前置震屏帧').value).toBe('')
    expect(controlByLabel<HTMLInputElement>('前置震屏帧').placeholder).toBe('关闭')

    await act(async () =>
      host.querySelector<HTMLButtonElement>('[aria-label="增加前置震屏帧"]')!.click(),
    )
    expect(session.getState().skills[0]?.animation.preShake).toEqual({ frames: 1, level: 3 })
  })
})

describe('SkillTab · 效果卡片', () => {
  test('召唤本体偏移按正式作者写回和回读，保留二次 FIRE 偏移', async () => {
    project = await skillPreviewProject()
    const original = validateSkills(palSkills).skills.find(({ id }) => id === '351')
    if (!original || original.effects[0]?.kind !== 'summon') throw new Error('PAL 武神召唤定义缺失')
    const weaponGod: SkillData = {
      ...original,
      effects: [{ ...original.effects[0], battleSprite: 'summon-1' }, ...original.effects.slice(1)],
    }
    const soundId = original.effects[0].sound
    if (!soundId) throw new Error('PAL 武神现身音效缺失')
    const { command } = await createAssetSeedCommand({
      id: soundId,
      kind: 'sound',
      extension: 'wav',
      mediaType: 'audio/wav',
      directory: 'sounds',
      label: '召唤现身',
      ref: soundId,
      bytes: encodeWavPcm16([0, 0.375, -0.375]),
    })
    const session = new EditSession(command.apply(state([weaponGod])))
    await act(async () => root.render(<Harness session={session} />))

    const x = controlByLabel<HTMLInputElement>('本体横向偏移')
    const y = controlByLabel<HTMLInputElement>('本体纵向偏移')
    const speed = controlByLabel<HTMLInputElement>('现身帧速')
    expect([x.value, y.value]).toEqual(['-8', '22'])
    expect(speed.value).toBe('2')
    expect([x, y].every((input) => input.classList.contains('ds-input--compact'))).toBe(true)
    await setInputValue(x, '-16')
    await setInputValue(y, '-3')
    await setInputValue(speed, '')
    const edited = session.getState().skills[0]!
    expect(edited.effects[0]).toEqual({
      ...weaponGod.effects[0],
      xOffset: -16,
      yOffset: -3,
      speed: undefined,
    })
    expect(edited.animation).toEqual(weaponGod.animation)
    expect(session.getHistoryVersion()).toBe(3)

    const files = await serializeProjectWithMapCopies(session.getState(), project.source)
    const { manifest } = validateCurrentManifestStartup(files['manifest.json'])
    if (!manifest.content.skills) throw new Error('作者输出缺技能文件路径')
    const reopened = new EditSession(state(validateSkills(files[manifest.content.skills]).skills))
    await act(async () => root.render(<Harness key="reopened" session={reopened} />))
    expect(controlByLabel<HTMLInputElement>('本体横向偏移').value).toBe('-16')
    expect(controlByLabel<HTMLInputElement>('本体纵向偏移').value).toBe('-3')
    expect(controlByLabel<HTMLInputElement>('现身帧速').value).toBe('')
  })

  test('[reorder-family:skill-effects] 预览跟随 handle 单命令排序，undo/redo 与删除保持结构', async () => {
    project = await skillPreviewProject()
    const value = skill()
    value.effects = [
      { kind: 'trance', battleSprite: 'player-fighter-5' },
      { kind: 'trance', battleSprite: 'player-fighter-5' },
      { kind: 'buffStat', stat: 'attack', percent: 100, duration: 'battle' },
      { kind: 'summon', battleSprite: 'summon-1' },
    ]
    const session = new EditSession(state([value]))
    await act(async () => root.render(<Harness session={session} />))

    const chain = host.querySelector<HTMLOListElement>('[data-skill-effect-chain="base"]')!
    const cards = () => [...chain.querySelectorAll<HTMLElement>('[data-effect-editor-card]')]
    expect(cards().map((card) => card.dataset.effectKind)).toEqual([
      'trance',
      'trance',
      'buffStat',
      'summon',
    ])
    expect(cards()[0]!.querySelector('[aria-label="守护斗士战斗精灵动画预览"]')).not.toBeNull()
    expect(cards()[0]!.querySelector('[data-effect-editor-preview]')?.textContent).toContain(
      '变身形象预览',
    )
    expect(cards()[1]!.querySelector('[aria-label="守护斗士战斗精灵动画预览"]')).not.toBeNull()
    expect(cards()[2]!.querySelector('[data-effect-editor-preview]')).toBeNull()
    expect(cards()[3]!.querySelector('[aria-label="灵狐现身战斗精灵动画预览"]')).not.toBeNull()
    await waitForReact(() =>
      expect(cards()[3]!.querySelectorAll('[aria-label="逐帧预览"] canvas')).toHaveLength(3),
    )
    expect(cards()[0]!.querySelector('[aria-label="逐帧预览"]')).toBeNull()
    expect(cards()[3]!.querySelector('[data-effect-editor-preview]')?.textContent).toContain(
      '召唤形象预览',
    )

    const collection = host.querySelector<HTMLElement>(
      '[data-ds-reorder-adoption="skill/base-effects"][data-ds-reorder-scope="skill:352:effects"]',
    )!
    const handle = collection.querySelector<HTMLButtonElement>('[data-ds-reorder-handle]')!
    const sourceToken = handle.dataset.reorderKey
    const rows = () => collection.querySelectorAll<HTMLElement>('[data-ds-reorder-item]')
    await act(async () => {
      for (let index = 0; index < 20; index += 1)
        handle.dispatchEvent(new MouseEvent('pointermove', { bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    expect(session.getHistoryVersion()).toBe(0)
    expect(rows()[0]?.dataset.itemKey).toBe(sourceToken)

    await act(async () => {
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    expect(session.getHistoryVersion()).toBe(1)
    expect(session.getState().skills[0]!.effects.map((effect) => effect.kind)).toEqual([
      'trance',
      'buffStat',
      'summon',
      'trance',
    ])
    expect(rows()[3]?.dataset.itemKey).toBe(sourceToken)
    expect(cards().map((card) => card.dataset.effectKind)).toEqual([
      'trance',
      'buffStat',
      'summon',
      'trance',
    ])
    expect(cards()[0]!.querySelector('[aria-label="守护斗士战斗精灵动画预览"]')).not.toBeNull()
    expect(cards()[1]!.querySelector('[data-effect-editor-preview]')).toBeNull()
    expect(cards()[2]!.querySelector('[aria-label="灵狐现身战斗精灵动画预览"]')).not.toBeNull()
    expect(cards()[3]!.querySelector('[aria-label="守护斗士战斗精灵动画预览"]')).not.toBeNull()

    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().skills[0]!.effects.map((effect) => effect.kind)).toEqual([
      'trance',
      'trance',
      'buffStat',
      'summon',
    ])
    await act(async () => expect(session.redo()).toBe(true))
    expect(session.getState().skills[0]!.effects.map((effect) => effect.kind)).toEqual([
      'trance',
      'buffStat',
      'summon',
      'trance',
    ])

    await act(async () =>
      chain.querySelector<HTMLButtonElement>('button[aria-label="删除效果 4"]')!.click(),
    )
    expect(session.getState().skills[0]!.effects.map((effect) => effect.kind)).toEqual([
      'trance',
      'buffStat',
      'summon',
    ])
    expect(cards()).toHaveLength(3)
    expect(cards()[0]!.querySelector('[aria-label="守护斗士战斗精灵动画预览"]')).not.toBeNull()
    expect(cards()[1]!.querySelector('[data-effect-editor-preview]')).toBeNull()
    expect(cards()[2]!.querySelector('[aria-label="灵狐现身战斗精灵动画预览"]')).not.toBeNull()
  })
})

describe('SkillTab · 敌方 execution 能力边界', () => {
  test('敌方分支不显示 prepare，效果下拉只开放 runtime 已支持集合', async () => {
    const value = skill()
    value.execution = {
      player: { effects: [{ kind: 'damage', power: 1, elemental: 0 }] },
      enemy: { effects: [{ kind: 'damage', power: 1, elemental: 0 }] },
    }
    const session = new EditSession(state([value]))
    await act(async () => root.render(<Harness session={session} />))

    const player = host.querySelector<HTMLElement>('[data-side="player"]')!
    const enemy = host.querySelector<HTMLElement>('[data-side="enemy"]')!
    expect(player.textContent).toContain('施法前按剩余真气扣体力')
    expect(enemy.textContent).not.toContain('施法前按剩余真气扣体力')
    const kindCombobox = enemy.querySelector<HTMLButtonElement>(
      'button[role="combobox"][aria-label="效果 1 类型"]',
    )!
    expect(kindCombobox).not.toBeNull()
    await act(async () => kindCombobox.click())
    const listbox = document.getElementById(kindCombobox.getAttribute('aria-controls')!)
    expect(listbox?.getAttribute('role')).toBe('listbox')
    const enemyKinds = [...listbox!.querySelectorAll<HTMLElement>('[role="option"]')].map(
      (option) => option.textContent?.trim(),
    )
    expect(enemyKinds).toEqual([
      '伤害',
      '回体力',
      '上状态',
      '下毒',
      '条件门',
      '即死',
      '直接增减资源',
    ])
    expect(enemyKinds).not.toContain('召唤')
    expect(enemyKinds).not.toContain('回真气')
  })
})

describe('SkillTab · 统一引用与删除门禁', () => {
  const removeButton = () =>
    [...host.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.textContent === '删除技能',
    )!

  test.each([
    ['checking', 'loading'],
    ['stale', 'partial'],
    ['failed', 'error'],
  ] as const)('%s 快照不冒充零引用并禁用删除', async (status, panelState) => {
    const session = new EditSession(state())
    await act(async () => root.render(<Harness session={session} referenceStatus={status} />))
    expect(host.querySelector('.ds-reference-panel')?.getAttribute('data-state')).toBe(panelState)
    expect(host.textContent).toContain('数量未知')
    expect(removeButton().disabled).toBe(true)
  })

  test('current 但索引缺失时按 error/unknown fail-closed', async () => {
    const session = new EditSession(state())
    await act(async () => root.render(<Harness session={session} omitReferenceIndex />))
    expect(host.querySelector('.ds-reference-panel')?.getAttribute('data-state')).toBe('error')
    expect(host.textContent).toContain('数量未知')
    expect(removeButton().disabled).toBe(true)
  })

  test('展示为零后删除仍读取 live canonical learnSkill', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const session = new EditSession(state())
    const notices = vi.fn()
    const canonical: ScriptEditorState = {
      scenes: [],
      items: [],
      sharedScripts: {
        live: {
          name: '实时习得',
          self: 'none',
          body: [{ kind: 'learnSkill', role: 0, skill: '352' }],
        },
      },
    }
    await act(async () =>
      root.render(
        <Harness
          session={session}
          getCurrentReferenceIndex={(editorState) =>
            collectCurrentProjectReferenceIndex(editorState, canonical)
          }
          onStatusNotice={notices}
        />,
      ),
    )
    expect(removeButton().disabled).toBe(false)
    await act(async () => removeButton().click())
    expect(session.getState().skills.some((entry) => entry.id === '352')).toBe(true)
    expect(notices).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'error', message: expect.stringContaining('1 处引用') }),
    )
  })

  test('live oracle 失败时保留技能并显示具体错误', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const session = new EditSession(state())
    const notices = vi.fn()
    await act(async () =>
      root.render(
        <Harness
          session={session}
          getCurrentReferenceIndex={() => {
            throw new Error('oracle down')
          }}
          onStatusNotice={notices}
        />,
      ),
    )
    await act(async () => removeButton().click())
    expect(session.getState().skills).toHaveLength(1)
    expect(notices).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'error', message: expect.stringContaining('oracle down') }),
    )
  })
})
