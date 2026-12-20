// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { installShellHost, type ShellHost } from './__tests__/runtime-shell/dom-host.js'
import { drain, observation } from './__tests__/runtime-shell/driver.js'
import { shellProject, shellScene } from './__tests__/runtime-shell/project.js'
import { expectDefined } from './defined.js'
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
