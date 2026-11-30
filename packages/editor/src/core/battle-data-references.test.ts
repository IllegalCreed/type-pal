import {
  checkAuthorScriptLibrary,
  validateActors,
  validateAuthorEnemies,
  validateAuthorItems,
  validateAuthorScenes,
  validateCurrentManifestStartup,
  validatePoisons,
  validateSkills,
} from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import { stageFlow } from './__tests__/scene-reference-fixture.js'
import { collectBattleDataReferences } from './battle-data-references.js'
import { UpdateActorCommand } from './commands.js'
import type { EditorState } from './edit-session.js'
import { EditSession } from './edit-session.js'
import { openLocalProject } from './open-local.js'
import { assertProjectSaveValid } from './project-diagnostics.js'
import { toEditorState } from './project-io.js'
import { buildBlankProject } from './seed.js'
import { AddSkillCommand } from './skill-commands.js'

async function fixture(): Promise<EditorState> {
  const { state } = await referenceProject((files) => {
    const actors = validateActors(files['content/actors.json'])
    const hero = actors.find(({ id }) => id === 'hero')
    if (!hero?.battler) throw new Error('trial fixture has no hero battler')
    hero.battler.initialMagic = ['trial-spark']
    hero.battler.cooperativeMagicSkillId = 'trial-spark'
    files['content/actors.json'] = actors

    const { skills } = validateSkills(files['content/skills.json'])
    skills[0]!.effects = [{ kind: 'applyPoison', poisonId: '9' }]
    files['content/skills.json'] = {
      skills,
      levelUp: { hero: [{ level: 2, skillId: 'trial-spark' }] },
    }
    files['content/poisons.json'] = [
      { id: 9, name: '九号毒', curability: 'common', color: 0, counters: 10 },
      { id: 10, name: '十号毒', curability: 'common', color: 0, lethalWith: 9 },
    ]
    const { manifest } = validateCurrentManifestStartup(files['manifest.json'])
    manifest.content.poisons = 'content/poisons.json'
    manifest.entryPoints[0]!.startWorld.seedConditions = { hero: { poisonIds: [9] } }
    files['manifest.json'] = manifest

    const [enemy] = validateAuthorEnemies(files['content/enemies.json'])
    if (!enemy) throw new Error('trial fixture has no enemy')
    files['content/enemies.json'] = [
      {
        ...enemy,
        ai: {
          ...enemy.ai,
          rules: [
            { at: 'act', do: { kind: 'cast', skillId: 'trial-spark' } },
            { at: 'act', do: { kind: 'transform', enemyId: 'second' } },
          ],
        },
      },
      { ...enemy, id: 'second', name: 'trial-spark' },
    ]
    files['content/enemy-teams.json'] = [
      { id: 'practice', slots: ['second', null, null, null, null] },
    ]
    const [scene] = validateAuthorScenes([files['content/scenes/start.json']])
    if (!scene) throw new Error('trial fixture has no entry scene')
    files['content/scenes/start.json'] = {
      ...scene,
      hooks: {
        onEnter: {
          initial: 'poison',
          variants: {
            poison: {
              label: '施毒',
              order: 0,
              flow: stageFlow([
                {
                  kind: 'applyActorCondition',
                  actor: 'hero',
                  condition: { kind: 'poison', poisonId: 9 },
                },
              ]),
            },
          },
        },
      },
    }
    files['content/shared-scripts.json'] = {
      cleanse: {
        name: '清毒',
        self: 'none',
        body: [
          {
            kind: 'clearActorCondition',
            actor: 'hero',
            condition: { kind: 'poison', poisonId: 9 },
          },
        ],
      },
    }
  })
  return state
}

describe('battle data deletion references', () => {
  const referencesTo = (state: EditorState, target: 'skill' | 'enemy' | 'poison', id: string) =>
    collectBattleDataReferences(state, target).filter((reference) => reference.targetId === id)

  test('collects every typed skill owner without guessing ordinary string fields', async () => {
    const references = referencesTo(await fixture(), 'skill', 'trial-spark')
    expect(references.map((entry) => entry.kind)).toEqual([
      'actor-cooperative-magic',
      'actor-initial-magic',
      'enemy-cast',
      'level-up',
    ])
  })

  test('collects enemy team, cross-enemy and owner-internal self references', async () => {
    const state = await fixture()
    state.enemies![1]!.ai.rules = [
      { at: 'act', do: { kind: 'summon', enemyId: 'second', count: 1 } },
    ]
    expect(referencesTo(state, 'enemy', 'second').map((entry) => entry.kind)).toEqual([
      'enemy-transform',
      'enemy-summon',
      'enemy-team-slot',
    ])
  })

  test('collects entry seed, story commands, skill effects and poison relations as blocking poison references', async () => {
    expect(referencesTo(await fixture(), 'poison', '9').map((entry) => entry.kind)).toEqual([
      'entry-point-seed-poison',
      'poison-lethal-pair',
      'command-actor-condition-poison',
      'command-actor-condition-poison',
      'skill-poison',
    ])
  })

  test('retains owner self-edges for the unified deletion scope to classify', async () => {
    const state = await fixture()
    state.poisons![0]!.counters = 9
    const references = referencesTo(state, 'poison', '9')
    expect(references.map((entry) => entry.kind)).toEqual([
      'entry-point-seed-poison',
      'poison-counter',
      'poison-lethal-pair',
      'command-actor-condition-poison',
      'command-actor-condition-poison',
      'skill-poison',
    ])
    expect(
      references.some((entry) => entry.locator?.kind === 'poison' && entry.locator.poisonId === 9),
    ).toBe(true)
  })
})

test('author skills used by the cooperative slot and initial list have distinct deletion locations', async () => {
  const { project, scenes, scriptChunks, stamps } = await openLocalProject(
    memoryAuthorDirectory(await buildBlankProject('Battle skill references')).dir,
  )
  try {
    const session = new EditSession(toEditorState(project, scenes, {}, scriptChunks, stamps))
    session.dispatch(new AddSkillCommand('skill.fire', '火'))
    session.dispatch(new AddSkillCommand('skill.ice', '冰'))
    session.dispatch(new AddSkillCommand('skill.duo', '合击'))
    const hero = session.getState().actors.find((actor) => actor.id === 'hero')
    if (!hero?.battler) throw new Error('Missing seed hero battler')
    session.dispatch(
      new UpdateActorCommand(hero.id, {
        battler: {
          ...hero.battler,
          initialMagic: ['skill.fire', 'skill.ice'],
          cooperativeMagicSkillId: 'skill.duo',
        },
      }),
    )
    const references = collectBattleDataReferences(session.getState(), 'skill')
    expect(
      references.map(({ kind, targetId, where, locator }) => ({ kind, targetId, where, locator })),
    ).toEqual([
      {
        kind: 'actor-cooperative-magic',
        targetId: 'skill.duo',
        where: 'actors[0](hero).battler.cooperativeMagicSkillId',
        locator: { kind: 'actor', actorId: 'hero' },
      },
      {
        kind: 'actor-initial-magic',
        targetId: 'skill.fire',
        where: 'actors[0](hero).battler.initialMagic[0]',
        locator: { kind: 'actor', actorId: 'hero' },
      },
      {
        kind: 'actor-initial-magic',
        targetId: 'skill.ice',
        where: 'actors[0](hero).battler.initialMagic[1]',
        locator: { kind: 'actor', actorId: 'hero' },
      },
    ])
  } finally {
    project.source.dispose?.()
  }
})

test('exclude-script poison scan keeps the exact static references but omits canonical command references', async () => {
  const { state } = await referenceProject()
  state.poisons = [{ id: 9, name: 'Nine', curability: 'common', color: 0 }]
  state.skills[0]!.effects = [{ kind: 'applyPoison', poisonId: '9' }]
  state.sharedScripts = {
    dose: {
      name: 'Dose',
      self: 'none',
      body: [
        { kind: 'applyActorCondition', actor: 'hero', condition: { kind: 'poison', poisonId: 9 } },
      ],
    },
  }
  validatePoisons(state.poisons)
  validateSkills({ skills: state.skills, levelUp: state.levelUp })
  checkAuthorScriptLibrary(state.sharedScripts)
  const before = structuredClone(state)
  const included = collectBattleDataReferences(state, 'poison')
  const excluded = collectBattleDataReferences(state, 'poison', { includeScriptCommands: false })
  expect(excluded).toEqual([
    {
      target: 'poison',
      targetId: '9',
      kind: 'skill-poison',
      label: `技能 ${state.skills[0]!.name}`,
      where: `skills[0](${state.skills[0]!.id}).effects[0].poisonId`,
      detail: '施加毒',
      locator: { kind: 'skill', skillId: state.skills[0]!.id },
    },
  ])
  expect(included.filter((entry) => entry.kind === 'command-actor-condition-poison')).toEqual([
    {
      target: 'poison',
      targetId: '9',
      kind: 'command-actor-condition-poison',
      label: '共享脚本 Dose',
      where: 'sharedScripts.dose.body[0].condition.poisonId',
      detail: '剧情施毒或指定解毒',
      locator: { kind: 'shared-script', scriptId: 'dose' },
    },
  ])
  expect(included.filter((entry) => entry.kind !== 'command-actor-condition-poison')).toEqual(
    excluded,
  )
  expect(state).toEqual(before)
})
test('enemy team references preserve repeated enemy slots separately rather than deduplicating by target', async () => {
  const { state } = await referenceProject()
  state.enemyTeams = [{ id: 'practice', slots: ['dummy', null, 'dummy', null, null] }]
  const before = structuredClone(state)
  expect(collectBattleDataReferences(state, 'enemy')).toEqual([
    {
      target: 'enemy',
      targetId: 'dummy',
      kind: 'enemy-team-slot',
      label: '敌队 practice',
      where: 'enemyTeams[0](practice).slots[0]',
      detail: '敌队槽位 1',
      locator: { kind: 'enemy-team', enemyTeamId: 'practice' },
    },
    {
      target: 'enemy',
      targetId: 'dummy',
      kind: 'enemy-team-slot',
      label: '敌队 practice',
      where: 'enemyTeams[0](practice).slots[2]',
      detail: '敌队槽位 3',
      locator: { kind: 'enemy-team', enemyTeamId: 'practice' },
    },
  ])
  expect(state).toEqual(before)
})

test('保存门后 trial-sword grantSkill 指向 trial-spark，trial-herb 无授予边', async () => {
  const { state } = await referenceProject((files) => {
    const sword = validateAuthorItems(files['content/items.json']).find(
      ({ id }) => id === 'trial-sword',
    )
    if (!sword?.equip) throw new Error('Missing trial sword equipment')
    sword.equip.effects.push({ kind: 'grantSkill', skillId: 'trial-spark' })
  })
  assertProjectSaveValid(state)
  const itemsSnap = structuredClone(state.items)
  const refs = collectBattleDataReferences(state, 'skill')
  expect(state.items).toEqual(itemsSnap)
  expect(refs).toEqual([
    {
      target: 'skill',
      targetId: 'trial-spark',
      kind: 'item-grant-skill',
      label: '物品 trial.sword',
      where: 'items[1](trial-sword).equip.effects[1].skillId',
      detail: '装备后授予技能',
      locator: { kind: 'item', itemId: 'trial-sword' },
    },
  ])
})
