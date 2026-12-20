import type { AuthorCommand } from '@type-pal/content'
import { expect, test, vi } from 'vitest'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import { stageFlow } from './__tests__/scene-reference-fixture.js'
import {
  AddAmbienceCommand,
  AmbienceInUseError,
  BattleFieldInUseError,
  DeleteAmbienceCommand,
  DeleteBattleFieldCommand,
  DeleteMapAssetCommand,
  DuplicateMapAssetCommand,
  MapAssetInUseError,
} from './commands.js'
import { type EditorState, EditSession } from './edit-session.js'
import { assertProjectSaveValid } from './project-diagnostics.js'
import {
  type CurrentProjectReferenceIndexProvider,
  collectCurrentProjectReferenceIndex,
} from './project-reference-adapters.js'

// Each uses the same deletion contract. A script edit can add a reference after undo,
// even when the main session has not changed.
test.each([
  {
    target: 'battlefield',
    remove: (provider: CurrentProjectReferenceIndexProvider) =>
      new DeleteBattleFieldCommand(0, provider),
    missing: (provider: CurrentProjectReferenceIndexProvider) =>
      new DeleteBattleFieldCommand(73, provider),
    reference: { kind: 'startBattle', enemyTeamId: 'practice', fieldId: 0 },
    present: (s: EditorState) => s.battleFields?.some((f) => f.id === 0),
    error: BattleFieldInUseError,
    use: 'start-battle',
  },
  {
    target: 'ambience',
    remove: (provider: CurrentProjectReferenceIndexProvider) =>
      new DeleteAmbienceCommand('dusk', provider),
    missing: (provider: CurrentProjectReferenceIndexProvider) =>
      new DeleteAmbienceCommand('missing', provider),
    reference: { kind: 'setAmbience', ambience: 'dusk' },
    present: (s: EditorState) => s.ambiences?.some((a) => a.id === 'dusk'),
    error: AmbienceInUseError,
    use: 'set-ambience',
  },
  {
    target: 'map',
    remove: (provider: CurrentProjectReferenceIndexProvider) =>
      new DeleteMapAssetCommand('yard', provider),
    missing: (provider: CurrentProjectReferenceIndexProvider) =>
      new DeleteMapAssetCommand('missing', provider),
    reference: { kind: 'setSceneMapOverride', mapId: 'yard' },
    present: (s: EditorState) => Object.hasOwn(s.maps, 'yard'),
    error: MapAssetInUseError,
    use: 'scene-map-override',
  },
] as const)('a $target deletion fails atomically and rechecks the author session on redo', async (contract) => {
  const { state, canonical } = await referenceProject()
  const setup = new EditSession(state)
  setup.dispatch(new AddAmbienceCommand('dusk', '黄昏'))
  setup.dispatch(
    new DuplicateMapAssetCommand('start', {
      id: 'yard',
      name: '院子',
      path: 'content/maps/yard.json',
    }),
  )
  const before = setup.getState()
  assertProjectSaveValid(before)
  const session = new EditSession(before)
  const unavailable = vi.fn(() => {
    throw new Error('index unavailable')
  })
  const { remove } = contract
  expect(session.dispatch(contract.missing(unavailable))).toBe(false)
  expect(unavailable).not.toHaveBeenCalled()
  expect(() => session.dispatch(remove(unavailable))).toThrow('index unavailable')
  expect(session.getState()).toBe(before)
  expect(session.getHistoryVersion()).toBe(0)
  const provider = vi.fn((current: EditorState) =>
    collectCurrentProjectReferenceIndex(current, canonical),
  )
  expect(session.dispatch(remove(provider))).toBe(true)
  expect(contract.present(session.getState())).toBe(false)
  expect(session.undo()).toBe(true)
  const restored = session.getState()
  expect(contract.present(restored)).toBe(true)
  const command: AuthorCommand = contract.reference
  canonical.scenes[0]!.hooks = {
    onEnter: { variants: { arrival: { label: '进入', order: 0, flow: stageFlow([command]) } } },
  }
  provider.mockClear()
  expect(() => session.redo()).toThrow(contract.error)
  expect(provider).toHaveBeenCalledOnce()
  expect(session.getState()).toBe(restored)
  expect(session.canRedo()).toBe(true)
  expect(() => session.dispatch(remove(provider))).toThrow(
    expect.objectContaining({
      references: [
        expect.objectContaining({
          relation: expect.objectContaining({ use: contract.use }),
          locator: expect.objectContaining({ kind: 'canonical-script' }),
        }),
      ],
    }),
  )
  expect(session.getState()).toBe(restored)
  expect(session.canRedo()).toBe(true)
})

test('reference projection keeps the implicit day/night pair and current world separate from the script session', async () => {
  const { state } = await referenceProject()
  state.ambiences = [
    { id: 'day', name: '白天', tint: [255, 255, 255] },
    { id: 'night', name: '夜晚', tint: [117, 229, 255] },
  ]
  const removeNight = new DeleteAmbienceCommand('night', collectCurrentProjectReferenceIndex)
  const explicit: EditorState = {
    ...state,
    sharedScripts: {
      'shared/evening': {
        name: '入夜',
        self: 'none',
        body: [{ kind: 'setAmbience', ambience: 'night' }],
      },
    },
  }
  expect(() => removeNight.apply(explicit)).toThrow(AmbienceInUseError)
  expect(explicit.ambiences?.map((item) => item.id)).toEqual(['day', 'night'])
  state.scriptChunks = {
    clock: { version: 1, id: 'clock', scripts: { cycle: [{ kind: 'toggleDayNight', ms: 800 }] } },
  }
  expect(() =>
    new DeleteAmbienceCommand('day', collectCurrentProjectReferenceIndex).apply(state),
  ).toThrow(/仍被 1 处引用/)
  expect(() => removeNight.apply(state)).toThrow(/仍被 1 处引用/)
  const live = {
    ...state,
    scriptChunks: {},
    worlds: [
      { ambience: 'day', party: [], reserve: [], money: 0, learnedSkills: {}, inventory: [] },
    ],
  }
  expect(() =>
    new DeleteAmbienceCommand('day', collectCurrentProjectReferenceIndex).apply(live),
  ).toThrow(
    expect.objectContaining({
      references: [expect.objectContaining({ where: 'worlds[0].ambience' })],
    }),
  )
  expect(removeNight.apply(live).ambiences?.map(({ id }) => id)).toEqual(['day'])
})
