import { validateCurrentManifestStartup, validateSkills } from '@type-pal/content'
import { describe, expect, test, vi } from 'vitest'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import {
  BattleDataInUseError,
  DeleteEnemyCommand,
  DeletePoisonCommand,
  DeleteSkillCommand,
} from './commands.js'
import { type EditorState, EditSession } from './edit-session.js'
import {
  buildProjectReferenceSnapshot,
  createProjectReferenceIndex,
  createProjectReferenceSource,
  type ProjectReferenceTarget,
} from './project-reference.js'
import { collectCurrentProjectReferenceIndex } from './project-reference-adapters.js'
import type { ScriptEditorState } from './script-editor.js'

async function state(): Promise<EditorState> {
  const { state } = await referenceProject((files) => {
    const { skills } = validateSkills(files['content/skills.json'])
    const [skill] = skills
    if (!skill) throw new Error('trial fixture has no skill')
    files['content/skills.json'] = {
      skills: [
        { ...skill, effects: [{ kind: 'applyPoison', poisonId: '9' }] },
        { ...skill, id: 'trial-blaze', name: '技能乙' },
      ],
      levelUp: {},
    }
    const { manifest } = validateCurrentManifestStartup(files['manifest.json'])
    manifest.content.poisons = 'content/poisons.json'
    manifest.entryPoints[0].startWorld.seedConditions = { hero: { poisonIds: [9] } }
    files['manifest.json'] = manifest
    files['content/poisons.json'] = [{ id: 9, name: '九号毒', curability: 'common', color: 0 }]
    files['content/shared-scripts.json'] = {
      poison: {
        name: '施毒',
        self: 'none',
        body: [
          {
            kind: 'applyActorCondition',
            actor: 'hero',
            condition: { kind: 'poison', poisonId: 9 },
          },
        ],
      },
    }
  })
  return state
}

const currentReferences = (state: EditorState) => collectCurrentProjectReferenceIndex(state)

function externalBlockingIndex(target: Extract<ProjectReferenceTarget, { id: string }>) {
  const relation =
    target.kind === 'skill'
      ? ({ kind: 'battle-data-use', target: 'skill', use: 'actor-initial-magic' } as const)
      : target.kind === 'enemy'
        ? ({ kind: 'battle-data-use', target: 'enemy', use: 'enemy-team-slot' } as const)
        : ({ kind: 'battle-data-use', target: 'poison', use: 'item-poison' } as const)
  return createProjectReferenceIndex(
    buildProjectReferenceSnapshot([
      {
        target,
        source: createProjectReferenceSource({ kind: 'project-part', id: 'external' }, '外部引用'),
        relation,
        where: 'external.reference',
        locator: { kind: 'unavailable', reason: '测试外部引用' },
        deletePolicy: 'block',
      },
    ]),
  )
}

async function unreferencedState(): Promise<EditorState> {
  const current = await state()
  current.enemyTeams = []
  current.skills = current.skills.map((skill) => ({ ...skill, effects: [] }))
  for (const entry of current.manifest.entryPoints) delete entry.startWorld.seedConditions
  current.sharedScripts = {}
  return current
}

describe('battle data delete commands', () => {
  test('fail closed while references exist', async () => {
    const current = await state()
    expect(() => new DeletePoisonCommand(9, currentReferences).apply(current)).toThrow(
      BattleDataInUseError,
    )
    expect(() => new DeleteEnemyCommand('dummy', currentReferences).apply(current)).toThrow(
      BattleDataInUseError,
    )
  })

  test('delete and invert preserve exact index for unreferenced objects', async () => {
    const current = await state()
    const skill = new DeleteSkillCommand('trial-blaze', currentReferences)
    const withoutSkill = skill.apply(current)
    expect(withoutSkill.skills.map((entry) => entry.id)).toEqual(['trial-spark'])
    expect(skill.invert(withoutSkill).skills.map((entry) => entry.id)).toEqual([
      'trial-spark',
      'trial-blaze',
    ])

    const unreferenced = await unreferencedState()
    const enemy = new DeleteEnemyCommand('dummy', currentReferences)
    const withoutEnemy = enemy.apply(unreferenced)
    expect(withoutEnemy.enemies).toEqual([])
    expect(enemy.invert(withoutEnemy).enemies?.[0]?.id).toBe('dummy')

    const poison = new DeletePoisonCommand(9, currentReferences)
    const withoutPoison = poison.apply(unreferenced)
    expect(withoutPoison.poisons).toEqual([])
    expect(poison.invert(withoutPoison).poisons?.[0]?.id).toBe(9)
  })

  test('live canonical learn-skill and actor-condition poison block a stale shell', async () => {
    const current = await unreferencedState()
    const canonical: ScriptEditorState = {
      scenes: [],
      items: [],
      sharedScripts: {
        live: {
          name: '实时战斗数据',
          self: 'none',
          body: [
            { kind: 'learnSkill', role: 0, skill: 'trial-blaze' },
            {
              kind: 'applyActorCondition',
              actor: 'hero',
              condition: { kind: 'poison', poisonId: 9 },
            },
          ],
        },
      },
    }
    const provider = vi.fn((editorState: EditorState) =>
      collectCurrentProjectReferenceIndex(editorState, canonical),
    )
    expect(() => new DeleteSkillCommand('trial-blaze', provider).apply(current)).toThrow(
      BattleDataInUseError,
    )
    expect(() => new DeletePoisonCommand(9, provider).apply(current)).toThrow(BattleDataInUseError)
    expect(provider).toHaveBeenCalledTimes(2)
  })

  test('self enemy and poison edges remain visible without self-locking deletion', async () => {
    const current = await unreferencedState()
    current.enemies![0] = {
      ...current.enemies![0]!,
      ai: {
        ...current.enemies![0]!.ai,
        rules: [{ at: 'act', do: { kind: 'transform', enemyId: 'dummy' } }],
      },
    }
    current.poisons![0] = { ...current.poisons![0]!, counters: 9 }
    const index = currentReferences(current)
    const enemy = { kind: 'enemy', id: 'dummy' } as const
    const poison = { kind: 'poison', id: '9' } as const
    expect(index.referencesTo(enemy).map(({ where }) => where)).toEqual([
      'enemies[0](dummy).ai.rules[0].do.enemyId',
    ])
    expect(index.referencesTo(poison).map(({ where }) => where)).toEqual(['poisons[0](9).counters'])
    expect(new DeleteEnemyCommand('dummy', currentReferences).apply(current).enemies).toEqual([])
    expect(new DeletePoisonCommand(9, currentReferences).apply(current).poisons).toEqual([])
  })

  test('missing targets skip the oracle and provider failures leave history untouched', async () => {
    const current = await unreferencedState()
    const unused = vi.fn(() => {
      throw new Error('不应调用')
    })
    expect(new DeleteSkillCommand('missing', unused).apply(current)).toBe(current)
    expect(new DeleteEnemyCommand('missing', unused).apply(current)).toBe(current)
    expect(new DeletePoisonCommand(999, unused).apply(current)).toBe(current)
    expect(unused).not.toHaveBeenCalled()

    for (const command of [
      new DeleteSkillCommand('trial-blaze', () => {
        throw new Error('oracle down')
      }),
      new DeleteEnemyCommand('dummy', () => {
        throw new Error('oracle down')
      }),
      new DeletePoisonCommand(9, () => {
        throw new Error('oracle down')
      }),
    ]) {
      const session = new EditSession(current)
      expect(() => session.dispatch(command)).toThrow('oracle down')
      expect(session.getState()).toBe(current)
      expect(session.getHistoryVersion()).toBe(0)
    }
  })

  test('redo revalidates skill, enemy and poison targets against the current oracle', async () => {
    const cases = [
      {
        target: { kind: 'skill', id: 'trial-blaze' } as const,
        command: (provider: typeof currentReferences) =>
          new DeleteSkillCommand('trial-blaze', provider),
        exists: (editorState: EditorState) =>
          editorState.skills.some((skill) => skill.id === 'trial-blaze'),
      },
      {
        target: { kind: 'enemy', id: 'dummy' } as const,
        command: (provider: typeof currentReferences) => new DeleteEnemyCommand('dummy', provider),
        exists: (editorState: EditorState) =>
          editorState.enemies?.some((enemy) => enemy.id === 'dummy') ?? false,
      },
      {
        target: { kind: 'poison', id: '9' } as const,
        command: (provider: typeof currentReferences) => new DeletePoisonCommand(9, provider),
        exists: (editorState: EditorState) =>
          editorState.poisons?.some((poison) => poison.id === 9) ?? false,
      },
    ]
    for (const entry of cases) {
      let blocked = false
      const provider: typeof currentReferences = (editorState) =>
        blocked ? externalBlockingIndex(entry.target) : currentReferences(editorState)
      const session = new EditSession(await unreferencedState())
      session.dispatch(entry.command(provider))
      expect(session.undo()).toBe(true)
      blocked = true
      expect(() => session.redo()).toThrow(BattleDataInUseError)
      expect(entry.exists(session.getState())).toBe(true)
      expect(session.canRedo()).toBe(true)
    }
  })
})
