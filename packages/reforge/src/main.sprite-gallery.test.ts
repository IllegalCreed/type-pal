// @vitest-environment jsdom
import { expect, onTestFinished, test, vi } from 'vitest'
import { installShellHost } from './__tests__/runtime-shell/dom-host.js'
import { shellProject } from './__tests__/runtime-shell/project.js'
import { scenarioProject } from './__tests__/runtime-shell/scenarios.js'
import { expectDefined } from './defined.js'

test('sprite gallery labels a failed asset without drawing its sprite or starting a world frame', async () => {
  const host = await installShellHost('?gallery')
  try {
    const fixture = await scenarioProject()
    const catalogEntry = expectDefined(fixture.project.assetResolver.catalog.assets.sprite)
    fixture.binaries.set(catalogEntry.path, new TextEncoder().encode('not an RLE chunk'))
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    await (await import('./main.js')).bootGame(fixture.project, {
      kind: 'project',
      projectId: 'shell-project',
    })
    const presented = host.draws.filter(({ canvas }) => canvas.id === 'screen')
    expect(
      presented.filter(({ method }) => method === 'fillText').map(({ args }) => args[0]),
    ).toContain('sprite')
    expect(presented.some(({ method }) => method === 'drawImage')).toBe(false)
    expect(log).toHaveBeenCalledExactlyOnceWith(
      '[reforge] sprite gallery 1 catalog assets rendered',
    )
    expect(host.frames.size).toBe(0)
  } finally {
    await host.close()
  }
})

test('?gallery 渲染精灵速查表后直接返回，不进主循环、不发帧', async () => {
  const host = await installShellHost('?gallery')
  onTestFinished(() => host.close())
  const fixture = await shellProject()
  const log = vi.spyOn(console, 'log')
  await (await import('./main.js')).bootGame(fixture.project, {
    kind: 'project',
    projectId: 'shell-project',
  })
  expect(log.mock.calls.map((args) => String(args[0]))).toEqual([
    '[reforge] sprite gallery 1 catalog assets rendered',
  ])
  expect(Reflect.has(window, '__reforge')).toBe(false)
  expect(host.frames.size).toBe(0)
  const screen = host.draws.filter(({ canvas }) => canvas.id === 'screen')
  expect(screen.filter(({ method }) => method === 'fillText').map(({ args }) => args[0])).toContain(
    'sprite',
  )
  expect(
    screen.filter(({ method }) => method === 'drawImage').map(({ args }) => args.slice(1)),
  ).toEqual([[39, 64]])
})
