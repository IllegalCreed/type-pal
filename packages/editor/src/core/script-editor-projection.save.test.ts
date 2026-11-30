import type { AuthorItemData, AuthorSceneDef, RuntimeHostileBehavior } from '@type-pal/content'
import { fsaSource, loadAllAuthorScenes, loadCurrentProjectFrom } from '@type-pal/reforge'
import { describe, expect, test, vi } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { battleTrialProjectFiles } from './__tests__/battle-trial-project.js'
import { UpdateEntityCommand, UpdateItemCommand } from './commands.js'
import { EditSession } from './edit-session.js'
import { EditorHistoryCoordinator } from './editor-history-coordinator.js'
import { openLocalProject } from './open-local.js'
import { serializeProjectWithMapCopies, toEditorState } from './project-io.js'
import { captureEditorSaveSnapshot, serializeEditorSaveSnapshot } from './project-save-snapshot.js'
import {
  DeleteSceneHookCommand,
  type ScriptEditorState,
  ScriptEditSession,
  SetEntityHostileOnLoseCommand,
} from './script-editor.js'
import {
  mergeEditorProjectionWithCurrentAuthorState,
  projectActiveScriptEditorState,
  projectCurrentAuthorReferenceSlices,
} from './script-editor-projection.js'
import { buildBlankProject } from './seed.js'

async function projectFixture(surface: 'lowered' | 'canonical') {
  const files = await buildBlankProject('history-save-guard')
  const item: AuthorItemData = {
    id: 'history-item',
    name: 'history.item',
    desc: [],
    buyPrice: 0,
    sellPrice: 0,
    sellable: false,
    use: {
      target: 'scene',
      consuming: true,
      effects: [{ kind: 'itemPrivateScript', script: { id: 'use', label: '使用', body: [] } }],
    },
  }
  files['content/items.json'] = [item]
  files['content/locale.json'] = {
    ...(files['content/locale.json'] as object),
    'history.item': '测试物品',
  }
  const disk = memoryAuthorDirectory(files)
  const source = fsaSource(disk.dir)
  const project = await loadCurrentProjectFrom(source)
  const scenes = await loadAllAuthorScenes(project)
  let shell = toEditorState(project, scenes, {}, {}, [])
  const canonical: ScriptEditorState = {
    scenes,
    items: project.authorContent.items,
    sharedScripts: project.authorContent.sharedScripts,
  }
  expect(shell.items[0]!.use!.effects[0]).toMatchObject({ kind: 'itemPrivateScript' })
  if (surface === 'lowered') {
    // ItemTab 当前配对命令仍可生成这个内部引用；不是 loader 输出形态。
    shell = new UpdateItemCommand('history-item', {
      use: {
        target: 'scene',
        consuming: true,
        effects: [
          {
            kind: 'runScript',
            script: { chunk: '__author-item-private-runtime', id: 'history-item' },
          },
        ],
      },
    }).apply(shell)
  }
  return { shell, canonical, source, disk }
}

describe.each(['lowered', 'canonical'] as const)('save completeness: %s reference', (surface) => {
  test.each([
    'item absent',
    'script absent',
    'body absent',
  ] as const)('rejects %s before serialization reads, without breaking UI projection', async (missing) => {
    const { shell, canonical, source, disk } = await projectFixture(surface)
    const broken = structuredClone(canonical)
    if (missing === 'item absent') broken.items = []
    else if (missing === 'script absent') broken.items[0]!.use!.effects = []
    else {
      const effect = broken.items[0]!.use!.effects[0]!
      if (effect.kind !== 'itemPrivateScript') throw new Error('fixture has no private script')
      Reflect.deleteProperty(effect.script, 'body')
    }
    const before = structuredClone({ shell, broken })
    const read = vi.spyOn(source, 'readText')
    await expect(
      (async () =>
        serializeProjectWithMapCopies(
          mergeEditorProjectionWithCurrentAuthorState(broken, shell),
          source,
        ))(),
    ).rejects.toThrow(/history-item.*use.*正文缺失/)
    expect(read).not.toHaveBeenCalled()
    expect({ shell, broken }).toEqual(before)
    expect(disk.changes).toEqual({ creates: [], closes: [], removes: [] })
    expect(() => projectActiveScriptEditorState(broken, shell.items)).not.toThrow()
    expect(() => projectCurrentAuthorReferenceSlices(broken, shell)).not.toThrow()
    // 同一输入恢复合法正文后必须可保存/正式重开，空正文不是缺席。
    const output = await serializeProjectWithMapCopies(
      mergeEditorProjectionWithCurrentAuthorState(canonical, shell),
      source,
    )
    const reopened = await loadCurrentProjectFrom(fsaSource(memoryAuthorDirectory(output).dir))
    expect(reopened.authorContent.items[0]!.use!.effects).toEqual(canonical.items[0]!.use!.effects)
  })

  test('unreferenced canonical record is not resurrected or rejected at save', async () => {
    const { shell, canonical, source } = await projectFixture(surface)
    shell.items[0]!.use!.effects = []
    const output = await serializeProjectWithMapCopies(
      mergeEditorProjectionWithCurrentAuthorState(canonical, shell),
      source,
    )
    const reopened = await loadCurrentProjectFrom(fsaSource(memoryAuthorDirectory(output).dir))
    expect(reopened.authorContent.items[0]!.use!.effects).toEqual([])
  })
})

async function sceneAuthoring() {
  const files = await battleTrialProjectFiles()
  const scene: AuthorSceneDef = {
    id: 'start',
    mapId: 'start',
    entry: { pos: { col: 12, row: 0, height: 0 }, facing: 'down' },
    entities: [
      {
        id: 'guard',
        sprite: 'hero',
        pos: { col: 13, row: 1, height: 0 },
        hostile: {
          enemyTeamId: 'practice',
          onVictory: { kind: 'remove' },
          onPlayerFlee: { kind: 'remain' },
          onLose: [{ kind: 'wait', ms: 200 }],
        },
      },
    ],
    hooks: {
      onEnter: {
        variants: {
          greet: {
            label: '来客',
            order: 0,
            flow: {
              kind: 'stages',
              initial: 'main',
              stages: [{ id: 'main', body: [{ kind: 'wait', ms: 100 }] }],
            },
          },
        },
      },
    },
  }
  files['content/scenes/start.json'] = scene
  const opened = await openLocalProject(memoryAuthorDirectory(files).dir)
  const main = new EditSession(
    toEditorState(opened.project, opened.scenes, {}, {}, opened.stamps, opened.battleSimulator),
  )
  const script = new ScriptEditSession({
    scenes: opened.scenes,
    items: opened.project.authorContent.items,
    sharedScripts: opened.project.authorContent.sharedScripts,
  })
  const history = new EditorHistoryCoordinator(main, script)
  async function savedScene() {
    const serialized = await serializeEditorSaveSnapshot(
      captureEditorSaveSnapshot(main, script),
      opened.project.source,
    )
    const reopened = await openLocalProject(memoryAuthorDirectory(serialized).dir)
    return reopened.scenes.find(({ id }) => id === scene.id)
  }
  return { main, script, history, savedScene }
}

test('reopening preserves the removal of the last scene entry variant', async () => {
  const { script, history, savedScene } = await sceneAuthoring()
  script.dispatch(new DeleteSceneHookCommand('start', 'onEnter', 'greet'))
  expect(script.getState().scenes[0]?.hooks).toBeUndefined()
  expect(await savedScene()).not.toHaveProperty('hooks')
  expect(history.undo()).toBe(true)
  expect((await savedScene())?.hooks?.onEnter?.variants.greet?.label).toBe('来客')
})

test('reopening preserves the removal of an authored defeat script', async () => {
  const { script, history, savedScene } = await sceneAuthoring()
  script.dispatch(new SetEntityHostileOnLoseCommand({ scene: 'start', entity: 'guard' }, undefined))
  expect(script.getState().scenes[0]?.entities[0]?.hostile).not.toHaveProperty('onLose')
  expect((await savedScene())?.entities[0]?.hostile).toEqual({
    enemyTeamId: 'practice',
    onVictory: { kind: 'remove' },
    onPlayerFlee: { kind: 'remain' },
  })
  expect(history.undo()).toBe(true)
  expect((await savedScene())?.entities[0]?.hostile?.onLose).toEqual([{ kind: 'wait', ms: 200 }])
})

test('reopening keeps the editor victory and retreat policies along with the author defeat script', async () => {
  const { main, savedScene } = await sceneAuthoring()
  const hostile = {
    enemyTeamId: 'practice',
    onVictory: { kind: 'hide', ticks: 40 },
    onPlayerFlee: { kind: 'suspend', ticks: 17 },
  } satisfies RuntimeHostileBehavior
  main.dispatch(new UpdateEntityCommand('start', 'guard', { hostile }))
  expect((await savedScene())?.entities[0]?.hostile).toEqual({
    ...hostile,
    onLose: [{ kind: 'wait', ms: 200 }],
  })
})
