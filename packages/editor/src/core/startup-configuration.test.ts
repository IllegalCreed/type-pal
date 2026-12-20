import type { AssetId, EntryPoint } from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import { catalogTestAssetCatalog } from '../__tests__/catalog-project-fixture.js'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import { loadBlankCommandProject } from './__tests__/blank-command-project.js'
import { EditSession } from './edit-session.js'
import { assertProjectSaveValid } from './project-diagnostics.js'
import { RenameProjectCommand } from './project-name-command.js'
import { SetStartupEntriesCommand, UpdateManifestAssetRolesCommand } from './startup-commands.js'

function legalEntry(overrides: Partial<EntryPoint> = {}): EntryPoint {
  return {
    id: 'new-game',
    label: '新的故事',
    scene: 'start',
    startWorld: { party: ['hero'], money: 0, inventory: [] },
    ...overrides,
  }
}

describe('project startup configuration', () => {
  test('UpdateManifestAssetRoles 清除 visual.standardColorTable，undo/redo 恢复原 AssetId', async () => {
    const { state } = await loadBlankCommandProject('startup-asset-role')
    const session = new EditSession(state)
    const previous = state.manifest.assets.roles['visual.standardColorTable']
    expect(previous).toBe('color.project-standard')
    const neighborActor = state.actors[0]
    const patch: Partial<Record<'visual.standardColorTable', AssetId | undefined>> = {
      'visual.standardColorTable': undefined,
    }
    const command = new UpdateManifestAssetRolesCommand(patch)
    patch['visual.standardColorTable'] = 'color.mutated-after-construct'
    expect(session.dispatch(command)).toBe(true)
    expect(session.getState().manifest.assets.roles['visual.standardColorTable']).toBeUndefined()
    expect(session.getState().actors[0]).toBe(neighborActor)
    expect(session.undo()).toBe(true)
    expect(session.getState().manifest.assets.roles['visual.standardColorTable']).toBe(previous)
    expect(session.redo()).toBe(true)
    expect(session.getState().manifest.assets.roles['visual.standardColorTable']).toBeUndefined()
  })

  test.each([
    '',
    '   ',
    ' new-game',
    'new-game ',
  ])('rejects a blank or padded direct-start ID: %j', (defaultEntryId) => {
    expect(
      () => new SetStartupEntriesCommand({ defaultEntryId, entryPoints: [legalEntry()] }),
    ).toThrow('直接启动入口 id 必须是无首尾空格的非空字符串')
  })

  test.each(['', '   '])('rejects a blank entry name: %j', (label) => {
    expect(
      () =>
        new SetStartupEntriesCommand({
          defaultEntryId: 'new-game',
          entryPoints: [legalEntry({ label })],
        }),
    ).toThrow('名称不能为空')
  })

  test.each(['', '   '])('rejects a blank entry scene: %j', (scene) => {
    expect(
      () =>
        new SetStartupEntriesCommand({
          defaultEntryId: 'new-game',
          entryPoints: [legalEntry({ scene })],
        }),
    ).toThrow('场景不能为空')
  })
})

test('renaming and assigning menu music preserve project identity and unrelated author metadata', async () => {
  const { state } = await loadBlankCommandProject('旧名')
  state.assetCatalog.assets['music.opening'] = structuredClone(
    catalogTestAssetCatalog.assets['music.opening']!,
  )
  const manifest = {
    ...state.manifest,
    futureField: { keep: true },
    assets: { ...state.manifest.assets, futureRoleMeta: 'keep' },
  }
  const session = new EditSession({ ...state, manifest })
  const original = structuredClone(manifest)
  session.dispatch(new RenameProjectCommand('新名'))
  session.dispatch(
    new UpdateManifestAssetRolesCommand({ 'audio.openingMenuMusic': 'music.opening' }),
  )
  expect(session.getState().manifest).toEqual({
    ...original,
    name: '新名',
    assets: {
      ...original.assets,
      roles: { ...original.assets.roles, 'audio.openingMenuMusic': 'music.opening' },
    },
  })
  expect(manifest).toEqual(original)
  session.undo()
  expect(session.getState().manifest).toEqual({ ...original, name: '新名' })
  session.undo()
  expect(session.getState().manifest).toEqual(original)
})

test('the default and both worlds move as one history entry with independent nested values', async () => {
  const { state } = await referenceProject()
  const before = structuredClone(state.manifest)
  const session = new EditSession(state)
  const alternate = legalEntry({
    id: 'alternate',
    label: '后门',
    introVideo: undefined,
    startWorld: {
      party: ['hero'],
      money: 99,
      inventory: [{ itemId: 'trial-herb', count: 2 }],
      seedStats: { hero: { hp: 12 } },
    },
  })
  const command = new SetStartupEntriesCommand({
    defaultEntryId: 'alternate',
    entryPoints: [legalEntry(), alternate],
  })
  alternate.startWorld.money = 1
  alternate.startWorld.seedStats!.hero!.hp = 1
  alternate.startWorld.inventory[0]!.count = 1
  expect(session.dispatch(command)).toBe(true)
  const current = session.getState().manifest
  expect(current.defaultEntryId).toBe('alternate')
  expect(current.entryPoints[0]).toEqual(legalEntry())
  expect(current.entryPoints[1]).not.toHaveProperty('introVideo')
  expect(current.entryPoints[1]?.startWorld).toEqual({
    party: ['hero'],
    money: 99,
    inventory: [{ itemId: 'trial-herb', count: 2 }],
    seedStats: { hero: { hp: 12 } },
  })
  assertProjectSaveValid(session.getState())
  expect(session.undo()).toBe(true)
  expect(session.getState().manifest).toEqual(before)
  expect(session.redo()).toBe(true)
  expect(session.getState().manifest).toEqual(current)
})

test('an entry set must have unique unpadded IDs, a default and a starting world', () => {
  const configure = (...entryPoints: EntryPoint[]) =>
    new SetStartupEntriesCommand({ defaultEntryId: 'new-game', entryPoints })
  expect(() => configure()).toThrow('入口点列表不能为空')
  expect(() => configure(legalEntry(), legalEntry())).toThrow('id "new-game" 重复')
  expect(() => configure(legalEntry({ id: ' ' }))).toThrow('入口点 id 不能为空')
  expect(() => configure(legalEntry({ id: ' new-game' }))).toThrow('不得包含首尾空格')
  expect(() => configure(legalEntry({ id: 'other' }))).toThrow('直接启动入口 "new-game" 不存在')
  const missing = legalEntry()
  Reflect.deleteProperty(missing, 'startWorld')
  expect(() => configure(missing)).toThrow('entryPoints[0].startWorld')
})
