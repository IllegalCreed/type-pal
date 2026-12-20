// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { installShellHost, type ShellHost } from './__tests__/runtime-shell/dom-host.js'
import { observation } from './__tests__/runtime-shell/driver.js'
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
  expect(warn.mock.calls.some((row) => String(row[0]).includes('[e2e-load] 恢复失败'))).toBe(true)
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
