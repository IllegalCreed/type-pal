import { expect, test } from 'vitest'
import { loadBlankCommandProject } from './__tests__/blank-command-project.js'
import { entityDisplayLabel, entityDisplayName, previewEntityName } from './entity-display.js'

test('instance name overrides actor name without altering actor identity and clear restores inheritance', async () => {
  const { state } = await loadBlankCommandProject('entity-display-precedence')
  const actor = state.actors[0]!
  const actors = { [actor.id]: actor }
  const entity = { id: 'e56', actor: actor.id, label: '大厅李大娘' }
  const snapshot = structuredClone(actor)
  expect(entityDisplayName(entity, actors, state.locale)).toBe('大厅李大娘')
  expect(entityDisplayLabel(entity, actors, state.locale)).toBe('大厅李大娘 · e56')
  expect(
    entityDisplayName({ ...entity, label: undefined }, actors, { [actor.name]: '李大娘' }),
  ).toBe('李大娘')
  expect(entityDisplayName({ id: 'e59' })).toBe('e59')
  expect(actor).toEqual(snapshot)
})

test('same display name retains distinct stable instance IDs', () => {
  expect(entityDisplayLabel({ id: 'e59', label: '苗人随从' })).toBe('苗人随从 · e59')
  expect(entityDisplayLabel({ id: 'e60', label: '苗人随从' })).toBe('苗人随从 · e60')
})

test('only an actual actor definition supplies a fallback entity name', async () => {
  const { state } = await loadBlankCommandProject()
  const initialActor = state.actors.find(({ id }) => id === 'hero')
  if (!initialActor) throw new Error('blank project actor missing')
  const entity = { id: 'counter', actor: 'constructor' }
  const actors = { hero: initialActor }

  expect(entityDisplayName(entity, actors, state.locale)).toBe('counter')
  expect(previewEntityName(entity, actors, state.locale)).toBe('未命名对象 · counter')
  const registered = { ...actors, constructor: { ...initialActor, id: 'constructor' } }
  expect(previewEntityName(entity, registered, state.locale)).toBe('主角')
  expect(previewEntityName({ ...entity, label: entity.id }, registered, state.locale)).toBe(
    'counter',
  )
  expect(entityDisplayLabel(entity, registered, state.locale)).toBe('主角 · counter')
})
