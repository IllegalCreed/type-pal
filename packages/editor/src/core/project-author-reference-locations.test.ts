import {
  type AuthorCommand,
  type AuthorScriptLibrary,
  validateActors,
  validateAssetCatalog,
  validateAuthorEnemies,
  validateAuthorItems,
  validateAuthorScenes,
  validateCurrentManifestStartup,
  validateSprites,
} from '@type-pal/content'
import { expect, test } from 'vitest'
import { referenceProject } from '../__tests__/current-project-reference-fixture.js'
import { stageFlow } from './__tests__/scene-reference-fixture.js'
import { assertProjectSaveValid } from './project-diagnostics.js'
import { collectCurrentProjectReferenceIndex } from './project-reference-adapters.js'
import { mergeEditorProjectionWithCurrentAuthorState } from './script-editor-projection.js'

function startScene(files: Record<string, unknown>) {
  const [scene] = validateAuthorScenes([files['content/scenes/start.json']])
  if (!scene) throw new Error('Missing trial start scene')
  files['content/scenes/start.json'] = scene
  return scene
}

test('entry and map navigation use stable references while a named landing contributes one edge', async () => {
  const { state, canonical } = await referenceProject((files) => {
    const scene = startScene(files)
    scene.entries = { west: { label: '西门', pos: { ...scene.entry.pos } } }
    files['content/shared-scripts.json'] = {
      route: {
        name: '着陆点',
        self: 'none',
        body: [{ kind: 'loadScene', scene: 'start', entryId: 'west' }],
      },
    } satisfies AuthorScriptLibrary
  })
  assertProjectSaveValid(mergeEditorProjectionWithCurrentAuthorState(canonical, state))
  const index = collectCurrentProjectReferenceIndex(state, canonical)
  const entry = index.referencesTo({ kind: 'scene-entry', sceneId: 'start', entryId: 'west' })
  const scene = index.referencesTo({ kind: 'scene', id: 'start' })
  expect(entry).toMatchObject([
    {
      where: 'sharedScripts.route.body[0].entryId',
      relation: { kind: 'command-target', use: 'load-scene-entry' },
    },
  ])
  expect(scene.map(({ id, where }) => ({ id, where }))).toEqual([
    { id: expect.any(Number), where: 'manifest.entryPoints.new-game.scene' },
    { id: entry[0]?.id, where: 'sharedScripts.route.body[0].entryId' },
  ])
  expect(scene[0]?.locator).toEqual({
    kind: 'object',
    object: { kind: 'entry-point', id: 'new-game' },
  })
  expect(index.referencesTo({ kind: 'map', id: 'start' })).toMatchObject([
    {
      where: 'scenes.start.mapId',
      locator: { kind: 'object', object: { kind: 'scene', id: 'start' }, section: 'map' },
    },
  ])
})

test('buy links to the shop at its exact command and neither sell command adds an edge', async () => {
  const { state, canonical } = await referenceProject((files) => {
    const { manifest } = validateCurrentManifestStartup(files['manifest.json'])
    manifest.content.shops = 'content/shops.json'
    files['manifest.json'] = manifest
    files['content/shops.json'] = [{ id: 7, items: ['trial-herb'] }]
    files['content/shared-scripts.json'] = {
      trading: {
        name: '买卖',
        self: 'none',
        body: [
          { kind: 'openShop', shop: 0, mode: 'sell' },
          { kind: 'openShop', shop: 7, mode: 'buy' },
          { kind: 'openShop', shop: 7, mode: 'sell' },
        ],
      },
    } satisfies AuthorScriptLibrary
  })
  assertProjectSaveValid(mergeEditorProjectionWithCurrentAuthorState(canonical, state))
  const index = collectCurrentProjectReferenceIndex(state, canonical)
  expect(index.referencesTo({ kind: 'shop', id: '0' })).toEqual([])
  expect(index.referencesTo({ kind: 'shop', id: '7' })).toMatchObject([
    {
      where: 'sharedScripts.trading.body[1].shop',
      locator: { kind: 'canonical-script', reference: { locator: { commandPath: '1' } } },
    },
  ])
})

test('scene, hostile entity and startBattle each own their battle-field links', async () => {
  const { state, canonical } = await referenceProject((files) => {
    const scene = startScene(files)
    scene.battleFieldId = 25
    scene.entities.push({
      id: 'guard',
      zone: true,
      pos: { ...scene.entry.pos },
      hostile: {
        enemyTeamId: 'practice',
        battleFieldId: 26,
        onVictory: { kind: 'remove' },
        onPlayerFlee: { kind: 'remain' },
      },
    })
    scene.hooks = {
      onEnter: {
        variants: {
          arrive: {
            label: '迎敌',
            order: 0,
            flow: stageFlow([
              { kind: 'startBattle', enemyTeamId: 'practice', fieldId: 0 },
              { kind: 'setAmbience', ambience: 'day' },
              { kind: 'toggleDayNight', ms: 800 },
            ]),
          },
        },
      },
    }
    files['content/battle-fields.json'] = [0, 25, 26].map((id) => ({
      id,
      screenWave: 0,
      magicEffect: { wind: 0, thunder: 0, water: 0, fire: 0, earth: 0 },
    }))
  })
  assertProjectSaveValid(mergeEditorProjectionWithCurrentAuthorState(canonical, state))
  const index = collectCurrentProjectReferenceIndex(state, canonical)
  expect(index.referencesTo({ kind: 'battle-field', id: '24' })).toMatchObject([
    {
      relation: { kind: 'battle-field-use', use: 'project-default' },
      locator: { kind: 'unavailable' },
      deletePolicy: 'block',
    },
  ])
  expect(index.referencesTo({ kind: 'battle-field', id: '25' })).toMatchObject([
    {
      relation: { kind: 'battle-field-use', use: 'scene-default' },
      locator: {
        kind: 'object',
        object: { kind: 'scene', id: 'start' },
        section: 'battle-field',
      },
    },
  ])
  expect(index.referencesTo({ kind: 'battle-field', id: '26' })).toMatchObject([
    {
      relation: { kind: 'battle-field-use', use: 'hostile' },
      locator: { kind: 'object', object: { kind: 'entity', sceneId: 'start', entityId: 'guard' } },
    },
  ])
  expect(index.referencesTo({ kind: 'battle-field', id: '0' })).toMatchObject([
    {
      relation: { kind: 'battle-field-use', use: 'start-battle' },
      locator: { kind: 'canonical-script', reference: { locator: { commandPath: '0' } } },
    },
  ])
  expect(index.referencesTo({ kind: 'enemy-team', id: 'practice' })).toMatchObject([
    { relation: { kind: 'enemy-team-use', use: 'hostile' } },
    { relation: { kind: 'enemy-team-use', use: 'start-battle' } },
  ])
  expect(index.referencesTo({ kind: 'ambience', id: 'day' })).toMatchObject([
    { relation: { kind: 'ambience-use', use: 'set-ambience' } },
    { relation: { kind: 'ambience-use', use: 'toggle-day-night' } },
  ])
  expect(index.referencesTo({ kind: 'ambience', id: 'night' })).toMatchObject([
    { relation: { kind: 'ambience-use', use: 'toggle-day-night' } },
  ])
})

test('battle data keeps self references visible and external sources blocking deletion', async () => {
  const { state, canonical } = await referenceProject((files) => {
    const [enemy] = validateAuthorEnemies(files['content/enemies.json'])
    if (!enemy) throw new Error('Missing trial enemy')
    enemy.ai.rules = [{ at: 'act', do: { kind: 'transform', enemyId: enemy.id } }]
    files['content/enemies.json'] = [
      enemy,
      {
        ...enemy,
        id: 'summoner',
        ai: {
          ...enemy.ai,
          rules: [{ at: 'act', do: { kind: 'summon', enemyId: enemy.id, count: 1 } }],
        },
      },
    ]
    const { manifest } = validateCurrentManifestStartup(files['manifest.json'])
    manifest.content.poisons = 'content/poisons.json'
    files['manifest.json'] = manifest
    files['content/poisons.json'] = [
      { id: 1, name: '一号毒', curability: 'common', color: 0, counters: 1 },
      { id: 2, name: '二号毒', curability: 'common', color: 0, lethalWith: 1 },
    ]
  })
  assertProjectSaveValid(mergeEditorProjectionWithCurrentAuthorState(canonical, state))
  const index = collectCurrentProjectReferenceIndex(state, canonical)
  for (const [kind, id, external, use] of [
    ['enemy', 'dummy', 'summoner', 'enemy-summon'],
    ['poison', '1', '2', 'poison-lethal-pair'],
  ] as const) {
    const target = { kind, id }
    const impact = index.deletionImpact(target, index.deletionScopeFor([target]))
    const externalOwner = { kind, id: external }
    const expected = {
      source: { owner: externalOwner },
      relation: { kind: 'battle-data-use', use },
      locator: { kind: 'object', object: externalOwner },
    }
    expect(impact.blockers).toMatchObject(
      kind === 'enemy'
        ? [
            expected,
            {
              source: { owner: { kind: 'enemy-team', id: 'practice' } },
              where: 'enemyTeams[0](practice).slots[0]',
            },
          ]
        : [expected],
    )
    expect(index.referencesTo(target)).toContainEqual(
      expect.objectContaining({ source: expect.objectContaining({ owner: target }) }),
    )
  }
})

test('actor references keep battle choreography leaves and the recovery command exactly once', async () => {
  const { state, canonical } = await referenceProject((files) => {
    const battle: AuthorCommand = {
      kind: 'startBattle',
      enemyTeamId: 'practice',
      fieldId: 0,
      choreography: [
        {
          at: 'battleStart',
          when: { kind: 'playerInParty', role: 'ally-2' },
          body: [
            { kind: 'playActorCastEffect', actor: 'ally-3', effect: 'pre-magic-white-flash' },
            {
              kind: 'dialog',
              cue: {
                identity: { kind: 'actor', actor: 'ally-4' },
                slot: 'bottom',
                rows: [{ text: 'name.ally-4' }],
              },
            },
            {
              kind: 'applyActorGrowth',
              actor: 'hero',
              delta: {
                level: 0,
                maxHP: 0,
                maxMP: 0,
                attack: 2,
                magicAttack: 0,
                defense: 0,
                speed: 0,
                luck: 0,
              },
            },
          ],
        },
      ],
      onLose: [{ kind: 'setParty', members: ['ally-5'] }],
    }
    const scene = startScene(files)
    scene.hooks = {
      onEnter: {
        variants: { arrive: { label: '试炼', order: 0, flow: stageFlow([battle]) } },
      },
    }
  })
  assertProjectSaveValid(mergeEditorProjectionWithCurrentAuthorState(canonical, state))
  const index = collectCurrentProjectReferenceIndex(state, canonical)
  for (const [id, use, commandPath] of [
    ['ally-2', 'enemy-condition-player-in-party', '0'],
    ['ally-3', 'enemy-play-actor-cast-effect', '0'],
    ['ally-4', 'dialogue-actor', '0'],
    ['hero', 'enemy-apply-actor-growth', '0'],
    ['ally-5', 'command-set-party-member', '0/onLose/0'],
  ] as const) {
    expect(
      index
        .referencesTo({ kind: 'actor', id })
        .filter(({ locator }) => locator.kind === 'canonical-script'),
    ).toMatchObject([
      {
        relation: { kind: 'actor-use', use },
        locator: { kind: 'canonical-script', reference: { locator: { commandPath } } },
      },
    ])
  }
})

test('the author index preserves separate editable locators for page and private-script sprite actions', async () => {
  const { state, canonical } = await referenceProject((files) => {
    const [sprite] = validateSprites(files['content/sprites.json'])
    if (!sprite) throw new Error('Missing trial sprite')
    sprite.poses = {
      wave: {
        label: '挥手',
        steps: [
          { frame: 0, durationMs: 80 },
          { frame: 1, durationMs: 80 },
        ],
      },
    }
    files['content/sprites.json'] = [sprite]
    const scene = startScene(files)
    scene.entities.push({
      id: 'guide',
      actor: 'hero',
      pos: { ...scene.entry.pos },
      initialPage: 'waiting',
      pages: [
        {
          id: 'waiting',
          label: '等候',
          animation: { sprite: 'hero', action: 'wave', loop: false },
        },
      ],
    })
    const [item] = validateAuthorItems(files['content/items.json'])
    if (!item) throw new Error('Missing trial item')
    item.use = {
      target: 'scene',
      consuming: false,
      effects: [
        {
          kind: 'itemPrivateScript',
          script: {
            id: 'use',
            body: [
              {
                kind: 'playEntityAction',
                target: { scene: 'start', entity: 'guide' },
                sprite: 'hero',
                action: 'wave',
                loop: false,
              },
            ],
          },
        },
      ],
    }
    files['content/shared-scripts.json'] = {
      appearance: {
        name: '形象',
        self: 'none',
        body: [
          { kind: 'setActorSprite', actor: 'hero', sprite: 'hero' },
          { kind: 'setActorAppearance', actor: 'hero', battleSprite: 'starter-fighter' },
        ],
      },
    } satisfies AuthorScriptLibrary
  })
  assertProjectSaveValid(mergeEditorProjectionWithCurrentAuthorState(canonical, state))
  const index = collectCurrentProjectReferenceIndex(state, canonical)
  const actions = index.referencesTo({
    kind: 'world-sprite-action',
    spriteId: 'hero',
    actionId: 'wave',
  })
  expect(actions).toMatchObject([
    { locator: { kind: 'scene-page', sceneId: 'start', entityId: 'guide', pageId: 'waiting' } },
    {
      locator: {
        kind: 'canonical-script',
        reference: {
          locator: {
            owner: {
              kind: 'item-private-script',
              itemId: 'trial-herb',
              ability: 'use',
              scriptId: 'use',
            },
          },
        },
      },
    },
  ])
  const worldSprite = index.referencesTo({ kind: 'world-sprite', id: 'hero' })
  expect(worldSprite.filter(({ id }) => actions.some((action) => action.id === id))).toEqual(
    actions,
  )
  expect(worldSprite).toContainEqual(
    expect.objectContaining({ where: 'sharedScripts.appearance.body[0].sprite' }),
  )
  expect(index.referencesTo({ kind: 'battle-sprite', id: 'starter-fighter' })).toContainEqual(
    expect.objectContaining({
      where: 'sharedScripts.appearance.body[1].battleSprite',
      relation: { kind: 'battle-sprite-use', expectedProfile: 'player-fighter' },
    }),
  )
})

test('projection joins hook, behavior, variable, item and shared-script references at the author boundary', async () => {
  const { state, canonical } = await referenceProject((files) => {
    const scene = startScene(files)
    scene.hooks = {
      onEnter: {
        initial: 'arrival',
        variants: {
          arrival: {
            label: '入口',
            order: 0,
            flow: stageFlow([{ kind: 'learnSkill', role: 0, skill: 'trial-spark' }]),
          },
        },
      },
    }
    scene.entities.push({
      id: 'guide',
      zone: true,
      pos: { ...scene.entry.pos },
      initialPage: 'waiting',
      pages: [{ id: 'waiting', label: '等候', trigger: 'greet' }],
      behaviors: {
        trigger: {
          greet: {
            label: '交谈',
            order: 0,
            flow: stageFlow([
              { kind: 'branch', cond: { kind: 'ownsItem', itemId: 'trial-herb' }, then: [] },
              { kind: 'learnSkill', role: 0, skill: 'trial-spark' },
            ]),
          },
        },
      },
    })
    files['content/world-variables.json'] = {
      'quest.ready': { kind: 'flag', name: '准备', description: '', initial: false },
    }
    files['content/shared-scripts.json'] = {
      helper: { name: '辅助', self: 'none', body: [] },
      selector: {
        name: '切换方案',
        self: 'none',
        body: [
          { kind: 'setFlag', flag: 'quest.ready', value: true },
          {
            kind: 'selectEntityBehavior',
            target: { scene: 'start', entity: 'guide' },
            channel: 'trigger',
            selection: { kind: 'use', value: 'greet' },
          },
          {
            kind: 'selectSceneHooks',
            scene: 'start',
            selection: { onEnter: { kind: 'use', value: 'arrival' } },
          },
          { kind: 'callScript', script: 'helper' },
          { kind: 'branch', cond: { kind: 'hasItem', itemId: 'trial-herb', atLeast: 2 }, then: [] },
        ],
      },
    } satisfies AuthorScriptLibrary
    const [item] = validateAuthorItems(files['content/items.json'])
    if (!item) throw new Error('Missing trial item')
    item.use = {
      target: 'scene',
      consuming: false,
      effects: [{ kind: 'runScript', script: 'helper' }],
    }
  })
  assertProjectSaveValid(mergeEditorProjectionWithCurrentAuthorState(canonical, state))
  const index = collectCurrentProjectReferenceIndex(state, canonical)
  const behavior = {
    kind: 'entity-behavior',
    sceneId: 'start',
    entityId: 'guide',
    channel: 'trigger',
    behaviorId: 'greet',
  } as const
  const hook = { kind: 'scene-hook', sceneId: 'start', slot: 'onEnter', hookId: 'arrival' } as const
  expect(index.referencesTo({ kind: 'world-variable', id: 'quest.ready' })).toMatchObject([
    {
      where: 'sharedScripts.selector.body[0].flag',
      relation: { kind: 'world-variable', variableKind: 'flag', access: 'write' },
    },
  ])
  expect(index.referencesTo(behavior)).toMatchObject([
    {
      relation: { kind: 'behavior-reference', use: 'page-binding' },
      locator: { kind: 'scene-page', pageId: 'waiting' },
    },
    {
      relation: { kind: 'behavior-reference', use: 'select-behavior' },
      locator: { kind: 'canonical-script' },
    },
  ])
  expect(index.referencesTo(hook)).toMatchObject([
    { relation: { kind: 'scene-hook-reference', use: 'hook-initial' } },
    { relation: { kind: 'scene-hook-reference', use: 'select-hook' } },
  ])
  expect(index.referencesTo({ kind: 'shared-script', id: 'helper' })).toMatchObject([
    { relation: { kind: 'script-reference', use: 'binding' } },
    { relation: { kind: 'script-reference', use: 'call' } },
  ])
  expect(index.referencesTo({ kind: 'item', id: 'trial-herb' }).map(({ where }) => where)).toEqual([
    'scenes.start.entities.guide.behaviors.trigger.greet.flow.stages.initial.body[0].cond',
    'sharedScripts.selector.body[4].cond',
  ])
  const skill = { kind: 'skill', id: 'trial-spark' } as const
  const scope = index.deletionScopeFor([behavior, hook])
  expect(index.referencesTo(skill)).toHaveLength(2)
  expect(index.deletionImpact(skill, scope).blockers).toEqual([])
})

test('asset relations keep exact registered actor and nested script locations', async () => {
  const { state, canonical } = await referenceProject((files) => {
    const scene = startScene(files)
    scene.hooks = {
      onEnter: {
        variants: {
          arrive: {
            label: '迎敌',
            order: 0,
            flow: stageFlow([
              { kind: 'playSound', asset: 'sound.probe' },
              {
                kind: 'startBattle',
                enemyTeamId: 'practice',
                fieldId: 0,
                music: 'music.probe',
                choreography: [
                  { at: 'battleStart', body: [{ kind: 'playSound', asset: 'sound.probe' }] },
                ],
              },
            ]),
          },
        },
      },
    }
    const actors = validateActors(files['content/actors.json'])
    const [actor] = actors
    if (!actor) throw new Error('Missing trial hero')
    actors.push({ ...actor, id: 'actor:with/slash', face: 'face.probe' })
    files['content/actors.json'] = actors
    const { manifest } = validateCurrentManifestStartup(files['manifest.json'])
    Object.assign(manifest.assets.roles, {
      'audio.midiSoundfont': 'soundfont.probe',
      'audio.defaultBattleMusic': 'music.probe',
      'audio.bossVictoryMusic': 'music.probe',
      'audio.normalVictoryMusic': 'music.probe',
      'audio.openingMenuMusic': 'music.probe',
    })
    files['manifest.json'] = manifest
    const catalog = validateAssetCatalog(files['assets/index.json'])
    // This reference case consumes registered asset metadata; it never reads audio or image bytes.
    for (const [id, kind, extension, mediaType] of [
      ['sound.probe', 'sound', 'ogg', 'audio/ogg'],
      ['music.probe', 'music', 'ogg', 'audio/ogg'],
      ['soundfont.probe', 'soundfont', 'sf2', 'application/octet-stream'],
      ['face.probe', 'face', 'png', 'image/png'],
    ] as const) {
      catalog.assets[id] = {
        kind,
        path: `assets/authored/${id}.${extension}`,
        mediaType,
        bytes: 1,
        sha256: 'a'.repeat(64),
        origin: { kind: 'authored' },
      }
    }
    files['assets/index.json'] = catalog
  })
  assertProjectSaveValid(mergeEditorProjectionWithCurrentAuthorState(canonical, state))
  const index = collectCurrentProjectReferenceIndex(state, canonical)
  const owner = { kind: 'scene-hook', sceneId: 'start', slot: 'onEnter', hookId: 'arrive' }
  const prefix = 'scenes.start.hooks.onEnter.variants.arrive.flow.stages.initial.body'
  expect(index.referencesTo({ kind: 'asset', id: 'sound.probe' })).toMatchObject(
    [
      ['[0].asset', '0'],
      ['[1].choreography[0].body[0].asset', '1'],
    ].map(([suffix, commandPath]) => ({
      where: `${prefix}${suffix}`,
      source: { owner: { kind: 'script-owner', owner } },
      locator: { kind: 'canonical-script', reference: { locator: { owner, commandPath } } },
    })),
  )
  expect(
    index
      .referencesTo({ kind: 'asset', id: 'music.probe' })
      .filter(({ locator }) => locator.kind === 'canonical-script'),
  ).toMatchObject([
    { where: `${prefix}[1].music`, source: { owner: { kind: 'script-owner', owner } } },
  ])
  expect(index.referencesTo({ kind: 'asset', id: 'face.probe' })).toMatchObject([
    {
      where: 'actors[5].face',
      source: { owner: { kind: 'actor', id: 'actor:with/slash' } },
      locator: {
        kind: 'object',
        object: { kind: 'actor', id: 'actor:with/slash' },
        section: 'appearance',
      },
    },
  ])
})
