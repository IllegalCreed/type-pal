// @vitest-environment jsdom
import { type ActorDef, type CasualtyScript, validateActors } from '@type-pal/content'
import { act, useSyncExternalStore } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { installBrowserHardwarePorts } from '../__tests__/bitmap-test-port.js'
import { transparentPngFile } from '../__tests__/png-fixtures.js'
import { UpsertAssetCommand } from '../core/asset-commands.js'
import { UpdateActorCommand } from '../core/commands.js'
import type { EditorState } from '../core/edit-session.js'
import { EditSession } from '../core/edit-session.js'
import { prepareAuthoredImage } from '../core/image-import.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import { loadLegalUiProject } from './__tests__/authoring-project-fixture.js'
import {
  buttonByLabel,
  chooseComboboxOption,
  clickButton,
  comboboxByAriaLabel,
  setInputValue,
} from './__tests__/dom-gestures.js'
import { CasualtyEditor } from './CasualtyEditor.js'

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  installBrowserHardwarePorts()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(async () => {
  try {
    await act(async () => root?.unmount())
  } finally {
    host.remove()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  }
})

async function state(
  casualty?: NonNullable<ActorDef['battler']>['casualty'],
): Promise<EditorState> {
  const { state: base } = await loadLegalUiProject('casualty-field-commit')
  const hero = base.actors.find((candidate) => candidate.id === 'hero')
  if (!hero?.battler) throw new Error('blank project battler hero missing')
  const battler = hero.battler
  const current: EditorState = {
    ...base,
    actors: base.actors.map((actor) =>
      actor.id === hero.id
        ? {
            ...hero,
            battler: { ...battler, casualty: structuredClone(casualty) },
          }
        : actor,
    ),
    locale: {
      ...base.locale,
      'dlg.talk.0': '你好',
      'dlg.changed': '更改后的台词',
      'dlg.cancelled': '取消的台词',
    },
  }
  assertProjectSaveValid(current)
  return current
}

function Harness(props: { session: EditSession; actor: ActorDef }) {
  useSyncExternalStore(
    (callback) => props.session.subscribe(callback),
    () => props.session.getVersion(),
  )
  const current = props.session.getState()
  const actor = current.actors.find((a) => a.id === props.actor.id)
  if (!actor?.battler) throw new Error(`battler ${props.actor.id} missing`)
  return (
    <CasualtyEditor
      actor={{ ...actor, battler: actor.battler }}
      session={props.session}
      locale={current.locale}
      onClose={() => undefined}
    />
  )
}

async function mountCasualty(casualty?: NonNullable<ActorDef['battler']>['casualty']) {
  return mountAuthorState(await state(casualty))
}

async function mountAuthorState(initial: EditorState) {
  const session = new EditSession(initial)
  const actor = session.getState().actors.find((candidate) => candidate.id === 'hero')
  if (!actor) throw new Error('blank project hero missing')
  await act(async () => root.render(<Harness session={session} actor={actor} />))
  return session
}

function button(text: string): HTMLButtonElement {
  return [...document.querySelectorAll<HTMLButtonElement>('button')].find((candidate) =>
    candidate.textContent?.includes(text),
  )!
}

function gateRow(value: string): HTMLElement {
  return [...host.querySelectorAll<HTMLElement>('.arow')].find(
    (n) => n.querySelector<HTMLInputElement>('input[type="number"]')?.value === value,
  )!
}

function gateSelect(value: string): HTMLButtonElement {
  return gateRow(value).querySelector<HTMLButtonElement>('button[data-gate-select="true"]')!
}

const script: CasualtyScript = {
  gates: [
    { chance: 75, branch: { lines: [{ text: 'dlg.talk.0', style: 'bottom' }], effects: [] } },
  ],
  fallback: { lines: [], effects: [{ kind: 'heal', resource: 'hp' }] },
}

describe('伤亡脚本工作台', () => {
  test.each(['删除', '下移'])('后续台词续接的首行被%s后，剩余台词可保存', async (operation) => {
    const friendDeath: CasualtyScript = {
      gates: [],
      fallback: {
        lines: [
          { text: 'dlg.talk.0', style: 'bottom' },
          { text: 'dlg.changed', style: 'bottom', sameCue: true },
        ],
        effects: [],
      },
    }
    const session = await mountCasualty({ friendDeath })
    const first = host.querySelector('.casualty-content-section article')
    if (!first) throw new Error('伤亡脚本首行未显示')
    const control =
      operation === '删除' ? buttonByLabel(first, '删除台词 1') : buttonByLabel(first, '下移台词 1')
    if (!control || control.disabled) throw new Error('无法操作伤亡脚本首行')
    await act(async () => control.click())
    expect(session.getHistoryVersion()).toBe(1)
    const saved = validateActors(session.getState().actors)[0]?.battler?.casualty?.friendDeath
    expect(saved?.fallback.lines).toEqual(
      operation === '删除'
        ? [{ text: 'dlg.changed', style: 'bottom' }]
        : [
            { text: 'dlg.changed', style: 'bottom' },
            { text: 'dlg.talk.0', style: 'bottom' },
          ],
    )
    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().actors[0]?.battler?.casualty?.friendDeath).toEqual(friendDeath)
  })

  test('删除首行时，仍然相邻的后续两句继续留在同一页', async () => {
    const remainingContinuation = { text: 'dlg.cancelled', style: 'bottom', sameCue: true } as const
    const friendDeath: CasualtyScript = {
      gates: [],
      fallback: {
        lines: [
          { text: 'dlg.talk.0', style: 'bottom' },
          { text: 'dlg.changed', style: 'bottom', sameCue: true },
          remainingContinuation,
        ],
        effects: [],
      },
    }
    const session = await mountCasualty({ friendDeath })
    await act(async () => buttonByLabel(host, '删除台词 1').click())
    const saved = validateActors(session.getState().actors)[0]?.battler?.casualty?.friendDeath
    expect(saved?.fallback.lines).toEqual([
      { text: 'dlg.changed', style: 'bottom' },
      remainingContinuation,
    ])
  })

  test('渲染槽位数据:gates 概率 + fallback 分支', async () => {
    await mountCasualty({ friendDeath: script })
    expect(gateRow('75').textContent).toContain('%')
    expect(host.textContent).toContain('兜底分支')
    expect(host.querySelector('[role="tablist"][aria-label="伤亡事件类型"]')).not.toBeNull()
    expect(host.querySelector('.casualty-branch-panel')).not.toBeNull()
    expect(host.querySelector('.casualty-branch-editor')).not.toBeNull()
  })

  test('显示选中分支的台词，切到旁白后保留文本 ID 和预览', async () => {
    const session = await mountCasualty({ friendDeath: script })
    await act(async () => gateSelect('75').click())
    const textInput = host.querySelector<HTMLInputElement>('input[placeholder^="文本 id"]')!
    expect(textInput.value).toBe('dlg.talk.0')
    await chooseComboboxOption(comboboxByAriaLabel(host, '第 1 条台词样式'), '旁白')
    expect(
      session.getState().actors[0]?.battler?.casualty?.friendDeath?.gates[0]?.branch.lines,
    ).toEqual([{ text: 'dlg.talk.0', style: 'narration' }])
    expect(host.textContent).toContain('你好')
  })

  test('删除选中的概率门时回到兜底分支', async () => {
    const session = await mountCasualty({ friendDeath: script })
    await act(async () => gateSelect('75').click())
    const remove = [...host.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent === '✕',
    )!
    await act(async () => remove.click())
    const after = session.getState().actors[0]!.battler!.casualty!.friendDeath!
    expect(after.gates).toEqual([])
    // 内容区应显示 fallback 分支的资源恢复效果。
    expect(host.textContent).toContain('恢复资源')
  })

  test('添加台词写回当前事件，清空两事件后移除伤亡脚本属性', async () => {
    const session = await mountCasualty({ friendDeath: script, dying: script })
    await act(async () => button('＋ 台词').click())
    const addLine = session.getState().actors[0]!.battler!.casualty!.friendDeath!.fallback
    expect(addLine.lines.length).toBe(1)
    await act(async () => button('移除当前事件').click())
    expect(session.getState().actors[0]!.battler!.casualty!.friendDeath).toBeUndefined()
    expect(Object.hasOwn(session.getState().actors[0]!.battler!.casualty!, 'friendDeath')).toBe(
      false,
    )
    expect(session.getState().actors[0]!.battler!.casualty!.dying).toBeDefined()
    await act(async () => button('自己濒死时').click())
    await act(async () => button('移除当前事件').click())
    expect(session.getState().actors[0]!.battler!.casualty).toBeUndefined()
  })

  test('未配置事件可建立两域为空的初始脚本', async () => {
    const session = await mountCasualty()
    expect(host.textContent).toContain('尚未配置')
    await act(async () => button('＋ 配置').click())
    const created = session.getState().actors[0]!.battler!.casualty!.friendDeath!
    expect(created.gates).toEqual([])
    expect(created.fallback).toEqual({ lines: [], effects: [] })
  })

  test('概率门为可聚焦按钮，概率/增益输入只在 blur 时各写入一次整数', async () => {
    const withBuff: CasualtyScript = {
      ...script,
      fallback: {
        lines: [],
        effects: [{ kind: 'tempStatBuff', stat: 'attack', percent: 10 }],
      },
    }
    const session = await mountCasualty({ friendDeath: withBuff })
    const row = gateRow('75')
    const select = gateSelect('75')
    expect(select.tagName).toBe('BUTTON')
    expect(select.tabIndex).toBe(0)
    await act(async () => select.click())
    expect(select.getAttribute('aria-pressed')).toBe('true')
    expect(host.querySelector<HTMLButtonElement>('button.arow')?.textContent).toContain('兜底分支')

    const setNumber = async (input: HTMLInputElement, value: string): Promise<void> => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
      await act(async () => {
        input.focus()
        setter.call(input, value)
        input.dispatchEvent(new Event('input', { bubbles: true }))
      })
    }
    const chance = row.querySelector<HTMLInputElement>('input[type="number"]')!
    expect(chance.step).toBe('1')
    const chanceHistory = session.getHistoryVersion()
    await setNumber(chance, '12.7')
    expect(session.getHistoryVersion()).toBe(chanceHistory)
    expect(session.getState().actors[0]!.battler!.casualty!.friendDeath!.gates[0]!.chance).toBe(75)
    await act(async () => chance.blur())
    expect(session.getHistoryVersion()).toBe(chanceHistory + 1)
    expect(session.getState().actors[0]!.battler!.casualty!.friendDeath!.gates[0]!.chance).toBe(12)

    await act(async () => host.querySelector<HTMLButtonElement>('button.arow')!.click())
    const percent = [
      ...host.querySelectorAll<HTMLInputElement>('input[type="number"][min="1"]'),
    ].at(-1)!
    expect(percent.step).toBe('1')
    const percentHistory = session.getHistoryVersion()
    await setNumber(percent, '7.9')
    expect(session.getHistoryVersion()).toBe(percentHistory)
    await act(async () => percent.blur())
    expect(session.getHistoryVersion()).toBe(percentHistory + 1)
    const effect = session.getState().actors[0]!.battler!.casualty!.friendDeath!.fallback.effects[0]
    expect(effect).toMatchObject({ kind: 'tempStatBuff', percent: 7 })

    await setInputValue(percent, '0')
    expect(session.getHistoryVersion()).toBe(percentHistory + 2)
    expect(session.getState().actors[0]?.battler?.casualty?.friendDeath?.fallback.effects).toEqual([
      { kind: 'tempStatBuff', stat: 'attack', percent: 1 },
    ])
  })

  test('台词文本保持本地草稿，Enter + blur 只产生一条命令，Escape 不提交', async () => {
    const session = await mountCasualty({ friendDeath: script })
    await act(async () => gateSelect('75').click())
    let input = host.querySelector<HTMLInputElement>('input[placeholder^="文本 id"]')!
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    const history = session.getHistoryVersion()
    await act(async () => {
      input.focus()
      setter.call(input, 'dlg.changed')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(session.getHistoryVersion()).toBe(history)
    expect(
      session.getState().actors[0]!.battler!.casualty!.friendDeath!.gates[0]!.branch.lines[0]!.text,
    ).toBe('dlg.talk.0')
    await act(async () =>
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })),
    )
    expect(session.getHistoryVersion()).toBe(history + 1)
    expect(
      session.getState().actors[0]!.battler!.casualty!.friendDeath!.gates[0]!.branch.lines[0]!.text,
    ).toBe('dlg.changed')

    input = host.querySelector<HTMLInputElement>('input[placeholder^="文本 id"]')!
    await act(async () => {
      input.focus()
      input.blur()
    })
    expect(session.getHistoryVersion()).toBe(history + 1)
    const committedHistory = session.getHistoryVersion()
    await act(async () => {
      input.focus()
      setter.call(input, 'dlg.cancelled')
      input.dispatchEvent(new Event('input', { bubbles: true }))
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(session.getHistoryVersion()).toBe(committedHistory)
    expect(input.value).toBe('dlg.changed')
  })

  test('编辑两个同内容概率门中的一项时，选中态不会跳到另一 occurrence', async () => {
    const duplicate: CasualtyScript = {
      gates: [
        { chance: 50, branch: { lines: [], effects: [] } },
        { chance: 50, branch: { lines: [], effects: [] } },
      ],
      fallback: { lines: [], effects: [] },
    }
    await mountCasualty({ friendDeath: duplicate })
    const rows = [...host.querySelectorAll<HTMLElement>('.casualty-gate-row')]
    const firstSelect = rows[0]!.querySelector<HTMLButtonElement>('[data-gate-select="true"]')!
    await act(async () => firstSelect.click())
    const chance = rows[0]!.querySelector<HTMLInputElement>('input[type="number"]')!
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    await act(async () => {
      chance.focus()
      setter.call(chance, '60')
      chance.dispatchEvent(new Event('input', { bubbles: true }))
      chance.blur()
    })

    const after = [...host.querySelectorAll<HTMLElement>('.casualty-gate-row')]
    expect(after[0]!.querySelector<HTMLInputElement>('input[type="number"]')?.value).toBe('60')
    expect(
      after[0]!
        .querySelector<HTMLButtonElement>('[data-gate-select="true"]')
        ?.getAttribute('aria-pressed'),
    ).toBe('true')
    expect(
      after[1]!
        .querySelector<HTMLButtonElement>('[data-gate-select="true"]')
        ?.getAttribute('aria-pressed'),
    ).toBe('false')
  })

  test('[reorder-family:actor-initial-casualty] 概率门同值移动零命令，有效移动单命令并可 undo/redo', async () => {
    const ordered: CasualtyScript = {
      gates: [
        { chance: 25, branch: { lines: [], effects: [] } },
        { chance: 25, branch: { lines: [], effects: [] } },
        { chance: 75, branch: { lines: [], effects: [] } },
      ],
      fallback: { lines: [], effects: [] },
    }
    const session = await mountCasualty({ friendDeath: ordered })
    const collection = host.querySelector<HTMLElement>(
      '[data-ds-reorder-adoption="actor/casualty-gates"][data-ds-reorder-scope="actor:hero:casualty:friendDeath:gates"]',
    )!
    const handle = collection.querySelector<HTMLButtonElement>('[data-ds-reorder-handle]')!
    const sourceToken = handle.dataset.reorderKey
    const rows = () => collection.querySelectorAll<HTMLElement>('[data-ds-reorder-item]')
    await act(async () =>
      rows()[0]!.querySelector<HTMLButtonElement>('[data-gate-select="true"]')!.click(),
    )
    await act(async () => {
      for (let index = 0; index < 20; index += 1)
        handle.dispatchEvent(new MouseEvent('pointermove', { bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    expect(session.getHistoryVersion()).toBe(0)
    expect(rows()[0]?.dataset.itemKey).toBe(sourceToken)
    expect(
      rows()[0]?.querySelector('[data-gate-select="true"]')?.getAttribute('aria-pressed'),
    ).toBe('true')

    await act(async () => {
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
      handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    expect(session.getHistoryVersion()).toBe(1)
    expect(
      session
        .getState()
        .actors[0]!.battler!.casualty!.friendDeath!.gates.map((gate) => gate.chance),
    ).toEqual([25, 75, 25])
    expect(rows()[2]?.dataset.itemKey).toBe(sourceToken)
    expect(
      rows()[2]?.querySelector('[data-gate-select="true"]')?.getAttribute('aria-pressed'),
    ).toBe('true')
    await act(async () => expect(session.undo()).toBe(true))
    expect(
      session
        .getState()
        .actors[0]!.battler!.casualty!.friendDeath!.gates.map((gate) => gate.chance),
    ).toEqual([25, 25, 75])
    await act(async () => expect(session.redo()).toBe(true))
    expect(
      session
        .getState()
        .actors[0]!.battler!.casualty!.friendDeath!.gates.map((gate) => gate.chance),
    ).toEqual([25, 75, 25])
  })

  test('删除选中项之前的同值概率门时安全回退，undo/redo 不会把选择串到另一 occurrence', async () => {
    const duplicate: CasualtyScript = {
      gates: [
        { chance: 50, branch: { lines: [], effects: [] } },
        { chance: 50, branch: { lines: [], effects: [] } },
      ],
      fallback: { lines: [], effects: [] },
    }
    const session = await mountCasualty({ friendDeath: duplicate })
    let rows = [...host.querySelectorAll<HTMLElement>('.casualty-gate-row')]
    await act(async () =>
      rows[1]!.querySelector<HTMLButtonElement>('[data-gate-select="true"]')!.click(),
    )
    await act(async () =>
      rows[0]!.querySelector<HTMLButtonElement>('[aria-label="删除第 1 个概率分支"]')!.click(),
    )
    rows = [...host.querySelectorAll<HTMLElement>('.casualty-gate-row')]
    expect(rows).toHaveLength(1)
    expect(rows[0]!.querySelector('[data-gate-select="true"]')?.getAttribute('aria-pressed')).toBe(
      'false',
    )
    expect(host.querySelector('.casualty-fallback-row')?.getAttribute('aria-pressed')).toBe('true')
    expect(host.querySelector('.casualty-branch-editor')?.textContent).toContain('兜底分支')

    await act(async () => expect(session.undo()).toBe(true))
    expect(host.querySelectorAll('.casualty-gate-row')).toHaveLength(2)
    expect(host.querySelector('.casualty-fallback-row')?.getAttribute('aria-pressed')).toBe('true')
    expect(host.querySelector('.casualty-branch-editor')?.textContent).toContain('兜底分支')

    await act(async () => expect(session.redo()).toBe(true))
    expect(host.querySelectorAll('.casualty-gate-row')).toHaveLength(1)
    expect(host.querySelector('.casualty-fallback-row')?.getAttribute('aria-pressed')).toBe('true')
  })

  test('切换事件只选择编辑对象，外部清除和撤销仍回显各槽的作者数据', async () => {
    const dying: CasualtyScript = {
      gates: [],
      fallback: { lines: [{ text: 'dlg.changed', style: 'top' }], effects: [] },
    }
    const session = await mountCasualty({ friendDeath: script, dying })
    expect(gateRow('75')).toBeDefined()
    await act(async () => button('自己濒死时').click())
    expect(host.querySelector('.casualty-gate-row')).toBeNull()
    expect(host.textContent).toContain('更改后的台词')
    expect(session.getHistoryVersion()).toBe(0)

    const battler = session.getState().actors[0]?.battler
    if (!battler) throw new Error('blank project battler missing')
    await act(async () => {
      session.dispatch(
        new UpdateActorCommand('hero', { battler: { ...battler, casualty: { dying } } }),
      )
    })
    await act(async () => button('队友阵亡时').click())
    expect(host.textContent).toContain('尚未配置')
    await act(async () => expect(session.undo()).toBe(true))
    expect(gateRow('75')).toBeDefined()
    expect(session.getState().actors[0]?.battler?.casualty).toEqual({ friendDeath: script, dying })
  })

  test('新增概率门使用当前默认值并保持已有分支顺序', async () => {
    const session = await mountCasualty({ friendDeath: script })
    await clickButton(host, '＋ 添加概率分支')
    const read = () => session.getState().actors[0]?.battler?.casualty?.friendDeath
    expect(read()?.gates).toEqual([
      ...script.gates,
      { chance: 50, branch: { lines: [], effects: [] } },
    ])
    expect(session.getHistoryVersion()).toBe(1)
    await act(async () => expect(session.undo()).toBe(true))
    expect(read()).toEqual(script)
  })

  test('恢复值、资源切换和效果类型各提交一次并按次序撤销', async () => {
    const session = await mountCasualty({
      friendDeath: { gates: [], fallback: { lines: [], effects: [] } },
    })
    const effects = () =>
      session.getState().actors[0]?.battler?.casualty?.friendDeath?.fallback.effects
    await clickButton(host, '＋ 效果')
    expect(effects()).toEqual([{ kind: 'heal', resource: 'hp' }])
    await chooseComboboxOption(comboboxByAriaLabel(host, '第 1 个效果恢复资源'), '真气')
    expect(effects()).toEqual([{ kind: 'heal', resource: 'mp' }])
    await chooseComboboxOption(comboboxByAriaLabel(host, '第 1 个效果类型'), '临时属性增益')
    expect(effects()).toEqual([{ kind: 'tempStatBuff', stat: 'attack', percent: 10 }])
    expect(session.getHistoryVersion()).toBe(3)
    for (const expected of [
      [{ kind: 'heal', resource: 'mp' }],
      [{ kind: 'heal', resource: 'hp' }],
      [],
    ]) {
      await act(async () => expect(session.undo()).toBe(true))
      expect(effects()).toEqual(expected)
    }
  })

  test('切换续行的显示方式后该伤亡脚本仍符合当前作者合同', async () => {
    const friendDeath: CasualtyScript = {
      gates: [],
      fallback: {
        lines: [
          { text: 'dlg.talk.0', style: 'bottom' },
          { text: 'dlg.changed', style: 'bottom', sameCue: true },
        ],
        effects: [],
      },
    }
    const session = await mountCasualty({ friendDeath })
    await chooseComboboxOption(comboboxByAriaLabel(host, '第 2 条台词样式'), '旁白')
    const actors = validateActors(session.getState().actors)
    expect(actors[0]?.battler?.casualty?.friendDeath?.fallback.lines).toEqual([
      { text: 'dlg.talk.0', style: 'bottom' },
      { text: 'dlg.changed', style: 'narration' },
    ])
    expect(session.getHistoryVersion()).toBe(1)
    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().actors[0]?.battler?.casualty?.friendDeath).toEqual(friendDeath)
  })

  test('将带肖像的首行改成旁白时，肖像和下一句续接与编辑一起撤销', async () => {
    const initial = await state()
    const imageId = 'portrait.casualty'
    const image = await prepareAuthoredImage(transparentPngFile('portrait.png', 4, 4), 'portrait')
    const withPortrait = new UpsertAssetCommand(imageId, image.record, image.bytes).apply(initial)
    const battler = withPortrait.actors[0]?.battler
    if (!battler) throw new Error('blank project battler missing')
    const friendDeath: CasualtyScript = {
      gates: [],
      fallback: {
        lines: [
          { text: 'dlg.talk.0', style: 'bottom', portrait: { asset: imageId, side: 'left' } },
          { text: 'dlg.changed', style: 'bottom', sameCue: true },
        ],
        effects: [],
      },
    }
    const seeded = new UpdateActorCommand('hero', {
      battler: { ...battler, casualty: { friendDeath } },
    }).apply(withPortrait)
    assertProjectSaveValid(seeded)
    const session = await mountAuthorState(seeded)
    await chooseComboboxOption(comboboxByAriaLabel(host, '第 1 条台词样式'), '旁白')
    expect(
      validateActors(session.getState().actors)[0]?.battler?.casualty?.friendDeath?.fallback.lines,
    ).toEqual([
      { text: 'dlg.talk.0', style: 'narration' },
      { text: 'dlg.changed', style: 'bottom' },
    ])
    expect(session.getState().assetCatalog.assets[imageId]).toEqual(image.record)
    expect(session.getHistoryVersion()).toBe(1)
    await act(async () => expect(session.undo()).toBe(true))
    expect(session.getState().actors[0]?.battler?.casualty?.friendDeath).toEqual(friendDeath)
  })
})
