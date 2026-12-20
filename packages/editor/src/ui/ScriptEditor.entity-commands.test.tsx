// @vitest-environment jsdom
import {
  type AuthorCommand,
  type AuthorSceneDef,
  checkAuthorCommands,
  type SceneDef,
  validateAuthorScenes,
} from '@type-pal/content'
import { act, useState } from 'react'
import { describe, expect, test, vi } from 'vitest'
import { comboboxByAriaLabel } from './__tests__/dom-gestures.js'
import { createScriptEditorHost, openCombobox } from './__tests__/script-editor-host.js'
import { summaryContext } from './__tests__/script-summary-context.js'
import { CanonicalScriptBodyEditor, type CanonicalScriptEditorContext } from './ScriptEditor.js'

function inScene(
  scene: SceneDef & AuthorSceneDef,
  currentEntityId?: string,
): CanonicalScriptEditorContext {
  validateAuthorScenes([scene])
  return {
    ...summaryContext(),
    state: { scenes: [scene], items: [], sharedScripts: {} },
    shellScenes: [scene],
    currentSceneId: scene.id,
    currentEntityId,
  }
}

const hero = {
  id: 'hero',
  name: 'name.hero',
  spriteId: 'sprite.hero',
  battler: {
    battleSprite: 'battle.hero',
    baseStats: {
      level: 1,
      hp: 100,
      maxHP: 100,
      mp: 30,
      maxMP: 30,
      attack: 10,
      defense: 10,
      magicAttack: 10,
      speed: 10,
      luck: 10,
    },
    initialEquipment: {},
    initialMagic: [],
  },
}

describe('ScriptEditor 实体目标与角色状态', () => {
  test('copies, reorders and removes an entity-state command through shared row actions', async () => {
    const { host, root } = createScriptEditorHost()
    const changes = vi.fn()
    function Harness() {
      const [body, setBody] = useState<AuthorCommand[]>([
        {
          kind: 'suspendEntity',
          target: { scene: 's001', entity: 'e1' },
          ticks: 4,
        },
        {
          kind: 'hideEntity',
          target: { scene: 's001', entity: 'e1' },
          ticks: 8,
        },
      ])
      return (
        <CanonicalScriptBodyEditor
          body={body}
          onChange={(next) => {
            checkAuthorCommands(next, 'entity script')
            changes(next)
            setBody(next)
          }}
        />
      )
    }

    await act(async () => root.render(<Harness />))
    let rows = host.querySelectorAll<HTMLElement>('.cmd-row')
    expect(rows).toHaveLength(2)
    await act(async () => rows[0]!.querySelector<HTMLButtonElement>('[aria-label="复制"]')!.click())

    rows = host.querySelectorAll<HTMLElement>('.cmd-row')
    expect(rows).toHaveLength(3)
    expect(rows[0]!.textContent).toContain('暂停')
    expect(rows[1]!.textContent).toContain('暂停')
    expect(rows[2]!.textContent).toContain('隐藏')

    await act(async () => rows[1]!.click())
    changes.mockClear()
    await act(async () =>
      rows[1]!.querySelector<HTMLButtonElement>('[aria-label^="下移"]')!.click(),
    )
    const target = { scene: 's001', entity: 'e1' }
    const suspended = { kind: 'suspendEntity', target, ticks: 4 }
    const hidden = { kind: 'hideEntity', target, ticks: 8 }
    expect(changes).toHaveBeenCalledExactlyOnceWith([suspended, hidden, suspended])
    rows = host.querySelectorAll<HTMLElement>('.cmd-row')
    expect(rows[1]!.textContent).toContain('隐藏')
    expect(rows[2]!.textContent).toContain('暂停')
    expect(rows[2]!.classList.contains('sel')).toBe(true)

    await act(async () => rows[2]!.querySelector<HTMLButtonElement>('[aria-label="删除"]')!.click())
    expect(host.querySelectorAll<HTMLElement>('.cmd-row')).toHaveLength(2)
    expect(changes).toHaveBeenLastCalledWith([suspended, hidden])
  })

  test('inserts, retargets, copies and deletes an explicit invocation while preserving stable entity IDs', async () => {
    const { host, root } = createScriptEditorHost()
    const scene: SceneDef & AuthorSceneDef = {
      id: 's001',
      mapId: 'map',
      entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
      entities: [
        { id: 'e1', label: '同名道士', zone: true, pos: { col: 1, row: 0, height: 0 } },
        { id: 'e2', label: '同名道士', zone: true, pos: { col: 2, row: 0, height: 0 } },
      ],
    }
    const context = inScene(scene, 'e1')
    let saved: AuthorCommand[] = []
    function Harness() {
      const [body, setBody] = useState<AuthorCommand[]>([])
      return (
        <CanonicalScriptBodyEditor
          body={body}
          context={context}
          onChange={(next) => {
            checkAuthorCommands(next, 'entity script')
            saved = next
            setBody(next)
          }}
        />
      )
    }
    await act(async () => root.render(<Harness />))
    await act(async () =>
      [...host.querySelectorAll<HTMLButtonElement>('button')]
        .find((button) => button.textContent?.includes('添加指令'))!
        .click(),
    )
    await act(async () =>
      host.querySelector<HTMLButtonElement>('[data-command-kinds="runEntityTrigger"]')!.click(),
    )
    expect(saved).toEqual([{ kind: 'runEntityTrigger', target: { scene: 's001', entity: 'e1' } }])
    await act(async () =>
      host
        .querySelector<HTMLElement>('.cmd-row')!
        .dispatchEvent(new MouseEvent('dblclick', { bubbles: true })),
    )
    expect(host.querySelector('[role="dialog"]')?.textContent).toContain('等执行完成后继续')
    const options = await openCombobox('实体')
    const option = [...options.querySelectorAll<HTMLElement>('[role="option"]')].find((entry) =>
      entry.textContent?.includes('e2'),
    )!
    expect(option.textContent).toContain('同名道士')
    await act(async () => option.click())
    await act(async () =>
      [...host.querySelectorAll<HTMLButtonElement>('button')]
        .find((button) => button.textContent === '完成')!
        .click(),
    )
    expect(saved).toEqual([{ kind: 'runEntityTrigger', target: { scene: 's001', entity: 'e2' } }])
    expect(host.querySelector('.cmd-row')?.textContent).toContain('同名道士 · e2')
    await act(async () =>
      host.querySelector<HTMLButtonElement>('.cmd-row [aria-label="复制"]')!.click(),
    )
    expect(saved).toHaveLength(2)
    expect(saved[1]).toStrictEqual({
      kind: 'runEntityTrigger',
      target: { scene: 's001', entity: 'e2' },
    })
    expect(saved[1]).not.toBe(saved[0])
    await act(async () =>
      host.querySelector<HTMLButtonElement>('.cmd-row [aria-label="删除"]')!.click(),
    )
    expect(saved).toEqual([{ kind: 'runEntityTrigger', target: { scene: 's001', entity: 'e2' } }])
  })

  test('inserts and edits an entity-state command with the shared localized form', async () => {
    const { host, root } = createScriptEditorHost()
    const changes = vi.fn()
    const scene: SceneDef & AuthorSceneDef = {
      id: 's001',
      mapId: 'map-001',
      entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
      entities: [
        {
          id: 'e1',
          sprite: 'npc',
          pos: { col: 1, row: 2, height: 0 },
        },
      ],
    }
    const context = inScene(scene, 'e1')

    function Harness() {
      const [body, setBody] = useState<AuthorCommand[]>([])
      return (
        <CanonicalScriptBodyEditor
          body={body}
          context={context}
          onChange={(next) => {
            checkAuthorCommands(next, 'entity script')
            changes(next)
            setBody(next)
          }}
        />
      )
    }

    await act(async () => root.render(<Harness />))
    await act(async () =>
      [...host.querySelectorAll<HTMLButtonElement>('button')]
        .find((candidate) => candidate.textContent?.includes('添加指令'))!
        .click(),
    )
    await act(async () =>
      host.querySelector<HTMLButtonElement>('[data-command-kinds="suspendEntity"]')!.click(),
    )
    expect(changes).toHaveBeenCalledExactlyOnceWith([
      { kind: 'suspendEntity', target: { scene: 's001', entity: 'e1' }, ticks: 1 },
    ])
    changes.mockClear()

    let row = host.querySelector<HTMLElement>('.cmd-row')!
    expect(row.textContent).toContain('暂停 e1')
    await act(async () =>
      row.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })),
    )
    let dialog = host.querySelector<HTMLElement>('[role="dialog"]')!
    expect(dialog.querySelector('[role="combobox"][aria-label="场景"]')).not.toBeNull()
    expect(dialog.querySelector('[role="combobox"][aria-label="实体"]')).not.toBeNull()
    expect(dialog.textContent).toContain('持续时间（tick）')

    await act(async () =>
      [...dialog.querySelectorAll<HTMLButtonElement>('button')]
        .find((candidate) => candidate.textContent === '完成')!
        .click(),
    )
    expect(changes).not.toHaveBeenCalled()

    row = host.querySelector<HTMLElement>('.cmd-row')!
    await act(async () =>
      row.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })),
    )
    dialog = host.querySelector<HTMLElement>('[role="dialog"]')!
    const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    let ticks = dialog.querySelector<HTMLInputElement>('input[type="number"]')!
    await act(async () => {
      valueSetter.call(ticks, '6')
      ticks.dispatchEvent(new Event('input', { bubbles: true }))
      valueSetter.call(ticks, '1')
      ticks.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () =>
      [...dialog.querySelectorAll<HTMLButtonElement>('button')]
        .find((candidate) => candidate.textContent === '完成')!
        .click(),
    )
    expect(changes).not.toHaveBeenCalled()

    row = host.querySelector<HTMLElement>('.cmd-row')!
    await act(async () =>
      row.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })),
    )
    dialog = host.querySelector<HTMLElement>('[role="dialog"]')!
    ticks = dialog.querySelector<HTMLInputElement>('input[type="number"]')!
    await act(async () => {
      valueSetter.call(ticks, '6')
      ticks.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(changes).not.toHaveBeenCalled()
    await act(async () => dialog.querySelector<HTMLButtonElement>('[aria-label="关闭"]')!.click())
    expect(changes).not.toHaveBeenCalled()

    row = host.querySelector<HTMLElement>('.cmd-row')!
    await act(async () =>
      row.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })),
    )
    dialog = host.querySelector<HTMLElement>('[role="dialog"]')!
    ticks = dialog.querySelector<HTMLInputElement>('input[type="number"]')!
    await act(async () => {
      valueSetter.call(ticks, '6')
      ticks.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () =>
      [...dialog.querySelectorAll<HTMLButtonElement>('button')]
        .find((candidate) => candidate.textContent === '完成')!
        .click(),
    )
    expect(changes).toHaveBeenCalledExactlyOnceWith([
      { kind: 'suspendEntity', target: { scene: 's001', entity: 'e1' }, ticks: 6 },
    ])
    row = host.querySelector<HTMLElement>('.cmd-row')!
    expect(row.textContent).toContain('6 tick')
  })

  test('角色当前状态命令可从空脚本插入并复用中文聚合表单', async () => {
    const { host, root } = createScriptEditorHost()
    const changes = vi.fn()
    const scene: SceneDef & AuthorSceneDef = {
      id: 's001',
      mapId: 'map-001',
      entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
      entities: [],
    }
    const context: CanonicalScriptEditorContext = {
      ...inScene(scene),
      locale: { 'name.hero': '主角' },
      actors: { hero },
      references: {
        choices: (kind) =>
          kind === 'actor'
            ? [{ id: 'hero', name: '主角' }]
            : kind === 'poison'
              ? [{ id: '7', name: '赤毒' }]
              : [],
        has: (kind, id) => (kind === 'actor' && id === 'hero') || (kind === 'poison' && id === '7'),
        label: (kind, id) =>
          kind === 'actor' && id === 'hero'
            ? '主角（hero）'
            : kind === 'poison' && id === '7'
              ? '赤毒（7）'
              : id,
      },
    }

    function Harness() {
      const [body, setBody] = useState<AuthorCommand[]>([])
      return (
        <CanonicalScriptBodyEditor
          body={body}
          context={context}
          onChange={(next) => {
            checkAuthorCommands(next, 'entity script')
            changes(next)
            setBody(next)
          }}
        />
      )
    }

    await act(async () => root.render(<Harness />))
    await act(async () =>
      [...host.querySelectorAll<HTMLButtonElement>('button')]
        .find((candidate) => candidate.textContent?.includes('添加指令'))!
        .click(),
    )
    const apply = host.querySelector<HTMLButtonElement>(
      '[data-command-kinds="applyActorCondition"]',
    )!
    const clear = host.querySelector<HTMLButtonElement>(
      '[data-command-kinds="clearActorCondition"]',
    )!
    expect(apply.disabled).toBe(false)
    expect(clear.disabled).toBe(false)
    await act(async () => apply.click())
    expect(changes).toHaveBeenCalledOnce()
    expect(changes).toHaveBeenLastCalledWith([
      {
        kind: 'applyActorCondition',
        actor: 'hero',
        condition: { kind: 'poison', poisonId: 7 },
      },
    ])

    const row = host.querySelector<HTMLElement>('.cmd-row')!
    expect(row.textContent).toContain('主角（hero）')
    expect(row.textContent).toContain('赤毒（7）')
    changes.mockClear()
    await act(async () =>
      row.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })),
    )
    const dialog = host.querySelector<HTMLElement>('[role="dialog"]')!
    expect(dialog.textContent).toContain('目标角色')
    expect(dialog.textContent).toContain('选择“中毒”时保证命中')
    await act(async () => dialog.querySelector<HTMLButtonElement>('[aria-label="关闭"]')!.click())
    expect(changes).not.toHaveBeenCalled()
  })

  test('无可参战角色时禁用状态指令，无毒定义时默认使用护体', async () => {
    const { host, root } = createScriptEditorHost()
    const scene: SceneDef & AuthorSceneDef = {
      id: 's001',
      mapId: 'map-001',
      entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
      entities: [],
    }
    const commonContext = inScene(scene)
    const nonBattlerContext: CanonicalScriptEditorContext = {
      ...commonContext,
      actors: { npc: { id: 'npc', name: 'name.npc', spriteId: 'sprite.npc' } },
      references: {
        choices: (kind) => (kind === 'actor' ? [{ id: 'npc', name: '路人' }] : []),
        has: (kind, id) => kind === 'actor' && id === 'npc',
        label: (_kind, id) => id,
      },
    }

    await act(async () =>
      root.render(
        <CanonicalScriptBodyEditor body={[]} context={nonBattlerContext} onChange={() => {}} />,
      ),
    )
    await act(async () =>
      [...host.querySelectorAll<HTMLButtonElement>('button')]
        .find((candidate) => candidate.textContent?.includes('添加指令'))!
        .click(),
    )
    for (const kind of ['applyActorCondition', 'clearActorCondition']) {
      const choice = host.querySelector<HTMLButtonElement>(`[data-command-kinds="${kind}"]`)!
      expect(choice.disabled).toBe(true)
      expect(choice.textContent).toContain('请先创建可参战角色')
    }
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="关闭"]')!.click())

    const changes = vi.fn()
    const noPoisonContext: CanonicalScriptEditorContext = {
      ...commonContext,
      actors: { hero },
      references: {
        choices: (kind) => (kind === 'actor' ? [{ id: 'hero', name: '主角' }] : []),
        has: (kind, id) => kind === 'actor' && id === 'hero',
        label: (_kind, id) => id,
      },
    }
    await act(async () =>
      root.render(
        <CanonicalScriptBodyEditor
          key="with-battler"
          body={[]}
          context={noPoisonContext}
          onChange={changes}
        />,
      ),
    )
    await act(async () =>
      [...host.querySelectorAll<HTMLButtonElement>('button')]
        .find((candidate) => candidate.textContent?.includes('添加指令'))!
        .click(),
    )
    const apply = host.querySelector<HTMLButtonElement>(
      '[data-command-kinds="applyActorCondition"]',
    )!
    expect(apply.disabled).toBe(false)
    await act(async () => apply.click())
    expect(changes).toHaveBeenCalledWith([
      {
        kind: 'applyActorCondition',
        actor: 'hero',
        condition: { kind: 'status', status: 'protect', turns: 7 },
      },
    ])
  })

  test('edits entity state through Chinese semantic choices without rewriting an existing raw value', async () => {
    const { host, root } = createScriptEditorHost()
    const onChange = vi.fn()
    await act(async () =>
      root.render(
        <CanonicalScriptBodyEditor
          body={[
            {
              kind: 'setEntityState',
              target: { scene: 's001', entity: 'e4' },
              state: 3,
            },
          ]}
          onChange={onChange}
        />,
      ),
    )

    const row = host.querySelector<HTMLElement>('.cmd-row')!
    expect(row.textContent).toContain('e4 → 显示，阻挡通行（原值 3）')
    await act(async () =>
      row.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })),
    )

    expect(onChange).not.toHaveBeenCalled()
    expect(comboboxByAriaLabel(document, '状态').textContent).toContain(
      '当前原值 3（显示，阻挡通行）',
    )
    const listbox = await openCombobox('状态')
    const optionTexts = [...listbox.querySelectorAll<HTMLElement>('[role="option"]')].map(
      (option) => option.textContent ?? '',
    )
    expect(optionTexts).toEqual([
      expect.stringContaining('当前原值 3（显示，阻挡通行）'),
      expect.stringContaining('隐藏'),
      expect.stringContaining('显示，可通行'),
      expect.stringContaining('显示，阻挡通行'),
    ])
    const passable = [...listbox.querySelectorAll<HTMLElement>('[role="option"]')].find((option) =>
      option.textContent?.startsWith('显示，可通行'),
    )!
    await act(async () => passable.click())
    expect(onChange).not.toHaveBeenCalled()
    await act(async () =>
      [...host.querySelectorAll<HTMLButtonElement>('button')]
        .find((candidate) => candidate.textContent === '完成')!
        .click(),
    )
    expect(onChange).toHaveBeenLastCalledWith([
      {
        kind: 'setEntityState',
        target: { scene: 's001', entity: 'e4' },
        state: 1,
      },
    ])
  })

  test('uses the same semantic state selector for batch entity commands', async () => {
    const { host, root } = createScriptEditorHost()
    const onChange = vi.fn()
    await act(async () =>
      root.render(
        <CanonicalScriptBodyEditor
          body={[
            {
              kind: 'setMultiEntityState',
              targets: [
                { scene: 's001', entity: 'e1' },
                { scene: 's001', entity: 'e2' },
              ],
              state: 0,
            },
          ]}
          onChange={onChange}
        />,
      ),
    )

    const row = host.querySelector<HTMLElement>('.cmd-row')!
    expect(row.textContent).toContain('批量设置 2 个实体 → 隐藏')
    await act(async () =>
      row.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })),
    )
    const listbox = await openCombobox('状态')
    const blocking = [...listbox.querySelectorAll<HTMLElement>('[role="option"]')].find((option) =>
      option.textContent?.startsWith('显示，阻挡通行'),
    )!
    await act(async () => blocking.click())
    expect(onChange).not.toHaveBeenCalled()
    await act(async () =>
      [...host.querySelectorAll<HTMLButtonElement>('button')]
        .find((candidate) => candidate.textContent === '完成')!
        .click(),
    )
    expect(onChange).toHaveBeenLastCalledWith([
      {
        kind: 'setMultiEntityState',
        targets: [
          { scene: 's001', entity: 'e1' },
          { scene: 's001', entity: 'e2' },
        ],
        state: 2,
      },
    ])
  })

  test.each([
    'setEntityFacing',
    'faceEntityToParty',
  ] as const)('keeps trigger zones out of $0 insertion and edit targets', async (kind) => {
    const { host, root } = createScriptEditorHost()
    const scene: SceneDef & AuthorSceneDef = {
      id: 's001',
      mapId: 'map-001',
      entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
      entities: [
        { id: 'zone-1', zone: true, pos: { col: 1, row: 2, height: 0 } },
        { id: 'npc-1', sprite: 'npc', pos: { col: 3, row: 4, height: 0 } },
      ],
    }
    const context = inScene(scene, 'zone-1')

    await act(async () =>
      root.render(
        <CanonicalScriptBodyEditor
          body={[
            kind === 'setEntityFacing'
              ? { kind, target: { scene: 's001', entity: 'zone-1' }, facing: 'down' }
              : { kind, target: { scene: 's001', entity: 'zone-1' } },
          ]}
          context={context}
          onChange={() => {}}
        />,
      ),
    )
    await act(async () =>
      [...host.querySelectorAll<HTMLButtonElement>('button')]
        .find((candidate) => candidate.textContent?.includes('添加指令'))!
        .click(),
    )
    const facingChoice = host.querySelector<HTMLButtonElement>(`[data-command-kinds="${kind}"]`)!
    expect(facingChoice.disabled).toBe(true)
    expect(facingChoice.textContent).toContain('触发区没有朝向')
    expect(
      host.querySelector<HTMLButtonElement>('[data-command-kinds="suspendEntity"]')?.disabled,
    ).toBe(false)

    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="关闭"]')!.click())
    const row = host.querySelector<HTMLElement>('.cmd-row')!
    await act(async () =>
      row.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })),
    )
    const entityOptions = await openCombobox('实体')
    const zoneOption = [...entityOptions.querySelectorAll<HTMLElement>('[role="option"]')].find(
      (option) => option.textContent?.includes('zone-1'),
    )!
    expect(zoneOption.getAttribute('aria-disabled')).toBe('true')
    expect(zoneOption.textContent).toContain('不支持朝向')
    expect(entityOptions.textContent).toContain('npc-1')
  })

  test('inserts a dynamic face-party command and edits only its canonical target', async () => {
    const { host, root } = createScriptEditorHost()
    const scene: SceneDef & AuthorSceneDef = {
      id: 'room',
      mapId: 'map',
      entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
      entities: ['aunt', 'guest'].map((id) => ({
        id,
        sprite: 'person',
        pos: { col: 1, row: 2, height: 0 },
      })),
    }
    const context = inScene(scene, 'aunt')
    let saved: AuthorCommand[] = []
    function Harness() {
      const [body, setBody] = useState<AuthorCommand[]>([])
      return (
        <CanonicalScriptBodyEditor
          body={body}
          context={context}
          onChange={(next) => {
            checkAuthorCommands(next, 'entity script')
            saved = next
            setBody(next)
          }}
        />
      )
    }
    await act(async () => root.render(<Harness />))
    await act(async () =>
      [...host.querySelectorAll<HTMLButtonElement>('button')]
        .find((button) => button.textContent?.includes('添加指令'))!
        .click(),
    )
    await act(async () =>
      host.querySelector<HTMLButtonElement>('[data-command-kinds="faceEntityToParty"]')!.click(),
    )
    expect(saved).toEqual([
      { kind: 'faceEntityToParty', target: { scene: 'room', entity: 'aunt' } },
    ])
    await act(async () =>
      host
        .querySelector<HTMLElement>('.cmd-row')!
        .dispatchEvent(new MouseEvent('dblclick', { bubbles: true })),
    )
    expect(host.querySelector('[role="dialog"]')?.textContent).toContain('不接管、不停步、不定帧')
    expect(host.querySelector('[role="combobox"][aria-label="朝向"]')).toBeNull()
    const options = await openCombobox('实体')
    await act(async () =>
      [...options.querySelectorAll<HTMLElement>('[role="option"]')]
        .find((option) => option.textContent?.includes('guest'))!
        .click(),
    )
    await act(async () =>
      [...host.querySelectorAll<HTMLButtonElement>('button')]
        .find((button) => button.textContent === '完成')!
        .click(),
    )
    expect(saved).toEqual([
      { kind: 'faceEntityToParty', target: { scene: 'room', entity: 'guest' } },
    ])
    expect(host.querySelector('.cmd-row')?.textContent).toContain('面向主角')
  })

  test('resolves current actor identity in canonical command summaries', async () => {
    const { host, root } = createScriptEditorHost()
    const context: CanonicalScriptEditorContext = {
      ...summaryContext(),
      locale: { 'name.hero': '李逍遥', 'dialog.hero': '出发吧！' },
      actors: {
        hero: {
          id: 'hero',
          name: 'name.hero',
          spriteId: 'sprite.hero',
          portraits: { default: 'portrait.hero', expressions: {} },
        },
      },
    }
    await act(async () =>
      root.render(
        <CanonicalScriptBodyEditor
          body={[
            {
              kind: 'dialog',
              cue: {
                identity: {
                  kind: 'actor',
                  actor: 'hero',
                  portrait: { kind: 'default', side: 'left' },
                },
                rows: [{ text: 'dialog.hero' }],
              },
            },
          ]}
          context={context}
          onChange={() => {}}
        />,
      ),
    )

    expect(host.textContent).toContain('李逍遥: 出发吧！')
    expect(host.textContent).toContain('底部 · 显示立绘')
    expect(host.textContent).not.toContain('portrait.hero')
  })
})
