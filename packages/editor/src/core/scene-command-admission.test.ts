import type { SceneDef } from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import { sceneGuardFixture } from './__tests__/scene-reference-fixture.js'
import type { EditorState } from './edit-session.js'
import type { CurrentProjectReferenceIndexProvider } from './project-reference-adapters.js'
import {
  AddSceneCommand,
  DeleteSceneCommand,
  DeleteSceneEntryCommand,
  DuplicateSceneCommand,
  UpdateSceneCommand,
  UpdateSceneNameCommand,
  UpsertSceneEntryCommand,
} from './scene-commands.js'

async function session() {
  const { main } = await sceneGuardFixture()
  return main
}

function copyShell(state: EditorState, id: string): SceneDef {
  const source = state.scenes.find((scene) => scene.id === 'start')
  if (!source) throw new Error('Fixture lacks its registered start scene')
  return { ...source, id }
}

const neverProvider: CurrentProjectReferenceIndexProvider = () => {
  throw new Error('引用索引不应在缺目标早退时被调用')
}

describe('scene command identity and transaction admission', async () => {
  test('UpdateScene 对缺场景 apply/invert 均零写；重复 apply 只捕获一次旧值', async () => {
    const main = await session()
    const base = main.getState()
    const command = new UpdateSceneCommand('ghost', { music: null })
    expect(command.apply(base)).toBe(base)
    expect(command.invert(base)).toBe(base)

    expect(main.dispatch(command)).toBe(false)
    expect(main.canUndo()).toBe(false)
    const initial = base.scenes.find(({ id }) => id === 'start')!
    const replacement = { ...initial.entry, facing: 'left' as const }
    const replay = new UpdateSceneCommand('start', { entry: replacement })
    const once = replay.apply(base)
    const twice = replay.apply(once)
    expect(twice.scenes[0]?.entry).toEqual(replacement)
    expect(replay.invert(twice).scenes[0]?.entry).toEqual(initial.entry)
  })

  test('UpsertSceneEntry 拒绝空 id；缺场景 apply/invert 零写', async () => {
    expect(
      () =>
        new UpsertSceneEntryCommand('start', '', {
          label: 'x',
          pos: { col: 0, row: 0, height: 0 },
        }),
    ).toThrow('落点 id 不能为空')
    const main = await session()
    const base = main.getState()
    const command = new UpsertSceneEntryCommand('ghost', 'door', {
      label: '门',
      pos: { col: 1, row: 1, height: 0 },
    })
    expect(command.apply(base)).toBe(base)
    expect(command.invert(base)).toBe(base)
  })

  test('DeleteSceneEntry 缺场景或缺落点时先于引用索引早退', async () => {
    const main = await session()
    const base = main.getState()
    const missingScene = new DeleteSceneEntryCommand('ghost', 'door', neverProvider)
    expect(missingScene.apply(base)).toBe(base)
    const missingEntry = new DeleteSceneEntryCommand('start', 'nope', neverProvider)
    expect(missingEntry.apply(base)).toBe(base)
  })

  test('AddScene 双重身份门：id 重复与 index/id 不符都在 apply 期抛错', async () => {
    const main = await session()
    const base = main.getState()
    const asset = { id: 'start', name: '重复', path: 'content/scenes/start.json' }
    expect(() => new AddSceneCommand(asset, copyShell(base, 'start')).apply(base)).toThrow(
      '场景 id "start" 已存在',
    )
    expect(() =>
      new AddSceneCommand(
        { id: 'created', name: '新', path: 'content/scenes/created.json' },
        copyShell(base, 'other'),
      ).apply(base),
    ).toThrow('场景 index/id 不符 "created" / "other"')
    const command = new AddSceneCommand(
      { id: 'created', name: '新', path: 'content/scenes/created.json' },
      copyShell(base, 'created'),
    )
    expect(command.invert(base)).toBe(base)
  })

  test('DuplicateScene 缺源与目标 id 冲突都在 apply 期抛错', async () => {
    const main = await session()
    const base = main.getState()
    const asset = { id: 'copy', name: '副本', path: 'content/scenes/copy.json' }
    expect(() => new DuplicateSceneCommand('ghost', asset).apply(base)).toThrow('场景不存在 ghost')
    const conflicting = { ...asset, id: 'start' }
    expect(() => new DuplicateSceneCommand('start', conflicting).apply(base)).toThrow(
      '场景 id "start" 已存在',
    )
  })

  test('UpdateSceneName 三个守卫：缺场景抛错、空白名抛错、同名零写', async () => {
    const main = await session()
    const base = main.getState()
    expect(() => new UpdateSceneNameCommand('ghost', '新名').apply(base)).toThrow(
      '场景不存在 ghost',
    )
    expect(() => new UpdateSceneNameCommand('start', '   ').apply(base)).toThrow(
      '场景显示名不能为空',
    )
    const same = new UpdateSceneNameCommand('start', ` ${base.sceneIndex.scenes[0]?.name} `)
    expect(same.apply(base)).toBe(base)
    expect(same.invert(base)).toBe(base)
  })

  test('DeleteScene 守卫：缺正文、缺登记与未 apply 的 invert 都显式失败', async () => {
    const main = await session()
    const base = main.getState()
    expect(() => new DeleteSceneCommand('ghost', neverProvider).apply(base)).toThrow(
      '场景不存在 ghost',
    )
    // Imported author projects reject unregistered shells. Reproduce the defensive command boundary directly.
    const unregistered: EditorState = {
      ...base,
      scenes: [copyShell(base, 'orphan')],
    }
    expect(() => new DeleteSceneCommand('orphan', neverProvider).apply(unregistered)).toThrow(
      'SceneIndex 未登记场景 orphan',
    )
    const command = new DeleteSceneCommand('start', neverProvider)
    expect(() => command.invert(base)).toThrow('删除场景: 尚未 apply')
  })
})
