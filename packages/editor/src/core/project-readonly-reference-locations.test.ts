import {
  buildWorld,
  checkScriptLibrary,
  type ScriptChunkV1,
  utf8ByteLength,
  validateCurrentManifestStartup,
} from '@type-pal/content'
import { expect, test } from 'vitest'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import type { ProjectReferenceTarget } from './project-reference.js'
import { collectCurrentProjectReferenceIndex } from './project-reference-adapters.js'

// The optional runtime projection is attached after opening a current author project.
test('a runtime script fragment leaves stable readonly blockers alongside author references', async () => {
  const { state, canonical } = await referenceProject((files) => {
    const { manifest } = validateCurrentManifestStartup(files['manifest.json'])
    manifest.content.poisons = 'content/poisons.json'
    files['manifest.json'] = manifest
    files['content/poisons.json'] = [{ id: 9, name: '练习毒', curability: 'common', color: 0 }]
    files['content/shared-scripts.json'] = {
      learn: {
        name: '习得与施毒',
        self: 'none',
        body: [
          { kind: 'learnSkill', role: 0, skill: 'trial-spark' },
          {
            kind: 'applyActorCondition',
            actor: 'hero',
            condition: { kind: 'poison', poisonId: 9 },
          },
        ],
      },
    }
  })
  const chunk: ScriptChunkV1 = {
    id: 'runtime',
    version: 1,
    scripts: {
      arrive: [{ kind: 'wait', ms: 1 }],
      encounter: [
        { kind: 'setSceneOnEnter', scene: 'start', script: { chunk: 'runtime', id: 'arrive' } },
        { kind: 'startBattle', enemyTeamId: 'practice', fieldId: 0 },
        { kind: 'setAmbience', ambience: 'day' },
        { kind: 'toggleDayNight', ms: 800 },
        { kind: 'learnSkill', role: 0, skill: 'trial-spark' },
        { kind: 'applyActorCondition', actor: 'hero', condition: { kind: 'poison', poisonId: 9 } },
        { kind: 'setParty', members: ['hero'] },
        { kind: 'setActorSprite', actor: 'hero', sprite: 'hero' },
        { kind: 'setActorAppearance', actor: 'hero', battleSprite: 'starter-fighter' },
        { kind: 'giveItem', itemId: 'trial-herb' },
      ],
    },
  }
  state.scriptChunks = { runtime: chunk }
  checkScriptLibrary(
    {
      version: 1,
      shards: { shared: 1, global: {} },
      chunks: {
        runtime: {
          path: 'scripts/runtime.json',
          bytes: utf8ByteLength(JSON.stringify(chunk)),
        },
      },
    },
    state.scriptChunks,
  )

  const index = collectCurrentProjectReferenceIndex(state, canonical)
  const owner = { kind: 'script-chunk', chunkId: 'runtime', scriptId: 'encounter' }
  for (const [target, relation, suffix] of [
    [
      { kind: 'scene', id: 'start' },
      { kind: 'command-target', use: 'legacy-scene-script-binding' },
      '[0].scene',
    ],
    [
      { kind: 'enemy-team', id: 'practice' },
      { kind: 'enemy-team-use', use: 'start-battle' },
      '[1].enemyTeamId',
    ],
    [
      { kind: 'battle-field', id: '0' },
      { kind: 'battle-field-use', use: 'start-battle' },
      '[1].fieldId',
    ],
    [{ kind: 'ambience', id: 'night' }, { kind: 'ambience-use', use: 'toggle-day-night' }, '[3]'],
    [
      { kind: 'skill', id: 'trial-spark' },
      { kind: 'battle-data-use', use: 'command-learn-skill' },
      '[4].skill',
    ],
    [
      { kind: 'poison', id: '9' },
      { kind: 'battle-data-use', use: 'command-actor-condition-poison' },
      '[5].condition.poisonId',
    ],
    [{ kind: 'world-sprite', id: 'hero' }, { kind: 'world-sprite-use' }, '[7].sprite'],
    [
      { kind: 'battle-sprite', id: 'starter-fighter' },
      { kind: 'battle-sprite-use', expectedProfile: 'player-fighter' },
      '[8].battleSprite',
    ],
    [{ kind: 'item', id: 'trial-herb' }, { kind: 'item-use', access: 'reward' }, '0/9.itemId'],
  ] satisfies [ProjectReferenceTarget, object, string][]) {
    expect(
      index.referencesTo(target).filter(({ source }) => source.owner.kind === 'script-chunk'),
    ).toMatchObject([
      {
        where: `scriptChunks["runtime"].scripts["encounter"]${suffix}`,
        relation,
        source: { owner },
        locator: { kind: 'unavailable' },
        deletePolicy: 'block',
      },
    ])
  }
  expect(
    index
      .referencesTo({ kind: 'actor', id: 'hero' })
      .filter(({ source }) => source.owner.kind === 'script-chunk')
      .map(({ relation }) => relation),
  ).toContainEqual({
    kind: 'actor-use',
    use: 'command-set-party-member',
  })
  expect(index.referencesTo({ kind: 'ambience', id: 'day' })).toMatchObject([
    { relation: { kind: 'ambience-use', use: 'set-ambience' }, source: { owner } },
    { relation: { kind: 'ambience-use', use: 'toggle-day-night' }, source: { owner } },
  ])
  for (const target of [
    { kind: 'skill', id: 'trial-spark' },
    { kind: 'poison', id: '9' },
  ] as const) {
    expect(index.referencesTo(target)).toMatchObject([
      { locator: { kind: 'canonical-script' } },
      { locator: { kind: 'unavailable' } },
    ])
  }
})

test('runtime-world use blocks deletion without linking to an author field', async () => {
  const { state, canonical } = await referenceProject((files) => {
    const { manifest } = validateCurrentManifestStartup(files['manifest.json'])
    manifest.content.poisons = 'content/poisons.json'
    files['manifest.json'] = manifest
    files['content/poisons.json'] = [{ id: 9, name: '练习毒', curability: 'common', color: 0 }]
  })
  const world = buildWorld(
    {
      party: ['hero', 'ally-2'],
      money: 0,
      inventory: [{ itemId: 'trial-sword', count: 1 }],
    },
    Object.fromEntries(state.actors.map((actor) => [actor.id, actor])),
  )
  const [hero, ally] = world.party
  if (!hero || !ally) throw new Error('Missing trial party')
  world.party = [hero]
  world.reserve = [ally]
  world.ambience = 'night'
  world.learnedSkills = { [hero.id]: ['trial-spark'] }
  world.skillUseCounts = { [hero.id]: { 'trial-spark': 2 } }
  hero.equipment.weapon = 'trial-sword'
  hero.poisons = [{ poisonId: 9, tickIndex: 0 }]
  ally.poisons = [{ poisonId: 9, tickIndex: 1 }]
  hero.appearance = {
    spriteId: 'hero',
    battleSprite: 'starter-fighter',
    portrait: 'portrait.probe',
  }
  state.worlds = [world]
  const index = collectCurrentProjectReferenceIndex(state, canonical)

  for (const [target, paths] of [
    [{ kind: 'actor', id: 'hero' }, ['worlds[0].party[0].template']],
    [{ kind: 'actor', id: 'ally-2' }, ['worlds[0].reserve[0].template']],
    [{ kind: 'ambience', id: 'night' }, ['worlds[0].ambience']],
    [{ kind: 'asset', id: 'portrait.probe' }, ['worlds[0].party[0].appearance.portrait']],
    [
      { kind: 'battle-sprite', id: 'starter-fighter' },
      ['worlds[0].party[0].appearance.battleSprite'],
    ],
    [{ kind: 'world-sprite', id: 'hero' }, ['worlds[0].party[0].appearance.spriteId']],
    [
      { kind: 'item', id: 'trial-sword' },
      ['worlds[0].inventory[0].itemId', 'worlds[0].party[0].equipment.weapon'],
    ],
    [
      { kind: 'poison', id: '9' },
      ['worlds[0].party[0].poisons[0].poisonId', 'worlds[0].reserve[0].poisons[0].poisonId'],
    ],
    [
      { kind: 'skill', id: 'trial-spark' },
      [
        `worlds[0].learnedSkills["${hero.id}"][0]`,
        `worlds[0].skillUseCounts["${hero.id}"]["trial-spark"]`,
      ],
    ],
  ] satisfies [ProjectReferenceTarget, string[]][]) {
    const { blockers } = index.deletionImpact(target, index.deletionScopeFor([target]))
    expect(blockers.filter(({ source }) => source.owner.kind === 'runtime-world')).toMatchObject(
      paths.map((where) => ({
        where,
        source: { owner: { kind: 'runtime-world' }, label: '运行态/存档' },
        locator: { kind: 'unavailable' },
        deletePolicy: 'block',
      })),
    )
  }
})
