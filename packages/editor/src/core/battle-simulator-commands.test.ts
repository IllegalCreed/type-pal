import type { TrialBag } from '@type-pal/reforge'
import { expect, test } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { simulatorLibrary } from './__tests__/battle-simulator-fixture.js'
import {
  battleSimulatorDependentPlans,
  deleteBattleSimulatorRecord,
  putBattleSimulatorRecord,
  SetBattleSimulatorLibraryCommand,
} from './battle-simulator-commands.js'
import {
  emptyBattleSimulatorLibrary,
  parseBattleSimulatorLibrary,
  type TrialPreset,
} from './battle-simulator-library.js'
import { EditSession } from './edit-session.js'
import { openLocalProject } from './open-local.js'
import { toEditorState } from './project-io.js'
import { buildBlankProject } from './seed.js'

const bag = (id: string, name = id): TrialPreset<TrialBag> => ({
  id,
  name,
  description: '',
  config: { items: [{ itemId: 'herb', quantity: 2 }] },
})
function library() {
  const value = simulatorLibrary()
  value.bags = [bag('bag-1')]
  const original = value.plans[0]!
  value.plans = ['plan-1', 'plan-2'].map((id) => ({
    ...structuredClone(original),
    id,
    config: { ...structuredClone(original.config), bag: { kind: 'preset', presetId: 'bag-1' } },
  }))
  return parseBattleSimulatorLibrary(value)
}
test('put inserts and replaces by stable ID without changing ordering or input content', () => {
  const empty = emptyBattleSimulatorLibrary(),
    one = putBattleSimulatorRecord(empty, 'bags', bag('b1'))
  const two = putBattleSimulatorRecord(one, 'bags', bag('b2')),
    before = structuredClone(two)
  const replacement = bag('b1', 'Replacement')
  const result = putBattleSimulatorRecord(two, 'bags', replacement)
  expect(result.bags).toEqual([replacement, bag('b2')])
  expect(two).toEqual(before)
  expect(empty.bags).toEqual([])
  expect(one.bags).toEqual([bag('b1')])
})
test('dependency lookup distinguishes plan records and all three preset source domains', () => {
  const value = library(),
    before = structuredClone(value)
  expect(battleSimulatorDependentPlans(value, 'plans', 'plan-1')).toEqual([])
  expect(battleSimulatorDependentPlans(value, 'bags', 'bag-1')).toEqual(['plan-1', 'plan-2'])
  expect(battleSimulatorDependentPlans(value, 'allies', 'party-a')).toEqual(['plan-1', 'plan-2'])
  expect(battleSimulatorDependentPlans(value, 'enemies', 'enemy-a')).toEqual(['plan-1', 'plan-2'])
  expect(value).toEqual(before)
})
test('missing preset rejects and an independent preset deletes without touching any plan', () => {
  const value = library(),
    before = structuredClone(value)
  expect(() => deleteBattleSimulatorRecord(value, 'bags', 'missing')).toThrow('预设不存在：missing')
  const free = putBattleSimulatorRecord(value, 'bags', bag('free'))
  expect(deleteBattleSimulatorRecord(free, 'bags', 'free', [])).toEqual(value)
  expect(value).toEqual(before)
})
test.each([
  { label: 'empty', confirmed: [] },
  { label: 'partial', confirmed: ['plan-1'] },
  { label: 'stale', confirmed: ['plan-1', 'stale-plan'] },
])('incomplete or stale confirmation $label rejects with exact dependencies and preserves input', ({
  confirmed,
}) => {
  const value = library(),
    before = structuredClone(value)
  expect(() => deleteBattleSimulatorRecord(value, 'bags', 'bag-1', confirmed)).toThrow(
    expect.objectContaining({
      name: 'BattleSimulatorPresetInUseError',
      planIds: ['plan-1', 'plan-2'],
    }),
  )
  expect(value).toEqual(before)
})
test('complete confirmation is order-independent and preserves full dangling plans for later repair', () => {
  const value = library(),
    before = structuredClone(value)
  expect(deleteBattleSimulatorRecord(value, 'bags', 'bag-1', ['plan-2', 'plan-1'])).toEqual({
    ...before,
    bags: [],
  })
  expect(value).toEqual(before)
})
test('normal project history restores exact configuration, protects aliases and retains redo on no-op', async () => {
  const disk = memoryAuthorDirectory(await buildBlankProject('sim-test'))
  const opened = await openLocalProject(disk.dir)
  const state = toEditorState(
    opened.project,
    opened.scenes,
    {},
    {},
    opened.stamps,
    opened.battleSimulator,
  )
  const session = new EditSession(state)
  const input = simulatorLibrary(),
    before = structuredClone(input)
  const command = new SetBattleSimulatorLibraryCommand(input)
  input.plans[0]!.name = 'later mutation'
  expect(session.dispatch(command)).toBe(true)
  expect(session.getState().battleSimulator).toEqual(before)
  expect(session.isDirty()).toBe(true)
  expect(state.battleSimulator).toBeUndefined()
  expect(session.undo()).toBe(true)
  expect(session.getState().battleSimulator).toBeUndefined()
  expect(
    session.dispatch(
      new SetBattleSimulatorLibraryCommand({
        ...before,
        allies: [],
        enemies: [],
        bags: [],
        plans: [],
      }),
    ),
  ).toBe(false)
  expect(session.redo()).toBe(true)
  expect(session.getState().battleSimulator).toEqual(before)
  const modified = putBattleSimulatorRecord(before, 'plans', {
    ...before.plans[0]!,
    name: 'Renamed',
  })
  session.dispatch(new SetBattleSimulatorLibraryCommand(modified))
  const actualAfter = session.getState(),
    snapshot = structuredClone(actualAfter)
  expect(session.undo()).toBe(true)
  expect(actualAfter).toEqual(snapshot)
  expect(session.getState().battleSimulator).toEqual(before)
  expect(session.redo()).toBe(true)
  expect(session.getState().battleSimulator).toEqual(modified)
})

test('a command that did not run has no snapshot to undo', async () => {
  const opened = await openLocalProject(
    memoryAuthorDirectory(await buildBlankProject('trial-history')).dir,
  )
  const state = toEditorState(opened.project, opened.scenes, {}, {}, opened.stamps)
  const command = new SetBattleSimulatorLibraryCommand(simulatorLibrary())
  expect(() => command.invert(state)).toThrow('战斗模拟器命令尚未执行')
})
