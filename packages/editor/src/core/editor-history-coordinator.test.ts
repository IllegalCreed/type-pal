import type { AuthorItemData, AuthorSceneDef, AuthorStagesFlow } from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { type Command, UpdateItemCommand } from './commands.js'
import { type EditorState, EditSession } from './edit-session.js'
import { EditorHistoryCoordinator } from './editor-history-coordinator.js'
import { openLocalProject } from './open-local.js'
import { toEditorState } from './project-io.js'
import {
  AddItemPrivateScriptCommand,
  DeleteItemPrivateScriptCommand,
  DeleteSceneHookCommand,
  SaveSceneHookDetailsCommand,
  ScriptEditSession,
  UpdateSceneHookCommand,
} from './script-editor.js'
import { projectEditorItemShells } from './script-editor-projection.js'
import { emptyScriptPreviewLibrary } from './script-preview-library.js'
import { buildBlankProject } from './seed.js'

async function projectHistory(flow?: AuthorStagesFlow) {
  const files = await buildBlankProject('history-coordinator')
  const item = {
    id: 'private',
    name: 'name.hero',
    desc: [],
    buyPrice: 0,
    sellPrice: 0,
    sellable: false,
    use: { target: 'scene', consuming: true, effects: [] },
  } satisfies AuthorItemData
  files['content/items.json'] = [item]
  if (flow) {
    files['content/scenes/start.json'] = {
      id: 'start',
      mapId: 'start',
      entry: { pos: { col: 12, row: 0, height: 0 }, facing: 'down' },
      entities: [],
      hooks: {
        onEnter: { initial: 'main', variants: { main: { label: '入场', order: 0, flow } } },
      },
    } satisfies AuthorSceneDef
  }
  const { project, scenes, stamps } = await openLocalProject(memoryAuthorDirectory(files).dir)
  const shell = {
    ...toEditorState(project, scenes, {}, {}, stamps),
    items: projectEditorItemShells(project),
  }
  const scriptState = {
    scenes,
    items: project.authorContent.items,
    sharedScripts: project.authorContent.sharedScripts,
  }
  return { shell, scriptState }
}

function expectPrivateScript(main: EditSession, script: ScriptEditSession): void {
  expect(main.getState().items[0]!.use!.effects).toEqual([
    { kind: 'runScript', script: { chunk: '__author-item-private-runtime', id: 'private' } },
  ])
  expect(script.getState().items[0]!.use!.effects).toEqual([
    { kind: 'itemPrivateScript', script: { id: 'use', label: '私有正文', body: [] } },
  ])
}

const shellCommand = (): UpdateItemCommand =>
  new UpdateItemCommand('private', {
    use: {
      target: 'scene',
      consuming: true,
      effects: [
        {
          kind: 'runScript',
          script: { chunk: '__author-item-private-runtime', id: 'private' },
        },
      ],
    },
  })

class FailingMainCommand implements Command {
  readonly label = '注入第二笔失败'
  apply(): EditorState {
    throw new Error('main history prepare failed')
  }
  invert(state: EditorState): EditorState {
    return state
  }
}

describe('EditorHistoryCoordinator', () => {
  test('deleting a bound step removes its preview binding atomically and undo restores both', async () => {
    const flow: AuthorStagesFlow = {
      kind: 'stages',
      initial: 'stage-1',
      stages: [
        { id: 'stage-1', body: [] },
        { id: 'stage-2', body: [] },
      ],
    }
    const { shell, scriptState } = await projectHistory(flow)
    const main = new EditSession({
      ...shell,
      scriptPreview: {
        ...emptyScriptPreviewLibrary(),
        schemeDefaults: [
          { entry: { sceneId: 'start', channel: 'onEnter', schemeId: 'main' }, stateId: 'door' },
        ],
        states: [{ id: 'door', name: '门口', scenes: [{ sceneId: 'start', entities: [] }] }],
        bindings: [
          {
            entry: { sceneId: 'start', channel: 'onEnter', schemeId: 'main', stageId: 'stage-2' },
            stateId: 'door',
          },
        ],
      },
    })
    const script = new ScriptEditSession(scriptState)
    const history = new EditorHistoryCoordinator(main, script)
    const observed: number[] = []
    script.subscribe(() => observed.push(main.getState().scriptPreview!.bindings.length))
    script.dispatch(
      new UpdateSceneHookCommand('start', 'onEnter', 'main', {
        flow: { ...flow, stages: [flow.stages[0]!] },
      }),
    )
    expect(main.getState().scriptPreview!.bindings).toEqual([])
    expect(observed).toEqual([0])
    expect(main.getState().scriptPreview!.schemeDefaults).toHaveLength(1)
    expect(history.undo()).toBe(true)
    expect(main.getState().scriptPreview!.bindings[0]?.stateId).toBe('door')
    expect(script.getState().scenes[0]!.hooks!.onEnter!.variants.main!.flow).toEqual(flow)
    expect(history.redo()).toBe(true)
    // The real UI may reuse the deleted last step's ID; the new step must stay unbound.
    script.dispatch(new UpdateSceneHookCommand('start', 'onEnter', 'main', { flow }))
    expect(main.getState().scriptPreview!.bindings).toEqual([])
    expect(main.getState().scriptPreview!.states).toHaveLength(1)
    script.dispatch(new SaveSceneHookDetailsCommand('start', 'onEnter', 'main', '入场', false))
    const beforeSchemeDelete = structuredClone(main.getState().scriptPreview)
    script.dispatch(new DeleteSceneHookCommand('start', 'onEnter', 'main'))
    expect(main.getState().scriptPreview!.schemeDefaults).toEqual([])
    expect(history.undo()).toBe(true)
    expect(main.getState().scriptPreview).toEqual(beforeSchemeDelete)
    expect(script.getState().scenes[0]!.hooks!.onEnter!.variants.main!.flow).toEqual(flow)
  })

  test('私有正文与 shell ref 一次撤销/重做，顺序保持成对', async () => {
    const { shell, scriptState } = await projectHistory()
    const main = new EditSession(shell)
    const script = new ScriptEditSession(scriptState)
    const coordinator = new EditorHistoryCoordinator(main, script)
    coordinator.dispatch(new AddItemPrivateScriptCommand('private', '私有正文'), shellCommand())
    expectPrivateScript(main, script)

    expect(coordinator.undo()).toBe(true)
    expect(main.getState().items[0]!.use!.effects).toEqual([])
    expect(script.getState().items[0]!.use!.effects).toEqual([])
    expect(coordinator.redo()).toBe(true)
    expectPrivateScript(main, script)
  })

  test('删除私有正文与 shell ref 也是一次可撤销的成对动作', async () => {
    const { shell, scriptState } = await projectHistory()
    const main = new EditSession(shell)
    const script = new ScriptEditSession(scriptState)
    const coordinator = new EditorHistoryCoordinator(main, script)
    coordinator.dispatch(new AddItemPrivateScriptCommand('private', '私有正文'), shellCommand())
    coordinator.dispatch(
      new DeleteItemPrivateScriptCommand('private', 'use', 'use'),
      new UpdateItemCommand('private', {
        use: { target: 'scene', consuming: true, effects: [] },
      }),
    )
    expect(main.getState().items[0]!.use!.effects).toEqual([])
    expect(script.getState().items[0]!.use!.effects).toEqual([])

    expect(coordinator.undo()).toBe(true)
    expectPrivateScript(main, script)
    expect(coordinator.redo()).toBe(true)
    expect(main.getState().items[0]!.use!.effects).toEqual([])
    expect(script.getState().items[0]!.use!.effects).toEqual([])
  })

  test('主会话准备失败时两个会话都不提交', async () => {
    const { shell, scriptState } = await projectHistory()
    const main = new EditSession(shell)
    const script = new ScriptEditSession(scriptState)
    const coordinator = new EditorHistoryCoordinator(main, script)
    expect(() =>
      coordinator.dispatch(
        new AddItemPrivateScriptCommand('private', '私有正文'),
        new FailingMainCommand(),
      ),
    ).toThrow('main history prepare failed')
    expect(main.getState().items[0]!.use!.effects).toEqual([])
    expect(script.getState().items[0]!.use!.effects).toEqual([])
    expect(main.canUndo()).toBe(false)
    expect(script.canUndo()).toBe(false)
    expect(main.redo()).toBe(false)
    expect(script.redo()).toBe(false)
    expect(main.isDirty()).toBe(false)
    expect(script.isDirty()).toBe(false)
  })

  test('配对撤销后任一侧新分支会清除另一侧孤儿 redo，不能重生半状态', async () => {
    const { shell, scriptState } = await projectHistory()
    const main = new EditSession(shell)
    const script = new ScriptEditSession(scriptState)
    const coordinator = new EditorHistoryCoordinator(main, script)
    coordinator.dispatch(new AddItemPrivateScriptCommand('private', '私有正文'), shellCommand())
    expect(coordinator.undo()).toBe(true)
    main.dispatch(new UpdateItemCommand('private', { name: '新历史分支' }))

    expect(coordinator.redo()).toBe(false)
    expect(script.redo()).toBe(false)
    expect(script.getState().items[0]!.use!.effects).toEqual([])
    expect(main.getState().items[0]!.name).toBe('新历史分支')
  })
})
