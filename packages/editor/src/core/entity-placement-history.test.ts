import type { RuntimeHostileBehavior } from '@type-pal/content'
import { expect, test } from 'vitest'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import { sceneGuardFixture } from './__tests__/scene-reference-fixture.js'
import {
  AddEntityCommand,
  DeleteEntityCommand,
  MoveEntityCommand,
  UpdateEntityCommand,
} from './commands.js'
import { EditSession } from './edit-session.js'
import {
  activePageTriggerActivation,
  createCanonicalPlacedEntity,
  createPlacedEntity,
} from './entity-placement.js'
import { assertProjectSaveValid } from './project-diagnostics.js'
import { collectCurrentProjectReferenceIndex } from './project-reference-adapters.js'
import { AddSceneEntityDefinitionCommand } from './script-editor.js'

test('a trigger needs both a behavior binding and an activation on its page', () => {
  expect(
    activePageTriggerActivation({ triggerActivation: { on: 'touch', range: 3 } }),
  ).toBeUndefined()
  expect(activePageTriggerActivation({ trigger: 'default' })).toBeUndefined()
})

test.each([
  { placement: { mode: 'actor', actorId: 'hero' }, expected: { actor: 'hero' } },
  { placement: { mode: 'sprite', spriteId: 'hero' }, expected: { sprite: 'hero' } },
  { placement: { mode: 'touch-zone', range: 0 }, expected: { on: 'touch', range: 0 } },
  { placement: { mode: 'interact-zone', range: 2 }, expected: { on: 'interact', range: 2 } },
] as const)('placing $placement.mode keeps the view and the script session together across undo and redo', async ({
  placement,
  expected,
}) => {
  const { main, script, history, serialize } = await sceneGuardFixture()
  const before = main.getState()
  const author = script.getState()
  const pos = { col: 7, row: 1, height: 0 }
  history.dispatch(
    new AddSceneEntityDefinitionCommand(
      'start',
      createCanonicalPlacedEntity('placed', pos, placement),
    ),
    new AddEntityCommand('start', createPlacedEntity('placed', pos, placement)),
  )
  const placed = () => main.getState().scenes[0]?.entities.at(-1)
  const canonical = () => script.getStateSnapshot().scenes[0]?.entities.at(-1)
  expect(before.scenes[0]?.entities).toEqual([])
  expect(main.getState().scenes[0]).not.toBe(before.scenes[0])
  expect(main.getState().scenes[1]).toBe(before.scenes[1])
  if ('on' in expected) {
    expect(placed()).toMatchObject({
      id: 'placed',
      zone: true,
      pos,
      pages: [{ trigger: { ...expected, stages: [{ body: [] }] } }],
    })
    expect(activePageTriggerActivation(canonical()?.pages?.[0])).toEqual(expected)
    expect(canonical()?.pages?.[0]?.trigger).toBe('default')
    expect(canonical()?.behaviors?.trigger?.default?.flow).toMatchObject({
      initial: 'initial',
      stages: [{ id: 'initial', body: [] }],
    })
  } else {
    expect(placed()).toEqual({ id: 'placed', pos, ...expected })
    expect(canonical()).toEqual({ id: 'placed', pos, ...expected })
  }
  await serialize()
  const committed = structuredClone([placed(), canonical()])
  expect(history.undo()).toBe(true)
  expect(main.getState().scenes[0]?.entities).toEqual([])
  expect(script.getState()).toEqual(author)
  expect(history.redo()).toBe(true)
  expect([placed(), canonical()]).toEqual(committed)
})

const position = { col: 7, row: 1, height: 0 }
async function placedSession() {
  const { state } = await referenceProject()
  const scene = state.scenes[0]!
  scene.entities = ['a', 'b', 'c'].map((id, index) => ({
    id,
    sprite: 'hero',
    pos: { ...position, col: 7 + index },
  }))
  assertProjectSaveValid(state)
  return new EditSession(state)
}

test.each([
  'a',
  'b',
])('undo returns removed entity %s to the front or middle without reordering siblings', async (id) => {
  const session = await placedSession()
  const before = session.getState().scenes[0]!.entities
  session.dispatch(new DeleteEntityCommand('start', id, collectCurrentProjectReferenceIndex))
  expect(session.getState().scenes[0]?.entities.map((entity) => entity.id)).toEqual(
    id === 'a' ? ['b', 'c'] : ['a', 'c'],
  )
  expect(before.map((entity) => entity.id)).toEqual(['a', 'b', 'c'])
  expect(session.undo()).toBe(true)
  expect(session.getState().scenes[0]?.entities).toEqual(before)
})

test('absent targets do not enter history and a move owns the destination', async () => {
  const session = await placedSession()
  const before = session.getState()
  expect(
    session.dispatch(
      new DeleteEntityCommand('start', 'missing', collectCurrentProjectReferenceIndex),
    ),
  ).toBe(false)
  expect(session.dispatch(new UpdateEntityCommand('missing', 'a', { collide: true }))).toBe(false)
  expect(session.getState()).toBe(before)
  const to = { col: 8, row: 2, height: 0 }
  const move = new MoveEntityCommand('start', 'a', to)
  to.row = 14
  session.dispatch(move)
  expect(session.getState().scenes[0]?.entities[0]?.pos).toEqual({ col: 8, row: 2, height: 0 })
  expect(before.scenes[0]?.entities[0]?.pos).toEqual(position)
  expect(session.undo()).toBe(true)
  expect(session.getState().scenes[0]?.entities[0]?.pos).toEqual(position)
  expect(session.canUndo()).toBe(false)
})

test('edits to collision, facing and visibility restore both absent and present values without moving the entity', async () => {
  const session = await placedSession()
  const first = () => session.getState().scenes[0]!.entities[0]!
  const original = first()
  session.dispatch(new UpdateEntityCommand('start', 'a', { hidden: true, collide: true }))
  expect(first()).toMatchObject({ pos: position, hidden: true, collide: true })
  expect(original.collide).toBeUndefined()
  session.dispatch(
    new UpdateEntityCommand('start', 'a', { hidden: undefined, facing: 'left', collide: false }),
  )
  expect(first()).toMatchObject({ pos: position, facing: 'left', collide: false })
  expect(first().hidden).toBeUndefined()
  session.undo()
  expect(first()).toMatchObject({ pos: position, hidden: true, collide: true })
  expect(first().facing).toBeUndefined()
  session.undo()
  expect(first()).toEqual({ id: 'a', pos: position, sprite: 'hero' })
})

test('clearing a hostile binding undoes to the captured team and chase settings', async () => {
  const session = await placedSession()
  const first = () => session.getState().scenes[0]?.entities[0]
  const draft = {
    enemyTeamId: 'practice',
    chase: { range: 6, speed: 2 },
    onVictory: { kind: 'hide', ticks: 80 },
    onPlayerFlee: { kind: 'remain' },
  } satisfies RuntimeHostileBehavior
  const expected = structuredClone(draft)
  const enable = new UpdateEntityCommand('start', 'a', { hostile: draft })
  draft.chase.range = 0
  const original = first()
  session.dispatch(enable)
  expect(first()?.hostile).toEqual(expected)
  expect(original?.hostile).toBeUndefined()
  assertProjectSaveValid(session.getState())
  session.dispatch(new UpdateEntityCommand('start', 'a', { hostile: undefined }))
  expect(first()?.hostile).toBeUndefined()
  session.undo()
  expect(first()?.hostile).toEqual(expected)
  session.undo()
  expect(first()?.hostile).toBeUndefined()
})
