// @vitest-environment jsdom
import type { AuthorSceneHooks } from '@type-pal/content'
import { fsaSource, loadAllAuthorScenes, loadCurrentProjectFrom } from '@type-pal/reforge'
import { act, useState, useSyncExternalStore } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from 'vitest'
import { typeDraft } from '../__tests__/form-gestures.js'
import { memoryAuthorDirectory } from '../core/__tests__/author-save-fixture.js'
import { previewAuthorScene, previewLibrary } from '../core/__tests__/script-preview-fixture.js'
import { EditSession } from '../core/edit-session.js'
import { createEditorAssetReader } from '../core/editor-asset-reader.js'
import { EditorHistoryCoordinator } from '../core/editor-history-coordinator.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import { serializeProjectWithMapCopies, toEditorState } from '../core/project-io.js'
import { ScriptEditSession } from '../core/script-editor.js'
import {
  loadScriptPreviewLibrary,
  parseScriptPreviewLibrary,
  SCRIPT_PREVIEW_PATH,
  type ScriptPreviewUsage,
} from '../core/script-preview-library.js'
import { buildBlankProject } from '../core/seed.js'
import {
  buttonByLabel,
  chooseComboboxOption,
  clickCheckboxByLabel,
  comboboxByAriaLabel,
  setInputValue,
} from './__tests__/dom-gestures.js'
import { installWorkspacePorts } from './__tests__/script-workspace-host.js'
import { InitialStateWorkspace } from './InitialStateWorkspace.js'
import type { SceneCanvas } from './SceneCanvas.js'

type CanvasProps = Parameters<typeof SceneCanvas>[0]
const probes = vi.hoisted(() => ({ canvas: vi.fn<(props: CanvasProps) => void>() }))
// Replace asset rendering only; the actual selector, state list and Inspector remain mounted.
vi.mock('./SceneCanvas.js', () => ({
  SceneCanvas: (props: CanvasProps) => {
    probes.canvas(props)
    return <div />
  },
}))

let root: Root
let host: HTMLDivElement
let inspector: HTMLDivElement
let history: EditorHistoryCoordinator
beforeEach(() => {
  installWorkspacePorts()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(async () => {
  try {
    await act(async () => root.unmount())
  } finally {
    host.remove()
    probes.canvas.mockClear()
  }
})

async function workspace(
  library = previewLibrary(),
  startScene = previewAuthorScene(),
  onOpenUsage: (usage: ScriptPreviewUsage) => void = () => {},
) {
  const files = await buildBlankProject('preview-ui')
  files['content/scenes/index.json'] = {
    version: 1,
    scenes: [
      { id: 'start', name: '客栈', path: 'content/scenes/start.json' },
      { id: 'outside', name: '院外', path: 'content/scenes/outside.json' },
    ],
  }
  files['content/scenes/start.json'] = startScene
  files['content/scenes/outside.json'] = { ...previewAuthorScene(), id: 'outside' }
  const project = await loadCurrentProjectFrom(fsaSource(memoryAuthorDirectory(files).dir))
  onTestFinished(() => project.source.dispose?.())
  const scenes = await loadAllAuthorScenes(project)
  const main = new EditSession(toEditorState(project, scenes, {}, {}, [], undefined, library))
  const script = new ScriptEditSession({ scenes, items: [], sharedScripts: {} })
  assertProjectSaveValid(main.getState())
  history = new EditorHistoryCoordinator(main, script)
  onTestFinished(() => history.dispose())
  const before = structuredClone(main.getState().scenes)
  const reader = createEditorAssetReader(project.source, () => main.getState())
  function Harness() {
    useSyncExternalStore(history.subscribe, history.getVersion)
    const [stateId, setStateId] = useState<string | undefined>('door')
    return (
      <InitialStateWorkspace
        state={main.getState()}
        session={main}
        authorScenes={script.getState().scenes}
        actorsById={project.actorsById}
        assetBase={project.assetBase}
        assetReader={reader}
        stateId={stateId}
        onSelectState={setStateId}
        onOpenUsage={onOpenUsage}
      />
    )
  }
  await act(async () => root.render(<Harness />))
  inspector = host.querySelector<HTMLDivElement>('[data-ds-inspector-host]')!
  return { main, script, before, source: project.source }
}
async function click(label: string, scope: ParentNode = document.body) {
  await act(async () => buttonByLabel(scope, label).click())
}
async function selectAddScene(query = 'outside') {
  await click('添加场景')
  const dialog = host.querySelector<HTMLDialogElement>('dialog[open]')!
  await setInputValue(dialog.querySelector<HTMLInputElement>('input[type="search"]')!, query)
  await act(async () => dialog.querySelector<HTMLElement>('[role="option"]')!.click())
  return dialog
}
async function addScene() {
  const dialog = await selectAddScene()
  await click('添加所选场景', dialog)
}
const canvas = () => probes.canvas.mock.lastCall![0]

test('the preview projects the actor frame and script state and restores the manual gates on clear', async () => {
  const rig = await workspace()
  const field = (label: string) =>
    inspector.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!
  const entry = () => rig.main.getState().scriptPreview!.states[0]!.scenes[0]!.entities[0]!
  const initial = structuredClone(entry())
  const actor = () => canvas().scene.entities[0]!
  const before = structuredClone(actor())
  await setInputValue(field('初始定帧偏移'), '2')
  expect(canvas().entityPreviewFrames?.get('host')).toBe(2)
  await setInputValue(field('初始脚本状态值'), '0')
  expect(entry()).toMatchObject({ frame: 2, entityState: 0 })
  expect(actor()).toMatchObject({ hidden: true, collide: false })
  await setInputValue(field('初始脚本状态值'), '2')
  expect(actor()).toMatchObject({ hidden: false, collide: true })
  await setInputValue(field('初始脚本状态值'), '')
  await setInputValue(field('初始定帧偏移'), '')
  expect(entry()).toEqual(initial)
  expect(canvas().entityPreviewFrames?.has('host')).toBe(false)
  expect(actor()).toEqual(before)
})

test('Inspector commits sparse false/zero values, restores inherited defaults, and undo preserves the author scene', async () => {
  const rig = await workspace()
  const field = (label: string) =>
    inspector.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!
  const chosen = () => rig.main.getState().scriptPreview!.states[0]!.scenes[0]!
  await setInputValue(field('初始列坐标'), '9.5')
  expect(chosen().entities[0]!.pos).toEqual({ col: 9.5, row: 7, height: 1 })
  await act(async () => {
    history.undo()
  })
  expect(field('初始列坐标').value).toBe('6')
  await chooseComboboxOption(comboboxByAriaLabel(inspector, '初始朝向'), '场景默认')
  await chooseComboboxOption(comboboxByAriaLabel(inspector, '初始显隐'), '隐藏')
  expect(chosen().entities[0]!.hidden).toBe(true)
  await chooseComboboxOption(comboboxByAriaLabel(inspector, '初始显隐'), '显示')
  await chooseComboboxOption(comboboxByAriaLabel(inspector, '初始碰撞'), '挡路')
  expect(chosen().entities[0]!.collide).toBe(true)
  await chooseComboboxOption(comboboxByAriaLabel(inspector, '初始碰撞'), '不挡路')
  await setInputValue(field('初始画序偏置'), '2')
  expect(chosen().entities[0]!.zBias).toBe(2)
  await setInputValue(field('初始画序偏置'), '0')
  expect(chosen().entities[0]).toEqual({
    entityId: 'host',
    pos: { col: 6, row: 7, height: 1 },
    hidden: false,
    collide: false,
    zBias: 0,
  })
  expect(canvas().scene.entities[0]).toMatchObject({
    facing: 'left',
    hidden: false,
    collide: false,
    zBias: 0,
  })
  await setInputValue(field('初始画序偏置'), '')
  expect(chosen().entities[0]).not.toHaveProperty('zBias')
  expect(canvas().scene.entities[0]!.zBias).toBe(4)
  await click('恢复场景默认', inspector)
  expect(chosen().entities[0]).toEqual({ entityId: 'host' })
  expect(canvas().scene.entities[0]).toEqual(rig.before[0]!.entities[0])
  await click('移出状态', inspector)
  expect(chosen().entities.map((entry) => entry.entityId)).toEqual(['guest'])
  await act(async () => canvas().onSelectEntity('host'))
  await click('加入此初始状态', inspector)
  expect(chosen().entities.at(-1)).toEqual({ entityId: 'host' })
  expect(rig.main.getState().scenes).toEqual(rig.before)
})

test('the preview player start is an undoable scene-slice setting', async () => {
  const rig = await workspace()
  const select = (label: string) =>
    chooseComboboxOption(comboboxByAriaLabel(inspector, '预览玩家落点来源'), label)
  const current = () => rig.main.getState().scriptPreview!
  expect(current().states[0]!.scenes[0]!.player).toBeUndefined()
  await select('指定落点')
  await setInputValue(
    inspector.querySelector<HTMLInputElement>('input[aria-label="预览玩家行坐标"]')!,
    '-16',
  )
  await chooseComboboxOption(comboboxByAriaLabel(inspector, '预览玩家朝向'), '右')
  const chooseSprite = (label: string) =>
    chooseComboboxOption(comboboxByAriaLabel(inspector, '预览玩家造型'), label)
  const pose = { pos: { ...rig.before[0]!.entry.pos, row: -16 }, facing: 'right' }
  // Deliver the selector's pending frame only after editing the next field.
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] })
  onTestFinished(() => {
    vi.useRealTimers()
  })
  await chooseSprite('占位主角（hero）')
  const frameInput = () =>
    inspector.querySelector<HTMLInputElement>('input[aria-label="预览玩家定帧偏移"]')!
  expect(frameInput()?.value).toBe('')
  await setInputValue(frameInput(), '7')
  const player = { ...pose, spriteId: 'hero', frame: 7 }
  const selectedPlayer = () => current().states[0]!.scenes[0]!.player
  expect(selectedPlayer()).toEqual(player)
  const beforeCancel = history.getVersion()
  await typeDraft(frameInput(), '9')
  await act(async () => {
    vi.advanceTimersToNextFrame()
  })
  expect(document.activeElement).toBe(frameInput())
  expect(frameInput().value).toBe('9')
  expect(selectedPlayer()).toEqual(player)
  await act(async () =>
    frameInput().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
  )
  expect(frameInput().value).toBe('7')
  expect(history.getVersion()).toBe(beforeCancel)
  const saved = await serializeProjectWithMapCopies(rig.main.getState(), rig.source)
  const disk = memoryAuthorDirectory({ [SCRIPT_PREVIEW_PATH]: saved[SCRIPT_PREVIEW_PATH] })
  const reopened = await loadScriptPreviewLibrary(fsaSource(disk.dir))
  expect(reopened?.states[0]?.scenes[0]?.player).toEqual(player)
  await setInputValue(frameInput(), '')
  expect(selectedPlayer()).toEqual({ ...pose, spriteId: 'hero' })
  await act(async () => history.undo())
  expect(frameInput().value).toBe('7')
  expect(canvas().scene.entry).toEqual(rig.before[0]!.entry)
  await chooseSprite('角色默认造型')
  expect(selectedPlayer()).toEqual({ ...pose, frame: 7 })
  await act(async () => history.undo())
  await select('场景落点')
  expect(current().states[0]!.scenes[0]!.player).toBeUndefined()
  await act(async () => history.undo())
  expect(current().states[0]!.scenes[0]!.player).toEqual(player)
  expect(rig.main.getState().scenes).toEqual(rig.before)
})

test('copy and rename keep existing consumers on the original and deletion is reversible', async () => {
  const rig = await workspace()
  expect(buttonByLabel(host, '删除（仍被脚本引用，请先更改引用）').disabled).toBe(true)
  await click('复制')
  const input = host.querySelector<HTMLInputElement>('[aria-label="初始状态名称"]')!
  await act(async () => {
    input.focus()
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(
      input,
      '另一个入口',
    )
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  expect(rig.main.getState().scriptPreview!.states.at(-1)!.name).not.toBe('另一个入口')
  await act(async () =>
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })),
  )
  const copy = rig.main.getState().scriptPreview!.states.at(-1)!
  expect(copy).toMatchObject({ name: '另一个入口', scenes: previewLibrary().states[0]!.scenes })
  expect(copy.id).not.toBe('door')
  expect(rig.main.getState().scriptPreview!.bindings).toEqual(previewLibrary().bindings)
  await click('删除')
  expect(rig.main.getState().scriptPreview!.states.map((state) => state.id)).toEqual([
    'door',
    'room',
  ])
  await act(async () => {
    history.undo()
  })
  expect(rig.main.getState().scriptPreview!.states.at(-1)).toEqual(copy)
  await click('新建初始状态')
  expect(rig.main.getState().scriptPreview!.states.at(-1)!.scenes).toEqual([])
})

test.each([
  { schemeId: 'removed-arrival', registered: false },
  { schemeId: 'constructor', registered: false },
  { schemeId: 'constructor', registered: true },
])('references resolve $schemeId through the project registry (registered: $registered)', async ({
  schemeId,
  registered,
}) => {
  const variant: NonNullable<AuthorSceneHooks['onEnter']>['variants'][string] = {
    label: '登记的进场方案',
    order: 0,
    flow: {
      kind: 'stages',
      initial: 'arrival',
      stages: [{ id: 'arrival', label: '抵达', body: [] }],
    },
  }
  const entry = { sceneId: 'start', channel: 'onEnter', schemeId } as const
  const library = parseScriptPreviewLibrary({
    ...previewLibrary(),
    bindings: [],
    schemeDefaults: [{ entry, stateId: 'door' }],
  })
  const onEnter = {
    initial: 'base',
    variants: {
      base: structuredClone(variant),
      ...(registered ? { [schemeId]: structuredClone(variant) } : {}),
    },
  }
  const opened: ScriptPreviewUsage[] = []
  await workspace(library, { ...previewAuthorScene(), hooks: { onEnter } }, (usage) =>
    opened.push(usage),
  )
  const tab = [...inspector.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find((element) =>
    element.textContent?.includes('引用'),
  )
  if (!tab) throw new Error('初态检查器缺少引用页')
  await act(async () => tab.click())
  if (registered) {
    const link = inspector.querySelector<HTMLButtonElement>(
      'button[aria-label$=" / 登记的进场方案"]',
    )
    expect(link).not.toBeNull()
    await act(async () => link?.click())
    expect(opened).toEqual([{ kind: 'scheme-default', entry }])
  } else {
    const missing = [...inspector.querySelectorAll('.ds-reference-row')].find((row) =>
      row.textContent?.includes('已移除的脚本方案'),
    )
    expect(missing?.textContent).toContain(`方案 ID: ${schemeId}`)
    expect(missing?.textContent).toContain('暂不可定位')
    expect(missing?.querySelector('button')).toBeNull()
  }
})

test('participant picker preserves existing overrides and adds new entities with scene defaults', async () => {
  const library = previewLibrary()
  library.states[0]!.scenes[0]!.entities = library.states[0]!.scenes[0]!.entities.slice(0, 1)
  const originalHost = structuredClone(library.states[0]!.scenes[0]!.entities[0]!)
  const rig = await workspace(library)
  const chosen = () => rig.main.getState().scriptPreview!.states[0]!.scenes[0]!
  const picker = () =>
    document.querySelector<HTMLElement>('[role="dialog"][aria-label="选择添加或移出角色与物件"]')!
  await click('添加或移出角色与物件')
  await clickCheckboxByLabel(picker(), '未命名对象 · guest')
  expect(chosen().entities).toEqual([originalHost, { entityId: 'guest' }])
  expect(canvas().scene.entities[0]!.pos).toEqual(originalHost.pos)
  expect(canvas().scene.entities[1]).toEqual(rig.before[0]!.entities[1])
  await click('添加或移出角色与物件')
  const guest = [
    ...host.querySelectorAll<HTMLButtonElement>('[aria-label="开场时的角色与物件"] button'),
  ].find((button) => button.querySelector('strong')?.textContent === '未命名对象 · guest')!
  await act(async () => guest.click())
  expect(inspector.querySelector<HTMLInputElement>('[aria-label="初始列坐标"]')!.value).toBe('4')
  expect(host.querySelector('[aria-label="初始状态名称"]')).not.toBeNull()
  await click('添加或移出角色与物件')
  await clickCheckboxByLabel(picker(), '未命名对象 · guest')
  expect(chosen().entities).toEqual([originalHost])
  expect(rig.main.getState().scriptPreview!.bindings).toEqual(library.bindings)
  expect(rig.main.getState().scenes).toEqual(rig.before)
})

test('scene tabs, grouped navigation, drag and reset isolate equal entity IDs and missing selected states never fall back', async () => {
  const rig = await workspace()
  const baseline = structuredClone(rig.main.getState().scriptPreview)
  await addScene()
  expect(rig.main.getState().scriptPreview!.states).toHaveLength(2)
  expect(canvas().scene.id).toBe('outside')
  await act(async () => canvas().onSelectEntity('host'))
  await click('加入此初始状态', inspector)
  await act(async () => canvas().onMoveEntity('host', { col: 15, row: 16 }))
  await chooseComboboxOption(comboboxByAriaLabel(inspector, '初始显隐'), '隐藏')
  expect(rig.main.getState().scriptPreview!.states[0]!.scenes).toEqual([
    baseline!.states[0]!.scenes[0],
    {
      sceneId: 'outside',
      entities: [{ entityId: 'host', pos: { col: 15, row: 16, height: 0 }, hidden: true }],
    },
  ])
  const groups = [...host.querySelectorAll<HTMLDetailsElement>('.initial-state-groups details')]
  const startGroup = groups.find((group) =>
    group.querySelector('summary')!.textContent?.includes('客栈'),
  )!
  await act(async () => startGroup.querySelector<HTMLButtonElement>('.initial-state-row')!.click())
  expect(canvas().scene.id).toBe('start')
  expect(inspector.querySelector<HTMLInputElement>('[aria-label="初始列坐标"]')!.value).toBe('6')
  const outsideGroup = groups.find((group) =>
    group.querySelector('summary')!.textContent?.includes('院外'),
  )!
  await act(async () =>
    outsideGroup.querySelector<HTMLButtonElement>('.initial-state-row')!.click(),
  )
  expect(canvas().scene.id).toBe('outside')
  expect(inspector.querySelector<HTMLInputElement>('[aria-label="初始列坐标"]')!.value).toBe('15')
  await click('恢复场景默认', inspector)
  expect(rig.main.getState().scriptPreview!.states[0]!.scenes[1]!.entities).toEqual([
    { entityId: 'host' },
  ])
  expect(rig.main.getState().scriptPreview!.states[0]!.scenes[0]).toEqual(
    baseline!.states[0]!.scenes[0],
  )
  await click('移除场景：院外')
  expect(rig.main.getState().scriptPreview!.states[0]!.scenes).toHaveLength(1)
  await act(async () => history.undo())
  expect(rig.main.getState().scriptPreview!.states[0]!.scenes).toHaveLength(2)
  await setInputValue(
    host.querySelector<HTMLInputElement>('[aria-label="搜索初始状态名称"]')!,
    '迎客',
  )
  expect(host.querySelectorAll('.initial-state-row')).toHaveLength(2)
  expect(host.querySelector('.initial-state-outliner header')!.textContent).toContain(
    '初始状态 · 2',
  )
  await click('新建初始状态')
  const createdId = rig.main.getState().scriptPreview!.states.at(-1)!.id
  await act(async () => history.undo())
  expect(rig.main.getState().scriptPreview!.states.some((state) => state.id === createdId)).toBe(
    false,
  )
  expect(host.textContent).toContain('所选初始状态已不存在')
  expect(host.querySelector('[aria-label="初始状态名称"]')).toBeNull()
  expect(rig.main.getState().scenes).toEqual(rig.before)
})

test('[add-picker:scene/initial-state-scene] confirms one slice, cancels without a command, and tab removal preserves bindings and inactive selection', async () => {
  const rig = await workspace()
  const dispatch = vi.spyOn(rig.main, 'dispatch')
  const baseline = structuredClone(rig.main.getState().scriptPreview)
  let dialog = await selectAddScene('院外')
  expect(dispatch).not.toHaveBeenCalled()
  await click('取消', dialog)
  expect(dispatch).not.toHaveBeenCalled()
  dialog = await selectAddScene()
  await click('添加所选场景', dialog)
  // Finish the picker's focus restoration before a new keyboard interaction owns focus.
  await act(async () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))
  const addSceneButton = buttonByLabel(host, '添加场景')
  expect(addSceneButton.disabled).toBe(true)
  expect(dispatch).toHaveBeenCalledTimes(1)
  expect(canvas().scene.id).toBe('outside')
  const slices = () => rig.main.getState().scriptPreview!.states[0]!.scenes
  expect(slices().map((slice) => slice.sceneId)).toEqual(['start', 'outside'])
  await act(async () => history.undo())
  expect(rig.main.getState().scriptPreview).toEqual(baseline)
  await act(async () => history.redo())
  await act(async () => canvas().onSelectEntity('guest'))
  const removeScene = async (name: string) => {
    const remove = buttonByLabel(host, `移除场景：${name}`)
    await act(async () => {
      remove.focus()
      expect(document.activeElement).toBe(remove)
      remove.click()
    })
  }
  await removeScene('客栈')
  expect(canvas().scene.id).toBe('outside')
  expect(canvas().selectedEntityId).toBe('guest')
  expect(slices().map((slice) => slice.sceneId)).toEqual(['outside'])
  expect(document.activeElement?.textContent).toBe('院外')
  await act(async () => history.undo())
  expect(slices().map((slice) => slice.sceneId)).toEqual(['start', 'outside'])
  await removeScene('院外')
  expect(canvas().scene.id).toBe('start')
  expect(document.activeElement?.textContent).toBe('客栈')
  await removeScene('客栈')
  expect(slices()).toEqual([])
  expect(addSceneButton.disabled).toBe(false)
  expect(document.activeElement).toBe(addSceneButton)
  expect(rig.main.getState().scriptPreview!.bindings).toEqual(baseline!.bindings)
  expect(rig.main.getState().scenes).toEqual(rig.before)
  await act(async () => history.undo())
  expect(slices()).toEqual(baseline!.states[0]!.scenes)
  dialog = await selectAddScene()
  await act(async () => history.undo())
  expect(dialog.hasAttribute('open')).toBe(false)
  expect(slices().map((slice) => slice.sceneId)).toEqual(['start', 'outside'])
})

test('arrival progress follows the selected slice, round trips and resets through one undo step', async () => {
  const scene = previewAuthorScene()
  scene.hooks = {
    onEnter: {
      initial: 'home',
      variants: {
        home: {
          order: 0,
          label: '初回',
          flow: {
            kind: 'stages',
            initial: 'greeting',
            stages: [
              { id: 'greeting', label: '迎客', body: [], next: 'farewell' },
              { id: 'farewell', label: '送客', body: [], next: { kind: 'complete' } },
            ],
          },
        },
        rain: {
          order: 1,
          label: '下雨',
          flow: {
            kind: 'stages',
            initial: 'umbrella',
            stages: [{ id: 'umbrella', label: '送伞', body: [] }],
          },
        },
      },
    },
  }
  const rig = await workspace(previewLibrary(), scene)
  const value = () => rig.main.getState().scriptPreview!.states[0]!.scenes[0]!.onEnter
  const choose = (field: string, name: string) =>
    chooseComboboxOption(comboboxByAriaLabel(inspector, field), name)
  expect(value()).toBeUndefined()
  await choose('预览入场方案', '初回')
  expect(value()).toEqual({ hook: 'home', at: { kind: 'stage', stage: 'greeting' } })
  await choose('下次入场步骤', '送客')
  expect(value()).toEqual({ hook: 'home', at: { kind: 'stage', stage: 'farewell' } })
  await choose('下次入场步骤', '已完成')
  const completed = { hook: 'home', at: { kind: 'completed' } }
  expect(value()).toEqual(completed)
  const saved = await serializeProjectWithMapCopies(rig.main.getState(), rig.source)
  const disk = memoryAuthorDirectory({ [SCRIPT_PREVIEW_PATH]: saved[SCRIPT_PREVIEW_PATH] })
  const reopened = await loadScriptPreviewLibrary(fsaSource(disk.dir))
  expect(reopened?.states[0]?.scenes[0]?.onEnter).toEqual(completed)
  await choose('预览入场方案', '下雨')
  expect(value()).toEqual({ hook: 'rain', at: { kind: 'stage', stage: 'umbrella' } })
  await choose('预览入场方案', '沿用场景默认')
  expect(value()).toBeUndefined()
  await act(async () => history.undo())
  expect(value()).toEqual({ hook: 'rain', at: { kind: 'stage', stage: 'umbrella' } })
  expect(rig.main.getState().scenes).toEqual(rig.before)
})
