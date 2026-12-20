import {
  type BattleFieldDef,
  DEFAULT_BATTLE_FIELD_ID,
  type RuntimeHostileBehavior,
  validateBattleFields,
} from '@type-pal/content'
import { expect, test } from 'vitest'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import { loadBlankCommandProject } from './__tests__/blank-command-project.js'
import {
  AddBattleFieldCommand,
  BATTLE_FIELDS_PATH,
  CopyBattleFieldCommand,
  DeleteBattleFieldCommand,
  nextBattleFieldId,
  UpdateBattleFieldCommand,
} from './battle-field-commands.js'
import { EditSession } from './edit-session.js'
import { assertProjectSaveValid } from './project-diagnostics.js'
import { collectCurrentProjectReferenceIndex } from './project-reference-adapters.js'

const field = (id: number): BattleFieldDef => ({
  id,
  screenWave: 0,
  magicEffect: { wind: 0, thunder: 0, water: 0, fire: 0, earth: 0 },
})

test('allocates after the greatest ID and rejects an exhausted safe-integer range', () => {
  expect(nextBattleFieldId([])).toBe(DEFAULT_BATTLE_FIELD_ID)
  expect(nextBattleFieldId([field(97), field(24)])).toBe(98)
  expect(() => nextBattleFieldId(validateBattleFields([field(Number.MAX_SAFE_INTEGER)]))).toThrow(
    '已超出安全整数范围',
  )
})

test('first creation captures nested definitions and undoes the table declaration', async () => {
  const { state } = await loadBlankCommandProject()
  const session = new EditSession(state)
  const draft = field(25)
  const command = new AddBattleFieldCommand(draft)
  draft.magicEffect.fire = 2

  expect(session.dispatch(command)).toBe(true)
  expect(session.getState().battleFields).toEqual([field(25)])
  expect(session.getState().manifest.content.battleFields).toBe(BATTLE_FIELDS_PATH)
  expect(session.undo()).toBe(true)
  expect(session.getState().battleFields).toEqual([])
  expect(session.getState().manifest.content.battleFields).toBeUndefined()
  expect(session.redo()).toBe(true)
  expect(session.getState().battleFields).toEqual([field(25)])
})

test('undo restores the removed label and nested element values after a valid patch', async () => {
  const { state } = await loadBlankCommandProject()
  const session = new EditSession(state)
  const original = { ...field(25), name: '山洞' }
  session.dispatch(new AddBattleFieldCommand(original))
  const magicEffect = { ...original.magicEffect, fire: 3 }
  const command = new UpdateBattleFieldCommand(25, { name: undefined, magicEffect })
  magicEffect.water = 5

  expect(session.dispatch(command)).toBe(true)
  const current = session.getState().battleFields?.[0]
  expect(current).not.toHaveProperty('name')
  expect(current?.magicEffect).toEqual({ ...original.magicEffect, fire: 3 })
  expect(session.undo()).toBe(true)
  expect(session.getState().battleFields).toEqual([original])
  expect(session.redo()).toBe(true)
  expect(session.getState().battleFields?.[0]).toEqual(current)
})

test('an absent target blocks copying and leaves update and deletion outside history', async () => {
  const { state } = await loadBlankCommandProject()
  const session = new EditSession(state)
  session.dispatch(new AddBattleFieldCommand(field(25)))
  const historyVersion = session.getHistoryVersion()

  expect(() => session.dispatch(new CopyBattleFieldCommand(51, 52))).toThrow(
    '复制失败：找不到战场 51',
  )
  expect(session.dispatch(new UpdateBattleFieldCommand(51, { name: '山洞' }))).toBe(false)
  expect(
    session.dispatch(new DeleteBattleFieldCommand(51, collectCurrentProjectReferenceIndex)),
  ).toBe(false)
  expect(session.getHistoryVersion()).toBe(historyVersion)
  expect(session.getState().battleFields).toEqual([field(25)])
})

test('allocating a field ID does not depend on the engine argument limit', () => {
  const fields = validateBattleFields(
    Array.from({ length: 160_000 }, (_, id) => field(160_000 - id)),
  )
  expect(nextBattleFieldId(fields)).toBe(160_001)
})

test('the last deletion retains the file declaration until the first creation is undone', async () => {
  const { state } = await loadBlankCommandProject()
  delete state.battleFields
  const session = new EditSession(state)
  session.dispatch(new AddBattleFieldCommand(field(25)))
  const ready = session.getState()
  session.dispatch(new DeleteBattleFieldCommand(25, collectCurrentProjectReferenceIndex))
  expect(session.getState().battleFields).toEqual([])
  expect(session.getState().manifest.content.battleFields).toBe(BATTLE_FIELDS_PATH)
  expect(session.undo()).toBe(true)
  expect(session.getState().battleFields).toEqual([field(25)])
  expect(ready.battleFields).toEqual([field(25)])
  expect(session.undo()).toBe(true)
  expect(session.getState().battleFields).toBeUndefined()
  expect(session.getState().manifest).toEqual(state.manifest)
  expect(state.manifest.content.battleFields).toBeUndefined()
})

test('duplicate IDs and incomplete elements cannot change the active battlefield or enter history', async () => {
  const { state } = await referenceProject()
  const session = new EditSession(state)
  const elements = field(0).magicEffect
  Reflect.deleteProperty(elements, 'earth')
  expect(() => session.dispatch(new AddBattleFieldCommand(field(0)))).toThrow('战场 id 已存在：0')
  expect(() => session.dispatch(new CopyBattleFieldCommand(0, 0))).toThrow('战场 id 已存在：0')
  expect(() =>
    session.dispatch(new UpdateBattleFieldCommand(0, { magicEffect: elements })),
  ).toThrow('缺键 "earth"')
  expect(session.getState()).toBe(state)
  expect(session.canUndo()).toBe(false)
})

test('system, scene, hostile and nested script choices block their own battlefield IDs', async () => {
  const { state, canonical } = await referenceProject()
  state.battleFields = [field(24), field(25), field(26), field(27)]
  const scene = state.scenes[0]!
  scene.battleFieldId = 25
  const hostile = {
    enemyTeamId: 'practice',
    battleFieldId: 26,
    onVictory: { kind: 'remove' },
    onPlayerFlee: { kind: 'remain' },
  } satisfies RuntimeHostileBehavior
  scene.entities.push({
    id: 'guard',
    sprite: 'hero',
    pos: { col: 7, row: 1, height: 0 },
    hostile,
  })
  assertProjectSaveValid(state)
  canonical.sharedScripts['shared/battle'] = {
    name: '战场引用',
    self: 'none',
    body: [
      {
        kind: 'branch',
        cond: { kind: 'currentScene', scene: 'start' },
        then: [{ kind: 'startBattle', enemyTeamId: 'practice', fieldId: 27 }],
        else: [],
      },
    ],
  }
  const session = new EditSession(state)
  for (const [id, use] of [
    [24, 'project-default'],
    [25, 'scene-default'],
    [26, 'hostile'],
    [27, 'start-battle'],
  ] as const) {
    const remove = new DeleteBattleFieldCommand(id, (current) =>
      collectCurrentProjectReferenceIndex(current, canonical),
    )
    expect(() => session.dispatch(remove)).toThrow(
      expect.objectContaining({
        name: 'BattleFieldInUseError',
        fieldId: id,
        references: [expect.objectContaining({ relation: { kind: 'battle-field-use', use } })],
      }),
    )
  }
  expect(session.getState().battleFields?.map(({ id }) => id)).toEqual([24, 25, 26, 27])
  expect(session.canUndo()).toBe(false)
})
