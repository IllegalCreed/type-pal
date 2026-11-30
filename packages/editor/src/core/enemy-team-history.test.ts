import { validateEnemyTeams } from '@type-pal/content'
import { expect, test } from 'vitest'
import { loadEnemyCommandState, makeEnemyDefinition } from './__tests__/enemy-command-project.js'
import { EditSession } from './edit-session.js'
import {
  AddEnemyTeamCommand,
  DeleteEnemyTeamCommand,
  UpdateEnemyTeamCommand,
} from './enemy-team-commands.js'
import { collectCurrentProjectReferenceIndex } from './project-reference-adapters.js'

test('updating slots preserves the stable ID, copies the first five slots and keeps holes through redo', async () => {
  const enemies = [makeEnemyDefinition('first'), makeEnemyDefinition('second')]
  const start = { id: 'guard', slots: ['first'] }
  const session = new EditSession(await loadEnemyCommandState({ enemies, enemyTeams: [start] }))
  const slots = ['second', null, 'first', null, 'second', 'first']
  const command = new UpdateEnemyTeamCommand(start.id, { id: 'changed', slots })
  slots[0] = 'first'

  expect(session.dispatch(command)).toBe(true)
  const expected = [{ id: 'guard', slots: ['second', null, 'first', null, 'second'] }]
  expect(validateEnemyTeams(session.getState().enemyTeams, new Set(['first', 'second']))).toEqual(
    expected,
  )
  expect(session.undo()).toBe(true)
  expect(session.getState().enemyTeams).toEqual([start])
  expect(session.redo()).toBe(true)
  expect(session.getState().enemyTeams).toEqual(expected)
})

test('a duplicate creation and operations on undefined teams leave history untouched', async () => {
  const team = { id: 'guard', slots: [] }
  const session = new EditSession(await loadEnemyCommandState({ enemyTeams: [team] }))
  expect(session.dispatch(new AddEnemyTeamCommand(team))).toBe(false)
  expect(session.dispatch(new UpdateEnemyTeamCommand('later', { id: 'later', slots: [] }))).toBe(
    false,
  )
  expect(
    session.dispatch(new DeleteEnemyTeamCommand('later', collectCurrentProjectReferenceIndex)),
  ).toBe(false)
  expect(session.getState().enemyTeams).toEqual([team])
  expect(session.canUndo()).toBe(false)
})

test('an unused team deleted from the middle returns to the same slot on undo', async () => {
  const original = [
    { id: 'first', slots: [] },
    { id: 'guard', slots: [] },
    { id: 'last', slots: [] },
  ]
  const session = new EditSession(await loadEnemyCommandState({ enemyTeams: original }))
  expect(
    session.dispatch(new DeleteEnemyTeamCommand('guard', collectCurrentProjectReferenceIndex)),
  ).toBe(true)
  expect(session.getState().enemyTeams?.map(({ id }) => id)).toEqual(['first', 'last'])
  expect(session.undo()).toBe(true)
  expect(session.getState().enemyTeams).toEqual(original)
  expect(session.redo()).toBe(true)
  expect(session.getState().enemyTeams?.map(({ id }) => id)).toEqual(['first', 'last'])
})
