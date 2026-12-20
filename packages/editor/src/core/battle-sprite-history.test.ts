import { expect, test } from 'vitest'
import { decodeBattleAsset } from '../__tests__/battle-sprite-project.js'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import {
  AddActorCommand,
  AddBattleSpriteCommand,
  CompositeCommand,
  RemoveBattleSpriteDefinitionCommand,
  SetActorBattleSpriteCommand,
  SetEnemyBattleSpriteCommand,
} from './commands.js'
import { type EditorState, EditSession } from './edit-session.js'
import { assertProjectSaveValid } from './project-diagnostics.js'
import { collectCurrentProjectReferenceIndex } from './project-reference-adapters.js'

test.each([
  {
    target: 'hero',
    current: 'starter-fighter',
    binding: (state: EditorState) =>
      state.actors.find((a) => a.id === 'hero')?.battler?.battleSprite,
    assign: (id: string) => new SetActorBattleSpriteCommand('hero', id),
  },
  {
    target: 'dummy',
    current: 'dummy-fighter',
    binding: (state: EditorState) => state.enemies?.find((e) => e.id === 'dummy')?.battleSprite,
    assign: (id: string) => new SetEnemyBattleSpriteCommand('dummy', id),
  },
])('registering a shared battle appearance and assigning it to $target is one edit', async ({
  current,
  binding,
  assign,
}) => {
  const { state, source } = await referenceProject()
  const session = new EditSession(state)
  const original = state.battleSprites.find((def) => def.id === current)!
  const next = { ...original, id: `${current}-alt`, label: '替身' }
  const record = state.assetCatalog.assets[original.asset]!
  const bytes = await source.readBytes(record.path)
  const decoded = await decodeBattleAsset({ source }, state, original.asset)
  const add = new AddBattleSpriteCommand(next, record, bytes, decoded.frames.length)
  expect(session.dispatch(new CompositeCommand('上传并设置战斗形象', [add, assign(next.id)]))).toBe(
    true,
  )
  expect(binding(state)).toBe(current)
  expect(binding(session.getState())).toBe(next.id)
  expect(session.getState().battleSprites.at(-1)).toEqual(next)
  expect(session.getState().assetCatalog).toBe(state.assetCatalog)
  assertProjectSaveValid(session.getState())
  expect(session.undo()).toBe(true)
  expect(binding(session.getState())).toBe(current)
  expect(session.getState().battleSprites).toEqual(state.battleSprites)
  expect(session.canUndo()).toBe(false)
  expect(session.redo()).toBe(true)
  expect(binding(session.getState())).toBe(next.id)
  assertProjectSaveValid(session.getState())
})

test('a non-combatant does not get a battler and the shared player appearance cannot be removed', async () => {
  const { state } = await referenceProject()
  const before = new AddActorCommand({ id: 'guide', name: 'name.hero', spriteId: 'hero' }).apply(
    state,
  )
  const session = new EditSession(before)
  expect(session.dispatch(new SetActorBattleSpriteCommand('guide', 'starter-fighter'))).toBe(false)
  expect(() =>
    session.dispatch(
      new RemoveBattleSpriteDefinitionCommand(
        'starter-fighter',
        collectCurrentProjectReferenceIndex,
      ),
    ),
  ).toThrow(/仍被 5 处引用.*actors/s)
  expect(session.getState()).toBe(before)
  expect(session.canUndo()).toBe(false)
})
