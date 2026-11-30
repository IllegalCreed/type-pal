import { type CurrentManifest, parseStampTemplates } from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import {
  BATTLE_SIMULATOR_PATH,
  type BattleSimulatorLibrary,
  emptyBattleSimulatorLibrary,
  parseBattleSimulatorLibrary,
} from './battle-simulator-library.js'
import type { EditorState } from './edit-session.js'
import { openLocalProject } from './open-local.js'
import { serializeProject, toEditorState } from './project-io.js'
import { buildBlankProject } from './seed.js'

async function openAuthorTables() {
  const disk = memoryAuthorDirectory(await buildBlankProject('author-tables'))
  const opened = await openLocalProject(disk.dir)
  return {
    state: toEditorState(opened.project, opened.scenes, {}, {}, opened.stamps),
  }
}

/** 合法图章模板（2×1 surface，单瓦片实例，锚在原点）。 */
function legalStamp(id: string) {
  const tiles = [
    [0, null],
    [null, null],
  ]
  const sources = [
    [0, null],
    [null, null],
  ]
  return {
    id,
    name: id,
    origin: 'authored' as const,
    anchor: { row: 0, col: 0 },
    width: 2,
    height: 1,
    tilesetRefs: ['starter'],
    layers: [{ id: 'floor', name: '地板', tiles, sources }],
    collision: [
      [0, null],
      [null, null],
    ],
  }
}

/** 合法非空战斗模拟器库（ally 预设空成员草案）。 */
function libraryWithAlly(id: string): BattleSimulatorLibrary {
  return {
    kind: 'type-pal-battle-simulator',
    version: 1,
    allies: [{ id, name: id, description: '说明', config: { members: [] } }],
    enemies: [],
    bags: [],
    plans: [],
  }
}

describe('author table serialization', () => {
  test('nonempty stamps require a manifest path', async () => {
    const { state } = await openAuthorTables()
    const content = { ...state.manifest.content }
    delete content.stamps
    const unregistered: EditorState = {
      ...state,
      stamps: [legalStamp('stamp-a')],
      manifest: { ...state.manifest, content },
    }
    expect(() => serializeProject(unregistered)).toThrow(
      'serializeProject: 项目有图章模板但 manifest.content.stamps 未登记',
    )
  })

  test('a registered stamp table is written to its declared path and can be parsed again', async () => {
    const { state } = await openAuthorTables()
    const stamped: EditorState = {
      ...state,
      stamps: [legalStamp('stamp-round')],
      manifest: {
        ...state.manifest,
        content: { ...state.manifest.content, stamps: 'content/stamps.json' },
      },
    }
    const files = serializeProject(stamped)
    expect(parseStampTemplates(files['content/stamps.json'] as string)).toEqual(stamped.stamps)
  })

  test('only a nonempty battle trial library is written to its reserved file', async () => {
    const { state } = await openAuthorTables()
    const files = serializeProject({ ...state, battleSimulator: libraryWithAlly('ally-p') })
    expect(
      parseBattleSimulatorLibrary(files[BATTLE_SIMULATOR_PATH]).allies.map((entry) => entry.id),
    ).toEqual(['ally-p'])
    const emptyFiles = serializeProject({
      ...state,
      battleSimulator: emptyBattleSimulatorLibrary(),
    })
    expect(Object.keys(emptyFiles)).not.toContain(BATTLE_SIMULATOR_PATH)
  })

  test('two author tables cannot claim the same output path', async () => {
    const { state } = await openAuthorTables()
    const clashed: EditorState = {
      ...state,
      manifest: {
        ...state.manifest,
        content: {
          ...state.manifest.content,
          items: 'content/dup.json',
          skills: 'content/dup.json',
        },
      },
    }
    expect(() => serializeProject(clashed)).toThrow(
      'serializeProject: 输出路径冲突 "content/dup.json"（内容表 skills / 内容表 items）',
    )
  })

  test('a project without a map index path cannot be serialized', async () => {
    const { state } = await openAuthorTables()
    const content = { ...state.manifest.content }
    delete content.maps
    const mapless: EditorState = {
      ...state,
      manifest: { ...state.manifest, content },
    }
    expect(() => serializeProject(mapless)).toThrow(
      'serializeProject: 项目缺 manifest.content.maps',
    )
  })

  test('a registered but empty enemy table is still written', async () => {
    const { state } = await openAuthorTables()
    const withoutEnemies: EditorState = {
      ...state,
      enemies: undefined,
      manifest: {
        ...state.manifest,
        content: { ...state.manifest.content, enemies: 'content/enemies.json' },
      },
    }
    expect(serializeProject(withoutEnemies)['content/enemies.json']).toEqual([])
  })
})

describe('author state projection', () => {
  test('editing a trial preset does not mutate the imported library', async () => {
    const disk = memoryAuthorDirectory(await buildBlankProject('preview-library-projection'))
    const { project, scenes, stamps } = await openLocalProject(disk.dir)
    const raw = libraryWithAlly('ally-raw')
    const state = toEditorState(project, scenes, {}, {}, stamps, raw)
    expect(state.battleSimulator!.allies[0]!.config).toEqual({ members: [] })
    expect(state.battleSimulator!.allies[0]!.config).not.toBe(raw.allies[0]!.config)
    state.battleSimulator!.allies[0]!.config.members.push({
      actorId: 'hero',
      stats: {},
      equipment: {},
      skills: { kind: 'inherit' },
      hp: { kind: 'full' },
      mp: { kind: 'full' },
    })
    expect(raw.allies[0]!.config.members).toEqual([])
  })

  test('projection preserves the author order of numeric poison IDs and owns the scene index', async () => {
    const files = await buildBlankProject('ordered-poisons')
    const manifest = files['manifest.json'] as CurrentManifest
    const path = 'content/poisons.json'
    manifest.content.poisons = path
    const poisonIds = [521, 511]
    files[path] = poisonIds.map((id) => ({
      id,
      name: `Poison ${id}`,
      curability: 'common',
      color: 0,
    }))
    const { project, scenes, stamps } = await openLocalProject(memoryAuthorDirectory(files).dir)
    const state = toEditorState(project, scenes, {}, {}, stamps)
    expect(serializeProject(state)[path]).toEqual(files[path])

    const sourceName = project.sceneIndex.scenes[0]!.name
    state.sceneIndex.scenes[0]!.name = 'edited label'
    expect(project.sceneIndex.scenes[0]?.name).toBe(sourceName)
  })
})
