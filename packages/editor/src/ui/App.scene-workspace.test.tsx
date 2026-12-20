// @vitest-environment jsdom

import { CONTENT_VERSION, validateAuthorEnemies } from '@type-pal/content'
import { act, type ComponentProps } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import { typeDraft } from '../__tests__/form-gestures.js'
import { waitForReact } from '../__tests__/react-io-wait.js'
import { UpdateSceneCommand } from '../core/commands.js'
import { UpdateEntityBehaviorCommand, UpdateSharedScriptCommand } from '../core/script-editor.js'
import {
  buttonContaining as button,
  mountReferenceProject,
  referenceProject,
} from './__tests__/app-reference-project.js'
import { chooseComboboxOption } from './__tests__/dom-gestures.js'
import type { SceneCanvas } from './SceneCanvas.js'
import type { CanonicalSceneScriptWorkspace } from './SceneScriptWorkspace.js'

const probes = vi.hoisted(() => ({
  sceneWorkspace: vi.fn<(props: ComponentProps<typeof CanonicalSceneScriptWorkspace>) => void>(),
  sceneCanvas: vi.fn<(props: ComponentProps<typeof SceneCanvas>) => void>(),
}))
afterEach(() => {
  probes.sceneCanvas.mockClear()
  probes.sceneWorkspace.mockClear()
})
vi.mock('./SceneScriptWorkspace.js', () => ({
  CanonicalSceneScriptWorkspace: (props: ComponentProps<typeof CanonicalSceneScriptWorkspace>) => {
    probes.sceneWorkspace(props)
    return <div data-testid="scene-script-workspace" />
  },
}))
vi.mock('./SceneCanvas.js', () => ({
  SceneCanvas: (props: ComponentProps<typeof SceneCanvas>) => {
    probes.sceneCanvas(props)
    return <div />
  },
}))
function canvasProps() {
  const call = probes.sceneCanvas.mock.lastCall
  if (!call) throw new Error('场景画布未挂载')
  return call[0]
}

const sceneRoute = '/?module=scene&page=workspace&object=s047'
function renderScene(
  project = referenceProject(),
  prepare?: Parameters<typeof mountReferenceProject>[2],
) {
  return mountReferenceProject(sceneRoute, project, prepare)
}

test('场景地图控件标明缺失引用并可换绑、启用复制与打开新地图', async () => {
  const { host, main: session } = await renderScene()
  await act(async () => session.dispatch(new UpdateSceneCommand('s047', { mapId: 'missing' })))
  const field = host.querySelector<HTMLElement>('[data-property-label="地图"]')!
  const trigger = field.querySelector<HTMLButtonElement>('[role="combobox"]')!
  const openMap = field.querySelector<HTMLButtonElement>('[aria-label="打开地图 missing"]')!
  const copyAndBind = button('复制并绑定', field)

  expect(trigger.classList).toContain('ds-select')
  expect(trigger.getAttribute('aria-invalid')).toBe('true')
  expect(trigger.textContent).toContain('missing (缺失)')
  expect(openMap.classList).toContain('ds-icon-button--secondary')
  expect(copyAndBind.disabled).toBe(true)

  await act(async () => trigger.click())
  const listbox = document.getElementById(trigger.getAttribute('aria-controls')!)!
  const replacement = [...listbox.querySelectorAll<HTMLElement>('[role="option"]')].find((option) =>
    option.textContent?.includes('起始地图'),
  )!
  await act(async () => replacement.click())

  expect(session.getState().scenes[0]?.mapId).toBe('start')
  const reboundTrigger = field.querySelector<HTMLButtonElement>('[role="combobox"]')!
  expect(reboundTrigger.getAttribute('aria-invalid')).toBeNull()
  expect(button('复制并绑定', field).disabled).toBe(false)

  const reboundOpen = field.querySelector<HTMLButtonElement>('[aria-label="打开地图 start"]')!
  await act(async () => reboundOpen.click())
  expect(window.location.search).toContain('module=map')
  expect(window.location.search).toContain('object=start')
})

test('场景目录按落点和实体类型分组，并只从各组标题新增对象', async () => {
  const project = referenceProject()
  project.scenes[0]!.entities.push(
    { id: 'e-actor', actor: 'hero', pos: { col: 2, row: 2, height: 0 }, facing: 'down' },
    { id: 'e-zone', zone: true, pos: { col: 3, row: 3, height: 0 } },
  )
  const { host, main: session } = await renderScene(project)
  const tree = host.querySelector<HTMLElement>('.outliner .tree')!
  expect(tree.querySelector<HTMLElement>(':scope > .ds-catalog-row')?.dataset.leading).toBe('none')
  const headers = [...tree.querySelectorAll<HTMLElement>('.ds-catalog-group-header')]
  const headerByTitle = (title: string) =>
    headers.find(
      (header) => header.querySelector('.ds-catalog-group-header__title')?.textContent === title,
    )!

  expect(headerByTitle('落点').dataset.level).toBe('primary')
  expect(headerByTitle('实体').dataset.level).toBe('primary')
  expect(headerByTitle('实体').querySelector('.ds-catalog-group-header__count')?.textContent).toBe(
    '3',
  )
  for (const title of ['预制人物', '自定义实体', '触发区']) {
    expect(headerByTitle(title).dataset.level).toBe('secondary')
    expect(headerByTitle(title).querySelector('.ds-catalog-group-header__count')?.textContent).toBe(
      '1',
    )
  }

  const addEntry = headerByTitle('落点').querySelector<HTMLButtonElement>(
    '[aria-label="新建命名落点"]',
  )!
  const addEntity =
    headerByTitle('实体').querySelector<HTMLButtonElement>('[aria-label="添加实体"]')!
  expect(addEntry.classList).toContain('ds-icon-button--secondary')
  expect(addEntity.classList).toContain('ds-icon-button--secondary')
  expect(addEntry.className).toBe(addEntity.className)
  expect(addEntry.getAttribute('aria-pressed')).toBeNull()
  expect(addEntity.getAttribute('aria-pressed')).toBeNull()
  expect(host.querySelector('.toolbar [aria-label="添加实体"]')).toBeNull()

  await act(async () => addEntry.click())
  expect(Object.keys(session.getState().scenes[0]?.entries ?? {})).toHaveLength(1)

  await act(async () => addEntity.click())
  expect(addEntity.getAttribute('aria-pressed')).toBeNull()
  expect(host.querySelector('.insp-head .what')?.textContent).toBe('添加实体')
})

test('触发区目录、画布和属性面板共用 current page 的方式与范围', async () => {
  const canonical = referenceProject()
  canonical.scenes[0]!.entities.push({
    id: 'e-zone',
    zone: true,
    pos: { col: 3, row: 3, height: 0 },
    pages: [
      {
        id: 'default',
        label: '默认模式',
        trigger: 'default',
        triggerActivation: { on: 'interact', range: 2 },
      },
      {
        id: 'alternate',
        label: '备用模式',
        trigger: 'alternate',
        triggerActivation: { on: 'touch', range: 3 },
      },
      {
        id: 'inactive',
        label: '未绑定行为',
        triggerActivation: { on: 'touch', range: 5 },
      },
    ],
    initialPage: 'default',
    behaviors: {
      trigger: {
        default: {
          label: '默认触发行为',
          order: 0,
          flow: {
            kind: 'stages',
            initial: 'initial',
            stages: [{ id: 'initial', body: [] }],
          },
        },
        alternate: {
          label: '备用触发行为',
          order: 1,
          flow: {
            kind: 'stages',
            initial: 'initial',
            stages: [{ id: 'initial', body: [] }],
          },
        },
      },
    },
  })
  const { host, script: renderedScriptSession } = await renderScene(canonical)

  const tree = host.querySelector<HTMLElement>('.outliner .tree')!
  const zoneRow = button('e-zone', tree)
  expect(zoneRow.textContent).toContain('交互 · 2 格')
  await act(async () => zoneRow.click())
  const inspector = host.querySelector<HTMLElement>('.inspector')!
  const tablist = inspector.querySelector<HTMLElement>(
    '[role="tablist"][aria-label="实体属性分区"]',
  )!
  expect(
    [...tablist.querySelectorAll('[role="tab"]')].map((tab) => tab.textContent?.trim()),
  ).toEqual(['属性', '行为', '引用 0'])
  expect(inspector.querySelector('[data-property-label="朝向"]')).toBeNull()
  const hiddenCheckbox = [...inspector.querySelectorAll<HTMLLabelElement>('.ds-check-label')].find(
    (label) => label.textContent?.includes('初始隐藏（待剧情出场）'),
  )
  expect(hiddenCheckbox?.closest('[data-property-label="初始显隐"]')).not.toBeNull()
  expect(canvasProps().selectedTriggerActivation).toEqual({ on: 'interact', range: 2 })

  const pageSelect = host.querySelector<HTMLButtonElement>(
    '[data-property-label="实体页"] [role="combobox"]',
  )!
  await act(async () => pageSelect.click())
  const pageListbox = document.getElementById(pageSelect.getAttribute('aria-controls')!)!
  const alternatePage = [...pageListbox.querySelectorAll<HTMLElement>('[role="option"]')].find(
    (option) => option.textContent?.includes('备用模式'),
  )!
  await act(async () => alternatePage.click())
  await act(async () => button('行为', tablist).click())
  expect(button('e-zone', tree).textContent).toContain('触碰 · 3 格')
  expect(canvasProps().selectedTriggerActivation).toEqual({ on: 'touch', range: 3 })

  const range = host.querySelector<HTMLInputElement>('[aria-label="实体页触发范围（格）"]')!
  expect(range.value).toBe('3')
  const triggerGrid = range.closest('.ds-property-grid')
  expect(triggerGrid).not.toBeNull()
  expect(
    host
      .querySelector('[role="combobox"][aria-label="实体页触发方式"]')
      ?.closest('.ds-property-grid'),
  ).toBe(triggerGrid)
  expect(host.querySelector('[data-property-label="预制动作"]')?.closest('.ds-property-grid')).toBe(
    triggerGrid,
  )
  expect(
    [...triggerGrid!.querySelectorAll<HTMLElement>('.ds-property-row')].map(
      (row) => row.dataset.propertyLabel,
    ),
  ).toEqual(['触发方式', '触发半径', '预制动作'])
  const historyBeforeRangeDraft = renderedScriptSession.getHistoryVersion()
  await typeDraft(range, '4')
  expect(renderedScriptSession.getHistoryVersion()).toBe(historyBeforeRangeDraft)
  expect(button('e-zone', tree).textContent).toContain('触碰 · 3 格')
  await act(async () => range.blur())
  expect(renderedScriptSession.getHistoryVersion()).toBe(historyBeforeRangeDraft + 1)
  expect(button('e-zone', tree).textContent).toContain('触碰 · 4 格')
  expect(canvasProps().selectedTriggerActivation).toEqual({ on: 'touch', range: 4 })

  const triggerMode = host.querySelector<HTMLButtonElement>(
    '[role="combobox"][aria-label="实体页触发方式"]',
  )!
  await chooseComboboxOption(triggerMode, '交互（按键）')
  expect(button('e-zone', tree).textContent).toContain('交互 · 4 格')
  expect(canvasProps().selectedTriggerActivation).toEqual({ on: 'interact', range: 4 })

  const currentPageSelect = host.querySelector<HTMLButtonElement>(
    '[data-property-label="实体页"] [role="combobox"]',
  )!
  await act(async () => currentPageSelect.click())
  const currentPageListbox = document.getElementById(
    currentPageSelect.getAttribute('aria-controls')!,
  )!
  const inactivePage = [
    ...currentPageListbox.querySelectorAll<HTMLElement>('[role="option"]'),
  ].find((option) => option.textContent?.includes('未绑定行为'))!
  await act(async () => inactivePage.click())
  expect(button('e-zone', tree).textContent).toContain('未启用')
  expect(canvasProps().selectedTriggerActivation).toBeUndefined()
  expect(
    host.querySelector<HTMLButtonElement>('[role="combobox"][aria-label="实体页触发方式"]')!
      .disabled,
  ).toBe(true)
})

test('新建触发区后重开保留页触发范围，删除、撤销与重做同时更新两份会话', async () => {
  const { host, main: session, script: renderedScriptSession, reopen } = await renderScene()
  const tree = host.querySelector<HTMLElement>('.outliner .tree')!
  await act(async () => tree.querySelector<HTMLButtonElement>('[aria-label="添加实体"]')!.click())
  const inspector = host.querySelector<HTMLElement>('.inspector')!
  await act(async () => button('触发区', inspector).click())
  await act(async () => button('交互', inspector).click())
  await act(async () => canvasProps().onAddAt({ col: 8, row: 9 }))

  const shellEntity = session
    .getState()
    .scenes[0]!.entities.find((entity) => entity.id === 'entity-1')!
  const canonicalEntity = renderedScriptSession
    .getState()
    .scenes[0]!.entities.find((entity) => entity.id === 'entity-1')!
  expect(shellEntity).toMatchObject({ zone: true, pos: { col: 8, row: 9, height: 0 } })
  expect(canonicalEntity).toMatchObject({
    zone: true,
    initialPage: 'default',
    pages: [
      {
        id: 'default',
        trigger: 'default',
        triggerActivation: { on: 'interact', range: 1 },
      },
    ],
  })
  const saved = (await reopen()).scenes[0]!.entities.find((entity) => entity.id === 'entity-1')
  expect(saved?.pages?.[0]?.triggerActivation).toEqual({ on: 'interact', range: 1 })
  expect(button('entity-1', tree).textContent).toContain('交互 · 1 格')

  await act(async () =>
    host.querySelector<HTMLButtonElement>('[aria-label="删除实体 entity-1"]')!.click(),
  )
  expect(session.getState().scenes[0]!.entities.some((entity) => entity.id === 'entity-1')).toBe(
    false,
  )
  expect(
    renderedScriptSession.getState().scenes[0]!.entities.some((entity) => entity.id === 'entity-1'),
  ).toBe(false)

  await act(async () => host.querySelector<HTMLButtonElement>('[aria-label^="撤销："]')!.click())
  expect(session.getState().scenes[0]!.entities.some((entity) => entity.id === 'entity-1')).toBe(
    true,
  )
  expect(
    renderedScriptSession.getState().scenes[0]!.entities.some((entity) => entity.id === 'entity-1'),
  ).toBe(true)
  await act(async () => host.querySelector<HTMLButtonElement>('[aria-label^="重做："]')!.click())
  expect(session.getState().scenes[0]!.entities.some((entity) => entity.id === 'entity-1')).toBe(
    false,
  )
  expect(
    renderedScriptSession.getState().scenes[0]!.entities.some((entity) => entity.id === 'entity-1'),
  ).toBe(false)

  await act(async () => tree.querySelector<HTMLButtonElement>('[aria-label="添加实体"]')!.click())
  await act(async () => button('触发区', host.querySelector('.inspector')!).click())
  await act(async () => button('交互', host.querySelector('.inspector')!).click())
  await act(async () => canvasProps().onAddAt({ col: 10, row: 11 }))
  expect(session.getState().scenes[0]!.entities.at(-1)?.id).toBe('entity-1')
  expect(renderedScriptSession.getState().scenes[0]!.entities.at(-1)?.id).toBe('entity-1')
})

test('实体引用页与行尾删除使用同一阻断集合', async () => {
  const canonical = referenceProject()
  canonical.sharedScripts['shared/user/hide-e760'] = {
    name: '隐藏测试实体',
    self: 'none',
    body: [
      {
        kind: 'hideEntity',
        target: { scene: 's047', entity: 'e760' },
        ticks: 1,
      },
    ],
  }
  canonical.sharedScripts['shared/user/pause-e760'] = {
    name: '暂停测试实体',
    self: 'none',
    body: [{ kind: 'suspendEntity', target: { scene: 's047', entity: 'e760' }, ticks: 2 }],
  }
  const { host, main: session, script: renderedScriptSession } = await renderScene(canonical)

  const tree = host.querySelector<HTMLElement>('.outliner .tree')!
  await act(async () => button('e760', tree).click())
  const deleteButton = host.querySelector<HTMLButtonElement>('[aria-label="删除实体 e760"]')!
  expect(deleteButton.disabled).toBe(true)
  await waitForReact(() =>
    expect(host.querySelector<HTMLButtonElement>('[aria-label="删除实体 e760"]')?.title).toContain(
      '2 处引用',
    ),
  )
  await act(async () =>
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true }),
    ),
  )
  expect(session.getState().scenes[0]!.entities).toHaveLength(1)
  expect(renderedScriptSession.getState().scenes[0]!.entities).toHaveLength(1)
  expect(host.querySelector('.insp-head .what')?.textContent).toContain('选中实体')

  const tablist = host.querySelector<HTMLElement>('[role="tablist"][aria-label="实体属性分区"]')!
  const referenceTab = button('引用 2', tablist)
  await act(async () => referenceTab.click())
  const panel = host.querySelector<HTMLElement>('.entity-reference-section')!
  expect(panel.textContent).toContain('2 处引用会阻断删除')
  expect(panel.textContent).toContain('共享脚本 shared/user/hide-e760')
  expect(panel.textContent).toContain('共享脚本 shared/user/pause-e760')
  const row = [...panel.querySelectorAll<HTMLElement>('.ds-reference-row')].find((row) =>
    row.textContent?.includes('shared/user/hide-e760'),
  )!
  await act(async () => row.click())
  const location = new URL(window.location.href)
  expect(location.searchParams.get('module')).toBe('story')
  expect(location.searchParams.get('page')).toBe('scripts')
  expect(location.searchParams.get('object')).toBe('shared/user/hide-e760')
})

test('普通场景实体可用中文方向选择器修改朝向并查看等距方向图', async () => {
  const { host, main: session } = await renderScene()
  const tree = host.querySelector<HTMLElement>('.outliner .tree')!
  await act(async () => button('e760', tree).click())

  const facingSelect = host.querySelector<HTMLButtonElement>(
    '[data-property-label="朝向"] [role="combobox"]',
  )!
  expect(facingSelect.textContent).toContain('下')
  expect(facingSelect.textContent).toContain('屏幕左下')

  const help = host.querySelector<HTMLButtonElement>('[aria-label="场景实体朝向说明"]')!
  await act(async () => help.focus())
  const visualHelp = document.querySelector<HTMLElement>(
    '.ds-help-tooltip.is-open .entity-facing-help',
  )!
  const directionDiagram = visualHelp.querySelector<SVGElement>('svg[role="img"]')!
  expect(directionDiagram.getAttribute('aria-label')).toBe(
    '等距地图方向：左在左上，上在右上，下在左下，右在右下',
  )
  expect([...directionDiagram.querySelectorAll('text')].map((node) => node.textContent)).toEqual([
    '左',
    '上',
    '下',
    '右',
  ])
  expect(directionDiagram.querySelectorAll('path')).toHaveLength(1)
  expect(directionDiagram.querySelector('line, circle, ellipse')).toBeNull()

  await act(async () => facingSelect.click())
  const listbox = document.getElementById(facingSelect.getAttribute('aria-controls')!)!
  const left = [...listbox.querySelectorAll<HTMLElement>('[role="option"]')].find(
    (option) => option.textContent?.includes('左') && option.textContent.includes('屏幕左上'),
  )!
  await act(async () => left.click())

  expect(session.getState().scenes[0]?.entities[0]?.facing).toBe('left')
  const updatedSelect = host.querySelector<HTMLButtonElement>(
    '[data-property-label="朝向"] [role="combobox"]',
  )!
  expect(updatedSelect.textContent).toContain('左')
  expect(updatedSelect.textContent).toContain('屏幕左上')
})

test('脚本会话清理最后引用后，删除守卫使用同一份合并快照', async () => {
  const target = { scene: 's047', entity: 'e760' }
  const canonical = referenceProject()
  canonical.sharedScripts['shared/user/hide-e760'] = {
    name: '隐藏测试实体',
    self: 'none',
    body: [{ kind: 'hideEntity', target, ticks: 1 }],
  }
  const { host, main: session, script: renderedScriptSession } = await renderScene(canonical)
  const tree = host.querySelector<HTMLElement>('.outliner .tree')!

  await act(async () => button('e760', tree).click())
  expect(host.querySelector<HTMLButtonElement>('[aria-label="删除实体 e760"]')?.disabled).toBe(true)

  await act(async () =>
    renderedScriptSession.dispatch(
      new UpdateSharedScriptCommand('shared/user/hide-e760', { body: [] }),
    ),
  )
  const deleteButton = host.querySelector<HTMLButtonElement>('[aria-label="删除实体 e760"]')!
  expect(deleteButton.disabled).toBe(false)
  await act(async () => deleteButton.click())

  expect(session.getState().scenes[0]!.entities).toHaveLength(0)
  expect(renderedScriptSession.getState().scenes[0]!.entities).toHaveLength(0)
  await waitForReact(() =>
    expect(document.activeElement).toBe(tree.querySelector('.ds-catalog-row')),
  )
})

test('实体引用可跳转到物品来源', async () => {
  const target = { scene: 's047', entity: 'e760' }
  const project = referenceProject()
  project.items[0]!.use!.effects = [{ kind: 'placeEntityInFront', target, state: 1 }]
  const { host } = await renderScene(project)
  const tree = host.querySelector<HTMLElement>('.outliner .tree')!

  await act(async () => button('e760', tree).click())
  await act(async () =>
    button(
      '引用 1',
      host.querySelector<HTMLElement>('[role="tablist"][aria-label="实体属性分区"]')!,
    ).click(),
  )
  const panel = host.querySelector<HTMLElement>('.entity-reference-section')!
  expect(panel.textContent).toContain('物品 289')
  await act(async () => button('打开', panel).click())

  const location = new URL(window.location.href)
  expect(location.searchParams.get('module')).toBe('item')
  expect(location.searchParams.get('page')).toBe('item')
  expect(location.searchParams.get('object')).toBe('289')
})

test('实体引用可跳转到敌人来源', async () => {
  const target = { scene: 's047', entity: 'e760' }
  const { host } = await renderScene(referenceProject(), (files) => {
    const enemies = validateAuthorEnemies(files['content/enemies.json'])
    enemies[0]!.onDefeated = [{ kind: 'branch', cond: { kind: 'entityInScene', target }, then: [] }]
    files['content/enemies.json'] = enemies
  })
  const tree = host.querySelector<HTMLElement>('.outliner .tree')!

  await act(async () => button('e760', tree).click())
  await act(async () =>
    button(
      '引用 1',
      host.querySelector<HTMLElement>('[role="tablist"][aria-label="实体属性分区"]')!,
    ).click(),
  )
  const panel = host.querySelector<HTMLElement>('.entity-reference-section')!
  expect(panel.textContent).toContain('敌人 dummy')
  await act(async () => button('打开', panel).click())

  const location = new URL(window.location.href)
  expect(location.searchParams.get('module')).toBe('battle')
  expect(location.searchParams.get('page')).toBe('enemy')
  expect(location.searchParams.get('object')).toBe('dummy')
})

test('实体与命名落点的行尾按钮和 Delete 键共享可撤销删除路径', async () => {
  const project = referenceProject()
  project.scenes[0]!.entries = {
    camp: {
      label: '营地',
      pos: { col: 4, row: 5, height: 0 },
      facing: 'left',
    },
  }
  const { host, main: session, script: renderedScriptSession } = await renderScene(project)
  const tree = host.querySelector<HTMLElement>('.outliner .tree')!

  await act(async () => button('e760', tree).click())
  await act(async () =>
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true }),
    ),
  )
  expect(session.getState().scenes[0]!.entities).toHaveLength(0)
  expect(renderedScriptSession.getState().scenes[0]!.entities).toHaveLength(0)
  expect(host.querySelector('.valbar-status')?.textContent).toContain('已删除实体 e760；可撤销')
  expect(canvasProps().selectedEntityId).toBeNull()
  await waitForReact(() =>
    expect(document.activeElement).toBe(tree.querySelector('.ds-catalog-row')),
  )

  await act(async () => host.querySelector<HTMLButtonElement>('[aria-label^="撤销："]')!.click())
  expect(session.getState().scenes[0]!.entities).toHaveLength(1)
  expect(renderedScriptSession.getState().scenes[0]!.entities).toHaveLength(1)

  await act(async () => button('营地', tree).click())
  const namedEntryDelete = host.querySelector<HTMLButtonElement>(
    '[aria-label="删除命名落点 营地"]',
  )!
  expect(namedEntryDelete.parentElement?.closest('button')).toBeNull()
  await act(async () => namedEntryDelete.focus())
  expect(document.activeElement).toBe(namedEntryDelete)
  await act(async () => namedEntryDelete.click())
  expect(Object.keys(session.getState().scenes[0]!.entries ?? {})).toHaveLength(0)
  expect(host.querySelector('.valbar-status')?.textContent).toContain('已删除命名落点 camp；可撤销')
  await waitForReact(() =>
    expect(document.activeElement).toBe(tree.querySelector('.ds-catalog-row')),
  )
  await act(async () => host.querySelector<HTMLButtonElement>('[aria-label^="撤销："]')!.click())
  expect(session.getState().scenes[0]!.entries?.camp?.label).toBe('营地')

  await act(async () => button('营地', tree).click())
  await act(async () =>
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true }),
    ),
  )
  expect(session.getState().scenes[0]!.entries?.camp).toBeUndefined()
  expect(host.querySelector('.insp-head .what')?.textContent).toContain('选中场景')
  await act(async () => host.querySelector<HTMLButtonElement>('[aria-label^="撤销："]')!.click())
  expect(session.getState().scenes[0]!.entries?.camp?.label).toBe('营地')
  await act(async () => host.querySelector<HTMLButtonElement>('[aria-label^="重做："]')!.click())
  expect(session.getState().scenes[0]!.entries?.camp).toBeUndefined()
})

test('场景直接操作移除伪工具，并统一放置、清选择、Esc 与脚本面板优先级', async () => {
  const project = referenceProject()
  project.scenes.push({ ...project.scenes[0]!, id: 's048', entities: [] })
  const { host, main: session } = await renderScene(project)
  const tree = host.querySelector<HTMLElement>('.outliner .tree')!
  const toolbar = host.querySelector<HTMLElement>('.toolbar')!
  const entity = button('e760', tree)
  const addEntity = tree.querySelector<HTMLButtonElement>('[aria-label="添加实体"]')!

  expect(toolbar.textContent).not.toContain('选择/移动')
  expect(toolbar.textContent).not.toContain('正在放置实体')
  expect(toolbar.querySelector('[title="删除选中对象（Del）"]')).toBeNull()
  expect(canvasProps().placingEntity).toBe(false)

  await act(async () => entity.click())
  expect(canvasProps().selectedEntityId).toBe('e760')

  await act(async () => addEntity.click())
  expect(canvasProps().placingEntity).toBe(true)
  expect(toolbar.querySelector('[role="status"]')?.textContent).toContain('正在放置实体')
  expect(button('取消放置', toolbar)).toBeDefined()
  expect(host.querySelector<HTMLButtonElement>('[aria-label="删除实体 e760"]')?.disabled).toBe(true)
  await act(async () =>
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true }),
    ),
  )
  expect(session.getState().scenes[0]?.entities).toHaveLength(1)

  await act(async () => button('取消放置', toolbar).click())
  expect(canvasProps().placingEntity).toBe(false)
  expect(canvasProps().selectedEntityId).toBe('e760')

  await act(async () => addEntity.click())
  await act(async () => button('触发区', host.querySelector('.inspector')!).click())
  await act(async () => canvasProps().onAddAt({ col: 4, row: 5 }))
  expect(canvasProps().placingEntity).toBe(false)
  expect(session.getState().scenes[0]?.entities).toHaveLength(2)
  expect(canvasProps().selectedEntityId).toBe('entity-1')

  await act(async () => addEntity.click())
  await act(async () =>
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    ),
  )
  expect(canvasProps().placingEntity).toBe(false)
  expect(canvasProps().selectedEntityId).toBe('entity-1')

  await act(async () =>
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    ),
  )
  expect(canvasProps().selectedEntityId).toBeNull()

  await act(async () => entity.click())
  await act(async () => canvasProps().onClearSelection())
  expect(canvasProps().selectedEntityId).toBeNull()

  await act(async () => entity.click())
  const sceneMenuTrigger = [...host.querySelectorAll<HTMLButtonElement>('.ds-menu-trigger')].find(
    (trigger) => trigger.textContent === '场景',
  )!
  await act(async () => sceneMenuTrigger.click())
  const sceneMenuItem = document.querySelector<HTMLElement>('.ds-menu-popover [role="menuitem"]')!
  sceneMenuItem.focus()
  await act(async () =>
    sceneMenuItem.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    ),
  )
  expect(document.querySelector('.ds-menu-popover')).toBeNull()
  expect(canvasProps().selectedEntityId).toBe('e760')

  const consumedEscape = new KeyboardEvent('keydown', {
    key: 'Escape',
    bubbles: true,
    cancelable: true,
  })
  consumedEscape.preventDefault()
  await act(async () => window.dispatchEvent(consumedEscape))
  expect(canvasProps().selectedEntityId).toBe('e760')

  const input = document.createElement('input')
  host.append(input)
  await act(async () =>
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    ),
  )
  expect(canvasProps().selectedEntityId).toBe('e760')
  input.remove()

  await act(async () => addEntity.click())
  expect(canvasProps().placingEntity).toBe(true)
  await act(async () => button('脚本', toolbar).click())
  expect(host.querySelector('[data-testid="scene-script-workspace"]')).not.toBeNull()
  expect(toolbar.textContent).not.toContain('正在放置实体')
  await act(async () => button('脚本', toolbar).click())
  expect(canvasProps().placingEntity).toBe(false)

  await act(async () => addEntity.click())
  const sceneTrigger = host.querySelector<HTMLButtonElement>('[aria-label="切换编辑场景"]')!
  await act(async () => sceneTrigger.click())
  const sceneListbox = document.getElementById(sceneTrigger.getAttribute('aria-controls')!)!
  const sceneOption = [...sceneListbox.querySelectorAll<HTMLButtonElement>('[role="option"]')].find(
    (option) => option.textContent?.includes('s048'),
  )!
  await act(async () => sceneOption.click())
  expect(canvasProps().placingEntity).toBe(false)
  expect(canvasProps().selectedEntityId).toBeNull()
})

test('新建和复制场景后删除副本，双会话回到原名并按默认落点生成试玩地址', async () => {
  const open = vi.spyOn(window, 'open').mockImplementation(() => null)
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  const { host, main: session, script: renderedScriptSession, workspace } = await renderScene()

  expect(host.textContent).toContain('测试场景')
  await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="新建场景"]')!.click())
  expect(document.querySelector('dialog[aria-label="新建场景"]')).not.toBeNull()
  await act(async () => button('创建场景', document).click())
  expect(session.getState().sceneIndex.scenes.at(-1)).toMatchObject({
    id: 'scene',
    name: '新场景',
    path: 'content/scenes/scene.json',
  })
  expect(renderedScriptSession.getState().scenes.some((scene) => scene.id === 'scene')).toBe(true)

  await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="更多操作"]')!.click())
  await act(async () => button('复制当前场景', document).click())
  expect(document.querySelector('dialog[aria-label="复制场景"]')).not.toBeNull()
  await act(async () => button('复制场景', document).click())
  expect(session.getState().sceneIndex.scenes.at(-1)).toMatchObject({
    id: 'scene-copy',
    name: '新场景 副本',
  })
  expect(renderedScriptSession.getState().scenes.some((scene) => scene.id === 'scene-copy')).toBe(
    true,
  )

  await waitForReact(() => {
    expect(host.querySelector<HTMLButtonElement>('[aria-label="更多操作"]')?.disabled).toBe(false)
  })
  await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="更多操作"]')!.click())
  const deleteMenuItem = [
    ...document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'),
  ].find((candidate) => candidate.textContent?.includes('删除当前场景'))!
  expect(deleteMenuItem.disabled).toBe(false)
  await act(async () => deleteMenuItem.click())
  expect(document.querySelector('dialog[aria-label="删除场景"]')).not.toBeNull()
  await act(async () => button('删除场景', document).click())
  expect(session.getState().sceneIndex.scenes.some((scene) => scene.id === 'scene-copy')).toBe(
    false,
  )
  expect(renderedScriptSession.getState().scenes.some((scene) => scene.id === 'scene-copy')).toBe(
    false,
  )

  await act(async () => button('从默认落点引擎试玩', host).click())
  expect(open).toHaveBeenCalledWith(
    `play.html?project=test&save-workspace=${workspace.workspaceId}&scene=scene&pos=12,0&facing=down`,
    '_blank',
  )
})

test('命名落点引用使用 canonical 面板与真实按钮语义', async () => {
  const canonical = referenceProject()
  const scene = canonical.scenes[0]!
  scene.entries = {
    'door-west': {
      label: '西门',
      pos: { col: 4, row: 5, height: 0 },
      facing: 'left',
    },
  }
  canonical.scenes[0]!.hooks = {
    onEnter: {
      initial: 'entry-reference',
      variants: {
        'entry-reference': {
          label: '进场落点引用',
          order: 0,
          flow: {
            kind: 'stages',
            initial: 'start',
            stages: [
              {
                id: 'start',
                body: [{ kind: 'loadScene', scene: 's047', entryId: 'door-west' }],
              },
            ],
          },
        },
      },
    },
  }

  const { host, main: session } = await renderScene(canonical)
  await act(async () => button('西门', host.querySelector('.outliner')!).click())

  const deleteButton = host.querySelector<HTMLButtonElement>('[aria-label="删除命名落点 西门"]')!
  expect(deleteButton.disabled).toBe(true)
  expect(deleteButton.title).toContain('1 处脚本引用')
  const panel = host.querySelector<HTMLElement>('.ds-reference-panel')!
  const row = panel.querySelector<HTMLElement>('.ds-reference-row')!
  expect(panel.textContent).toContain('1 处引用')
  expect(row.tagName).toBe('BUTTON')
  expect(row.getAttribute('aria-disabled')).toBeNull()
  expect(row.textContent).toContain('进场脚本 entry-reference')

  await act(async () => deleteButton.click())
  await act(async () =>
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true }),
    ),
  )
  expect(session.getState().scenes[0]!.entries?.['door-west']).toBeDefined()
  expect(host.querySelector('.insp-head .what')?.textContent).toContain('选中命名落点')
  expect(host.querySelector('[role="status"]')?.textContent).not.toContain('已删除')
})

test('场景脚本面板接收作者的旁白身份，关闭后回到同一场景的画布', async () => {
  const project = referenceProject()
  project.scenes[0]!.entities[0]!.behaviors!.trigger!.default!.flow = {
    kind: 'stages',
    initial: 'initial',
    stages: [
      {
        id: 'initial',
        body: [
          { kind: 'dialog', cue: { identity: { kind: 'narration' }, rows: [{ text: '客栈' }] } },
        ],
      },
    ],
  }
  const { host } = await renderScene(project)
  const panel = button('脚本', host.querySelector('.toolbar')!)
  await act(async () => panel.click())
  expect(
    probes.sceneWorkspace.mock.lastCall![0].state.scenes[0]!.entities[0]!.behaviors!.trigger!
      .default!.flow,
  ).toMatchObject({
    stages: [
      {
        body: [
          { kind: 'dialog', cue: { identity: { kind: 'narration' }, rows: [{ text: '客栈' }] } },
        ],
      },
    ],
  })
  await act(async () => panel.click())
  expect(host.querySelector('[data-testid="scene-script-workspace"]')).toBeNull()
  expect(canvasProps().scene.id).toBe('s047')
})

test('主会话改坐标、脚本会话改说话人，保存重开同时保留两份改动和工程版本', async () => {
  const { main, script, reopen } = await renderScene()
  await act(async () => {
    main.dispatch(
      new UpdateSceneCommand('s047', {
        entry: { pos: { col: 9, row: 8, height: 0 }, facing: 'down' },
      }),
    )
    script.dispatch(
      new UpdateEntityBehaviorCommand({ scene: 's047', entity: 'e760' }, 'trigger', 'default', {
        flow: {
          kind: 'stages',
          initial: 'initial',
          stages: [
            {
              id: 'initial',
              body: [
                {
                  kind: 'dialog',
                  cue: {
                    identity: { kind: 'unbound', speaker: '掌柜' },
                    rows: [{ text: '客官请进' }],
                  },
                },
              ],
            },
          ],
        },
      }),
    )
  })
  const opened = await reopen()
  expect(opened.project.manifest.contentVersion).toBe(CONTENT_VERSION)
  expect(opened.scenes[0]!.entry.pos).toEqual({ col: 9, row: 8, height: 0 })
  expect(opened.scenes[0]!.entities[0]!.behaviors!.trigger!.default!.flow).toMatchObject({
    stages: [
      {
        body: [
          {
            kind: 'dialog',
            cue: { identity: { kind: 'unbound', speaker: '掌柜' }, rows: [{ text: '客官请进' }] },
          },
        ],
      },
    ],
  })
})

test('快捷键打开场景脚本面板，视图菜单重置后回到同一画布且不写历史', async () => {
  const { host, main, script } = await renderScene()
  const event = new KeyboardEvent('keydown', {
    key: 'b',
    ctrlKey: true,
    altKey: true,
    cancelable: true,
  })
  await act(async () => {
    window.dispatchEvent(event)
  })
  expect(event.defaultPrevented).toBe(true)
  expect(host.querySelector('[data-testid="scene-script-workspace"]')).not.toBeNull()
  await act(async () => button('视图', host.querySelector('[role="menubar"]')!).click())
  const menu = document.querySelector<HTMLElement>('[role="menu"][aria-label="视图"]')!
  await act(async () => button('重置布局', menu).click())
  expect(host.querySelector('[data-testid="scene-script-workspace"]')).toBeNull()
  expect(canvasProps().scene.id).toBe('s047')
  expect(main.getHistoryVersion()).toBe(0)
  expect(script.getHistoryVersion()).toBe(0)
})
