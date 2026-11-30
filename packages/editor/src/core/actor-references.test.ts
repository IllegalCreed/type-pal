import {
  type ActorReferenceKind,
  type AuthorCommand,
  applySetParty,
  buildWorld,
  validateActors,
  validateAuthorEnemies,
  validateAuthorItems,
  validateAuthorScenes,
  validateCurrentManifestStartup,
  validateSkills,
} from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import { stageFlow } from './__tests__/scene-reference-fixture.js'
import { ActorInUseError, DeleteActorCommand } from './actor-commands.js'
import { collectActorReferences } from './actor-references.js'
import { collectCurrentProjectReferenceIndex } from './project-reference-adapters.js'

const hero = { kind: 'actor', id: 'hero' } as const
const ally = { kind: 'actor', id: 'ally-2' } as const
async function authorReferencesProject() {
  return referenceProject((files) => {
    const actors = validateActors(files['content/actors.json'])
    const lead = actors.find(({ id }) => id === hero.id)
    const companion = actors.find(({ id }) => id === ally.id)
    if (!lead?.battler || !companion?.battler) throw new Error('trial actors must be battlers')
    companion.battler.coveredBy = hero.id
    files['content/actors.json'] = actors

    const { manifest } = validateCurrentManifestStartup(files['manifest.json'])
    manifest.entryPoints[0].startWorld.seedStats = { hero: { hp: 1 } }
    manifest.entryPoints[0].startWorld.seedConditions = { hero: { poisonResistance: 1 } }
    files['manifest.json'] = manifest

    const [scene] = validateAuthorScenes([files['content/scenes/start.json']])
    if (!scene) throw new Error('trial fixture has no entry scene')
    scene.entities.push({
      id: 'hero-instance',
      pos: { col: 1, row: 1, height: 0 },
      actor: hero.id,
    })
    const commands: AuthorCommand[] = [
      {
        kind: 'branch',
        cond: { kind: 'inParty', actorId: hero.id },
        then: [{ kind: 'wait', ms: 1 }],
      },
      { kind: 'setActorSprite', actor: hero.id, sprite: lead.spriteId },
      { kind: 'setActorAppearance', actor: hero.id, spriteId: lead.spriteId },
      { kind: 'setParty', members: [hero.id] },
      {
        kind: 'applyActorCondition',
        actor: hero.id,
        condition: { kind: 'status', status: 'protect', turns: 7 },
      },
      {
        kind: 'dialog',
        cue: {
          identity: { kind: 'actor', actor: hero.id },
          slot: 'bottom',
          rows: [{ text: lead.name }],
        },
      },
    ]
    scene.hooks = {
      onEnter: {
        variants: {
          arrival: { label: '入场', order: 0, flow: stageFlow(commands) },
        },
      },
    }
    files['content/scenes/start.json'] = scene

    const items = validateAuthorItems(files['content/items.json'])
    const sword = items.find(({ id }) => id === 'trial-sword')
    if (!sword?.equip) throw new Error('trial fixture has no equipment')
    sword.equip.effects.push({ kind: 'battleSprite', byActor: { hero: lead.battler.battleSprite } })
    files['content/items.json'] = items

    const [opponent] = validateAuthorEnemies(files['content/enemies.json'])
    if (!opponent) throw new Error('trial fixture has no enemy')
    opponent.ai.rules = [
      { at: 'act', when: { kind: 'playerInParty', role: hero.id }, do: { kind: 'attack' } },
    ]
    opponent.choreography = [
      {
        at: 'battleStart',
        body: [
          {
            kind: 'applyActorGrowth',
            actor: hero.id,
            delta: {
              level: 0,
              maxHP: 1,
              maxMP: 0,
              attack: 0,
              magicAttack: 0,
              defense: 0,
              speed: 0,
              luck: 0,
            },
          },
          { kind: 'playActorCastEffect', actor: hero.id, effect: 'pre-magic-white-flash' },
        ],
      },
    ]
    files['content/enemies.json'] = [opponent]

    const { skills } = validateSkills(files['content/skills.json'])
    files['content/skills.json'] = {
      skills,
      levelUp: { hero: [{ level: 2, skillId: 'trial-spark' }] },
    }
  })
}

const externalKinds = [
  'scene-entity-actor',
  'entry-point-party',
  'entry-point-seed-stats',
  'entry-point-seed-condition',
  'condition-in-party',
  'enemy-condition-player-in-party',
  'actor-covered-by',
  'item-equipable-by',
  'item-battle-sprite-by-actor',
  'command-set-actor-sprite',
  'command-set-actor-appearance',
  'command-set-party-member',
  'command-actor-condition',
  'enemy-apply-actor-growth',
  'enemy-play-actor-cast-effect',
  'dialogue-actor',
] as const satisfies readonly ActorReferenceKind[]

describe('actor references and deletion ownership', () => {
  test('author objects and canonical script commands resolve to editable deletion blockers', async () => {
    const { state, canonical } = await authorReferencesProject()
    const index = collectCurrentProjectReferenceIndex(state, canonical)
    const { blockers } = index.deletionImpact(hero, index.deletionScopeFor([hero]))
    const uses = blockers.flatMap(({ relation }) =>
      relation.kind === 'actor-use' ? [relation.use] : [],
    )
    expect(uses.sort()).toEqual([...externalKinds].sort())
    expect(blockers.map(({ locator }) => locator.kind).sort()).toEqual([
      ...Array<string>(6).fill('canonical-script'),
      ...Array<string>(10).fill('object'),
    ])
  })

  test('the static scan omits scene commands and preserves enemy choreography and source labels', async () => {
    const { state } = await authorReferencesProject()
    const full = collectActorReferences(state)
    const kept = collectActorReferences(state, { includeScriptCommands: false })
    const sceneCommands = [
      'condition-in-party',
      'command-set-actor-sprite',
      'command-set-actor-appearance',
      'command-set-party-member',
      'command-actor-condition',
      'dialogue-actor',
    ]
    expect(full.filter(({ kind }) => sceneCommands.includes(kind)).map(({ kind }) => kind)).toEqual(
      sceneCommands,
    )
    expect(kept).toEqual(full.filter(({ kind }) => !sceneCommands.includes(kind)))
    for (const [kind, expected] of [
      ['scene-entity-actor', '人物预制实例'],
      ['item-equipable-by', '物品可装备人物'],
      ['item-battle-sprite-by-actor', '装备战斗形象映射'],
      ['actor-covered-by', '援护者'],
      ['level-up-owner', '随人物复制/删除的伴随数据'],
    ] as const) {
      expect(kept.find((reference) => reference.kind === kind)?.detail).toBe(expected)
    }
  })

  test('deleting an unused actor also removes its own relationship and growth rows', async () => {
    const { state } = await referenceProject()
    const companion = state.actors.find(({ id }) => id === ally.id)
    const sword = state.items.find(({ id }) => id === 'trial-sword')
    if (!companion?.battler || !sword?.equip)
      throw new Error('trial fixture missing its actor or sword')
    companion.battler.coveredBy = ally.id
    sword.equip.equipableBy = [hero.id]
    state.levelUp = { [ally.id]: [{ level: 2, skillId: 'trial-spark' }] }
    const index = collectCurrentProjectReferenceIndex(state)
    expect(
      index
        .referencesTo(ally)
        .map(({ where }) => where)
        .sort(),
    ).toEqual(['actors[1](ally-2).battler.coveredBy', 'levelUp.ally-2'])
    const deletion = new DeleteActorCommand(ally.id, collectCurrentProjectReferenceIndex)
    const deleted = deletion.apply(state)
    expect(deleted.actors.map(({ id }) => id)).not.toContain(ally.id)
    expect(deleted.levelUp).toEqual({})
    const restored = deletion.invert(deleted)
    expect(restored.actors[1]).toEqual(companion)
    expect(restored.levelUp).toEqual({ [ally.id]: [{ level: 2, skillId: 'trial-spark' }] })
  })

  test('a canonical item private script attaches its blocker and editor location to the item', async () => {
    const { state, canonical } = await referenceProject((files) => {
      const items = validateAuthorItems(files['content/items.json'])
      const sword = items.find(({ id }) => id === 'trial-sword')
      const herb = items.find(({ id }) => id === 'trial-herb')
      if (!herb || !sword?.equip) throw new Error('trial fixture missing its items')
      sword.equip.equipableBy = [hero.id]
      herb.use = {
        target: 'scene',
        consuming: false,
        effects: [
          {
            kind: 'itemPrivateScript',
            script: {
              id: 'use',
              body: [{ kind: 'setParty', members: [hero.id, ally.id] }],
            },
          },
        ],
      }
      files['content/items.json'] = items
    })
    const provider = (current: typeof state) =>
      collectCurrentProjectReferenceIndex(current, canonical)
    const index = provider(state)
    expect(index.deletionImpact(ally, index.deletionScopeFor([ally])).blockers).toMatchObject([
      {
        source: {
          owner: {
            kind: 'script-owner',
            owner: { kind: 'item-private-script', itemId: 'trial-herb' },
          },
        },
        relation: { kind: 'actor-use', use: 'command-set-party-member' },
        locator: { kind: 'canonical-script' },
      },
    ])
    expect(() => new DeleteActorCommand(ally.id, provider).apply(state)).toThrow(ActorInUseError)
  })

  test.each([
    ['world-party-template', [hero.id, ally.id], 'party[1]'],
    ['world-reserve-template', [hero.id], 'reserve[0]'],
  ] as const)('attached %s is a read-only blocker for that exact actor', async (use, party, position) => {
    const { state, project } = await referenceProject()
    const sword = state.items.find(({ id }) => id === 'trial-sword')
    if (!sword?.equip) throw new Error('trial fixture has no equipment')
    sword.equip.equipableBy = [hero.id]
    const world = buildWorld(state.manifest.entryPoints[0].startWorld, project.actorsById)
    applySetParty(world, [hero.id, ally.id], project.actorsById)
    applySetParty(world, party, project.actorsById)
    state.worlds = [world]
    const index = collectCurrentProjectReferenceIndex(state)
    expect(index.deletionImpact(ally, index.deletionScopeFor([ally])).blockers).toMatchObject([
      {
        where: `worlds[0].${position}.template`,
        relation: { kind: 'actor-use', use },
        locator: {
          kind: 'unavailable',
          reason: '运行态存档只读，没有作者对象可供跳转。',
        },
      },
    ])
  })
})
