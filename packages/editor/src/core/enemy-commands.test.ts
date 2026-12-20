import { expect, test } from 'vitest'
import { loadEnemyCommandState, makeEnemyDefinition } from './__tests__/enemy-command-project.js'
import { EditSession } from './edit-session.js'
import { AddEnemyCommand, DeleteEnemyCommand, UpdateEnemyCommand } from './enemy-commands.js'
import { collectCurrentProjectReferenceIndex } from './project-reference-adapters.js'

test('creating an enemy captures the original stats through undo and redo', async () => {
  const first = makeEnemyDefinition('first')
  const session = new EditSession(await loadEnemyCommandState({ enemies: [first] }))
  const draft = makeEnemyDefinition('second')
  const command = new AddEnemyCommand(draft)
  draft.stats.health = 100

  expect(session.dispatch(command)).toBe(true)
  expect(session.getState().enemies).toEqual([first, makeEnemyDefinition('second')])
  expect(session.undo()).toBe(true)
  expect(session.getState().enemies).toEqual([first])
  expect(session.redo()).toBe(true)
  expect(session.getState().enemies).toEqual([first, makeEnemyDefinition('second')])
})

test('editing an enemy preserves its slot and undo removes the previously absent reward', async () => {
  const first = makeEnemyDefinition('first')
  const middle = makeEnemyDefinition('middle')
  const last = makeEnemyDefinition('last')
  const session = new EditSession(await loadEnemyCommandState({ enemies: [first, middle, last] }))
  const patch = { yPosOffset: 9 }
  const command = new UpdateEnemyCommand('middle', patch)
  patch.yPosOffset = 5

  expect(session.dispatch(command)).toBe(true)
  expect(session.getState().enemies).toEqual([first, { ...middle, yPosOffset: 9 }, last])
  expect(session.undo()).toBe(true)
  expect(session.getState().enemies).toEqual([first, middle, last])
  expect(session.redo()).toBe(true)
  expect(session.getState().enemies?.[1]?.yPosOffset).toBe(9)

  session.dispatch(new UpdateEnemyCommand('middle', { onDefeated: [] }))
  expect(session.getState().enemies?.[1]?.onDefeated).toEqual([])
  expect(session.undo()).toBe(true)
  expect(session.getState().enemies?.[1]).not.toHaveProperty('onDefeated')
})

test('update and deletion of a missing enemy leave the list and history unchanged', async () => {
  const first = makeEnemyDefinition('first')
  const session = new EditSession(await loadEnemyCommandState({ enemies: [first] }))

  expect(session.dispatch(new UpdateEnemyCommand('absent', { yPosOffset: 5 }))).toBe(false)
  expect(
    session.dispatch(new DeleteEnemyCommand('absent', collectCurrentProjectReferenceIndex)),
  ).toBe(false)
  expect(session.getState().enemies).toEqual([first])
  expect(session.canUndo()).toBe(false)
})

test('deleting an unused enemy restores its original position on undo', async () => {
  const enemies = [
    makeEnemyDefinition('first'),
    makeEnemyDefinition('middle'),
    makeEnemyDefinition('last'),
  ]
  const session = new EditSession(await loadEnemyCommandState({ enemies }))

  expect(
    session.dispatch(new DeleteEnemyCommand('middle', collectCurrentProjectReferenceIndex)),
  ).toBe(true)
  expect(session.getState().enemies?.map(({ id }) => id)).toEqual(['first', 'last'])
  expect(session.undo()).toBe(true)
  expect(session.getState().enemies).toEqual(enemies)
  expect(session.redo()).toBe(true)
  expect(session.getState().enemies?.map(({ id }) => id)).toEqual(['first', 'last'])
})

test('deletion exposes the actual blocking enemy team with its typed error', async () => {
  const original = await loadEnemyCommandState({
    enemies: [makeEnemyDefinition('first')],
    enemyTeams: [{ id: 'guard', slots: ['first'] }],
  })
  const session = new EditSession(original)

  expect(() =>
    session.dispatch(new DeleteEnemyCommand('first', collectCurrentProjectReferenceIndex)),
  ).toThrow(
    expect.objectContaining({
      name: 'BattleDataInUseError',
      message: '敌人 first 仍被 1 处引用',
      references: [expect.objectContaining({ target: { kind: 'enemy', id: 'first' } })],
    }),
  )
  expect(session.getState()).toBe(original)
  expect(session.canUndo()).toBe(false)
})

test('enemy AI takes its own copy of nested rule parameters and undo restores no rules', async () => {
  const first = makeEnemyDefinition('first')
  const state = await loadEnemyCommandState({ enemies: [first] })
  const session = new EditSession(state)
  const ai = {
    ...first.ai,
    rules: [{ at: 'act', do: { kind: 'divide', copies: 1 } }],
  } satisfies typeof first.ai
  const command = new UpdateEnemyCommand('first', { ai })
  ai.rules[0]!.do.copies = 2
  session.dispatch(command)
  expect(session.getState().enemies?.[0]?.ai.rules).toEqual([
    { at: 'act', do: { kind: 'divide', copies: 1 } },
  ])
  assertProjectSaveValid(session.getState())
  expect(state.enemies?.[0]?.ai).toEqual(first.ai)
  session.undo()
  expect(session.getState().enemies?.[0]?.ai).not.toHaveProperty('rules')
})

import { assertProjectSaveValid } from './project-diagnostics.js'
