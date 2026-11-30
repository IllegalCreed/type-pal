import { validateSkills } from '@type-pal/content'
import { collectBattleTrialIssues, loadCurrentProjectFrom } from '@type-pal/reforge'
import { expect, test } from 'vitest'
import { simulatorLibrary } from './__tests__/battle-simulator-fixture.js'
import { battleTrialProjectFiles, fixtureSource } from './__tests__/battle-trial-project.js'
import { emptyBattleSimulatorLibrary } from './battle-simulator-library.js'
import {
  applyTrialSubject,
  collectSimulatorLibraryIssues,
  emptyTrialMember,
  emptyTrialPlan,
  resolveTrialDraft,
  trialCatalog,
} from './battle-simulator-state.js'
import { toEditorState } from './project-io.js'

async function fixture() {
  const project = await loadCurrentProjectFrom(fixtureSource(await battleTrialProjectFiles()))
  const state = toEditorState(project, [project.authorContent.entryScene], {}, {}, [])
  state.skills.push({ ...structuredClone(state.skills[0]!), id: 'ice' })
  state.actors.find((actor) => actor.id === 'hero')!.battler!.initialMagic = ['trial-spark']
  validateSkills({ skills: state.skills, levelUp: state.levelUp })
  return state
}
test.each([
  ['enemy-team', 'practice', { kind: 'team', teamId: 'practice' }, '当前敌队已不存在'],
  [
    'enemy',
    'dummy',
    { kind: 'slots', slots: ['dummy', null, null, null, null] },
    '当前敌人已不存在',
  ],
] as const)('subject %s sets only a temporary override and rejects a missing identity', async (kind, id, expected, message) => {
  const state = await fixture(),
    library = emptyBattleSimulatorLibrary(),
    plan = emptyTrialPlan(state)
  const before = structuredClone({ state, library, plan })
  const next = applyTrialSubject(plan, library, state, { kind, id })
  expect(next).toEqual({ ...before.plan, overrides: { enemies: expected } })
  expect(() => applyTrialSubject(plan, library, state, { kind, id: 'missing' })).toThrow(message)
  expect({ state, library, plan }).toEqual(before)
})
test('skill subject resolves inherited skills once, preserves original plan/state and never raises MP', async () => {
  const state = await fixture(),
    library = emptyBattleSimulatorLibrary(),
    plan = emptyTrialPlan(state)
  const member = emptyTrialMember('hero')
  member.mp = { kind: 'value', value: 1 }
  plan.party = { kind: 'inline', config: { members: [member] } }
  const before = structuredClone({ state, library, plan })
  const next = applyTrialSubject(plan, library, state, { kind: 'skill', id: 'ice' }, 'hero')
  const resolved = resolveTrialDraft(library, next)
  expect(resolved.party.members).toEqual([
    { ...member, skills: { kind: 'replace', ids: ['trial-spark', 'ice'] } },
  ])
  const nextBefore = structuredClone(next)
  const again = applyTrialSubject(next, library, state, { kind: 'skill', id: 'ice' }, 'hero')
  expect(again).toEqual(nextBefore)
  expect(next).toEqual(nextBefore)
  expect(() =>
    applyTrialSubject(plan, library, state, { kind: 'skill', id: 'ice' }, 'missing'),
  ).toThrow('请选择本方案中的施放队员')
  expect(() =>
    applyTrialSubject(plan, library, state, { kind: 'skill', id: 'missing' }, 'hero'),
  ).toThrow('当前技能已不存在')
  expect({ state, library, plan }).toEqual(before)
})
test('the trial validator sees the real actor, skill, enemy and bag item from the editor', async () => {
  const state = await fixture()
  const library = emptyBattleSimulatorLibrary()
  const actor = emptyTrialMember('hero')
  actor.skills = { kind: 'replace', ids: ['ice'] }
  const config = resolveTrialDraft(library, {
    ...emptyTrialPlan(state),
    party: { kind: 'inline', config: { members: [actor] } },
    enemies: { kind: 'inline', config: { kind: 'team', teamId: 'practice' } },
    bag: { kind: 'inline', config: { items: [{ itemId: 'trial-herb', quantity: 1 }] } },
  })
  expect(collectBattleTrialIssues(config, trialCatalog(state))).toEqual([])
  config.party.members[0]!.skills = { kind: 'replace', ids: ['bad-skill'] }
  const errors = collectBattleTrialIssues(config, trialCatalog(state))
  expect(errors).toContainEqual(expect.objectContaining({ path: 'party.members[0].skills' }))
})

test('a new trial starts in the first declared field, or the default field if none is declared', async () => {
  const state = await fixture()
  const original = state.battleFields?.[0]
  if (!original) throw new Error('test project has no battlefields')
  state.battleFields = [
    { ...original, id: 3 },
    { ...original, id: 9 },
  ]
  expect(emptyTrialPlan(state).fieldId).toBe(3)
  expect(emptyTrialPlan({ ...state, battleFields: undefined }).fieldId).toBe(0)
})

test('a newly added member inherits skills and uses full resources without preset overrides', () => {
  expect(emptyTrialMember('hero')).toEqual({
    actorId: 'hero',
    stats: {},
    equipment: {},
    skills: { kind: 'inherit' },
    hp: { kind: 'full' },
    mp: { kind: 'full' },
  })
})

test('workbench issues are owned by the affected preset and do not include unrelated blank fields', async () => {
  const state = await fixture()
  const library = simulatorLibrary()
  const party = library.allies[0]!
  party.config.members = [emptyTrialMember('hero'), emptyTrialMember('missing-actor')]
  const plan = library.plans[0]!
  plan.config.party = { kind: 'preset', presetId: 'missing-preset' }

  const issues = collectSimulatorLibraryIssues(library, state)
  expect(issues.filter((issue) => issue.directory === 'allies')).toEqual([
    expect.objectContaining({ recordId: party.id, path: 'party.members[1].actorId' }),
  ])
  expect(issues.filter((issue) => issue.directory === 'plans')).toEqual([
    expect.objectContaining({
      recordId: plan.id,
      path: 'sources',
      message: '我方预设不存在：missing-preset',
    }),
  ])
})
