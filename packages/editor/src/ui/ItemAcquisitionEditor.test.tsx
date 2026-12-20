// @vitest-environment jsdom
import {
  type AuthorAcquisitionFlow,
  type AuthorCommand,
  type AuthorScriptFlow,
  type FlowCursor,
  validateAssetCatalog,
} from '@type-pal/content'
import { fsaSource, loadAllAuthorScenes, loadCurrentProjectFrom } from '@type-pal/reforge'
import { act, useSyncExternalStore } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { encodeWavPcm16 } from '../__tests__/audio-fixtures.js'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import { installNodeFilePorts } from '../__tests__/node-file-ports.js'
import { unmountHost } from '../__tests__/react-host-cleanup.js'
import { memoryAuthorDirectory } from '../core/__tests__/author-save-fixture.js'
import { sha256Hex } from '../core/binary-signature.js'
import { createEditorAssetReader } from '../core/editor-asset-reader.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import { serializeProjectWithMapCopies } from '../core/project-io.js'
import {
  type ScriptEditorState,
  ScriptEditSession,
  UpdateEntityBehaviorCommand,
  UpdateSharedScriptCommand,
} from '../core/script-editor.js'
import { mergeEditorProjectionWithCurrentAuthorState } from '../core/script-editor-projection.js'
import { createScriptReferenceCatalog } from '../core/script-reference-catalog.js'
import { createAcquisitionFlow } from './ItemAcquisitionEditor.js'
import {
  CanonicalScriptBodyEditor,
  type CanonicalScriptEditorContext,
  CanonicalScriptFlowEditor,
  type CanonicalScriptFlowEditorProps,
  ScriptSchemeCreateDialog,
} from './ScriptEditor.js'

// The existing ScriptEditor interaction tests own generic modal/focus failure boundaries.
// These cases exercise recipe-specific transactions through the real ScriptEditSession.
const target = { scene: 'start', entity: 'box' }
const items = ['potion', 'seed'].map((id) => ({
  id,
  name: id === 'potion' ? '止血草' : '雪莲子',
  desc: [],
  buyPrice: 0,
  sellPrice: 0,
  sellable: false,
}))
function scriptState(
  flow: AuthorScriptFlow = createAcquisitionFlow('builtin/item/chest', 'potion'),
): ScriptEditorState {
  return {
    scenes: [
      {
        id: 'start',
        mapId: 'start',
        entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
        entities: [
          {
            id: 'box',
            sprite: 'hero',
            pos: { col: 1, row: 1, height: 0 },
            facing: 'down',
            behaviors: { trigger: { collect: { label: '药箱', order: 0, flow } } },
            pages: [{ id: 'base', label: '普通', trigger: 'collect' }],
            initialPage: 'base',
          },
        ],
      },
    ],
    items,
    sharedScripts: { story: { name: '给药', self: 'none', body: [] } },
  }
}
type LoadedProject = Awaited<ReturnType<typeof referenceProject>>
let loaded: LoadedProject

async function openAcquisitionSession(initial = scriptState()) {
  const sound = Uint8Array.from(encodeWavPcm16([0, 0.25, -0.25])).buffer
  const soundHash = await sha256Hex(sound)
  loaded = await referenceProject((files) => {
    files['content/scenes/start.json'] = initial.scenes[0]
    files['content/items.json'] = initial.items
    files['content/shared-scripts.json'] = initial.sharedScripts
    files['content/world-variables.json'] = {
      gift: { kind: 'flag', name: '赠礼', description: '', initial: false },
    }
    const catalog = validateAssetCatalog(files['assets/index.json'])
    const soundPath = 'assets/authored/sounds/chest.wav'
    catalog.assets['sound.pal.001'] = {
      kind: 'sound',
      path: soundPath,
      mediaType: 'audio/wav',
      bytes: sound.byteLength,
      sha256: soundHash,
      label: 'PAL 音效 001',
      origin: { kind: 'authored' },
    }
    files['assets/index.json'] = catalog
    files[soundPath] = sound
  })
  assertProjectSaveValid(
    mergeEditorProjectionWithCurrentAuthorState(loaded.canonical, loaded.state),
  )
  return new ScriptEditSession(loaded.canonical)
}

async function reopenAcquisitionSession(session: ScriptEditSession): Promise<ScriptEditSession> {
  const current = mergeEditorProjectionWithCurrentAuthorState(
    session.getStateSnapshot(),
    loaded.state,
  )
  const files = await serializeProjectWithMapCopies(current, loaded.source)
  for (const record of Object.values(current.assetCatalog.assets)) {
    files[record.path] = await loaded.source.readBytes(record.path)
  }
  const project = await loadCurrentProjectFrom(fsaSource(memoryAuthorDirectory(files).dir))
  return new ScriptEditSession({
    scenes: await loadAllAuthorScenes(project),
    items: project.authorContent.items,
    sharedScripts: project.authorContent.sharedScripts,
  })
}

function context(state: ScriptEditorState): CanonicalScriptEditorContext {
  const shell = loaded.state
  const reader = createEditorAssetReader(loaded.source, shell)
  return {
    state,
    currentSceneId: target.scene,
    currentEntityId: target.entity,
    shellScenes: shell.scenes,
    locale: shell.locale,
    assetCatalog: shell.assetCatalog,
    assetReader: reader,
    audioResolver: reader,
    battleSprites: shell.battleSprites,
    references: createScriptReferenceCatalog({
      locale: shell.locale,
      items: shell.items,
      skills: shell.skills,
      actors: shell.actors,
      poisons: shell.poisons ?? [],
      sprites: shell.sprites,
      battleSprites: shell.battleSprites,
      ambiences: shell.ambiences ?? [],
      mapIndex: shell.mapIndex,
      assetCatalog: shell.assetCatalog,
    }),
    worldVariables: shell.worldVariables,
  }
}
let host: HTMLDivElement
let root: Root
beforeEach(() => {
  installNodeFilePorts()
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
async function click(label: string) {
  const button = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (entry) =>
      (!entry.closest('dialog') || entry.closest('dialog')!.open) &&
      (entry.textContent?.trim() === label || entry.getAttribute('aria-label') === label),
  )
  expect(button, label).toBeDefined()
  await act(async () => button!.click())
}
async function choose(label: string, option: string) {
  const field = [...document.querySelectorAll<HTMLLabelElement>('label')].find(
    (entry) => entry.textContent === label,
  )
  const control =
    document.querySelector<HTMLButtonElement>(`[role="combobox"][aria-label="${label}"]`) ??
    (field ? document.getElementById(field.htmlFor) : null)
  expect(control, label).not.toBeNull()
  await act(async () => control!.click())
  const listbox = document.getElementById(control!.getAttribute('aria-controls')!)
  expect(listbox?.getAttribute('role'), label).toBe('listbox')
  const options = [...listbox!.querySelectorAll<HTMLElement>('[role="option"]')]
  const choice =
    options.find(
      (entry) => entry.querySelector('.ds-select-option__label')?.textContent === option,
    ) ?? options.find((entry) => entry.textContent?.includes(option))
  expect(choice, option).toBeDefined()
  await act(async () => choice!.click())
}
async function input(label: string, value: string, key = 'Enter') {
  const control = document.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)
  expect(control, label).not.toBeNull()
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(control, value)
    control!.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await act(async () =>
    control!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })),
  )
}
async function typeNoticeText(value: string) {
  const field = document.querySelector<HTMLTextAreaElement>('dialog[open] textarea')
  expect(field).not.toBeNull()
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(field, value)
    field!.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
function currentFlow(session: ScriptEditSession) {
  return session.getStateSnapshot().scenes[0]!.entities[0]!.behaviors!.trigger!.collect!.flow
}
type FlowHarnessProps = {
  session: ScriptEditSession
  ownerContext?: Pick<CanonicalScriptEditorContext, 'currentSceneId' | 'currentEntityId'>
} & Pick<
  CanonicalScriptFlowEditorProps,
  'previewCursor' | 'onSelectPreviewCursor' | 'renderStepPreview' | 'detailsRequest' | 'onError'
>
function FlowHarness({ session, ownerContext, ...preview }: FlowHarnessProps) {
  const state = useSyncExternalStore(
    session.subscribe.bind(session),
    session.getStateSnapshot.bind(session),
  )
  return (
    <CanonicalScriptFlowEditor
      {...preview}
      flow={currentFlow(session)}
      context={{ ...context(state), ...ownerContext }}
      ownerLabel="start/box/collect"
      onChange={(flow) =>
        session.dispatch(new UpdateEntityBehaviorCommand(target, 'trigger', 'collect', { flow }))
      }
    />
  )
}

test('edits mixed rewards, keeps the last reward and undoes removal', async () => {
  const original = createAcquisitionFlow('builtin/item/chest', 'potion')
  const session = await openAcquisitionSession(scriptState(original))
  await act(async () => root.render(<FlowHarness session={session} />))
  await click('添加金钱')
  expect(currentFlow(session)).toEqual({
    ...original,
    rewards: [
      { kind: 'item', itemId: 'potion', count: 1 },
      { kind: 'money', amount: 1 },
    ],
  })
  expect(session.getHistoryVersion()).toBe(1)
  await input('奖励 2 文钱', '57')
  await choose('奖励 1 物品', '雪莲子')
  const mixed: AuthorAcquisitionFlow = {
    ...original,
    rewards: [
      { kind: 'item', itemId: 'seed', count: 1 },
      { kind: 'money', amount: 57 },
    ],
  }
  expect(currentFlow(session)).toEqual(mixed)
  expect(host.textContent).toContain('雪莲子（seed） × 1、57 文钱')
  expect(session.getHistoryVersion()).toBe(3)
  await click('删除奖励 1')
  expect(currentFlow(session)).toEqual({ ...original, rewards: [{ kind: 'money', amount: 57 }] })
  expect(host.querySelector<HTMLInputElement>('[aria-label="奖励 1 文钱"]')?.value).toBe('57')
  expect(host.querySelector<HTMLButtonElement>('[aria-label="删除奖励 1"]')?.disabled).toBe(true)
  expect(session.getHistoryVersion()).toBe(4)
  await act(async () => {
    expect(session.undo()).toBe(true)
  })
  expect(currentFlow(session)).toEqual(mixed)
  expect(host.querySelector<HTMLInputElement>('[aria-label="奖励 2 文钱"]')?.value).toBe('57')
})

test('switches notice modes with exact compatible fields and preserves an explicit timing', async () => {
  const original = createAcquisitionFlow('builtin/item/pickup', 'potion')
  const session = await openAcquisitionSession(scriptState(original))
  await act(async () => root.render(<FlowHarness session={session} />))
  await choose('提示方式', '自定文字')
  await choose('提示时机', '领取后显示提示')
  expect(currentFlow(session)).toHaveProperty('notice', {
    kind: 'custom',
    timing: 'after',
    cue: { identity: { kind: 'narration' }, rows: [{ text: '获得了物品。' }] },
  })
  await choose('提示方式', '按领取内容显示')
  expect(currentFlow(session)).toEqual({
    ...original,
    notice: { kind: 'standard', timing: 'after' },
  })
  expect(host.textContent).not.toContain('编辑领取文字')
  await choose('提示方式', '不显示提示')
  expect(currentFlow(session)).toEqual({ ...original, notice: { kind: 'silent' } })
  expect(host.textContent).not.toContain('提示时机')
  await choose('提示方式', '自定文字')
  expect(currentFlow(session)).toHaveProperty('notice', {
    kind: 'custom',
    timing: 'before',
    cue: { identity: { kind: 'narration' }, rows: [{ text: '获得了物品。' }] },
  })
  await choose('提示方式', '按领取内容显示')
  expect(currentFlow(session)).toEqual(original)
  expect(session.getHistoryVersion()).toBe(6)
  await act(async () => {
    expect(session.undo()).toBe(true)
  })
  expect(currentFlow(session)).toHaveProperty('notice.kind', 'custom')
})

test('enables a standard notice from silence and reversibly changes its timing without altering the recipe', async () => {
  const original: AuthorAcquisitionFlow = {
    kind: 'acquisition',
    recipe: 'builtin/item/pickup',
    stages: {
      available: { id: 'pickup-found', label: '尚未领取' },
    },
    rewards: [
      { kind: 'item', itemId: 'seed', count: 2 },
      { kind: 'money', amount: 35 },
    ],
    notice: { kind: 'silent' },
  }
  const session = await openAcquisitionSession(scriptState(original))
  await act(async () => root.render(<FlowHarness session={session} />))
  await choose('提示方式', '按领取内容显示')
  const before: AuthorAcquisitionFlow = {
    ...original,
    notice: { kind: 'standard', timing: 'before' },
  }
  expect(currentFlow(session)).toEqual(before)
  expect(session.getHistoryVersion()).toBe(1)
  await choose('提示时机', '领取后显示提示')
  const after: AuthorAcquisitionFlow = {
    ...original,
    notice: { kind: 'standard', timing: 'after' },
  }
  expect(currentFlow(session)).toEqual(after)
  expect(session.getHistoryVersion()).toBe(2)
  await choose('提示时机', '确认提示后领取')
  expect(currentFlow(session)).toEqual(before)
  expect(session.getHistoryVersion()).toBe(3)
  for (const expected of [after, before, original]) {
    await act(async () => {
      expect(session.undo()).toBe(true)
    })
    expect(currentFlow(session)).toEqual(expected)
  }
  expect(session.canUndo()).toBe(false)
})

test('custom notice text stays a local draft until apply and remains editable after save/reopen', async () => {
  const original: AuthorAcquisitionFlow = {
    ...createAcquisitionFlow('builtin/item/pickup', 'potion'),
    notice: {
      kind: 'custom',
      timing: 'after',
      cue: { identity: { kind: 'narration' }, slot: 'narration', rows: [{ text: '原有文字。' }] },
    },
  }
  const session = await openAcquisitionSession(scriptState(original))
  await act(async () => root.render(<FlowHarness session={session} />))
  await click('编辑领取文字')
  await typeNoticeText('取消的草稿。')
  expect(currentFlow(session)).toEqual(original)
  expect(session.getHistoryVersion()).toBe(0)
  await click('取消')
  await click('编辑领取文字')
  expect(document.querySelector<HTMLTextAreaElement>('dialog[open] textarea')?.value).toBe(
    '原有文字。',
  )
  await typeNoticeText('这株草药可以止血。')
  await click('应用文字')
  const edited: AuthorAcquisitionFlow = {
    ...original,
    notice: {
      kind: 'custom',
      timing: 'after',
      cue: {
        identity: { kind: 'narration' },
        slot: 'narration',
        rows: [{ text: '这株草药可以止血。' }],
      },
    },
  }
  expect(currentFlow(session)).toEqual(edited)
  expect(document.querySelector('dialog[open]')).toBeNull()
  expect(session.getHistoryVersion()).toBe(1)
  await act(async () => {
    expect(session.undo()).toBe(true)
  })
  expect(currentFlow(session)).toEqual(original)
  expect(session.canUndo()).toBe(false)
  await act(async () => {
    expect(session.redo()).toBe(true)
  })
  expect(currentFlow(session)).toEqual(edited)
  const reopened = await reopenAcquisitionSession(session)
  await act(async () => root.render(<FlowHarness session={reopened} />))
  await click('编辑领取文字')
  expect(document.querySelector<HTMLTextAreaElement>('dialog[open] textarea')?.value).toBe(
    '这株草药可以止血。',
  )
  await typeNoticeText('保存后继续修改的文字。')
  await click('应用文字')
  expect(currentFlow(reopened)).toHaveProperty('notice', {
    kind: 'custom',
    timing: 'after',
    cue: {
      identity: { kind: 'narration' },
      slot: 'narration',
      rows: [{ text: '保存后继续修改的文字。' }],
    },
  })
  expect(reopened.getHistoryVersion()).toBe(1)
  await act(async () => {
    expect(reopened.undo()).toBe(true)
  })
  expect(currentFlow(reopened)).toEqual(edited)
})

test('authored chest opening parameters detach into the correct owner and ordered leaves', async () => {
  const session = await openAcquisitionSession()
  await act(async () => root.render(<FlowHarness session={session} />))
  await choose('开盖朝向', '右')
  await input('开盖帧', '0')
  await choose('开盖音效', 'PAL 音效 001')
  expect(currentFlow(session)).toHaveProperty('opening', {
    facing: 'right',
    frame: 0,
    sound: 'sound.pal.001',
  })
  expect(session.getHistoryVersion()).toBe(3)
  await click('展开为普通脚本')
  await click('确认展开')
  expect(currentFlow(session)).toEqual({
    kind: 'stages',
    initial: 'available',
    stages: [
      {
        id: 'available',
        label: '首次领取',
        next: 'collected',
        body: [
          { kind: 'setEntityFacing', target, facing: 'right' },
          { kind: 'setEntityFrame', target, frame: 0 },
          { kind: 'clearDialog' },
          { kind: 'playSound', asset: 'sound.pal.001' },
          {
            kind: 'dialog',
            cue: {
              identity: { kind: 'narration' },
              slot: 'narration',
              rows: [{ reward: { kind: 'item', itemName: '止血草', count: 1 } }],
            },
          },
          { kind: 'giveItem', itemId: 'potion', count: 1 },
        ],
      },
      { id: 'collected', label: '已经取走', body: [] },
    ],
  })
  expect(session.getHistoryVersion()).toBe(4)
})

test.each([
  ['builtin/item/pickup', '拾取音效'],
  ['builtin/item/search', '搜刮音效'],
] as const)('%s sound selections belong to the recipe and can be cancelled or cleared', async (recipe, label) => {
  const original = createAcquisitionFlow(recipe, 'seed')
  const session = await openAcquisitionSession(scriptState(original))
  await act(async () => root.render(<FlowHarness session={session} />))
  await choose(label, 'PAL 音效 001')
  const selected = { ...original, sound: 'sound.pal.001' }
  expect(currentFlow(session)).toEqual(selected)
  expect(session.getHistoryVersion()).toBe(1)
  const control = host.querySelector<HTMLButtonElement>(`[role="combobox"][aria-label="${label}"]`)!
  await act(async () => control.click())
  await act(async () =>
    control.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
  )
  expect(currentFlow(session)).toEqual(selected)
  expect(session.getHistoryVersion()).toBe(1)
  await choose(label, '(无音效)')
  expect(JSON.parse(JSON.stringify(currentFlow(session)))).toEqual(original)
  expect(session.getHistoryVersion()).toBe(2)
  await act(async () => {
    expect(session.undo()).toBe(true)
  })
  expect(currentFlow(session)).toEqual(selected)
})

test('a disabled search gains silent repeat feedback before its custom empty cue is applied, reopened or cleared', async () => {
  const original: AuthorAcquisitionFlow = {
    kind: 'acquisition',
    recipe: 'builtin/item/search',
    afterCollect: 'disable',
    stages: { available: { id: 'search-first' }, collected: { id: 'search-empty' } },
    rewards: [{ kind: 'item', itemId: 'seed', count: 2 }],
    notice: { kind: 'silent' },
  }
  const session = await openAcquisitionSession(scriptState(original))
  await act(async () => root.render(<FlowHarness session={session} />))
  await choose('领取之后', '仍可调查')
  const repeat = { ...original, afterCollect: 'repeat', empty: { kind: 'silent' } }
  expect(currentFlow(session)).toEqual(repeat)
  expect(session.getHistoryVersion()).toBe(1)
  await choose('空置反馈', '自定文字')
  const unedited = {
    ...repeat,
    empty: {
      kind: 'custom',
      cue: { identity: { kind: 'narration' }, rows: [{ text: '这里已经没有东西了。' }] },
    },
  }
  await click('编辑空置文字')
  await typeNoticeText('莲蓬已经空了。')
  expect(currentFlow(session)).toEqual(unedited)
  expect(session.getHistoryVersion()).toBe(2)
  await click('应用文字')
  const edited = {
    ...repeat,
    empty: {
      kind: 'custom',
      cue: { identity: { kind: 'narration' }, rows: [{ text: '莲蓬已经空了。' }] },
    },
  }
  expect(currentFlow(session)).toEqual(edited)
  expect(session.getHistoryVersion()).toBe(3)
  await act(async () => {
    expect(session.undo()).toBe(true)
  })
  expect(currentFlow(session)).toEqual(unedited)
  await act(async () => {
    expect(session.redo()).toBe(true)
  })
  const reopened = await reopenAcquisitionSession(session)
  await act(async () => root.render(<FlowHarness session={reopened} />))
  await click('编辑空置文字')
  expect(document.querySelector<HTMLTextAreaElement>('dialog[open] textarea')?.value).toBe(
    '莲蓬已经空了。',
  )
  await click('取消')
  await choose('空置反馈', '不显示提示')
  expect(currentFlow(reopened)).toEqual(repeat)
  expect(reopened.getHistoryVersion()).toBe(1)
  await act(async () => {
    expect(reopened.undo()).toBe(true)
  })
  expect(currentFlow(reopened)).toEqual(edited)
})

test('detach confirmation reports a lost owner and cancellation preserves the recipe and history', async () => {
  const original = scriptState(createAcquisitionFlow('builtin/item/chest', 'potion'))
  const session = await openAcquisitionSession(original)
  const errors: string[] = []
  const onError = (message: string) => errors.push(message)
  await act(async () => root.render(<FlowHarness session={session} onError={onError} />))
  await click('展开为普通脚本')
  const confirmation = document.querySelector('dialog[open]')
  expect(confirmation).not.toBeNull()
  await act(async () =>
    root.render(
      <FlowHarness
        session={session}
        onError={onError}
        ownerContext={{ currentSceneId: undefined, currentEntityId: undefined }}
      />,
    ),
  )
  await click('确认展开')
  expect(errors).toEqual(['无法确定当前取物实体，请重新打开交互脚本。'])
  expect(session.getState()).toEqual(original)
  expect(session.getHistoryVersion()).toBe(0)
  expect(document.querySelector('dialog[open]')).toBe(confirmation)
  await click('取消')
  expect(document.querySelector('dialog[open]')).toBeNull()
  expect(session.getState()).toEqual(original)
  expect(session.getHistoryVersion()).toBe(0)
  expect(session.canUndo()).toBe(false)
  expect(session.isDirty()).toBe(false)
})

test('preview selection and detail requests retain saved stage ids without author history', async () => {
  const original: AuthorAcquisitionFlow = {
    kind: 'acquisition',
    recipe: 'builtin/item/chest',
    rewards: [{ kind: 'money', amount: 35 }],
    notice: { kind: 'silent' },
    opening: { facing: 'down', frame: 1 },
    empty: { kind: 'silent' },
    stages: {
      available: { id: 'chest-unopened', label: '箱盖未开' },
      collected: { id: 'chest-empty', label: '箱中已空' },
    },
  }
  const session = await openAcquisitionSession(scriptState(original))
  const selected: FlowCursor[] = []
  const select = (cursor: FlowCursor) => selected.push(cursor)
  const preview: CanonicalScriptFlowEditorProps['renderStepPreview'] = (id, close) => (
    <button type="button" onClick={close}>
      关闭预览 {id}
    </button>
  )
  const render = async (detailsRequest?: FlowHarnessProps['detailsRequest']) =>
    act(async () =>
      root.render(
        <FlowHarness
          session={session}
          onSelectPreviewCursor={select}
          renderStepPreview={preview}
          detailsRequest={detailsRequest}
        />,
      ),
    )
  await render()
  await choose('预览轮次', '已经取走后再次调查')
  expect(selected).toEqual([{ kind: 'stage', stage: 'chest-empty' }])
  await click('此步骤的预览初始状态')
  expect(document.querySelector('dialog[open]')?.textContent).toContain('箱中已空 · 预览初始状态')
  await click('关闭预览 chest-empty')
  await render({ stageId: 'chest-unopened', revision: 1 })
  expect(selected).toEqual([
    { kind: 'stage', stage: 'chest-empty' },
    { kind: 'stage', stage: 'chest-unopened' },
  ])
  expect(document.querySelector('dialog[open]')?.textContent).toContain('箱盖未开 · 预览初始状态')
  await click('关闭预览 chest-unopened')
  await render({ stageId: 'chest-unopened', revision: 1 })
  expect(document.querySelector('dialog[open]')).toBeNull()
  expect(selected).toHaveLength(2)
  expect(currentFlow(session)).toEqual(original)
  expect(session.getHistoryVersion()).toBe(0)
  expect(session.canUndo()).toBe(false)
  expect(session.isDirty()).toBe(false)
})

test('search post-collection mode removes incompatible repeat feedback in one reversible edit', async () => {
  const session = await openAcquisitionSession(
    scriptState(createAcquisitionFlow('builtin/item/search', 'seed')),
  )
  await act(async () => root.render(<FlowHarness session={session} />))
  await choose('空置反馈', '自定文字')
  const repeat = currentFlow(session)
  const version = session.getHistoryVersion()
  expect(host.textContent).toContain('编辑空置文字')
  await choose('领取之后', '停用搜刮点')
  expect(currentFlow(session)).toMatchObject({
    recipe: 'builtin/item/search',
    afterCollect: 'disable',
  })
  expect(currentFlow(session)).not.toHaveProperty('empty')
  expect(host.textContent).not.toContain('编辑空置文字')
  expect(session.getHistoryVersion()).toBe(version + 1)
  await act(async () => {
    session.undo()
  })
  expect(currentFlow(session)).toEqual(repeat)
  expect(host.textContent).toContain('编辑空置文字')
})

test('reselecting custom notices and repeat mode preserves both authored cues without a history entry', async () => {
  const flow = createAcquisitionFlow('builtin/item/search', 'seed')
  if (flow.recipe !== 'builtin/item/search') throw new Error('expected search recipe')
  const session = await openAcquisitionSession(
    scriptState({
      ...flow,
      afterCollect: 'repeat',
      notice: {
        kind: 'custom',
        timing: 'after',
        cue: { identity: { kind: 'narration' }, rows: [{ text: '找到一颗雪莲子。' }] },
      },
      empty: {
        kind: 'custom',
        cue: { identity: { kind: 'narration' }, rows: [{ text: '只剩空莲蓬。' }] },
      },
    }),
  )
  await act(async () => root.render(<FlowHarness session={session} />))
  const before = session.getState()
  await choose('提示方式', '自定文字')
  await choose('空置反馈', '自定文字')
  await choose('领取之后', '仍可调查')
  expect(session.getState()).toEqual(before)
  expect(session.getHistoryVersion()).toBe(0)
})

test.each([
  ['宝箱领取', 'builtin/item/chest'],
  ['拾取地面物品', 'builtin/item/pickup'],
  ['搜刮固定地点', 'builtin/item/search'],
] as const)('creates %s as a parameterized scheme only after draft confirmation', async (label, recipe) => {
  const initial = await openAcquisitionSession()
  const created: AuthorScriptFlow[] = []
  await act(async () =>
    root.render(
      <ScriptSchemeCreateDialog
        title="交互脚本"
        first
        acquisitionContext={context(initial.getStateSnapshot())}
        onClose={() => {}}
        onCreate={(_name, flow) => {
          if (flow) created.push(flow)
        }}
      />,
    ),
  )
  await choose('方案内容', label)
  expect(created).toEqual([])
  expect(document.querySelector('dialog[open]')?.textContent).toContain('领取内容')
  await input('奖励 1 数量', '3')
  await click('创建取物方案')
  expect(created).toHaveLength(1)
  expect(created[0]).toMatchObject({
    kind: 'acquisition',
    recipe,
    rewards: [{ kind: 'item', itemId: 'potion', count: 3 }],
  })
})

test('[add-picker:script/item-rewards] [reorder-family:script-item-rewards] configures ordered rewards, detaches once, and restores the saved recipe through undo/reopen', async () => {
  const session = await openAcquisitionSession()
  await act(async () => root.render(<FlowHarness session={session} />))
  await input('奖励 1 数量', '7', 'Escape')
  expect(session.getHistoryVersion()).toBe(0)
  await input('奖励 1 数量', '2')
  expect(session.getHistoryVersion()).toBe(1)
  const header = host.querySelector('.acquisition-add-actions')!
  const visibleActions = [...header.querySelectorAll('button')].filter(
    (button) => !button.closest('dialog'),
  )
  expect(visibleActions.map((button) => button.textContent?.trim())).toEqual([
    '添加物品',
    '添加金钱',
  ])
  for (const button of visibleActions) expect(button.querySelector('svg')).not.toBeNull()
  await act(async () => visibleActions[0]!.click())
  expect(
    header.querySelector('.ds-add-picker-owner > dialog[open] [role="listbox"]'),
  ).not.toBeNull()
  const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((entry) =>
    entry.textContent?.includes('雪莲子'),
  )
  expect(option).toBeDefined()
  await act(async () => option!.click())
  await click('取消')
  expect(session.getHistoryVersion()).toBe(1)
  await click('添加物品')
  const nextOption = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((entry) =>
    entry.textContent?.includes('雪莲子'),
  )!
  await act(async () => nextOption.click())
  const confirm = [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(
    (entry) => entry.textContent?.trim() === '添加物品',
  )!
  await act(async () => confirm.click())
  expect(session.getHistoryVersion()).toBe(2)
  const row = host.querySelectorAll('.acquisition-reward-row')[1]!
  const move =
    row.querySelector<HTMLButtonElement>('[data-reorder-move="backward"]') ??
    [...row.querySelectorAll<HTMLButtonElement>('button')].find((button) =>
      button.getAttribute('aria-label')?.includes('上移'),
    )
  expect(move).toBeDefined()
  await act(async () => move!.click())
  expect(currentFlow(session)).toMatchObject({
    rewards: [{ itemId: 'seed' }, { itemId: 'potion', count: 2 }],
  })
  const beforeDetach = structuredClone(currentFlow(session))
  const version = session.getHistoryVersion()
  await click('展开为普通脚本')
  expect(session.getHistoryVersion()).toBe(version)
  await click('确认展开')
  expect(session.getHistoryVersion()).toBe(version + 1)
  const expanded = currentFlow(session)
  expect(expanded.kind).toBe('stages')
  if (expanded.kind !== 'stages') throw new Error('expected detached script')
  expect(expanded.stages.map((stage) => stage.id)).toEqual(['available', 'collected'])
  expect(expanded.stages[0]!.body.filter((command) => command.kind === 'giveItem')).toEqual([
    { kind: 'giveItem', itemId: 'seed', count: 1 },
    { kind: 'giveItem', itemId: 'potion', count: 2 },
  ])
  await act(async () => {
    session.undo()
  })
  expect(currentFlow(session)).toEqual(beforeDetach)
  expect(host.textContent).toContain('开盖表现')
  const reopened = await reopenAcquisitionSession(session)
  await act(async () => root.render(<FlowHarness session={reopened} />))
  expect(host.querySelector<HTMLInputElement>('[aria-label="奖励 2 数量"]')?.value).toBe('2')
})

test('story rewards are configured before insertion and detach at their actual nested location', async () => {
  const state = scriptState()
  state.sharedScripts.story!.body = [
    {
      kind: 'branch',
      cond: { kind: 'flag', flag: 'gift', is: true },
      then: [
        {
          kind: 'grantReward',
          rewards: [{ kind: 'item', itemId: 'potion', count: 3 }],
          notice: { kind: 'standard', timing: 'after' },
        },
        { kind: 'wait', ms: 20 },
      ],
    },
  ]
  const session = await openAcquisitionSession(state)
  function Harness() {
    const state = useSyncExternalStore(
      session.subscribe.bind(session),
      session.getStateSnapshot.bind(session),
    )
    return (
      <CanonicalScriptBodyEditor
        body={state.sharedScripts.story!.body}
        context={context(state)}
        onChange={(body) => session.dispatch(new UpdateSharedScriptCommand('story', { body }))}
      />
    )
  }
  await act(async () => root.render(<Harness />))
  await click('添加指令')
  await click('🎁 共享取物：剧情发放奖励')
  await input('奖励 1 数量', '4')
  expect(session.getHistoryVersion()).toBe(0)
  await click('取消')
  expect(session.getHistoryVersion()).toBe(0)
  const command = host.querySelector<HTMLElement>('[data-command-path="0/then/0"]')!
  expect(command.textContent).toContain('止血草（potion） × 3')
  await act(async () => command.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })))
  await click('展开为普通指令')
  await click('确认展开')
  const branch = session.getState().sharedScripts.story!.body[0]!
  if (branch.kind !== 'branch') throw new Error('expected branch')
  expect(branch.then).toEqual([
    { kind: 'giveItem', itemId: 'potion', count: 3 },
    {
      kind: 'dialog',
      cue: {
        identity: { kind: 'narration' },
        slot: 'narration',
        rows: [{ reward: { kind: 'item', itemName: '止血草', count: 3 } }],
      },
    },
    { kind: 'wait', ms: 20 },
  ] satisfies AuthorCommand[])
  expect(session.getHistoryVersion()).toBe(1)
  const dialogue = host.querySelector<HTMLElement>('[data-command-path="0/then/1"]')!
  await act(async () => dialogue.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })))
  expect(document.querySelector('dialog[open]')?.textContent).toContain('提示数量')
  await input('对话第 1 行提示数量', '5')
  await click('完成')
  const edited = session.getState().sharedScripts.story!.body[0]!
  expect(edited.kind === 'branch' && edited.then[1]).toMatchObject({
    kind: 'dialog',
    cue: { rows: [{ reward: { count: 5 } }] },
  })
})
