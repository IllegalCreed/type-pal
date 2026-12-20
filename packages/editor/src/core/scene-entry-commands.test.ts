import { expect, test } from 'vitest'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import { loadBlankCommandProject } from './__tests__/blank-command-project.js'
import { DeleteSceneEntryCommand, UpdateSceneCommand, UpsertSceneEntryCommand } from './commands.js'
import type { EditorState } from './edit-session.js'
import { EditSession } from './edit-session.js'
import { assertProjectSaveValid } from './project-diagnostics.js'
import { collectCurrentProjectReferenceIndex } from './project-reference-adapters.js'

const door = { label: '正门', pos: { col: 6, row: 1, height: 0 } }
const side = { label: '侧门', pos: { col: 7, row: 1, height: 1 } }

async function startWithDoor() {
  const { state } = await loadBlankCommandProject()
  state.scenes[0]!.entries = { door: structuredClone(door) }
  assertProjectSaveValid(state)
  return new EditSession(state)
}

test('a missing named entry skips reference lookup even when its ID is inherited', async () => {
  const session = await startWithDoor()
  const before = session.getState()
  const remove = new DeleteSceneEntryCommand('start', 'constructor', () => {
    throw new Error('no registered target')
  })
  expect(session.dispatch(remove)).toBe(false)
  expect(session.getState()).toBe(before)
  expect(session.canUndo()).toBe(false)
})

test('a registered constructor entry supports addition, editing, deletion and undo alongside another door', async () => {
  const session = await startWithDoor()
  const entries = () => session.getState().scenes[0]?.entries
  expect(session.dispatch(new UpsertSceneEntryCommand('start', 'constructor', side))).toBe(true)
  expect(entries()).toEqual({ door, constructor: side })
  assertProjectSaveValid(session.getState())
  const moved = { label: '西门', pos: { col: 8, row: 2, height: 1 } }
  session.dispatch(new UpsertSceneEntryCommand('start', 'constructor', moved))
  expect(entries()).toEqual({ door, constructor: moved })
  session.dispatch(
    new DeleteSceneEntryCommand('start', 'constructor', collectCurrentProjectReferenceIndex),
  )
  expect(entries()).toEqual({ door })
  expect(session.undo()).toBe(true)
  expect(entries()).toEqual({ door, constructor: moved })
  expect(session.undo()).toBe(true)
  expect(entries()).toEqual({ door, constructor: side })
  expect(session.undo()).toBe(true)
  expect(entries()).toEqual({ door })
  expect(session.redo()).toBe(true)
  expect(entries()).toEqual({ door, constructor: side })
})

test('替换落点表捕获独立坐标，清空后可撤销', async () => {
  const { state } = await loadBlankCommandProject()
  const entries = { side: { pos: { col: 3, row: 4, height: 0 }, facing: 'up' as const } }
  const update = new UpdateSceneCommand('start', { entries })
  const original = structuredClone(entries)
  entries.side.pos.col = 99
  const changed = update.apply(state)
  expect(changed.scenes[0]!.entries).toEqual(original)
  expect(changed.scenes[0]!.entries).not.toBe(entries)
  expect(state.scenes[0]!.entries).toBeUndefined()
  expect(update.invert(changed).scenes[0]!.entries).toBeUndefined()

  const clear = new UpdateSceneCommand('start', { entries: undefined })
  const cleared = clear.apply(changed)
  expect(cleared.scenes[0]!.entries).toBeUndefined()
  expect(clear.invert(cleared).scenes[0]!.entries).toEqual(original)
})

test('renaming an entry preserves canonical call sites and blocks deletion while in use', async () => {
  const { state, canonical } = await referenceProject()
  const scene = canonical.scenes[0]!
  const entries = {
    used: { label: '有引用', pos: { col: 1, row: 2, height: 0 } },
    free: { label: '无引用', pos: { col: 3, row: 4, height: 0 } },
  }
  scene.entries = entries
  state.scenes[0]!.entries = entries
  canonical.sharedScripts.arrival = {
    name: '进场',
    self: 'none',
    body: [
      { kind: 'loadScene', scene: scene.id, entryId: 'used' },
      { kind: 'loadScene', scene: scene.id, entryId: 'used' },
    ],
  }
  const references = (current: EditorState) =>
    collectCurrentProjectReferenceIndex(current, canonical)
  const updated = new UpsertSceneEntryCommand(scene.id, 'used', {
    label: '改名后',
    pos: { col: 8, row: 9, height: 1 },
  }).apply(state)
  expect(updated.scenes[0]?.entries?.used?.label).toBe('改名后')
  expect(
    references(updated)
      .referencesTo({ kind: 'scene-entry', sceneId: scene.id, entryId: 'used' })
      .map(({ where }) => where),
  ).toEqual(['sharedScripts.arrival.body[0].entryId', 'sharedScripts.arrival.body[1].entryId'])
  expect(() => new DeleteSceneEntryCommand(scene.id, 'used', references).apply(updated)).toThrow(
    /正被 2 处脚本引用/,
  )
  const command = new DeleteSceneEntryCommand(scene.id, 'free', references)
  const deleted = command.apply(updated)
  expect(deleted.scenes[0]?.entries?.free).toBeUndefined()
  expect(command.invert(deleted).scenes[0]?.entries?.free).toEqual(entries.free)
})

test('redo rechecks a newly added scene-entry reference without consuming the future', async () => {
  const { state, canonical } = await referenceProject()
  const scene = state.scenes[0]!
  scene.entries = { door }
  canonical.scenes[0]!.entries = { door }
  const session = new EditSession(state)
  session.dispatch(
    new DeleteSceneEntryCommand(scene.id, 'door', (current) =>
      collectCurrentProjectReferenceIndex(current, canonical),
    ),
  )
  expect(session.getState().scenes[0]?.entries).toBeUndefined()
  expect(session.undo()).toBe(true)
  canonical.sharedScripts.arrival = {
    name: '返回',
    self: 'none',
    body: [{ kind: 'loadScene', scene: scene.id, entryId: 'door' }],
  }
  expect(() => session.redo()).toThrow('正被 1 处脚本引用')
  expect(session.getState().scenes[0]?.entries).toEqual({ door })
  expect(session.canRedo()).toBe(true)
})
