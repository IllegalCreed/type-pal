import {
  buildEntityLifecycleReferenceIndex,
  emptyWorldScriptState,
  type RuntimeCommand,
  type RuntimeSceneDef,
} from '@type-pal/content'
import { expect, test } from 'vitest'
import { deferred, nextTestTask } from './__tests__/deferred.js'
import { worldFixture } from './__tests__/script-world-fixture.js'
import { RuntimeSharedScriptResolver } from './runtime-script-compiler.js'
import {
  type ProjectScriptHostOptions,
  ProjectScriptRuntimeHost,
  ScriptProjectRuntime,
} from './runtime-script-project.js'
import { BaseProjectScriptRuntimeHost } from './script-project-core.js'

const digest = 'd'.repeat(64)
const target = { scene: 'room', entity: 'b' }
function definition(id: string, body: RuntimeCommand[] = []) {
  return {
    id,
    zone: true as const,
    pos: { col: 2, row: 2, height: 0 },
    pages: [{ id: 'normal', label: 'normal', trigger: 'talk' }],
    initialPage: 'normal',
    behaviors: {
      trigger: {
        talk: {
          label: 'talk',
          order: 0,
          flow: {
            kind: 'stages' as const,
            initial: 'first',
            stages: [{ id: 'first', body, next: { kind: 'complete' as const } }],
          },
        },
      },
    },
  }
}
function fixture(
  commands: RuntimeCommand[] = [{ kind: 'setFlag', flag: 'child', value: true }],
  overrides: Partial<ProjectScriptHostOptions> = {},
  otherEntities: RuntimeSceneDef['entities'] = [],
) {
  const scene: RuntimeSceneDef = {
    id: 'room',
    mapId: 'map',
    entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
    entities: [definition('a'), definition('b', commands), ...otherEntities],
  }
  const world = { ...worldFixture(), script: emptyWorldScriptState() }
  const effects: Array<{
    kind: string
    self?: { scene: string; entity: string }
    signal: AbortSignal
  }> = []
  const host: ProjectScriptHostOptions = {
    lifecycleReferences: buildEntityLifecycleReferenceIndex([scene]),
    currentSceneId: () => scene.id,
    currentSceneSessionId: () => 'room:session-1',
    scene: () => scene,
    executeEffect: (command, context, signal) => {
      effects.push({ kind: command.kind, self: context.self, signal })
    },
    query: {
      hasItem: () => false,
      ownsItem: () => false,
      itemEquipped: () => false,
      allFullHp: () => true,
      money: () => world.money,
      inParty: (actor) => world.party.some((member) => member.template === actor),
      entityInScene: () => true,
      entitiesNear: () => false,
      facingEntity: () => true,
    },
    wait: async () => {},
    waitWorldTick: async () => {},
    yieldMacroTask: async () => {},
    confirm: async () => true,
    startBattle: async () => 'victory',
    teleportOut: async () => false,
    ...overrides,
  }
  const runtime = new ScriptProjectRuntime({ sharedScripts: {} }, world, digest, host)
  return { scene, world, runtime, effects }
}
const parentTail: RuntimeCommand = { kind: 'setFlag', flag: 'parent-tail', value: true }

test('entity call awaits a distinct current owner, inherits exact signal, and restores parent self', async () => {
  const { runtime, world, effects } = fixture()
  const signal = new AbortController().signal
  await runtime.runCommands([{ kind: 'runEntityTrigger', target }, parentTail], {
    signal,
    self: { scene: 'room', entity: 'a' },
  })
  expect(world.script.flags).toEqual({ child: true, 'parent-tail': true })
  expect(
    effects.map(({ self, signal: received }) => ({ self, sameSignal: received === signal })),
  ).toEqual([
    { self: target, sameSignal: true },
    { self: { scene: 'room', entity: 'a' }, sameSignal: true },
  ])
  expect(world.script.behaviors.entities?.room?.b?.trigger?.cursor?.at).toEqual({
    kind: 'completed',
  })
  await runtime.runCommands([{ kind: 'runEntityTrigger', target }], { signal })
  expect(effects).toHaveLength(2)
})

test('busy and A-to-B-to-A reject explicitly without completing caller tails, then release both owners', async () => {
  const { runtime, scene, world } = fixture([
    { kind: 'runEntityTrigger', target: { scene: 'room', entity: 'a' } },
    parentTail,
  ])
  scene.entities[0]!.behaviors!.trigger!.talk!.flow = {
    kind: 'stages',
    initial: 'first',
    stages: [
      {
        id: 'first',
        body: [
          { kind: 'runEntityTrigger', target },
          { kind: 'setFlag', flag: 'a-tail', value: true },
        ],
      },
    ],
  }
  await expect(
    runtime.runEntityBehavior(scene, 'a', 'trigger', { signal: new AbortController().signal }),
  ).rejects.toThrow(/busy|重入/)
  expect(world.script.flags).toEqual({})
  expect(
    runtime.coordinator.isOwnerActive({ kind: 'entity-behavior', target, channel: 'trigger' }),
  ).toBe(false)
  expect(
    runtime.coordinator.isOwnerActive({
      kind: 'entity-behavior',
      target: { scene: 'room', entity: 'a' },
      channel: 'trigger',
    }),
  ).toBe(false)
})

test('an unbound or disabled trigger leaves the child untouched and returns to its caller', async () => {
  const { runtime, scene, world } = fixture()
  delete scene.entities[1]!.pages![0]!.trigger
  await runtime.runCommands([{ kind: 'runEntityTrigger', target }, parentTail], {
    signal: new AbortController().signal,
  })
  expect(world.script.flags).toEqual({ 'parent-tail': true })
  scene.entities[1]!.pages![0]!.trigger = 'talk'
  await runtime.runCommands(
    [
      { kind: 'selectEntityBehavior', target, channel: 'trigger', selection: { kind: 'disabled' } },
      { kind: 'runEntityTrigger', target },
      { kind: 'setFlag', flag: 'disabled-tail', value: true },
    ],
    { signal: new AbortController().signal },
  )
  expect(world.script.flags).toEqual({ 'parent-tail': true, 'disabled-tail': true })
})

test.each([
  {
    target: { scene: 'room', entity: 'missing' },
    message: 'script entity 不存在: room/missing',
  },
  {
    target: { scene: 'other', entity: 'b' },
    message: 'runEntityTrigger 目标不属于当前场景：other/b',
  },
])('rejects an unavailable target before the parent continues: $target', async (invalid) => {
  const { runtime, world, effects } = fixture()
  await expect(
    runtime.runCommands([{ kind: 'runEntityTrigger', target: invalid.target }, parentTail], {
      signal: new AbortController().signal,
    }),
  ).rejects.toHaveProperty('message', invalid.message)
  expect(world.script.flags).toEqual({})
  expect(effects).toEqual([])
})

test('explicit calls use the selected scheme and advance its existing cursor without resetting', async () => {
  const f = fixture()
  f.scene.entities[1]!.behaviors!.trigger!.selected = {
    label: 'selected',
    order: 1,
    flow: {
      kind: 'stages',
      initial: 'first',
      stages: [
        { id: 'first', body: [{ kind: 'setFlag', flag: 'first', value: true }], next: 'repeat' },
        { id: 'repeat', body: [{ kind: 'setFlag', flag: 'repeat', value: true }] },
      ],
    },
  }
  const signal = new AbortController().signal
  await f.runtime.runCommands(
    [
      {
        kind: 'selectEntityBehavior',
        target,
        channel: 'trigger',
        selection: { kind: 'use', value: 'selected' },
      },
      { kind: 'runEntityTrigger', target },
    ],
    { signal },
  )
  expect(f.world.script.flags).toEqual({ first: true })
  expect(f.world.script.behaviors.entities!.room!.b!.trigger!.cursor!.at).toEqual({
    kind: 'stage',
    stage: 'repeat',
  })
  await f.runtime.runCommands([{ kind: 'runEntityTrigger', target }], { signal })
  expect(f.world.script.flags).toEqual({ first: true, repeat: true })
  expect(f.effects.map((effect) => effect.kind)).toEqual([
    'selectEntityBehavior',
    'setFlag',
    'setFlag',
  ])
})

test.each([
  'hidden',
  'suspended',
  'despawned',
  'awaitingExit',
] as const)('explicit invocation permits temporary %s lifecycle', async (phase) => {
  const f = fixture()
  if (phase === 'hidden') f.scene.entities[1]!.hidden = true
  else
    f.world.entityLifecycles = {
      room: { b: phase === 'awaitingExit' ? { phase } : { phase, remainingTicks: 5 } },
    }
  await f.runtime.runCommands([{ kind: 'runEntityTrigger', target }], {
    signal: new AbortController().signal,
  })
  expect(f.world.script.flags.child).toBe(true)
})

test('permanent removal fails before the child and caller tail', async () => {
  const f = fixture()
  f.world.entityLifecycles = { room: { b: { phase: 'removed' } } }
  await expect(
    f.runtime.runCommands([{ kind: 'runEntityTrigger', target }, parentTail], {
      signal: new AbortController().signal,
    }),
  ).rejects.toThrow(/removed/)
  expect(f.world.script.flags).toEqual({})
})

test('an independently busy target rejects immediately instead of silently skipping it', async () => {
  const held = deferred<void>()
  const f = fixture([{ kind: 'wait', ms: 10 }], {
    executeEffect: async () => {
      await held.promise
    },
  })
  const active = f.runtime.runEntityBehavior(f.scene, 'b', 'trigger', {
    signal: new AbortController().signal,
  })
  await nextTestTask()
  await expect(
    f.runtime.runCommands([{ kind: 'runEntityTrigger', target }, parentTail], {
      signal: new AbortController().signal,
    }),
  ).rejects.toThrow(/busy/)
  expect(f.world.script.flags).toEqual({})
  held.resolve()
  await active
  expect(f.runtime.isEntityTriggerActive(target)).toBe(false)
})

test('a direct host without the current factory bridge fails loudly', async () => {
  const f = fixture()
  const options: ProjectScriptHostOptions = {
    lifecycleReferences: buildEntityLifecycleReferenceIndex([f.scene]),
    currentSceneId: () => 'room',
    scene: () => f.scene,
    executeEffect: () => {
      throw new Error('must not fall through')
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
      facingEntity: () => true,
    },
    confirm: async () => true,
    startBattle: async () => 'victory',
    teleportOut: async () => false,
    wait: async () => {},
    waitWorldTick: async () => {},
    yieldMacroTask: async () => {},
  }
  const context = { self: target, timing: 'interactive' as const }
  const signal = new AbortController().signal
  await expect(
    new ProjectScriptRuntimeHost(f.world, f.runtime.coordinator, options).execute(
      { kind: 'runEntityTrigger', target },
      context,
      signal,
    ),
  ).rejects.toThrow(/缺少.*调用桥/)
  await expect(
    new BaseProjectScriptRuntimeHost(f.world.script, f.runtime.coordinator, {
      ...options,
      executeEffect: () => {
        throw new Error('base effect must not run')
      },
      worldChanged: undefined,
      scene: () => {
        throw new Error('base scene must not be queried')
      },
    }).execute({ kind: 'runEntityTrigger', target }, context, signal),
  ).rejects.toThrow(/基础 host/)
  await expect(
    f.runtime.host.execute(
      { kind: 'runEntityTrigger', target },
      { ...context, timing: 'auto' },
      signal,
    ),
  ).rejects.toThrow(/interactive/)
})

test('automatic shared callers cannot obtain an interactive entity owner', () => {
  const resolver = new RuntimeSharedScriptResolver(
    { relay: { name: 'relay', self: 'none', body: [{ kind: 'runEntityTrigger', target }] } },
    digest,
  )
  expect(() => resolver.resolve('relay', 'auto')).toThrow(/runEntityTrigger.*interactive/)
  expect(() => resolver.resolve('relay', 'interactive')).not.toThrow()
})

test('canonical prepare cannot enter an NPC indirectly through a shared nested call', async () => {
  const f = fixture(undefined, { revealSceneEntry: async () => {} })
  f.runtime.project.sharedScripts.relay = {
    name: 'relay',
    self: 'none',
    body: [
      {
        kind: 'branch',
        cond: { kind: 'flag', flag: 'x', is: false },
        then: [{ kind: 'runEntityTrigger', target }],
      },
    ],
  }
  await expect(
    f.runtime.runPreviewFlow(
      {
        kind: 'stages',
        initial: 'first',
        stages: [
          {
            id: 'first',
            entry: {
              prepare: [{ kind: 'callScript', script: 'relay' }],
              reveal: { kind: 'cut' },
            },
            body: [parentTail],
          },
        ],
      },
      { signal: new AbortController().signal, allowSceneEntry: true, runSceneEntry: true },
    ),
  ).rejects.toThrow(/prepare.*runEntityTrigger/)
  expect(f.world.script.flags).toEqual({})
  expect(f.effects).toEqual([])
})

test.each([
  { kind: 'loadScene', scene: 'other' },
  { kind: 'loadLastSave' },
  { kind: 'quitToTitle' },
  { kind: 'gameOver' },
  { kind: 'teleportOut' },
  { kind: 'startBattle', enemyTeamId: 'team' },
] satisfies RuntimeCommand[])('child direct/shared $kind is rejected before effects and root usage remains allowed', async (command) => {
  const hostEffects: RuntimeCommand['kind'][] = []
  const f = fixture([command, parentTail], {
    executeEffect: (effect) => {
      hostEffects.push(effect.kind)
    },
    startBattle: async () => {
      hostEffects.push('startBattle')
      return 'victory'
    },
    teleportOut: async () => {
      hostEffects.push('teleportOut')
      return true
    },
  })
  const signal = new AbortController().signal
  await expect(
    f.runtime.runCommands([{ kind: 'runEntityTrigger', target }], { signal }),
  ).rejects.toThrow(`runEntityTrigger 当前场景演出禁止 ${command.kind}`)
  expect(hostEffects).toEqual([])
  expect(f.world.script.flags).toEqual({})
  f.runtime.project.sharedScripts.shared = { name: 'shared', self: 'none', body: [command] }
  f.scene.entities[1]!.behaviors!.trigger!.talk!.flow = {
    kind: 'stages',
    initial: 'first',
    stages: [{ id: 'first', body: [{ kind: 'callScript', script: 'shared' }, parentTail] }],
  }
  await expect(
    f.runtime.runCommands([{ kind: 'runEntityTrigger', target }], {
      signal: new AbortController().signal,
    }),
  ).rejects.toThrow(`runEntityTrigger 当前场景演出禁止 ${command.kind}`)
  expect(hostEffects).toEqual([])
  expect(f.world.script.flags).toEqual({})
  // Scope cleanup is observable through the same runtime's ordinary root dispatcher.
  await f.runtime.runCommands([command], { signal })
  expect(hostEffects).toEqual([command.kind])
})

test('finishing the child step is local, while abort propagates and prevents its parent tail', async () => {
  const stopped = fixture([
    { kind: 'finishStep', next: { kind: 'stay' } },
    { kind: 'setFlag', flag: 'bad', value: true },
  ])
  await stopped.runtime.runCommands([{ kind: 'runEntityTrigger', target }, parentTail], {
    signal: new AbortController().signal,
  })
  expect(stopped.world.script.flags).toEqual({ 'parent-tail': true })
  const ac = new AbortController(),
    gate = deferred<void>()
  const canceled = fixture(
    [
      { kind: 'wait', ms: 10 },
      { kind: 'setFlag', flag: 'late', value: true },
    ],
    {
      executeEffect: async (command, _context, signal) => {
        if (command.kind === 'wait') {
          await gate.promise
          signal.throwIfAborted()
        }
      },
    },
  )
  const execution = canceled.runtime.runCommands(
    [{ kind: 'runEntityTrigger', target }, parentTail],
    { signal: ac.signal },
  )
  await nextTestTask()
  ac.abort()
  gate.resolve()
  await expect(execution).rejects.toHaveProperty('name', 'AbortError')
  expect(canceled.world.script.flags).toEqual({})
  expect(canceled.runtime.isEntityTriggerActive(target)).toBe(false)
})

for (const boundary of ['before observation', 'before dispatch']) {
  test.each([
    { kind: 'setFlag', flag: 'child', value: true },
    {
      kind: 'branch',
      cond: { kind: 'flag', flag: 'x', is: false },
      then: [{ kind: 'setFlag', flag: 'child', value: true }],
    },
  ] satisfies RuntimeCommand[])(`same-id session replacement ${boundary} blocks child $kind`, async (command) => {
    let session = 1
    let waiting = false
    const gate = deferred<void>()
    const observed: string[] = []
    const dispatched: string[] = []
    const f = fixture([command], {
      currentSceneSessionId: () => session,
      beforeStep: (event, owner) => {
        if (owner?.scene === target.scene && owner.entity === target.entity)
          observed.push(event.command.kind)
      },
      gate: async () => {
        if (waiting || !f.runtime.isEntityTriggerActive(target)) return
        if (boundary === 'before dispatch' && !observed.length) return
        waiting = true
        await gate.promise
      },
      onStep: ({ command }) => {
        dispatched.push(command.kind === 'leaf' ? command.command.kind : command.kind)
      },
    })
    const signal = new AbortController().signal
    const execution = f.runtime.runCommands([{ kind: 'runEntityTrigger', target }, parentTail], {
      signal,
    })
    const consumed = Promise.allSettled([execution])
    try {
      await nextTestTask()
      expect(waiting).toBe(true)
      session = 2
      gate.resolve()
      await expect(execution).rejects.toHaveProperty('name', 'AbortError')
      expect(signal.aborted).toBe(false)
      const node = command.kind === 'branch' ? 'branch' : 'leaf'
      expect(observed).toEqual(boundary === 'before dispatch' ? [node] : [])
      expect(dispatched).toEqual(['runEntityTrigger'])
      expect(f.world.script.flags).toEqual({})
      expect(f.effects).toEqual([])
      expect(f.world.script.behaviors.entities?.room?.b?.trigger?.cursor).toBeUndefined()
      expect(f.runtime.isEntityTriggerActive(target)).toBe(false)
    } finally {
      gate.resolve()
      await consumed
    }
  })
}

test('external session replacement during the last awaited child effect prevents the parent tail', async () => {
  let session = 1
  let waiting = false
  const held = deferred<void>(),
    signal = new AbortController().signal
  const f = fixture([{ kind: 'wait', ms: 10 }], {
    currentSceneSessionId: () => session,
    executeEffect: async () => {
      waiting = true
      await held.promise
    },
  })
  const execution = f.runtime.runCommands([{ kind: 'runEntityTrigger', target }, parentTail], {
    signal,
  })
  const consumed = Promise.allSettled([execution])
  try {
    await nextTestTask()
    expect(waiting).toBe(true)
    expect(f.runtime.isEntityTriggerActive(target)).toBe(true)
    session = 2
    held.resolve()
    await expect(execution).rejects.toHaveProperty('name', 'AbortError')
    expect(signal.aborted).toBe(false)
    expect(f.world.script.flags).toEqual({})
    expect(f.runtime.isEntityTriggerActive(target)).toBe(false)
    expect(f.world.script.behaviors.entities?.room?.b?.trigger?.cursor).toBeUndefined()
  } finally {
    held.resolve()
    await consumed
  }
})

test.each([
  { empty: false, next: 'repeat' },
  { empty: true, next: 'repeat' },
  { empty: true, next: 'complete' },
])('session change at last effect or settlement cannot commit a cursor: $empty/$next', async ({
  empty,
  next,
}) => {
  let session = 1,
    entered = false
  const held = deferred<void>()
  const f = fixture(empty ? [] : [{ kind: 'wait', ms: 1 }], {
    currentSceneSessionId: () => session,
    executeEffect: async () => {
      entered = true
      await held.promise
    },
    gate: async (_signal, boundary) => {
      if (empty && boundary?.kind === 'settlement' && f.runtime.isEntityTriggerActive(target)) {
        entered = true
        await held.promise
      }
    },
  })
  const flow = f.scene.entities[1]!.behaviors!.trigger!.talk!.flow
  if (flow.kind !== 'stages') throw new Error('test requires stages')
  flow.stages[0]!.next = next === 'complete' ? { kind: 'complete' } : 'repeat'
  flow.stages.push({ id: 'repeat', body: [] })
  f.world.script.behaviors.entities = {
    room: {
      b: { trigger: { cursor: { behavior: 'talk', at: { kind: 'stage', stage: 'first' } } } },
    },
  }
  const before = structuredClone(f.world.script.behaviors)
  const execution = f.runtime.runCommands([{ kind: 'runEntityTrigger', target }, parentTail], {
    signal: new AbortController().signal,
  })
  await nextTestTask()
  expect(entered).toBe(true)
  session = 2
  held.resolve()
  await expect(execution).rejects.toHaveProperty('name', 'AbortError')
  expect(f.world.script.behaviors).toEqual(before)
  expect(f.world.script.flags).toEqual({})
})

test('overlapping calls with the same exact signal retain only their own scope registrations', async () => {
  const b = deferred<void>(),
    c = deferred<void>(),
    signal = new AbortController().signal
  const sibling = { scene: 'room', entity: 'c' }
  const waits: string[] = []
  const f = fixture(
    [{ kind: 'wait', ms: 1 }],
    {
      executeEffect: async (command, context) => {
        if (command.kind === 'wait') {
          const entity = context.self?.entity
          if (entity !== 'b' && entity !== 'c') throw new Error('missing child owner')
          waits.push(entity)
          await (entity === 'b' ? b.promise : c.promise)
        } else if (command.kind === 'loadScene') {
          f.effects.push({ kind: command.kind, self: context.self, signal })
        }
      },
    },
    [
      definition(sibling.entity, [
        { kind: 'wait', ms: 1 },
        { kind: 'loadScene', scene: 'other' },
      ]),
    ],
  )
  const first = f.runtime.runCommands([{ kind: 'runEntityTrigger', target }], { signal })
  const firstConsumed = Promise.allSettled([first])
  let secondConsumed: Promise<unknown> | undefined
  try {
    await nextTestTask()
    expect(waits).toEqual(['b'])
    const second = f.runtime.runCommands([{ kind: 'runEntityTrigger', target: sibling }], {
      signal,
    })
    secondConsumed = Promise.allSettled([second])
    await nextTestTask()
    expect(waits).toEqual(['b', 'c'])
    expect(f.runtime.isEntityTriggerActive(target)).toBe(true)
    expect(f.runtime.isEntityTriggerActive(sibling)).toBe(true)
    b.resolve()
    await first
    expect(f.runtime.isEntityTriggerActive(sibling)).toBe(true)
    c.resolve()
    await expect(second).rejects.toThrow(/当前场景演出禁止 loadScene/)
    expect(f.effects).toEqual([])
    await f.runtime.runCommands([{ kind: 'loadScene', scene: 'other' }], { signal })
    expect(f.effects.map((effect) => effect.kind)).toEqual(['loadScene'])
  } finally {
    b.resolve()
    c.resolve()
    await Promise.all([firstConsumed, secondConsumed])
  }
})

test('an implicit independently running owner retains inherited scope after its explicit caller returns', async () => {
  const held = deferred<void>(),
    signal = new AbortController().signal
  let implicit: Promise<boolean> | undefined
  const f = fixture(
    [{ kind: 'chasePlayer' }],
    {
      executeEffect: async (command) => {
        if (command.kind === 'chasePlayer') {
          implicit = f.runtime.runEntityBehavior(f.scene, 'c', 'trigger', { signal })
          await nextTestTask()
        } else if (command.kind === 'wait') await held.promise
        else if (command.kind === 'loadScene')
          throw new Error('late implicit load effect must not run')
      },
    },
    [
      definition('c', [
        { kind: 'wait', ms: 1 },
        { kind: 'loadScene', scene: 'other' },
      ]),
    ],
  )
  await f.runtime.runCommands([{ kind: 'runEntityTrigger', target }], { signal })
  expect(f.runtime.isEntityTriggerActive({ scene: 'room', entity: 'c' })).toBe(true)
  expect(implicit).toBeDefined()
  held.resolve()
  await expect(implicit).rejects.toThrow(/当前场景演出禁止 loadScene/)
  expect(f.world.script.behaviors.entities?.room?.c?.trigger?.cursor).toBeUndefined()
})

test('a save gate closed on the parent admits its exact-lineage child and awaits the complete chain', async () => {
  const held = deferred<void>()
  const f = fixture(undefined, {
    executeEffect: async (command) => {
      if (command.kind === 'wait') await held.promise
    },
  })
  const execution = f.runtime.runCommands(
    [{ kind: 'wait', ms: 1 }, { kind: 'runEntityTrigger', target }, parentTail],
    { signal: new AbortController().signal },
  )
  await nextTestTask()
  let captured = false
  const save = f.runtime.withSaveBarrier(() => {
    captured = true
    return structuredClone(f.world)
  })
  await nextTestTask()
  expect(captured).toBe(false)
  held.resolve()
  await execution
  expect((await save).script!.flags).toEqual({ child: true, 'parent-tail': true })
})

test('an implicit new entity runner inherits the same explicit-call scope', async () => {
  const f = fixture(
    [{ kind: 'callScript', script: 'chase', self: { scene: 'room', entity: 'a' } }],
    {
      executeEffect: async (command, context, signal) => {
        if (command.kind === 'chasePlayer')
          await f.runtime.runEntityBehavior(f.scene, context.self!.entity, 'trigger', { signal })
        if (command.kind === 'loadScene') throw new Error('load effect must not run')
      },
    },
  )
  f.runtime.project.sharedScripts.chase = {
    name: 'chase',
    self: 'required',
    body: [{ kind: 'chasePlayer' }],
  }
  f.scene.entities[0]!.behaviors!.trigger!.talk!.flow = {
    kind: 'stages',
    initial: 'first',
    stages: [{ id: 'first', body: [{ kind: 'loadScene', scene: 'other' }] }],
  }
  await expect(
    f.runtime.runCommands([{ kind: 'runEntityTrigger', target }, parentTail], {
      signal: new AbortController().signal,
    }),
  ).rejects.toThrow(/当前场景演出禁止 loadScene/)
  expect(f.world.script.flags).toEqual({})
  expect(f.runtime.isEntityTriggerActive(target)).toBe(false)
})
