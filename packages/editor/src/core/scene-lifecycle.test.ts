import type { AuthorCommand, AuthorSceneDef } from '@type-pal/content'
import { collectCommandTargetReferences } from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import { sceneGuardFixture, stageFlow } from './__tests__/scene-reference-fixture.js'
import {
  AddEntityCommand,
  AddSceneCommand,
  DeleteSceneCommand,
  DuplicateSceneCommand,
  SceneInUseError,
  UpdateSceneNameCommand,
} from './commands.js'
import type { EditorState } from './edit-session.js'
import {
  collectCurrentProjectReferenceIndex,
  createCurrentProjectReferenceIndexProvider,
} from './project-reference-adapters.js'
import {
  AddSceneDefinitionCommand,
  AddSceneEntityDefinitionCommand,
  DeleteSceneDefinitionCommand,
  DuplicateSceneDefinitionCommand,
  type ScriptEditorState,
} from './script-editor.js'

const commands: AuthorCommand[] = [
  {
    kind: 'branch',
    cond: { kind: 'currentScene', scene: 'start' },
    then: [
      { kind: 'hideEntity', target: { scene: 'start', entity: 'zone' }, ticks: 1 },
      { kind: 'loadScene', scene: 'start', entryId: 'door' },
    ],
    else: [{ kind: 'loadScene', scene: 'target' }],
  },
]

function lifecycleFixture() {
  return sceneGuardFixture(stageFlow(commands), 'trigger', (scene) => {
    scene.entries = { door: { label: '门', pos: { ...scene.entry.pos } } }
  })
}

describe('scene lifecycle across main/script sessions', async () => {
  test('create immediately accepts entity editing and is one paired undo/redo unit', async () => {
    const { main, script, history: coordinator } = await lifecycleFixture()
    const blank = {
      id: 'created',
      mapId: 'start',
      entry: structuredClone(main.getState().scenes[0]!.entry),
      entities: [],
    } satisfies AuthorSceneDef
    coordinator.dispatch(
      new AddSceneDefinitionCommand(blank),
      new AddSceneCommand(
        { id: 'created', name: '新场景', path: 'content/scenes/created.json' },
        blank,
      ),
    )
    coordinator.dispatch(
      new AddSceneEntityDefinitionCommand('created', {
        id: 'zone',
        zone: true,
        pos: { col: 1, row: 1, height: 0 },
      }),
      new AddEntityCommand('created', {
        id: 'zone',
        zone: true,
        pos: { col: 1, row: 1, height: 0 },
      }),
    )
    expect(main.getState().scenes.find((scene) => scene.id === 'created')?.entities).toHaveLength(1)
    expect(script.getState().scenes.find((scene) => scene.id === 'created')?.entities).toHaveLength(
      1,
    )
    expect(coordinator.undo()).toBe(true)
    expect(coordinator.undo()).toBe(true)
    expect(main.getState().sceneIndex.scenes.map((entry) => entry.id)).not.toContain('created')
    expect(coordinator.redo()).toBe(true)
    expect(coordinator.redo()).toBe(true)
    expect(script.getState().scenes.find((scene) => scene.id === 'created')?.entities).toHaveLength(
      1,
    )
  })

  test('copy rewrites only self scene targets, preserves local ids/external targets and input', async () => {
    const { main, script, history: coordinator } = await lifecycleFixture()
    const original = () => script.getStateSnapshot().scenes.find((scene) => scene.id === 'start')
    const before = structuredClone(original())
    coordinator.dispatch(
      new DuplicateSceneDefinitionCommand('start', 'copy'),
      new DuplicateSceneCommand('start', {
        id: 'copy',
        name: '来源场景 副本',
        path: 'content/scenes/copy.json',
      }),
    )
    const copied = script.getState().scenes.find((scene) => scene.id === 'copy')!
    const targets = collectCommandTargetReferences(copied, 'copy').map(({ target }) => target)
    expect(targets).toEqual([
      { kind: 'scene', id: 'copy' },
      { kind: 'entity', sceneId: 'copy', entityId: 'zone' },
      { kind: 'scene', id: 'copy' },
      { kind: 'scene-entry', sceneId: 'copy', entryId: 'door' },
      { kind: 'scene', id: 'target' },
    ])
    expect(copied.entities[0]?.id).toBe('zone')
    expect(copied.entries?.door).toEqual(before?.entries?.door)
    expect(original()).toEqual(before)
    expect(main.getState().sceneIndex.scenes.at(-1)).toEqual({
      id: 'copy',
      name: '来源场景 副本',
      path: 'content/scenes/copy.json',
    })
    expect(coordinator.undo()).toBe(true)
    expect(main.getState().scenes.some((scene) => scene.id === 'copy')).toBe(false)
    expect(coordinator.redo()).toBe(true)
    expect(script.getState().scenes.some((scene) => scene.id === 'copy')).toBe(true)
  })

  test('rename changes only directory metadata and remains undoable', async () => {
    const { main } = await sceneGuardFixture()
    const beforeScene = main.getState().scenes[0]
    expect(main.dispatch(new UpdateSceneNameCommand('start', '客栈'))).toBe(true)
    expect(main.getState().sceneIndex.scenes[0]?.name).toBe('客栈')
    expect(main.getState().scenes[0]).toBe(beforeScene)
    expect(main.undo()).toBe(true)
    expect(main.getState().sceneIndex.scenes[0]?.name).toBe('起始场景')
  })

  test('delete excludes copied self sources, tracks physical path and rechecks live blockers', async () => {
    const { main, script, history: coordinator } = await lifecycleFixture()
    let authorWithNewEntry: EditorState | undefined
    const scriptReferences = (canonical: ScriptEditorState) =>
      collectCurrentProjectReferenceIndex(authorWithNewEntry ?? main.getState(), canonical)
    const mainReferences = createCurrentProjectReferenceIndexProvider(() =>
      script.getStateSnapshot(),
    )
    coordinator.dispatch(
      new DuplicateSceneDefinitionCommand('start', 'copy'),
      new DuplicateSceneCommand('start', {
        id: 'copy',
        name: '副本',
        path: 'content/authored/copy.json',
      }),
    )
    main.markSaved()
    script.markSaved()
    coordinator.dispatch(
      new DeleteSceneDefinitionCommand('copy', scriptReferences),
      new DeleteSceneCommand('copy', mainReferences),
    )
    expect(main.getDeletedScenePaths()).toEqual(['content/authored/copy.json'])
    expect(coordinator.undo()).toBe(true)
    expect(main.getDeletedScenePaths()).toEqual([])

    // Exercise redo's defensive live lookup at its provider boundary without mutating history.
    const author = main.getState()
    const entry = author.manifest.entryPoints[0]!
    authorWithNewEntry = {
      ...author,
      manifest: {
        ...author.manifest,
        entryPoints: [
          ...author.manifest.entryPoints,
          { ...entry, id: 'copy-entry', scene: 'copy' },
        ],
      },
    }
    const beforeRedo = coordinator.getVersion()
    expect(coordinator.canRedo()).toBe(true)
    expect(() => coordinator.redo()).toThrow(/仍有 1 个外部引用/)
    expect(coordinator.getVersion()).toBe(beforeRedo)
    expect(main.getState().scenes.some((scene) => scene.id === 'copy')).toBe(true)
    expect(script.getState().scenes.some((scene) => scene.id === 'copy')).toBe(true)
  })

  test('entry-point scene is blocked by the same current ED-3 oracle', async () => {
    const { main } = await sceneGuardFixture()
    expect(() =>
      main.dispatch(new DeleteSceneCommand('start', collectCurrentProjectReferenceIndex)),
    ).toThrow(SceneInUseError)
    expect(main.canUndo()).toBe(false)
    expect(main.getState().scenes.map(({ id }) => id)).toEqual(['start', 'target'])
  })
})
