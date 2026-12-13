import {
  type AuthorSceneDef,
  type AuthorScriptLibrary,
  CONTENT_VERSION,
  CURRENT_PROJECT_MINIMUM_SAVE_VERSION,
  type ItemData,
  type MigrationDiagnostic,
  resolveAuthorDialogueTree,
} from '@type-pal/content'
import { fsaSource, loadAllAuthorScenes, loadCurrentProjectFrom } from '@type-pal/reforge'
import { loadProjectMapById } from '@type-pal/reforge/author-io'
import { afterEach, expect, test, vi } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { authorSaveStorage, memoryAuthorSaveStore } from './__tests__/author-save-store-fixture.js'
import { memoryWorkspaceRecords } from './__tests__/workspace-record-test-port.js'
import { EditSession } from './edit-session.js'
import { UpdateEntityCommand } from './entity-commands.js'
import { openLocalProject } from './open-local.js'
import {
  serializeProject,
  serializeProjectWithMapCopies,
  toEditorState,
  writeProject,
} from './project-io.js'
import { mergeEditorProjectionWithCurrentAuthorState } from './script-editor-projection.js'
import { buildBlankProject } from './seed.js'
import { createLocalWorkspaceContext } from './workspace-context.js'
import { authorizeFirstSaveTarget } from './workspace-persistence.js'

vi.mock('./author-save-store.js', async (original) =>
  memoryAuthorSaveStore(await original<typeof import('./author-save-store.js')>()),
)
afterEach(() => {
  authorSaveStorage.receipts.clear()
  vi.unstubAllGlobals()
})

async function blankState(id: string) {
  const files = await buildBlankProject(id)
  const disk = memoryAuthorDirectory(files)
  const opened = await openLocalProject(disk.dir)
  const state = toEditorState(opened.project, opened.scenes, {}, {}, opened.stamps)
  return { files, disk, opened, state }
}

test('entity names survive actual dual-session serialization and current loader reopening with references unchanged', async () => {
  const { opened, disk, files: seedFiles } = await blankState('named-entities')
  const initial = opened.scenes[0]!
  const target = { scene: initial.id, entity: 'e59' }
  const scene: AuthorSceneDef = {
    ...initial,
    entities: [
      {
        id: 'e59',
        label: '原名',
        actor: 'hero',
        pos: { col: 1, row: 2, height: 0 },
        behaviors: {
          auto: {
            walk: {
              label: '进房',
              order: 0,
              flow: {
                kind: 'stages',
                initial: 'walk',
                stages: [
                  {
                    id: 'walk',
                    label: '走到房门',
                    body: [
                      {
                        kind: 'moveEntity',
                        target,
                        to: { col: 2, row: 2, height: 0 },
                        speed: 'slow',
                      },
                      { kind: 'setEntityState', target, state: 0 },
                    ],
                    next: { kind: 'complete' },
                  },
                ],
              },
            },
          },
        },
      },
      { id: 'e60', label: '苗人头领', sprite: 'hero', pos: { col: 1, row: 3, height: 0 } },
      { id: 'zone', zone: true, pos: { col: 1, row: 4, height: 0 } },
    ],
  }
  const session = new EditSession(toEditorState(opened.project, [scene], {}, {}, []))
  const author = {
    scenes: [scene],
    items: opened.project.authorContent.items,
    sharedScripts: opened.project.authorContent.sharedScripts,
  }
  session.dispatch(new UpdateEntityCommand(initial.id, 'e59', { label: '苗人头领' }))
  session.dispatch(new UpdateEntityCommand(initial.id, 'zone', { label: '进房触发区' }))
  const merged = mergeEditorProjectionWithCurrentAuthorState(author, session.getState())
  const files = await serializeProjectWithMapCopies(merged, fsaSource(disk.dir))
  memoryWorkspaceRecords().install()
  const output = memoryAuthorDirectory()
  const workspace = createLocalWorkspaceContext('named-entities', 'blank-project')
  await writeProject(await authorizeFirstSaveTarget(workspace, output.dir), {
    ...seedFiles,
    ...files,
  })
  expect(output.json('.type-pal/save-state.json').phase).toBe('committed')
  const reopened = await loadCurrentProjectFrom(fsaSource(output.dir))
  const saved = (await loadAllAuthorScenes(reopened))[0]!
  expect(saved.entities.map((entity) => ({ id: entity.id, label: entity.label }))).toEqual([
    { id: 'e59', label: '苗人头领' },
    { id: 'e60', label: '苗人头领' },
    { id: 'zone', label: '进房触发区' },
  ])
  expect(saved.entities[0]!.behaviors).toEqual(scene.entities[0]!.behaviors)
  expect(saved.entities[0]).toMatchObject({ actor: 'hero' })
  expect(reopened.manifest.contentVersion).toBe(CONTENT_VERSION)
  expect(reopened.manifest.minimumSaveVersion).toBe(CURRENT_PROJECT_MINIMUM_SAVE_VERSION)
})

test('named steps survive canonical scene serialization and real current loader reopening', async () => {
  const { opened, disk } = await blankState('named-steps')
  const scene: AuthorSceneDef = {
    ...opened.scenes[0]!,
    hooks: {
      onEnter: {
        initial: 'opening',
        variants: {
          opening: {
            label: '开场',
            order: 0,
            flow: {
              kind: 'stages',
              initial: 'first',
              stages: [
                { id: 'first', label: '首次交谈', body: [], next: 'repeat' },
                { id: 'repeat', label: '首次交谈', body: [] },
                { id: 'unnamed', body: [], next: { kind: 'complete' } },
              ],
            },
          },
        },
      },
    },
  }
  const state = toEditorState(opened.project, [scene], {}, {}, [])
  const files = await serializeProjectWithMapCopies(state, fsaSource(disk.dir))
  const output = memoryAuthorDirectory(structuredClone(files))
  const reopened = await loadCurrentProjectFrom(fsaSource(output.dir))
  const scenes = await loadAllAuthorScenes(reopened)
  expect(scenes[0]?.hooks).toEqual(scene.hooks)
  expect(reopened.manifest.contentVersion).toBe(CONTENT_VERSION)
  expect(reopened.manifest.minimumSaveVersion).toBe(CURRENT_PROJECT_MINIMUM_SAVE_VERSION)
})

test('nested confirmation, named loop control and shared returns survive current author serialization', async () => {
  const { opened, disk } = await blankState('structured-steps')
  const sharedScripts: AuthorScriptLibrary = {
    'local-return': {
      name: '局部等待',
      self: 'none',
      body: [{ kind: 'wait', ms: 50 }, { kind: 'returnScript' }, { kind: 'wait', ms: 999 }],
    },
  }
  const scene: AuthorSceneDef = {
    ...opened.scenes[0]!,
    hooks: {
      onEnter: {
        initial: 'opening',
        variants: {
          opening: {
            label: '开场选择',
            order: 0,
            flow: {
              kind: 'stages',
              initial: 'choose',
              stages: [
                {
                  id: 'choose',
                  label: '确认与重试',
                  body: [
                    { kind: 'wait', ms: 100, alignWorldCadence: true },
                    {
                      kind: 'repeat',
                      id: 'attempt',
                      label: '外层重试',
                      count: 3,
                      body: [
                        {
                          kind: 'confirm',
                          onYes: [
                            {
                              kind: 'loop',
                              mode: 'until',
                              cond: { kind: 'chance', percent: 50 },
                              body: [{ kind: 'continueLoop', loop: 'attempt' }],
                            },
                            { kind: 'callScript', script: 'local-return' },
                          ],
                          onNo: [{ kind: 'breakLoop' }],
                        },
                      ],
                    },
                    { kind: 'finishStep', next: { kind: 'stage', stage: 'repeat-talk' } },
                  ],
                },
                {
                  id: 'repeat-talk',
                  label: '后续复读',
                  body: [{ kind: 'finishStep', next: { kind: 'stay' } }],
                },
              ],
            },
          },
        },
      },
    },
  }
  const before = structuredClone({ scene, sharedScripts })
  const state = toEditorState(opened.project, [scene], {}, {}, [])
  state.sharedScripts = resolveAuthorDialogueTree(sharedScripts, {}, 'test.sharedScripts', {
    items: state.items,
  })
  const files = await serializeProjectWithMapCopies(state, fsaSource(disk.dir))
  const reopened = await loadCurrentProjectFrom(
    fsaSource(memoryAuthorDirectory(structuredClone(files)).dir),
  )
  expect((await loadAllAuthorScenes(reopened))[0]?.hooks).toEqual(scene.hooks)
  expect(reopened.authorContent.sharedScripts).toEqual(sharedScripts)
  expect({ scene, sharedScripts }).toEqual(before)
})

test('shared script bodies and self rules survive the current author format', async () => {
  const { state, disk } = await blankState('shared-scripts')
  const library: AuthorScriptLibrary = {
    'pause-scene': {
      name: '场景停顿',
      self: 'none',
      body: [{ kind: 'wait', ms: 100 }],
    },
  }
  state.sharedScripts = resolveAuthorDialogueTree(library, {}, 'shared-scripts', {
    items: state.items,
  })
  const files = await serializeProjectWithMapCopies(state, fsaSource(disk.dir))
  expect(files['content/shared-scripts.json']).toEqual(library)
  const reopened = await openLocalProject(memoryAuthorDirectory(files).dir)
  expect(reopened.project.authorContent.sharedScripts).toEqual(library)
})

test('the serializer refuses the retired content.scripts directory', async () => {
  const { state } = await blankState('retired-script-directory')
  state.manifest = {
    ...state.manifest,
    content: { ...state.manifest.content, scripts: 'content/scripts/' },
  }
  expect(() => serializeProject(state)).toThrow('当前 manifest 禁止 content.scripts')
})

test('a declared shared script registry cannot be omitted from the write set', async () => {
  const { state } = await blankState('missing-shared-scripts')
  expect(typeof state.manifest.content.sharedScripts).toBe('string')
  delete state.sharedScripts
  expect(() => serializeProject(state)).toThrow(
    'serializeProject: manifest 声明 sharedScripts 但 state.sharedScripts 缺失',
  )
})

test('a loaded working map replaces its old disk text in the save output', async () => {
  const { state, opened } = await blankState('ser-s02')
  const mapIndex = state.mapIndex
  expect(mapIndex.maps.length).toBeGreaterThan(0)
  const source = opened.project.source
  const mapId = mapIndex.maps[0]!.id
  const mapPath = mapIndex.maps[0]!.path

  const original = await source.readText(mapPath)
  const working = await loadProjectMapById(opened.project, mapId)
  // 修改工作副本使其与磁盘原文不同：改第一个图层名（formatProjectMap 逐层输出 name）。
  const layers = working.layers.map((layer, index) =>
    index === 0 ? { ...layer, name: `${layer.name}-已编辑` } : layer,
  )
  const edited = { ...working, layers }
  state.maps = { [mapId]: edited }
  const filesAfterEdit = await serializeProjectWithMapCopies(state, source)
  const output = filesAfterEdit[mapPath] as string
  expect(output).not.toBe(original) // 内存编辑胜出，而非 copy-through 原文
  expect(output).toContain('-已编辑')

  // 上游 validateMapIndex 拒绝地图资产路径覆盖 index（serializeProject 同文案分支为重叠护栏）。
  const poisoned = structuredClone(state.mapIndex)
  const mapIndexRel = state.manifest.content.maps!
  poisoned.maps[0]!.path = mapIndexRel
  state.mapIndex = poisoned
  expect(() => serializeProject(state)).toThrow(/不得覆盖 map index/)
})

test('saved migration diagnostics retain only unresolved item capabilities', async () => {
  const { state } = await blankState('migration-diagnostics')
  // blank 无物品 → 构造合法 ItemData（equip 具备、use 缺席）作为诊断目标。
  const item: ItemData = {
    id: 'test-sword',
    name: '测试剑',
    desc: [],
    buyPrice: 1,
    sellPrice: 1,
    sellable: false,
    equip: { slot: 'weapon', equipableBy: [], effects: [] },
  }
  state.items = [item]
  // blank manifest 未声明 migrationDiagnostics 路径 → 显式补声明构造合法当前形态。
  state.manifest = structuredClone(state.manifest)
  state.manifest.content.migrationDiagnostics = 'content/migration-diagnostics.json'
  const diagnostic = {
    id: 'missing-use',
    severity: 'warn',
    target: { domain: 'item', objectId: item.id, capability: 'use', label: '使用' },
    category: 'unsupported-command',
    reason: '旧版脚本命令暂未现代化',
    source: { kind: 'legacy-script', label: 'L_0001', address: 1 },
  } satisfies MigrationDiagnostic
  const repaired: MigrationDiagnostic = {
    ...diagnostic,
    id: 'implemented-equip',
    target: { ...diagnostic.target, capability: 'equip' },
  }
  state.migrationDiagnostics = { version: 1, diagnostics: [diagnostic, repaired] }
  const files = serializeProject(state)
  expect(files['content/migration-diagnostics.json']).toEqual({
    version: 1,
    diagnostics: [diagnostic],
  })
})

test('a blank project reopens with its declared tables and without extra optional table files', async () => {
  const { state, disk } = await blankState('registered-tables')
  const files = await serializeProjectWithMapCopies(state, fsaSource(disk.dir))
  const reopened = await openLocalProject(memoryAuthorDirectory(files).dir)
  const restored = toEditorState(reopened.project, reopened.scenes, {}, {}, reopened.stamps)

  expect(reopened.project.manifest).toEqual(state.manifest)
  expect(restored.actors).toEqual(state.actors)
  expect(restored.skills).toEqual(state.skills)
  expect(restored.sharedScripts).toEqual(state.sharedScripts)
  for (const optional of [
    'content/enemies.json',
    'content/enemy-teams.json',
    'content/battle-fields.json',
    'content/shops.json',
  ])
    expect(Object.hasOwn(files, optional)).toBe(false)
})
