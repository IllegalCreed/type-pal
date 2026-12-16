import assert from 'node:assert/strict'
import test from 'node:test'
import village from '../../projects/pal/content/scenes/s004.json' with { type: 'json' }
import sprites from '../../projects/pal/content/sprites.json' with { type: 'json' }
import { storyRuntime } from './story-runtime-test-fixture.mjs'

test('landed grain page remains idle until an actual automatic setter supersedes it', async (t) => {
  const server = await storyRuntime(t),
    { EntityActionPlayer, resolveSpriteActionBinding } = await server.ssrLoadModule(
      '/src/entity-action-player.ts',
    ),
    { WorldScenePresentation } = await server.ssrLoadModule('/src/world-scene-presentation.ts'),
    entity = village.entities.find((value) => value.id === 'e88'),
    definition = sprites.find((value) => value.id === entity.sprite),
    frames = Array.from({ length: 8 }, (_, index) => ({
      width: index + 1,
      height: 1,
      pixels: new Uint8Array(index + 1),
      opaque: new Uint8Array(index + 1),
    })),
    loaded = { frames, anchorX: 0, anchorY: 0 },
    actions = new EntityActionPlayer(),
    presentation = new WorldScenePresentation({
      canvas: { width: 1280, height: 800 },
      context: {},
      worldScale: 4,
      createCanvas: () => ({}),
      contextFor: () => ({}),
      createRenderer: () => ({}),
    })
  const binding = entity.pages?.[0]?.animation
  assert(binding, 'e88 requires its idle page animation')
  actions.syncBases([
    { entity: entity.id, ...resolveSpriteActionBinding(definition, binding, frames.length) },
  ])
  const input = {
    entities: [entity],
    visible: () => true,
    entitySprite: () => definition,
    loadedSprite: () => loaded,
    entityGait: () => undefined,
    entityExplicitAnimation: () => undefined,
    entityActionFrame: (id) => actions.frame(id),
    entityLayer: () => 0,
    party: [],
    partyVisual: () => undefined,
    player: {
      pos: { col: 0, row: 0, height: 0 },
      facing: 'down',
      walking: false,
      stepFrame: 0,
      layer: 0,
    },
    followers: [],
    extraFollowerSpriteIds: [],
    extraFollowerPosition: () => ({ pos: { col: 0, row: 0, height: 0 }, facing: 'down' }),
    spriteById: () => undefined,
    now: () => 0,
  }
  assert.equal(presentation.sprites(input)[0].frame, frames[7])
  presentation.setEntityFrame(entity.id, 0)
  assert.equal(
    presentation.sprites(input)[0].frame,
    frames[0],
    'actual setter supersedes initial pose',
  )
  presentation.clearEntityFrame(entity.id)
  actions.syncBases([])
  assert.equal(
    presentation.sprites(input)[0].frame,
    frames[0],
    'the unbound static sprite returns to frame zero',
  )
})

test('the completed grain action requires an explicit reset to play again', async (t) => {
  const server = await storyRuntime(t)
  const { ScriptProjectRuntime } = await server.ssrLoadModule('/src/runtime-script-project.ts')
  const { selectEntityBehavior } = await server.ssrLoadModule('/src/script-world.ts')
  const { emptyWorldScriptState, buildEntityLifecycleReferenceIndex } = await server.ssrLoadModule(
    '/../content/src/index.ts',
  )
  const entity = structuredClone(village.entities.find((e) => e.id === 'e88'))
  const scene = { ...village, entities: [entity], hooks: undefined }
  const world = {
    party: [],
    money: 0,
    learnedSkills: {},
    inventory: [],
    script: emptyWorldScriptState(),
  }
  const effects = []
  const projectRuntime = new ScriptProjectRuntime({ sharedScripts: {} }, world, 'a'.repeat(64), {
    lifecycleReferences: buildEntityLifecycleReferenceIndex([scene]),
    scene: () => scene,
    currentSceneId: () => scene.id,
    executeEffect: (command) => {
      effects.push(structuredClone(command))
    },
    query: {
      hasItem: () => false,
      ownsItem: () => false,
      itemEquipped: () => false,
      allFullHp: () => true,
      money: () => 0,
      inParty: () => false,
      entityInScene: () => true,
      entitiesNear: () => false,
      facingEntity: () => false,
    },
    confirm: async () => true,
    startBattle: async () => 'victory',
    teleportOut: async () => true,
    wait: async () => {},
    waitWorldTick: async () => {},
    yieldMacroTask: async () => {},
  })
  const address = { scene: 's004', entity: 'e88' }
  const select = (selection) =>
    selectEntityBehavior(
      world.script,
      entity,
      address,
      'auto',
      selection,
      projectRuntime.coordinator,
    )
  const play = () =>
    projectRuntime.runEntityBehavior(scene, 'e88', 'auto', { signal: new AbortController().signal })
  select({ kind: 'use', value: 'legacy-001' })
  assert.equal(await play(), true)
  // L_840 sets the initial pose, then L_841 advances once per counted
  // reset. The last reset falls through on the seventh pass.
  const first = [
    { kind: 'setEntityFacing', target: address, facing: 'down' },
    { kind: 'setEntityFrame', target: address, frame: 0 },
    { kind: 'wait', ms: 100 },
    ...Array.from({ length: 7 }, () => [
      { kind: 'animEntity', target: address },
      { kind: 'wait', ms: 200 },
    ]).flat(),
  ]
  assert.deepEqual(effects, first)
  select({ kind: 'use', value: 'legacy-001' })
  assert.equal(await play(), false, 'same completed selection does not restart')
  assert.deepEqual(effects, first)
  select({ kind: 'disabled' })
  select({ kind: 'use', value: 'legacy-001' })
  assert.equal(await play(), true)
  assert.deepEqual(
    effects,
    [...first, ...first],
    'reset must execute a second complete authored action, not just clear a cursor',
  )
})
