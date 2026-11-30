import { validateAuthorScenes } from '@type-pal/content'
import { expect, test } from 'vitest'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import { stageFlow } from './__tests__/scene-reference-fixture.js'
import { EditSession } from './edit-session.js'
import { DeleteEnemyTeamCommand, EnemyTeamInUseError } from './enemy-team-commands.js'
import { createCurrentProjectReferenceIndexProvider } from './project-reference-adapters.js'
import { AddSharedScriptCommand, ScriptEditSession } from './script-editor.js'

test('the delete command reports both the hostile setup and the author script that use a team', async () => {
  const { state, canonical } = await referenceProject((files) => {
    const [scene] = validateAuthorScenes([files['content/scenes/start.json']])
    if (!scene) throw new Error('Missing trial start scene')
    scene.entities.push({
      id: 'guard',
      zone: true,
      pos: { ...scene.entry.pos },
      hostile: {
        enemyTeamId: 'practice',
        onVictory: { kind: 'remove' },
        onPlayerFlee: { kind: 'remain' },
      },
      behaviors: {
        trigger: {
          encounter: {
            label: '迎战',
            order: 0,
            flow: stageFlow([{ kind: 'startBattle', enemyTeamId: 'practice', fieldId: 0 }]),
          },
        },
      },
    })
    files['content/scenes/start.json'] = scene
  })
  const session = new EditSession(state)
  const provider = createCurrentProjectReferenceIndexProvider(() => canonical)

  try {
    session.dispatch(new DeleteEnemyTeamCommand('practice', provider))
    expect.unreachable('The team is in use')
  } catch (error) {
    expect(error).toBeInstanceOf(EnemyTeamInUseError)
    if (!(error instanceof EnemyTeamInUseError)) throw error
    expect(error.references).toMatchObject([
      {
        where: 'scenes.start.entities.guard.hostile.enemyTeamId',
        locator: {
          kind: 'object',
          object: { kind: 'entity', sceneId: 'start', entityId: 'guard' },
        },
      },
      {
        where:
          'scenes.start.entities.guard.behaviors.trigger.encounter.flow.stages.initial.body[0].enemyTeamId',
        locator: {
          kind: 'canonical-script',
          reference: { locator: { owner: { behaviorId: 'encounter' }, commandPath: '0' } },
        },
      },
    ])
  }
  expect(session.getState().enemyTeams).toBe(state.enemyTeams)
  expect(session.canUndo()).toBe(false)
})

test('redo rechecks the live author source and keeps the pending redo when a new script blocks it', async () => {
  const { state, canonical } = await referenceProject()
  const session = new EditSession(state)
  const author = new ScriptEditSession(canonical)
  const provider = createCurrentProjectReferenceIndexProvider(() => author.getStateSnapshot())
  const command = new DeleteEnemyTeamCommand('practice', provider)
  expect(session.dispatch(command)).toBe(true)
  expect(session.getState().enemyTeams).toEqual([])
  expect(session.undo()).toBe(true)
  const beforeRedo = session.getState()

  author.dispatch(
    new AddSharedScriptCommand('shared/user/encounter', {
      name: '新增开战',
      self: 'none',
      body: [{ kind: 'startBattle', enemyTeamId: 'practice', fieldId: 0 }],
    }),
  )
  expect(() => session.redo()).toThrow('敌队 practice 仍被 1 处引用')
  expect(session.getState()).toBe(beforeRedo)
  expect(session.canRedo()).toBe(true)

  expect(author.undo()).toBe(true)
  expect(session.redo()).toBe(true)
  expect(session.getState().enemyTeams).toEqual([])
})

test('an unavailable index blocks an existing team deletion and a missing target needs no scan', async () => {
  const { state } = await referenceProject()
  const session = new EditSession(state)
  const unavailable = () => {
    throw new Error('索引不可用')
  }

  expect(session.dispatch(new DeleteEnemyTeamCommand('absent', unavailable))).toBe(false)
  expect(() => session.dispatch(new DeleteEnemyTeamCommand('practice', unavailable))).toThrow(
    '索引不可用',
  )
  expect(session.getState()).toBe(state)
  expect(session.canUndo()).toBe(false)
})
