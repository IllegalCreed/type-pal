// @vitest-environment jsdom
import type { AuthorCommand, AuthorItemData, AuthorScriptLibrary } from '@type-pal/content'
import { afterEach, expect, test, vi } from 'vitest'
import { automatic } from './__tests__/runtime-shell/automatic-scene.js'
import { installShellHost, type ShellHost } from './__tests__/runtime-shell/dom-host.js'
import { drain, observation, until } from './__tests__/runtime-shell/driver.js'
import { sceneWithCommands, shellProject, shellScene } from './__tests__/runtime-shell/project.js'
import { medicine, scenarioProject } from './__tests__/runtime-shell/scenarios.js'
import { interactiveWalker } from './__tests__/runtime-shell/scene-entry.js'
import { verifyCheckpointSource } from './checkpoint-content.js'
import { expectDefined } from './defined.js'
import { loadAllScenes } from './project-loader.js'
import type { StoredSavePayload } from './save/types.js'

let host: ShellHost | undefined
afterEach(async () => {
  await host?.close()
  host = undefined
})
interface Probe {
  readBoot(): { projectId: string; entryId: string; opening: null; checkpointLoad: string }
  readRuntime(): {
    sceneId: string
    position: { col: number }
    dialogue: null
    scriptRunning: boolean
  }
  dumpSave(): Promise<StoredSavePayload>
}
function probe(): Probe {
  const read = Reflect.get(window, '__tpObserve') as Omit<Probe, 'dumpSave'>
  const checkpoint = Reflect.get(window, '__tpE2e') as Pick<Probe, 'dumpSave'>
  return { ...read, dumpSave: checkpoint.dumpSave }
}
async function boot(query = '', payload?: StoredSavePayload) {
  host = await installShellHost(query)
  const fixture = await shellProject()
  if (payload)
    host.overrides.set('/checkpoint.json', async () => new Response(JSON.stringify(payload)))
  await (await import('./main.js')).bootGame(fixture.project, {
    kind: 'project',
    projectId: 'shell-project',
  })
  await host.frame()
  return host
}

test('runtime observation is detached/read-only and preserves actual world and player state', async () => {
  const live = await boot()
  const before = structuredClone(observation().world)
  const initial = probe().readRuntime()
  expect(initial).toMatchObject({ sceneId: 'a', dialogue: null, scriptRunning: false })
  expect(probe().readBoot()).toMatchObject({
    projectId: 'shell-project',
    opening: null,
    checkpointLoad: 'none',
  })
  expect(Reflect.set(initial.position, 'col', 999)).toBe(false)
  expect(probe().readRuntime()).toEqual(initial)
  expect(observation().world).toEqual(before)
  await live.close()
  expect(publishedProbes()).toEqual([])
})

test('real checkpoint restore reports loaded; rejected input is explicitly failed even when boot falls back', async () => {
  await boot()
  const payload = await probe().dumpSave()
  await host?.close()
  host = undefined
  const restoredHost = await boot('?e2e-load=/checkpoint.json', payload)
  expect(probe().readBoot().checkpointLoad).toBe('loaded')
  expect(probe().readRuntime().sceneId).toBe(payload.position.sceneId)
  await restoredHost.close()
  host = undefined
  host = await installShellHost('?e2e-load=/checkpoint.json')
  host.overrides.set(
    '/checkpoint.json',
    async () => new Response(JSON.stringify({ ...payload, projectId: 'foreign' })),
  )
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const fixture = await shellProject()
  await (await import('./main.js')).bootGame(fixture.project, {
    kind: 'project',
    projectId: 'shell-project',
  })
  await host.frame()
  expect(probe().readBoot().checkpointLoad).toBe('failed')
  expect(warn.mock.calls).toEqual([
    ['[save] E2E 存档 /checkpoint.json 属工程 "foreign",与当前 "shell-project" 不匹配,拒绝读档'],
    [
      '[e2e-load] 恢复失败,落回当前已选入口新局:',
      new Error('E2E 存档 /checkpoint.json: projectId 不匹配'),
    ],
  ])
})

test.each([
  ['npc-1', true],
  ['missing', false],
] as const)('the movement observer reports whether %s belongs to the current scene', async (id, present) => {
  host = await installShellHost(`?motion-entity=${id}`)
  const fixture = await shellProject({
    first: {
      ...shellScene('a'),
      entities: [
        {
          id: 'npc-1',
          sprite: 'walker',
          pos: { col: 4, row: 4, height: 0 },
          facing: 'down',
          collide: false,
        },
      ],
    },
  })
  await (await import('./main.js')).bootGame(fixture.project, {
    kind: 'project',
    projectId: 'shell-project',
  })
  await host.frame()
  expect(observation().sceneId).toBe('a')
  const canvas = expectDefined(document.querySelector<HTMLCanvasElement>('canvas#screen'))
  const probe: unknown = JSON.parse(expectDefined(canvas.dataset.rfMotionEntity))
  expect(probe).toMatchObject(
    present ? { id, present: true, pos: { col: 4, row: 4 } } : { id, present: false },
  )
})

test('a failed first map read releases early probes without exposing an unusable world', async () => {
  host = await installShellHost()
  const fixture = await shellProject()
  const unavailable = new Error('entry map unavailable')
  fixture.hooks.read = (path) => {
    if (path === 'content/maps/a.json') throw unavailable
  }
  const { bootGame } = await import('./main.js')
  await expect(
    bootGame(fixture.project, { kind: 'project', projectId: 'shell-project' }),
  ).rejects.toThrow('entry map unavailable')
  expect(host.frames.size).toBe(0)
  expect(host.audioContexts.map((c) => c.state)).toEqual(['closed', 'closed'])
  expect(publishedProbes()).toEqual([])
})

function publishedProbes() {
  return [
    '__tpObserve',
    '__tpE2e',
    '__reforge',
    '__rfWorld',
    '__rfScene',
    '__rfDither',
    '__rfSceneEntry',
  ].filter((name) => Reflect.has(window, name))
}

test.each([
  'explicit position',
  'default entry',
  'unavailable',
])('development checkpoint reports the requested scene transfer only after settlement (%s)', async (outcome) => {
  const live = await boot()
  const payload = await probe().dumpSave()
  expect(payload.position.sceneId).toBe('a')
  await live.close()
  const position = outcome === 'explicit position' ? '&e2e-load-pos=5,4' : ''
  host = await installShellHost(`?e2e-load=/checkpoint.json&e2e-load-scene=b${position}`)
  host.overrides.set('/checkpoint.json', async () => new Response(JSON.stringify(payload)))
  const fixture = await shellProject()
  const failure = new Error('destination map unavailable')
  if (outcome === 'unavailable') {
    fixture.hooks.read = (path) => {
      if (path === 'content/maps/b.json') throw failure
    }
  }
  const warnings = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const { bootGame } = await import('./main.js')
  await bootGame(fixture.project, { kind: 'project', projectId: fixture.project.manifest.id })
  const phase = () => probe().readBoot().checkpointLoad
  expect(phase()).toBe('loading')
  for (let i = 0; i < 20 && phase() === 'loading'; i++) {
    await host.frame(100)
    await drain()
  }
  expect(observation().script.running).toBe(false)
  expect(observation().world.money).toBe(payload.world.money)
  if (outcome !== 'unavailable') {
    expect(phase()).toBe('loaded')
    expect(observation().sceneId).toBe('b')
    expect(observation().player.pos).toEqual(
      outcome === 'explicit position' ? { col: 5, row: 4, height: 0 } : shellScene('b').entry.pos,
    )
    expect(warnings).not.toHaveBeenCalled()
  } else {
    expect(phase()).toBe('failed')
    expect(observation().sceneId).toBe('a')
    expect(observation().player.pos).toEqual(payload.position.pos)
    expect(warnings).toHaveBeenCalledExactlyOnceWith(
      '[e2e-load] 已恢复存档，但未能切换到指定场景',
      new Error(
        'content/maps/b.json —— 资产缺失?新 clone 需先放入 data/raw 并跑:pnpm extract(见 docs/engineering/guides/dev-servers.md「前置条件」)；destination map unavailable',
      ),
    )
  }
})

test('a proven unused scene edit resumes the native wait once, then reloads without proof', async () => {
  const first = shellScene('a')
  first.entities = [
    automatic('target', [
      { kind: 'giveMoney', delta: 3 },
      { kind: 'wait', ms: 1400 },
      { kind: 'giveMoney', delta: 7 },
    ]),
  ]
  const scope = { kind: 'project', projectId: 'shell-project' } as const
  host = await installShellHost()
  const original = await shellProject({ first, money: 50 })
  await (await import('./main.js')).bootGame(original.project, scope)
  await until(host, () => observation().world.money === 53)
  const saved = await probe().dumpSave()
  const snapshot = JSON.stringify(saved)
  const scenes = await loadAllScenes(original.project)
  const prior = expectDefined(scenes.find((s) => s.id === 'b'))
  const before = expectDefined(saved.sceneRuntime.a?.automatic.target?.cursor.resume)
  async function attempt(payload: StoredSavePayload, source?: unknown) {
    await host?.close()
    host = await installShellHost(
      `?e2e-load=/checkpoint.json${source ? '&e2e-origin=/source.json' : ''}`,
    )
    host.overrides.set('/checkpoint.json', async () => Response.json(payload))
    if (source) host.overrides.set('/source.json', async () => Response.json(source))
    const next = await shellProject({
      first,
      money: 50,
      second: sceneWithCommands('b', [{ kind: 'giveMoney', delta: 100 }]),
    })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      await (await import('./main.js')).bootGame(next.project, scope)
      await host.frame()
      return probe().readBoot().checkpointLoad
    } finally {
      warn.mockRestore()
    }
  }
  expect(await attempt(saved)).toBe('failed')
  expect(await attempt(saved, [{ ...prior, mapId: 'wrong' }])).toBe('failed')
  expect(await attempt(saved, scenes)).toBe('failed')
  expect(await attempt(saved, [prior])).toBe('loaded')
  const next = await probe().dumpSave()
  const after = expectDefined(next.sceneRuntime.a?.automatic.target?.cursor.resume)
  expect(after.frames).toEqual(before.frames)
  expect(after.digest).not.toBe(before.digest)
  expect(next.world.money).toBe(53)
  expect(JSON.stringify(saved)).toBe(snapshot)
  expect(await attempt(next)).toBe('loaded')
  await until(host, () => observation().world.money === 60)
  await host.frame(1500)
  expect(observation().world.money).toBe(60)
})

test('an unvisited room may call its own shared script, but a second caller keeps the dependency', async () => {
  const first = shellScene('a')
  first.entities = [
    automatic('target', [
      { kind: 'giveMoney', delta: 3 },
      { kind: 'wait', ms: 1400 },
      { kind: 'giveMoney', delta: 7 },
    ]),
  ]
  const local: AuthorCommand = { kind: 'callScript', script: 'room-turn' }
  const room = (ms: number) => {
    const scene = shellScene('b')
    scene.entities = [interactiveWalker('maid', 1, [local, { kind: 'wait', ms }])]
    return scene
  }
  const sharedScripts: AuthorScriptLibrary = {
    'room-turn': {
      name: 'Face the table',
      self: 'none',
      body: [{ kind: 'setEntityFacing', target: { scene: 'b', entity: 'maid' }, facing: 'down' }],
    },
  }
  host = await installShellHost()
  const initial = await scenarioProject({ first, second: room(100), sharedScripts })
  await (await import('./main.js')).bootGame(initial.project, {
    kind: 'project',
    projectId: 'shell-project',
  })
  await until(host, () => observation().world.money === 53)
  const saved = await probe().dumpSave()
  const prior = expectDefined((await loadAllScenes(initial.project)).find((s) => s.id === 'b'))
  async function verify(roomA: typeof first) {
    const { project } = await scenarioProject({ first: roomA, second: room(200), sharedScripts })
    return verifyCheckpointSource(project, await loadAllScenes(project), saved, [prior])
  }
  await expect(verify(first)).resolves.toHaveProperty('enter')
  const remote = structuredClone(first)
  remote.entities.push(interactiveWalker('waiter', 2, [local]))
  await expect(verify(remote)).rejects.toThrow('checkpoint dependency changed: room-turn')
})

test('a checkpoint can resume past an unused library edit but a pending shared call keeps its dependency', async () => {
  const first = shellScene('a')
  first.entities = [
    automatic('target', [
      { kind: 'giveMoney', delta: 3 },
      { kind: 'wait', ms: 1400 },
      { kind: 'callScript', script: 'reward' },
    ]),
  ]
  const grant = (delta: number): AuthorScriptLibrary[string] => ({
    name: 'Grant',
    description: '',
    self: 'none',
    body: [{ kind: 'giveMoney', delta }],
  })
  const library: AuthorScriptLibrary = {
    optional: grant(1),
    reward: { name: 'Reward', self: 'none', body: [{ kind: 'callScript', script: 'bonus' }] },
    bonus: grant(7),
  }
  const scope = { kind: 'project', projectId: 'shell-project' } as const
  host = await installShellHost()
  const original = await scenarioProject({ first, sharedScripts: library })
  await (await import('./main.js')).bootGame(original.project, scope)
  await until(host, () => observation().world.money === 53)
  const saved = await probe().dumpSave()
  const source = { scenes: [], sharedScripts: original.project.sharedScripts }
  const snapshot = JSON.stringify(saved)
  const changed = { ...library, optional: grant(9) }
  const check = async (sharedScripts: AuthorScriptLibrary, prior = source) => {
    const { project } = await scenarioProject({ first, sharedScripts })
    return verifyCheckpointSource(project, await loadAllScenes(project), saved, prior)
  }
  await expect(check(library)).rejects.toThrow('redundant shared checkpoint proof')
  await expect(check(changed, { scenes: [], sharedScripts: {} })).rejects.toThrow(
    'checkpoint shared catalogue changed',
  )
  await expect(check({ ...library, bonus: grant(8) })).rejects.toThrow(
    'checkpoint dependency changed: bonus',
  )
  await expect(check({ ...library, reward: grant(8) })).rejects.toThrow(
    'checkpoint dependency changed: reward',
  )
  await expect(
    check(changed, {
      scenes: [],
      sharedScripts: {
        ...source.sharedScripts,
        optional: expectDefined(source.sharedScripts.bonus),
      },
    }),
  ).rejects.toThrow('checkpoint source digest mismatch')
  await host.close()
  host = await installShellHost('?e2e-load=/checkpoint.json&e2e-origin=/source.json')
  host.overrides.set('/checkpoint.json', async () => Response.json(saved))
  host.overrides.set('/source.json', async () => Response.json(source))
  const next = await scenarioProject({ first, sharedScripts: changed })
  await (await import('./main.js')).bootGame(next.project, scope)
  await host.frame()
  expect(probe().readBoot().checkpointLoad).toBe('loaded')
  expect(observation().world.money).toBe(53)
  await until(host, () => observation().world.money === 60)
  expect(JSON.stringify(saved)).toBe(snapshot)
})

test('a visited scene keeps its automatic wait across flow captions alone', async () => {
  function scene(ms = 1400, command = 'face', facing: 'left' | 'down' = 'left') {
    const first = sceneWithCommands('a', [
      { kind: 'repeat', count: 1, label: command, body: [{ kind: 'setPartyFacing', facing }] },
    ])
    first.entities = [
      automatic('target', [
        { kind: 'giveMoney', delta: 3 },
        { kind: 'wait', ms },
        { kind: 'giveMoney', delta: 7 },
      ]),
    ]
    return first
  }
  const sharedScripts: AuthorScriptLibrary = {
    direct: {
      name: 'Turn',
      self: 'none',
      body: [{ kind: 'setEntityFacing', target: { scene: 'a', entity: 'target' }, facing: 'up' }],
    },
  }
  host = await installShellHost()
  const original = await scenarioProject({ first: scene(), sharedScripts })
  await (await import('./main.js')).bootGame(original.project, {
    kind: 'project',
    projectId: 'shell-project',
  })
  await until(host, () => observation().world.money === 53)
  const saved = await probe().dumpSave()
  const prior = expectDefined((await loadAllScenes(original.project)).find((s) => s.id === 'a'))
  async function verify(first: ReturnType<typeof scene>) {
    const auto = expectDefined(first.entities[0]?.behaviors?.auto?.routine)
    const entry = expectDefined(first.hooks?.onEnter?.variants.main)
    auto.label = 'Reward'
    expectDefined(auto.flow.stages[0]).label = 'Pay in two steps'
    entry.label = 'Arrival'
    expectDefined(entry.flow.stages[0]).label = 'Look left'
    const next = await scenarioProject({ first, sharedScripts })
    return verifyCheckpointSource(next.project, await loadAllScenes(next.project), saved, [prior])
  }
  await expect(verify(scene())).resolves.toHaveProperty('preflight')
  const page = scene()
  expectDefined(page.entities[0]?.pages?.[0]).label = 'Other'
  for (const change of [page, scene(1500), scene(1400, 'renamed'), scene(1400, 'face', 'down')])
    await expect(verify(change)).rejects.toThrow('checkpoint dependency changed: a')
})

test('a visited trigger may only add the party projection, preserving every step and landing', async () => {
  function scene(carry = false, frames = 2, row = 3) {
    const first = shellScene('a')
    first.entities = [
      automatic('clock', [
        { kind: 'giveMoney', delta: 3 },
        { kind: 'wait', ms: 1400 },
      ]),
      interactiveWalker('lift', 1, [
        { kind: 'cameraPan', dx: 0, dy: 8, frames, ...(carry && { carryParty: true }) },
        { kind: 'wait', ms: 100 },
        { kind: 'teleportParty', pos: { col: 3, row, height: 0 } },
        { kind: 'cameraSnap' },
      ]),
    ]
    return first
  }
  host = await installShellHost()
  const original = await scenarioProject({ first: scene() })
  await (await import('./main.js')).bootGame(original.project, {
    kind: 'project',
    projectId: 'shell-project',
  })
  await until(host, () => observation().world.money === 53)
  const saved = await probe().dumpSave()
  const prior = expectDefined((await loadAllScenes(original.project)).find((s) => s.id === 'a'))
  async function verify(first: ReturnType<typeof scene>) {
    const next = await scenarioProject({ first })
    return verifyCheckpointSource(next.project, await loadAllScenes(next.project), saved, [prior])
  }
  await expect(verify(scene(true))).resolves.toHaveProperty('preflight')
  for (const change of [scene(true, 3), scene(true, 2, 4)])
    await expect(verify(change)).rejects.toThrow('checkpoint dependency changed: a')
})

function itemScene(extraInteraction: boolean, reward = 1) {
  const scene = shellScene('b')
  const door = interactiveWalker('door', 1, [{ kind: 'giveMoney', delta: reward }])
  const variant = expectDefined(door.behaviors?.trigger?.go)
  variant.label = extraInteraction ? 'Open' : 'Open the door'
  expectDefined(door.pages).push({
    id: 'used',
    label: 'Used',
    ...(extraInteraction
      ? { trigger: 'go', triggerActivation: { on: 'interact' as const, range: 1 } }
      : {}),
  })
  scene.entities = [
    door,
    {
      id: 'trap',
      sprite: 'walker',
      pos: { col: 5, row: 3, height: 0 },
      facing: 'left',
      hidden: true,
    },
  ]
  return scene
}

test('a remote state condition can reuse a future speaker only across an isolated greeting', async () => {
  const target = { scene: 'b', entity: 'resident' }
  const first = shellScene('a')
  first.entities = [
    interactiveWalker('reader', 1, [
      {
        kind: 'branch',
        cond: { kind: 'entityState', target, is: 2 },
        then: [{ kind: 'giveMoney', delta: 1 }],
      },
    ]),
    automatic('clock', [
      { kind: 'giveMoney', delta: 3 },
      { kind: 'wait', ms: 1800 },
    ]),
  ]
  const turn: AuthorCommand[] = [
    { kind: 'faceEntityToParty', target },
    { kind: 'setEntityFrame', target, frame: 0 },
  ]
  function room(opening: AuthorCommand[], line = 'Hello', closing: AuthorCommand[] = []) {
    const second = shellScene('b')
    second.entities = [
      interactiveWalker('resident', 1, [
        ...opening,
        {
          kind: 'dialog',
          cue: { identity: { kind: 'narration' }, rows: [{ text: line }], slot: 'narration' },
        },
        ...closing,
      ]),
    ]
    return second
  }
  const options = { first, money: 50 }
  host = await installShellHost()
  const { project } = await shellProject({ ...options, second: room([]) })
  await (await import('./main.js')).bootGame(project, {
    kind: 'project',
    projectId: 'shell-project',
  })
  await until(host, () => observation().world.money === 53)
  const saved = await probe().dumpSave()
  const source = expectDefined((await loadAllScenes(project)).find((s) => s.id === 'b'))
  async function verify(second: ReturnType<typeof room>) {
    const next = await shellProject({ ...options, second })
    return verifyCheckpointSource(next.project, await loadAllScenes(next.project), saved, [source])
  }
  await expect(verify(room(turn))).resolves.toHaveProperty('preflight')
  const held: AuthorCommand[] = [{ kind: 'takeEntity', target }, ...turn]
  const release: AuthorCommand[] = [{ kind: 'releaseEntity', target }]
  await expect(verify(room(held, 'Hello', release))).resolves.toHaveProperty('preflight')
  const hidden = room(turn)
  expectDefined(hidden.entities[0]).hidden = true
  for (const changed of [
    hidden,
    room(held),
    room(held, 'Goodbye', release),
    room(held, 'Hello', [{ kind: 'releaseEntity', target: { scene: 'a', entity: 'reader' } }]),
    room(turn, 'Goodbye'),
    room([...turn, { kind: 'giveMoney', delta: 1 }]),
    room(turn.slice(1)),
  ])
    await expect(verify(changed)).rejects.toThrow('checkpoint dependency changed: b')
})

test('a remote trigger selection binds the unvisited door, not the other pickups in its room', async () => {
  const first = shellScene('a')
  first.entities = [
    interactiveWalker('switch', 1, [
      {
        kind: 'selectEntityBehavior',
        channel: 'trigger',
        target: { scene: 'b', entity: 'door' },
        selection: { kind: 'use', value: 'go' },
      },
    ]),
    automatic('clock', [
      { kind: 'giveMoney', delta: 3 },
      { kind: 'wait', ms: 1800 },
    ]),
  ]
  const options = { first, money: 50 }
  host = await installShellHost()
  const { project } = await shellProject({ ...options, second: itemScene(false) })
  await (await import('./main.js')).bootGame(project, {
    kind: 'project',
    projectId: 'shell-project',
  })
  await until(host, () => observation().world.money === 53)
  const saved = await probe().dumpSave()
  const source = expectDefined((await loadAllScenes(project)).find((s) => s.id === 'b'))
  async function verify(second: ReturnType<typeof itemScene>) {
    const next = await shellProject({ ...options, second })
    return verifyCheckpointSource(next.project, await loadAllScenes(next.project), saved, [source])
  }
  const pickup = itemScene(false)
  expectDefined(pickup.entities[1]).hidden = false
  await expect(verify(pickup)).resolves.toHaveProperty('preflight')
  await expect(verify(itemScene(false, 2))).rejects.toThrow('checkpoint dependency changed: b')
})

// Model the stone key's facing guard and the trap's placement in an unvisited
// room. The original digest and continuation both come from a real save.
async function itemCheckpoint(onMiss: AuthorCommand[], second = itemScene(true), cost?: string) {
  const target = { scene: 'b', entity: 'door' }
  const items: AuthorItemData[] = [
    {
      ...medicine('key'),
      use: {
        target: 'scene',
        consuming: false,
        effects: [
          {
            kind: 'itemPrivateScript',
            script: {
              id: 'use',
              body: [
                {
                  kind: 'branch',
                  cond: { kind: 'not', cond: { kind: 'facingEntity', target, range: 1 } },
                  then: onMiss,
                },
                {
                  kind: 'selectEntityBehavior',
                  target,
                  channel: 'trigger',
                  selection: { kind: 'use', value: 'go' },
                },
                ...(cost ? [{ kind: 'loseItem' as const, itemId: cost }] : []),
                { kind: 'runEntityTrigger', target },
              ],
            },
          },
        ],
      },
    },
    {
      ...medicine('trap'),
      use: {
        target: 'scene',
        consuming: true,
        effects: [{ kind: 'placeEntityInFront', target: { scene: 'b', entity: 'trap' }, state: 2 }],
      },
    },
  ]
  const first = shellScene('a')
  first.entities = [
    interactiveWalker('receiver', 1, [{ kind: 'giveMoney', delta: 1 }]),
    automatic('target', [
      { kind: 'giveMoney', delta: 3 },
      { kind: 'wait', ms: 1800 },
    ]),
  ]
  host = await installShellHost()
  const options = { first, items, money: 50 }
  const { project } = await shellProject({ ...options, second })
  await (await import('./main.js')).bootGame(project, {
    kind: 'project',
    projectId: 'shell-project',
  })
  await until(host, () => observation().world.money === 53)
  const saved = await probe().dumpSave()
  const source = expectDefined((await loadAllScenes(project)).find((scene) => scene.id === 'b'))
  return async (second: ReturnType<typeof itemScene>, originals: unknown = [source]) => {
    const next = await shellProject({ ...options, second })
    return verifyCheckpointSource(next.project, await loadAllScenes(next.project), saved, originals)
  }
}

test('a guarded key allows removing only a secondary interaction, never a reward or trap edit', async () => {
  const verify = await itemCheckpoint([
    {
      kind: 'dialog',
      cue: { identity: { kind: 'narration' }, rows: [{ text: 'Locked' }], slot: 'narration' },
    },
    { kind: 'returnScript' },
  ])
  const revised = itemScene(false)
  await expect(verify(revised)).resolves.toHaveProperty('enter')
  await expect(verify(itemScene(false, 2))).rejects.toThrow('checkpoint dependency changed: b')
  const moved = itemScene(false)
  expectDefined(moved.entities[1]).pos.col++
  await expect(verify(moved)).rejects.toThrow('checkpoint dependency changed: b')
  const switched = itemScene(false)
  expectDefined(switched.entities[0]).initialPage = 'used'
  await expect(verify(switched)).rejects.toThrow('checkpoint dependency changed: b')
  await expect(verify(revised, [])).rejects.toThrow('checkpoint requires source evidence')
  await expect(verify(revised, [{ id: 'missing' }])).rejects.toThrow(
    'invalid checkpoint source scene',
  )
  await expect(verify(itemScene(true))).rejects.toThrow('redundant checkpoint proof')
})

test('facing a different target without returning still permits remote execution and blocks reuse', async () => {
  const verify = await itemCheckpoint([{ kind: 'giveMoney', delta: 1 }])
  await expect(verify(itemScene(false))).rejects.toThrow('checkpoint dependency changed: b')
})

test('an unused scene may add timed scroll presentation but must retain both guarded item effects', async () => {
  function notices(timed: boolean, text = 'Taken', duration = 1400, amount = 1) {
    const scene = itemScene(true)
    const body: AuthorCommand[] = [
      { kind: 'giveMoney', delta: amount },
      { kind: 'clearDialog' },
      ...(timed ? [{ kind: 'wait' as const, ms: 100 }] : []),
      {
        kind: 'dialog',
        cue: {
          identity: { kind: 'narration' },
          slot: 'narration',
          rows: [{ text }],
          ...(timed ? { autoAdvance: duration } : {}),
        },
      },
    ]
    scene.entities = [interactiveWalker('door', 1, body), interactiveWalker('trap', 1, body)]
    return scene
  }
  const verify = await itemCheckpoint([{ kind: 'returnScript' }], notices(false))
  await expect(verify(notices(true))).resolves.toHaveProperty('preflight')
  for (const change of [
    notices(true, 'Other'),
    notices(true, 'Taken', 300),
    notices(true, 'Taken', 1400, 2),
  ]) {
    await expect(verify(change)).rejects.toThrow('checkpoint dependency changed: b')
  }
  const moved = notices(true)
  expectDefined(moved.entities[1]).pos.col++
  await expect(verify(moved)).rejects.toThrow('checkpoint dependency changed: b')
})

function guardedTiming(
  timed: boolean,
  edit: Partial<{
    reward: number
    text: string
    turned: boolean
    notice: number
    tick: number
    redraw: number
    inspect: number
    initial: boolean
  }> = {},
) {
  const scene = itemScene(false, edit.inspect ?? 1)
  const door = expectDefined(scene.entities[0])
  const triggers = expectDefined(door.behaviors?.trigger)
  const go = expectDefined(triggers.go)
  triggers.inspect = { ...structuredClone(go), order: 1, label: 'Inspect' }
  if (!edit.initial) expectDefined(door.pages?.[0]).trigger = 'inspect'
  const wait = (ms: number): AuthorCommand => ({ kind: 'wait', ms })
  const body: AuthorCommand[] = [
    { kind: 'clearDialog' },
    ...(timed ? [wait(edit.redraw ?? 100)] : []),
    {
      kind: 'dialog',
      cue: {
        identity: { kind: 'narration' },
        slot: 'narration',
        rows: [{ text: edit.text ?? 'line.one' }],
        ...(timed ? { autoAdvance: edit.notice ?? 1400 } : {}),
      },
    },
    { kind: 'fade', dir: 'in', ms: 600 },
    { kind: 'clearDialog' },
    ...(timed ? [] : [wait(180)]),
    {
      kind: 'dialog',
      cue: { identity: { kind: 'unbound', speaker: 'name.hero' }, rows: [{ text: 'line.two' }] },
    },
    ...(timed ? [{ kind: 'clearDialog' as const }] : []),
    wait(timed ? (edit.tick ?? 200) : 80),
    { kind: 'setPartyFacing', facing: edit.turned ? 'down' : 'left' },
    wait(timed ? 400 : 160),
    { kind: 'giveMoney', delta: edit.reward ?? 2 },
  ]
  go.flow = { kind: 'stages', initial: 's0', stages: [{ id: 's0', body }] }
  return scene
}

test('an item-only trigger can adopt native timing without changing its effects or other variants', async () => {
  const verify = await itemCheckpoint([{ kind: 'returnScript' }], guardedTiming(false), 'key')
  await expect(verify(guardedTiming(true))).resolves.toHaveProperty('preflight')
  for (const edit of [
    { reward: 3 },
    { text: 'line.two' },
    { turned: true },
    { inspect: 2 },
    { notice: 1300 },
    { tick: 300 },
    { tick: 201 },
    { redraw: 200 },
  ]) {
    await expect(verify(guardedTiming(true, edit)), JSON.stringify(edit)).rejects.toThrow(
      'checkpoint dependency changed: b',
    )
  }
})

test.each([
  'active page',
  'fallthrough',
  'consuming another item',
])('rejects item timing reachable via %s', async (reason) => {
  const initial = reason === 'active page'
  const verify = await itemCheckpoint(
    reason === 'fallthrough' ? [{ kind: 'giveMoney', delta: 1 }] : [{ kind: 'returnScript' }],
    guardedTiming(false, { initial }),
    reason === 'consuming another item' ? 'trap' : undefined,
  )
  await expect(verify(guardedTiming(true, { initial }))).rejects.toThrow(
    'checkpoint dependency changed: b',
  )
})

function courierScene(revised: boolean, amount = 1, tick = 200, pause = 200) {
  const scene = itemScene(false)
  const door = expectDefined(scene.entities[0])
  const triggers = expectDefined(door.behaviors?.trigger)
  const greeting = structuredClone(expectDefined(triggers.go))
  greeting.order = 1
  greeting.flow = {
    kind: 'stages',
    initial: 's0',
    stages: [
      {
        id: 's0',
        next: 'reply',
        body: [
          ...(revised
            ? [{ kind: 'faceEntityToParty' as const, target: { scene: 'b', entity: 'door' } }]
            : []),
          {
            kind: 'dialog',
            cue: {
              identity: { kind: 'unbound', speaker: 'name.hero' },
              rows: [{ text: 'line.one' }],
              ...(revised ? { slot: 'top' } : {}),
            },
          },
        ],
      },
      {
        id: 'reply',
        next: 's0',
        body: [
          ...(revised
            ? [{ kind: 'faceEntityToParty' as const, target: { scene: 'b', entity: 'door' } }]
            : []),
          {
            kind: 'dialog',
            cue: {
              identity: revised ? { kind: 'narration' } : { kind: 'unbound', speaker: 'name.hero' },
              slot: 'top',
              rows: [{ text: 'line.two' }],
            },
          },
        ],
      },
    ],
  }
  const target = { scene: 'b', entity: 'door' }
  const move: AuthorCommand = {
    kind: 'moveEntity',
    to: { col: 3, row: 3, height: 0 },
    target,
    speed: 'normal',
  }
  const exit: AuthorCommand[] = [
    { ...move, to: { col: 6, row: 3, height: 0 } },
    { kind: 'wait', ms: 100 },
    { kind: 'setEntityState', target, state: 0 },
  ]
  const tail: AuthorCommand[] = revised
    ? [...exit, { kind: 'finishStep', next: { kind: 'complete' } }]
    : [{ kind: 'loop', mode: 'forever', body: [...exit, { kind: 'wait', ms: 140 }] }]
  expectDefined(door.behaviors).auto = {
    depart: {
      label: 'depart',
      order: 1,
      flow: {
        kind: 'stages',
        initial: 'go',
        stages: [
          {
            id: 'go',
            body: [
              move,
              { kind: 'wait', ms: 100 },
              { kind: 'setEntityState', target: { scene: 'b', entity: 'trap' }, state: 0 },
              { kind: 'wait', ms: revised ? pause : 180 },
              ...tail,
            ],
          },
        ],
      },
    },
  }
  triggers.inspect = greeting
  expectDefined(door.pages?.[0]).trigger = 'inspect'
  expectDefined(triggers.go).flow = {
    kind: 'stages',
    initial: 's0',
    stages: [
      {
        id: 's0',
        body: [
          {
            kind: 'dialog',
            cue: {
              identity: { kind: 'unbound', speaker: 'name.hero' },
              rows: [{ text: 'line.two' }],
            },
          },
          ...(revised ? [{ kind: 'clearDialog' as const }] : []),
          { kind: 'setEntityFacing', target: { scene: 'b', entity: 'door' }, facing: 'up' },
          { kind: 'wait', ms: revised ? tick : 80 },
          {
            kind: 'selectEntityBehavior',
            channel: 'auto',
            target,
            selection: { kind: 'use', value: 'depart' },
          },
          {
            kind: 'wait',
            ms: revised ? 1300 : 520,
            ...(revised ? { alignWorldCadence: true } : {}),
          },
          { kind: 'giveMoney', delta: amount },
        ],
      },
    ],
  }
  return scene
}

function fallbackDelivery(cost = 'key', exit = true): AuthorCommand[] {
  const target = { scene: 'a', entity: 'receiver' }
  return [
    {
      kind: 'branch',
      cond: { kind: 'not', cond: { kind: 'facingEntity', target, range: 1 } },
      then: [{ kind: 'returnScript' }],
    },
    {
      kind: 'selectEntityBehavior',
      target,
      channel: 'trigger',
      selection: { kind: 'use', value: 'go' },
    },
    { kind: 'loseItem', itemId: cost },
    { kind: 'runEntityTrigger', target },
    ...(exit ? [{ kind: 'returnScript' as const }] : []),
  ]
}

test('two exclusive recipients can retime an unvisited delivery but cannot move it or alter a reward', async () => {
  const verify = await itemCheckpoint(fallbackDelivery(), courierScene(false))
  await expect(verify(courierScene(true))).resolves.toHaveProperty('preflight')
  const moved = courierScene(true)
  expectDefined(moved.entities[0]).pos.row++
  const switched = courierScene(true)
  expectDefined(expectDefined(switched.entities[0]).pages?.[0]).trigger = 'go'
  const substituted = courierScene(true)
  const turns = expectDefined(substituted.entities[0]).behaviors?.trigger?.inspect?.flow
  if (turns?.kind !== 'stages') throw new Error('missing reply')
  const reply = turns.stages[1]?.body.at(-1)
  if (reply?.kind !== 'dialog') throw new Error('missing reply')
  reply.cue.rows = [{ text: 'line.one' }]
  const redirect = courierScene(true)
  const flow = expectDefined(redirect.entities[0]).behaviors?.trigger?.inspect?.flow
  if (flow?.kind !== 'stages') throw new Error('missing greeting')
  const addressed = flow.stages[0]?.body[0]
  if (addressed?.kind !== 'faceEntityToParty') throw new Error('missing recipient turn')
  addressed.target.entity = 'receiver'
  addressed.target.scene = 'a'
  const diverted = courierScene(true)
  const action = diverted.entities[0]?.behaviors?.auto?.depart?.flow
  if (action?.kind !== 'stages') throw new Error('missing departure')
  const exit = action.stages[0]?.body[4]
  if (exit?.kind !== 'moveEntity') throw new Error('missing exit move')
  exit.to.row++
  for (const invalid of [
    diverted,
    moved,
    switched,
    redirect,
    substituted,
    courierScene(true, 2),
    courierScene(true, 1, 300),
    courierScene(true, 1, 200, 400),
  ])
    await expect(verify(invalid)).rejects.toThrow('checkpoint dependency changed: b')
})

test.each(['wrong cost', 'fallthrough'])('a second recipient cannot justify %s', async (reason) => {
  const verify = await itemCheckpoint(
    fallbackDelivery(reason === 'wrong cost' ? 'trap' : 'key', reason !== 'fallthrough'),
    courierScene(false),
  )
  await expect(verify(courierScene(true))).rejects.toThrow('checkpoint dependency changed: b')
})
