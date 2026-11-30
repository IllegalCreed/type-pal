import {
  type AuthorSceneDef,
  type AuthorScriptFlow,
  type SpriteActionBinding,
  validateAuthorScenes,
} from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { openLocalProject } from './open-local.js'
import { toEditorState } from './project-io.js'
import type { ScriptEditorState } from './script-editor.js'
import {
  mergeEditorProjectionWithCurrentAuthorState,
  projectCurrentAuthorReferenceSlices,
} from './script-editor-projection.js'
import { buildBlankProject } from './seed.js'

const animation = (action: string): SpriteActionBinding => ({
  sprite: 'hero',
  action,
  loop: false,
})
const flow: AuthorScriptFlow = {
  kind: 'stages',
  initial: 'main',
  stages: [{ id: 'main', body: [] }],
}
const start: AuthorSceneDef = {
  id: 'start',
  mapId: 'start',
  entry: { pos: { col: 12, row: 0, height: 0 }, facing: 'down' },
  entities: [],
}
const authorEntity: AuthorSceneDef['entities'][number] = {
  id: 'sentinel',
  actor: 'hero',
  pos: { col: 12, row: 0, height: 0 },
  initialPage: 'first',
  pages: [
    { id: 'first', label: '首页', animation: animation('author-first') },
    { id: 'second', label: '次页', animation: animation('author-second') },
  ],
  hostile: {
    enemyTeamId: 'author-team',
    onLose: [{ kind: 'wait', ms: 100 }],
    onVictory: { kind: 'hide', ticks: 9 },
    onPlayerFlee: { kind: 'remain' },
  },
}

async function fixture() {
  const base = await openLocalProject(
    memoryAuthorDirectory(await buildBlankProject('author-projection-boundaries')).dir,
  )
  // The loader supplies the current project shell. Replace its scene with separately
  // validated working copies to vary ownership of one entity without replacing IO.
  const shellScene: AuthorSceneDef = {
    ...start,
    entities: [
      {
        id: 'sentinel',
        actor: 'hero',
        pos: { col: 13, row: 1, height: 0 },
        initialPage: 'first',
        pages: [{ id: 'first', label: '首页', animation: animation('shell-first') }],
        hostile: {
          enemyTeamId: 'shell-team',
          onLose: 'gameOver',
          onVictory: { kind: 'remove' },
          onPlayerFlee: { kind: 'suspend', ticks: 3 },
        },
      },
    ],
  }
  const shell = toEditorState(base.project, validateAuthorScenes([shellScene]), {}, {}, base.stamps)
  const canonical: ScriptEditorState = {
    scenes: validateAuthorScenes([
      {
        ...start,
        entities: [structuredClone(authorEntity)],
        hooks: { onEnter: { variants: { main: { label: '入场', order: 0, flow } } } },
      },
    ]),
    items: base.project.authorContent.items,
    sharedScripts: base.project.authorContent.sharedScripts,
  }
  return { shell, canonical, shellScene }
}

describe('author scene projection boundaries', () => {
  test('the author session owns pages and defeat scripts, while encounter policies come from the shell', async () => {
    const { shell, canonical, shellScene } = await fixture()
    const scenes = () =>
      validateAuthorScenes(projectCurrentAuthorReferenceSlices(canonical, shell).scenes)
    const entity = scenes()[0]!.entities[0]!
    expect(entity.pos).toEqual({ col: 13, row: 1, height: 0 })
    expect(entity.pages).toEqual([
      { id: 'first', label: '首页', animation: animation('author-first') },
      { id: 'second', label: '次页', animation: animation('author-second') },
    ])
    expect(entity.hostile).toEqual({
      enemyTeamId: 'shell-team',
      onLose: [{ kind: 'wait', ms: 100 }],
      onVictory: { kind: 'remove' },
      onPlayerFlee: { kind: 'suspend', ticks: 3 },
    })
    delete shellScene.entities[0]!.pages![0]!.animation
    expect(scenes()[0]!.entities[0]!.pages).toEqual([
      { id: 'first', label: '首页', animation: animation('author-first') },
      { id: 'second', label: '次页', animation: animation('author-second') },
    ])
  })

  test('removed shell hostility is not revived, and projected nested data is detached', async () => {
    const { shell, canonical, shellScene } = await fixture()
    delete shellScene.entities[0]!.hostile
    const before = structuredClone({ scenes: shell.scenes, canonical })
    const result = validateAuthorScenes(
      projectCurrentAuthorReferenceSlices(canonical, shell).scenes,
    )
    expect(result[0]!.entities[0]).not.toHaveProperty('hostile')
    expect(result[0]!.hooks?.onEnter?.variants.main?.label).toBe('入场')
    result[0]!.hooks!.onEnter!.variants.main!.label = '修改派生副本'
    result[0]!.entities[0]!.pos.col = 9
    expect({ scenes: shell.scenes, canonical }).toEqual(before)
  })

  test('a shell-only new encounter can use game over; unregistered custom defeat commands are refused', async () => {
    const { shell, canonical, shellScene } = await fixture()
    delete shellScene.entities[0]!.initialPage
    delete shellScene.entities[0]!.pages
    const withoutEntity = { ...canonical, scenes: [{ ...start, entities: [] }] }
    const gameOver = mergeEditorProjectionWithCurrentAuthorState(withoutEntity, shell)
    expect(validateAuthorScenes(gameOver.scenes)[0]!.entities[0]!.hostile?.onLose).toBe('gameOver')
    shellScene.entities[0]!.hostile!.onLose = [{ kind: 'wait', ms: 1 }]
    expect(() => mergeEditorProjectionWithCurrentAuthorState(withoutEntity, shell)).toThrow(
      'mergeEditorProjectionWithCurrentAuthorState: 新实体 start/sentinel 含未登记 hostile.onLose',
    )
  })
})
