import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'
import { authoredOwnership } from './automatic-lifecycle-contract.mjs'
import { checkPersistentEffects } from './persistent-effect-model.mjs'
import { storyRuntime } from './story-runtime-test-fixture.mjs'

test('persistent override model consumes actual world selection effects, inherit and page reset; missing evidence never proves effects', async (t) => {
  const server = await storyRuntime(t),
    api = await server.ssrLoadModule('/src/script-world.ts')
  const { emptyWorldScriptState } = await server.ssrLoadModule(
    '/../content/src/author-script-core.ts',
  )
  const target = { scene: 'room', entity: 'person' },
    flow = { kind: 'stages', initial: 'a', stages: [{ id: 'a', body: [] }] }
  const entity = {
    id: 'person',
    pos: { col: 0, row: 0, height: 0 },
    initialPage: 'home',
    pages: [{ id: 'home', trigger: 'talk' }, { id: 'away' }],
    behaviors: { trigger: { talk: { label: 'Talk', order: 0, flow } } },
  }
  const world = emptyWorldScriptState(),
    trace = {
      initialEvents: [
        {
          kind: 'scene',
          order: 0,
          scene: 'room',
          sceneVisit: 1,
          source: 'commit:scene-materialized',
        },
      ],
      causes: [],
      events: [],
    }
  const apply = (command, run) => {
    // Reserve an order and an occurrence for an overlapping writer without
    // shifting sampled actor commits or their pose references.
    const order = trace.causes.length * 3 + 2
    trace.causes.push({
      phase: 'command',
      order,
      runId: 1,
      scene: 'room',
      sceneVisit: 1,
      engine: 'reforge',
      world: { script: structuredClone(world) },
      worldSource: 'observe:causal',
      poses: trace.events.length
        ? {
            person: {
              state: structuredClone(trace.events.at(-1).state),
              commitOrder: trace.events.at(-1).order,
            },
          }
        : {},
      occurrence: {
        id: order,
        command: { kind: 'leaf', command: { ...command, target } },
      },
    })
    run()
    trace.events.push({
      kind: 'actor',
      order: order + 1,
      scene: target.scene,
      sceneVisit: 1,
      source: 'observe:causal',
      id: target.entity,
      state: { state: 1, behavior: structuredClone(world.behaviors.entities.room.person) },
    })
  }
  for (const selection of [
    { kind: 'disabled' },
    { kind: 'inherit' },
    { kind: 'use', value: 'talk' },
  ])
    apply({ kind: 'selectEntityBehavior', channel: 'trigger', selection }, () =>
      api.selectEntityBehavior(world, entity, target, 'trigger', selection),
    )
  const activation = { kind: 'use', value: { on: 'touch', range: 2 } }
  apply({ kind: 'setEntityTriggerActivation', selection: activation }, () =>
    api.setEntityTriggerActivation(world, entity, target, activation),
  )
  const page = { kind: 'use', value: 'away' }
  apply({ kind: 'selectEntityPage', selection: page }, () =>
    api.selectBaseEntityPage(world, entity, target, page),
  )
  trace.causes.push({
    phase: 'stage-settled',
    decision: 'continue',
    order: trace.events.at(-1).order + 1,
    runId: 1,
    scene: 'room',
    sceneVisit: 1,
    engine: 'reforge',
    worldSource: 'observe:causal',
    world: { script: structuredClone(world) },
    poses: {
      person: {
        state: structuredClone(trace.events.at(-1).state),
        commitOrder: trace.events.at(-1).order,
      },
    },
  })
  assert.equal(checkPersistentEffects(trace, [target]).status, 'proved')
  const wrong = structuredClone(trace)
  wrong.causes[3].world.script.behaviors.entities.room.person.trigger.selection = {
    kind: 'disabled',
  }
  assert.equal(checkPersistentEffects(wrong, [target]).witness.rule, 'persistent-effect-deadline')
  const reset = structuredClone(trace)
  reset.causes.at(-1).world.script.behaviors.entities.room.person.triggerActivation = activation
  assert.equal(checkPersistentEffects(reset, [target]).status, 'rejected')
  const missing = structuredClone(trace)
  for (const e of missing.causes) delete e.world
  assert.equal(checkPersistentEffects(missing, [target]).status, 'unknown')
  const anonymous = structuredClone(trace)
  delete anonymous.causes[3].worldSource
  assert.equal(checkPersistentEffects(anonymous, [target]).status, 'unknown')
  const late = structuredClone(trace)
  // Preserve the final value, but delay the first selection past its own next command.
  late.causes[1].world = structuredClone(late.causes[0].world)
  assert.equal(checkPersistentEffects(late, [target]).status, 'rejected')
  const offscene = structuredClone(trace)
  for (const event of offscene.causes) {
    event.scene = 'elsewhere'
    event.poses = {}
  }
  assert.equal(checkPersistentEffects(offscene, [target]).status, 'proved')
  offscene.causes[1].world = structuredClone(offscene.causes[0].world)
  assert.equal(
    checkPersistentEffects(offscene, [target]).status,
    'rejected',
    'returning later cannot repair a late offscene effect',
  )
  const noOp = structuredClone(trace)
  noOp.causes[0].world = structuredClone(noOp.causes[1].world)
  assert.equal(
    checkPersistentEffects(noOp, [target]).status,
    'proved',
    'writing the existing value needs no new delta',
  )
  const notSampled = structuredClone(trace)
  for (const event of notSampled.causes) event.poses = {}
  assert.equal(checkPersistentEffects(notSampled, [target]).status, 'proved')
  const competitor = (order) => {
    const event = structuredClone(trace.causes[0])
    return { ...event, runId: 2, order, occurrence: { ...event.occurrence, id: order } }
  }
  const borrowed = structuredClone(trace)
  borrowed.causes.splice(1, 0, competitor(4))
  assert.equal(checkPersistentEffects(borrowed, [target]).witness.rule, 'effect-competing-write')
  const preexistingWriter = structuredClone(trace)
  preexistingWriter.initialCauses = [competitor(1)]
  assert.equal(
    checkPersistentEffects(preexistingWriter, [target]).witness.rule,
    'effect-competing-write',
  )
  const cancelled = structuredClone(trace)
  cancelled.causes.at(-1).world = structuredClone(cancelled.causes.at(-2).world)
  cancelled.causes.at(-1).phase = 'run-ended'
  cancelled.causes.at(-1).aborted = true
  assert.equal(
    checkPersistentEffects(cancelled, [target]).witness.rule,
    'effect-uncompleted-prefix',
  )
  const sceneExit = structuredClone(trace)
  sceneExit.causes[1].occurrence.command = {
    kind: 'leaf',
    command: { kind: 'loadScene', scene: 'elsewhere' },
  }
  assert.equal(checkPersistentEffects(sceneExit, [target]).status, 'proved')
  sceneExit.causes[1].world = structuredClone(sceneExit.causes[0].world)
  assert.equal(checkPersistentEffects(sceneExit, [target]).status, 'rejected')
})

test('persistent own-deadline proof checks real host money, inventory, music and appearance effects before the next command', async (t) => {
  const server = await storyRuntime(t)
  const { executeScriptHostEffect } = await server.ssrLoadModule('/src/script-host-adapter.ts')
  const { instantiate } = await server.ssrLoadModule('/../content/src/character.ts')
  const templates = JSON.parse(
    readFileSync(new URL('../../projects/pal/content/actors.json', import.meta.url)),
  )
  const actor = (id) => instantiate(templates.find((a) => a.id === id))
  const { SceneEntrySession } = await server.ssrLoadModule('/src/scene-entry-session.ts')
  const { removeOwnedItems } = await server.ssrLoadModule('/../content/src/item.ts')
  const source = readFileSync(
    new URL('../../packages/reforge/src/main.ts', import.meta.url),
    'utf8',
  )
  const ast = ts.createSourceFile('main.ts', source, ts.ScriptTarget.Latest, true)
  const declarations = []
  const visit = (node) => {
    if (
      ts.isVariableDeclaration(node) &&
      node.name.getText(ast) === 'host' &&
      node.type?.getText(ast) === 'ScriptHost'
    )
      declarations.push(node)
    ts.forEachChild(node, visit)
  }
  visit(ast)
  assert.equal(declarations.length, 1)
  const [declaration] = declarations
  const world = {
    script: {},
    money: 500,
    inventory: [],
    party: [actor('li-xiaoyao')],
    reserve: [actor('zhao-linger')],
  }
  const intent = { capture: () => 1, begin: () => 1, assertCurrent: () => {} }
  const deps = {
    world,
    removeOwnedItems,
    worldMutationIntent: intent,
    scriptMutationIntent: intent,
    actorAppearanceMutationIntents: new Map(),
    actorMutationIntent: () => intent,
    assertRunnerActive: (signal) => signal.throwIfAborted(),
    awaitRunner: async (p) => p,
    atScriptMutation: (_signal, run) => run(),
    prepareItemSounds: async () => {},
    requireSpriteDef: (id) => ({ asset: id }),
    spriteCache: { load: async () => [] },
    project: { assetResolver: {} },
    sceneEntrySession: new SceneEntrySession(),
    bgm: { play: () => {}, stop: () => {} },
    asyncIntentAbortError: (message) => new Error(message),
  }
  const kinds = [
    'giveMoney',
    'giveItem',
    'loseItem',
    'playMusic',
    'stopMusic',
    'setActorAppearance',
  ]
  const host = {}
  for (const name of kinds) {
    const methods = declaration.initializer.properties.filter((p) => p.name?.getText(ast) === name)
    assert.equal(methods.length, 1, name)
    const [method] = methods
    const code = ts.transpile(`const actual = ${method.initializer.getText(ast)};`, {
      target: ts.ScriptTarget.ES2022,
    })
    host[name] = new Function(...Object.keys(deps), `${code};return actual`)(...Object.values(deps))
  }
  const commands = [
    { kind: 'giveMoney', delta: 50 },
    { kind: 'giveItem', itemId: '272', count: 1 },
    { kind: 'loseItem', itemId: '272', count: 1 },
    { kind: 'playMusic', asset: 'music-005' },
    { kind: 'stopMusic' },
    { kind: 'setActorAppearance', actor: 'li-xiaoyao', spriteId: 'sprite-208' },
    { kind: 'setActorAppearance', actor: 'zhao-linger', spriteId: 'sprite-208' },
  ]
  const trace = { causes: [], events: [] }
  const observe = (phase, command) =>
    trace.causes.push({
      phase,
      order: trace.causes.length + 1,
      runId: 1,
      engine: 'reforge',
      scene: 's001',
      sceneVisit: 1,
      worldSource: 'observe:causal',
      world: structuredClone(world),
      ...(phase === 'stage-settled' ? { decision: 'continue' } : {}),
      occurrence:
        phase === 'command'
          ? { id: trace.causes.length + 1, command: { kind: 'leaf', command } }
          : structuredClone(trace.causes.at(-1).occurrence),
    })
  for (const command of commands) {
    observe('command', command)
    await executeScriptHostEffect(
      host,
      command,
      { timing: 'interactive' },
      new AbortController().signal,
      { currentSceneId: () => 's001' },
    )
  }
  observe('stage-settled')
  assert.deepEqual(world.reserve[0].appearance, { spriteId: 'sprite-208' })
  const result = checkPersistentEffects(trace, [])
  assert.equal(result.status, 'proved')
  assert.equal(result.checked, 7)
  for (const index of commands.keys()) {
    const changed = structuredClone(trace)
    changed.causes[index + 1].world = structuredClone(trace.causes[index].world)
    assert.equal(checkPersistentEffects(changed, []).status, 'rejected', commands[index].kind)
  }
  const missing = structuredClone(trace)
  delete missing.causes[0].world
  assert.equal(checkPersistentEffects(missing, []).status, 'unknown')
})

test('party replacement retains live instances and seeds new templates; relative positioning uses actual host coordinates', async (t) => {
  const server = await storyRuntime(t)
  const { applySetParty, instantiate } = await server.ssrLoadModule('/../content/src/character.ts')
  const { BaseProjectScriptRuntimeHost } = await server.ssrLoadModule('/src/script-project-core.ts')
  const actors = JSON.parse(
    readFileSync(new URL('../../projects/pal/content/actors.json', import.meta.url)),
  )
  const templates = Object.fromEntries(actors.map((a) => [a.id, a]))
  const [first, second] = actors
    .filter((a) => a.battler)
    .slice(0, 2)
    .map((a) => a.id)
  const world = {
    script: {},
    party: [instantiate(templates[first])],
    reserve: [],
    learnedSkills: { [first]: [] },
  }
  world.party[0].hp = 1
  const trace = { causes: [] }
  const observe = (phase, command, poses = {}) =>
    trace.causes.push({
      phase,
      order: trace.causes.length + 1,
      runId: 1,
      engine: 'reforge',
      scene: 's004',
      sceneVisit: 1,
      worldSource: 'observe:causal',
      world: structuredClone(world),
      decision: 'continue',
      poses,
      occurrence:
        phase === 'command'
          ? { id: trace.causes.length + 1, command: { kind: 'leaf', command } }
          : structuredClone(trace.causes.at(-1).occurrence),
    })
  for (const members of [[first, second], [second], [first, second]]) {
    observe('command', { kind: 'setParty', members })
    applySetParty(world, members, templates)
  }
  observe('stage-settled')
  assert.equal(checkPersistentEffects(trace, []).status, 'proved')
  for (const field of ['party', 'reserve', 'learnedSkills']) {
    const wrong = structuredClone(trace)
    const index = field === 'reserve' ? 2 : 1
    wrong.causes[index].world[field] = structuredClone(trace.causes[index - 1].world[field])
    assert.equal(checkPersistentEffects(wrong, []).status, 'rejected', field)
  }
  trace.causes = []
  const source = readFileSync(
    new URL('../../packages/reforge/src/main.ts', import.meta.url),
    'utf8',
  )
  const ast = ts.createSourceFile('main.ts', source, ts.ScriptTarget.Latest, true)
  const resolvers = []
  const visit = (node) => {
    if (ts.isPropertyAssignment(node) && node.name.getText(ast) === 'entityPosRelativeToParty')
      resolvers.push(node.initializer)
    ts.forEachChild(node, visit)
  }
  visit(ast)
  assert.equal(resolvers.length, 1)
  const [resolver] = resolvers
  const player = { pos: { col: 140, row: 26.5, height: 0 } },
    entity = { id: 'e83', pos: { col: 0, row: 0, height: 0 } }
  const resolvePosition = new Function(
    'player',
    'activeScene',
    `${ts.transpile(`const resolver=${resolver.getText(ast)};`, { target: ts.ScriptTarget.ES2022 })};return resolver`,
  )(player, { scene: { id: 's004', entities: [entity] } })
  const command = {
    kind: 'setEntityPosRelParty',
    target: { scene: 's004', entity: 'e83' },
    dcol: -0.5,
    drow: 7.5,
  }
  observe('command', command, {
    party: { state: { position: [140, 26.5, 0] } },
    e83: { state: { position: [0, 0, 0] } },
  })
  const host = new BaseProjectScriptRuntimeHost(
    world.script,
    {},
    { entityPosRelativeToParty: resolvePosition, executeEffect: () => {} },
  )
  await host.execute(command, {}, new AbortController().signal)
  observe('stage-settled')
  assert.deepEqual(trace.causes.at(-1).world.script.entityPos.s004.e83, {
    col: 139.5,
    row: 34,
    height: 0,
  })
  assert.equal(checkPersistentEffects(trace, []).status, 'proved')
  trace.causes.at(-1).world.script.entityPos.s004.e83.col++
  assert.equal(checkPersistentEffects(trace, []).status, 'rejected')
})

test('authority effect projection follows actual host-adapter dispatch for implicit and explicit NPC takes', async (t) => {
  const server = await storyRuntime(t)
  const { executeScriptHostEffect } = await server.ssrLoadModule('/src/script-host-adapter.ts')
  const self = { scene: 'room', entity: 'self' },
    target = { scene: 'room', entity: 'target' }
  for (const command of [
    { kind: 'takeEntity', target },
    { kind: 'moveEntity', target, to: { col: 1, row: 2, height: 0 }, speed: 'normal' },
    { kind: 'stepEntity', target, dir: 'left' },
    { kind: 'nudgeEntity', target, dx: 2, dy: 1 },
    { kind: 'chasePlayer' },
    { kind: 'releaseEntity', target },
    { kind: 'setEntityFrame', target, frame: 0 },
  ]) {
    const { kind } = command
    const calls = []
    const host = Object.fromEntries(
      [
        'takeEntity',
        'moveEntity',
        'stepEntity',
        'nudgeEntity',
        'chaseStep',
        'releaseEntity',
        'setEntityFrame',
      ].map((name) => [name, (id) => calls.push({ name, id })]),
    )
    await executeScriptHostEffect(host, command, { self }, new AbortController().signal, {
      currentSceneId: () => 'room',
    })
    const start = { scene: 'room', occurrence: { self }, lifecycle: { authority: {} } }
    const effect = authoredOwnership(command, start)
    assert.deepEqual(calls, [
      {
        name: kind === 'chasePlayer' ? 'chaseStep' : kind,
        id: kind === 'chasePlayer' ? 'self' : 'target',
      },
    ])
    assert.deepEqual(
      effect,
      kind === 'setEntityFrame'
        ? {}
        : {
            [kind === 'chasePlayer' ? self.entity : target.entity]:
              kind === 'releaseEntity' ? null : { kind: 'script' },
          },
    )
    if (kind !== 'chasePlayer')
      assert.deepEqual(
        authoredOwnership({ ...command, target: { ...target, scene: 'other' } }, start),
        {},
      )
  }
  assert.throws(
    () =>
      authoredOwnership(
        { kind: 'futureEffect' },
        { scene: 'room', occurrence: { self }, lifecycle: { authority: {} } },
      ),
    /unclassified-authority-command/,
  )
})
