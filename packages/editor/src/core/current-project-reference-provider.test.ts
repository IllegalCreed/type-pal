import { checkAuthorScriptLibrary, type WorldVariableRegistryV1 } from '@type-pal/content'
import { expect, test } from 'vitest'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import {
  DeleteActorCommand,
  DeleteWorldVariableCommand,
  WorldVariableInUseError,
} from './commands.js'
import { EditSession } from './edit-session.js'
import {
  collectCurrentProjectDeletionImpact,
  collectCurrentProjectReferenceIndex,
  createCurrentProjectReferenceIndexProvider,
} from './project-reference-adapters.js'

function variables() {
  return referenceProject((files) => {
    files['content/world-variables.json'] = {
      'flag.first': { kind: 'flag', name: 'First flag', description: '', initial: false },
      'flag.second': { kind: 'flag', name: 'Second flag', description: '', initial: false },
      used: { kind: 'flag', name: 'Used flag', description: '', initial: false },
      unused: { kind: 'number', name: 'Unused variable', description: '', initial: 0 },
    } satisfies WorldVariableRegistryV1
  })
}

test('current provider observes canonical-session replacement on the same shell without retaining old variable edges', async () => {
  const { state, canonical } = await variables()
  let current = {
    ...canonical,
    sharedScripts: {
      main: {
        name: 'Main',
        self: 'none' as const,
        body: [{ kind: 'setFlag' as const, flag: 'flag.first', value: true }],
      },
    },
  }
  checkAuthorScriptLibrary(current.sharedScripts)
  const provider = createCurrentProjectReferenceIndexProvider(() => current)
  const before = structuredClone({ state, current })
  const first = provider(state).referencesTo({ kind: 'world-variable', id: 'flag.first' })
  expect(first.map(({ target, relation, where }) => ({ target, relation, where }))).toEqual([
    {
      target: { kind: 'world-variable', id: 'flag.first' },
      relation: { kind: 'world-variable', variableKind: 'flag', access: 'write' },
      where: 'sharedScripts.main.body[0].flag',
    },
  ])
  expect({ state, current }).toEqual(before)
  current = {
    ...current,
    sharedScripts: {
      main: {
        name: 'Main',
        self: 'none',
        body: [{ kind: 'setFlag', flag: 'flag.second', value: true }],
      },
    },
  }
  checkAuthorScriptLibrary(current.sharedScripts)
  const nextBefore = structuredClone(current)
  const next = provider(state)
  expect(next.referencesTo({ kind: 'world-variable', id: 'flag.first' })).toEqual([])
  expect(
    next.referencesTo({ kind: 'world-variable', id: 'flag.second' }).map((edge) => edge.where),
  ).toEqual(['sharedScripts.main.body[0].flag'])
  expect(first[0]!.target).toEqual({ kind: 'world-variable', id: 'flag.first' })
  expect(current).toEqual(nextBefore)
  expect(state).toEqual(before.state)
})
test('co-deleting the actual shared-script owner removes its blocker while another source remains', async () => {
  const { state, canonical } = await variables()
  canonical.sharedScripts = {
    first: {
      name: 'Same label',
      self: 'none',
      body: [{ kind: 'setFlag', flag: 'used', value: true }],
    },
    second: {
      name: 'Same label',
      self: 'none',
      body: [{ kind: 'setFlag', flag: 'used', value: false }],
    },
  }
  checkAuthorScriptLibrary(canonical.sharedScripts)
  const provider = createCurrentProjectReferenceIndexProvider(() => canonical),
    before = structuredClone({ state, canonical })
  const target = { kind: 'world-variable', id: 'used' } as const
  const all = collectCurrentProjectDeletionImpact(provider, state, target)
  expect(all.blockers.map((edge) => edge.where).sort()).toEqual([
    'sharedScripts.first.body[0].flag',
    'sharedScripts.second.body[0].flag',
  ])
  const partial = collectCurrentProjectDeletionImpact(provider, state, target, [
    target,
    { kind: 'shared-script', id: 'first' },
  ])
  expect(partial.blockers.map((edge) => edge.where)).toEqual(['sharedScripts.second.body[0].flag'])
  expect(partial.warnings).toEqual([])
  expect(
    collectCurrentProjectDeletionImpact(provider, state, target, [
      target,
      { kind: 'shared-script', id: 'first' },
      { kind: 'shared-script', id: 'second' },
    ]),
  ).toEqual({ references: [], blockers: [], warnings: [] })
  expect({ state, canonical }).toEqual(before)
})

test('the current index blocks deleting a referenced variable and author history restores only the unused one', async () => {
  const { state, canonical } = await variables()
  canonical.sharedScripts = {
    main: { name: 'Main', self: 'none', body: [{ kind: 'setFlag', flag: 'used', value: true }] },
  }
  const session = new EditSession(state)
  const before = structuredClone(state)
  const provider = createCurrentProjectReferenceIndexProvider(() => canonical)
  const index = provider(session.getState())
  expect(
    index.referencesTo({ kind: 'world-variable', id: 'used' }).map((edge) => edge.where),
  ).toEqual(['sharedScripts.main.body[0].flag'])
  expect(index.referencesTo({ kind: 'world-variable', id: 'unused' })).toEqual([])
  expect(session.getState()).toEqual(before)
  expect(() => session.dispatch(new DeleteWorldVariableCommand('used', provider))).toThrow(
    WorldVariableInUseError,
  )
  expect(session.canUndo()).toBe(false)
  expect(session.getState()).toEqual(before)

  expect(session.dispatch(new DeleteWorldVariableCommand('unused', provider))).toBe(true)
  expect(session.getState().worldVariables).not.toHaveProperty('unused')
  expect(session.getState().worldVariables).toHaveProperty('used', {
    kind: 'flag',
    name: 'Used flag',
    description: '',
    initial: false,
  })
  expect(session.undo()).toBe(true)
  expect(session.getState().worldVariables).toEqual(before.worldVariables)
})

test('the current index addresses the actor used by a real scene entity when refusing deletion', async () => {
  const { state } = await referenceProject((files) => {
    files['content/scenes/start.json'] = {
      id: 'start',
      mapId: 'start',
      entry: { pos: { col: 12, row: 0, height: 0 }, facing: 'down' },
      entities: [{ id: 'actor-owner', actor: 'ally-2', pos: { col: 9, row: 0, height: 0 } }],
    }
  })
  const session = new EditSession(state)
  const target = { kind: 'actor', id: 'ally-2' } as const
  expect(
    collectCurrentProjectReferenceIndex(state)
      .referencesTo(target)
      .map((edge) => edge.where),
  ).toContain('scenes[0](start).entities[0](actor-owner).actor')
  expect(() =>
    session.dispatch(new DeleteActorCommand('ally-2', collectCurrentProjectReferenceIndex)),
  ).toThrow(/仍被 \d+ 处引用/)
  expect(session.getState().actors.some((actor) => actor.id === 'ally-2')).toBe(true)
  expect(session.canUndo()).toBe(false)
})
