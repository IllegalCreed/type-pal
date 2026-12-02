import type { EntityDef } from '@type-pal/content'
import { expect, test } from 'vitest'
import { loadBlankCommandProject } from './__tests__/blank-command-project.js'
import { withSharedWorldSprite } from './__tests__/shared-sprite-fixtures.js'
import { EditSession } from './edit-session.js'
import { AddEntityCommand, SetEntitySpriteCommand, UpdateEntityCommand } from './entity-commands.js'
import { assertProjectSaveValid } from './project-diagnostics.js'

function sceneEntities(session: EditSession): EntityDef[] {
  const scene = session.getState().scenes.find(({ id }) => id === 'start')
  if (!scene) throw new Error('Seed project has no start scene')
  return scene.entities
}

test('editing and clearing an entity label undo by stable ID without changing its other fields', async () => {
  const { state } = await loadBlankCommandProject('entity-label-history')
  const original = {
    id: 'head',
    label: '头领',
    sprite: 'hero',
    pos: { col: 1, row: 2, height: 0 },
  }
  const session = new EditSession(new AddEntityCommand('start', original).apply(state))

  expect(session.dispatch(new UpdateEntityCommand('start', 'head', { label: '苗人头领' }))).toBe(
    true,
  )
  expect(sceneEntities(session)).toEqual([{ ...original, label: '苗人头领' }])
  expect(session.undo()).toBe(true)
  expect(sceneEntities(session)).toEqual([original])
  expect(session.redo()).toBe(true)
  expect(session.dispatch(new UpdateEntityCommand('start', 'head', { label: undefined }))).toBe(
    true,
  )
  expect(sceneEntities(session)).toEqual([{ ...original, label: undefined }])
  expect(session.undo()).toBe(true)
  expect(sceneEntities(session)).toEqual([{ ...original, label: '苗人头领' }])
})

test('adding an entity captures its ID, sprite, and position independently of the caller draft', async () => {
  const { source, state } = await loadBlankCommandProject('entity-creation')
  const session = new EditSession(await withSharedWorldSprite(source, state, 'crate'))
  const entity: EntityDef = {
    id: 'prop-chest',
    pos: { col: 3, row: 3, height: 0 },
    sprite: 'crate',
  }
  const original = structuredClone(entity)
  const addEntity = new AddEntityCommand('start', entity)
  entity.id = 'mutated-after-construct'
  entity.sprite = 'hero'
  entity.pos.col = 9

  expect(session.dispatch(addEntity)).toBe(true)
  expect(sceneEntities(session)).toEqual([original])
  expect(state.scenes.find(({ id }) => id === 'start')?.entities).toEqual([])
  assertProjectSaveValid(session.getState())
  expect(session.undo()).toBe(true)
  expect(sceneEntities(session)).toEqual([])
  expect(session.redo()).toBe(true)
  expect(sceneEntities(session)).toEqual([original])
})

test('changing the prop sprite preserves the instance and actor definitions through undo and redo', async () => {
  const { source, state } = await loadBlankCommandProject('prop-sprite-change')
  const entity = { id: 'prop-chest', sprite: 'crate', pos: { col: 3, row: 3, height: 0 } }
  const project = await withSharedWorldSprite(source, state, 'crate')
  const session = new EditSession(new AddEntityCommand('start', entity).apply(project))
  const actors = session.getState().actors

  expect(session.dispatch(new SetEntitySpriteCommand('start', entity.id, 'hero'))).toBe(true)
  expect(sceneEntities(session)).toEqual([{ ...entity, sprite: 'hero' }])
  expect(session.getState().actors).toBe(actors)
  expect(session.undo()).toBe(true)
  expect(sceneEntities(session)).toEqual([entity])
  expect(session.redo()).toBe(true)
  expect(sceneEntities(session)).toEqual([{ ...entity, sprite: 'hero' }])
  assertProjectSaveValid(session.getState())
})

test('the prop sprite command cannot alter an actor instance or create history for it', async () => {
  const { state } = await loadBlankCommandProject('actor-instance')
  const withActor = new AddEntityCommand('start', {
    id: 'hero-instance',
    pos: { col: 1, row: 1, height: 0 },
    actor: 'hero',
  }).apply(state)
  const session = new EditSession(withActor)

  expect(session.dispatch(new SetEntitySpriteCommand('start', 'hero-instance', 'hero'))).toBe(false)
  expect(session.getState()).toBe(withActor)
  expect(session.canUndo()).toBe(false)
})

test('facing cannot be applied to a trigger zone or entered into the history', async () => {
  const { state } = await loadBlankCommandProject('zone-facing')
  const withZone = new AddEntityCommand('start', {
    id: 'gate',
    pos: { col: 4, row: 4, height: 0 },
    zone: true,
  }).apply(state)
  const session = new EditSession(withZone)
  const snapshot = structuredClone(withZone)

  expect(() =>
    session.dispatch(new UpdateEntityCommand('start', 'gate', { facing: 'down' })),
  ).toThrow('触发区 "start/gate" 无朝向')
  expect(session.getState()).toBe(withZone)
  expect(withZone).toEqual(snapshot)
  expect(session.canUndo()).toBe(false)
})
