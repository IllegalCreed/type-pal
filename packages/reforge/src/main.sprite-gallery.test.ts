// @vitest-environment jsdom
import { expect, onTestFinished, test, vi } from 'vitest'
import { installShellHost } from './__tests__/runtime-shell/dom-host.js'
import { scenarioProject } from './__tests__/runtime-shell/scenarios.js'
import { expectDefined } from './defined.js'

test.each([
  { asset: '正常', positions: [[39, 64]] },
  { asset: '损坏', positions: [] },
])('精灵速查图在素材$asset时保留标签，绘制后不启动主循环', async ({ asset, positions }) => {
  const host = await installShellHost('?gallery')
  onTestFinished(() => host.close())
  const fixture = await scenarioProject()
  if (asset === '损坏') {
    const catalogEntry = expectDefined(fixture.project.assetResolver.catalog.assets.sprite)
    fixture.binaries.set(catalogEntry.path, new TextEncoder().encode('not an RLE chunk'))
  }
  const log = vi.spyOn(console, 'log')
  await (await import('./main.js')).bootGame(fixture.project, {
    kind: 'project',
    projectId: 'shell-project',
  })
  const screen = host.draws.filter(({ canvas }) => canvas.id === 'screen')
  expect(screen.filter(({ method }) => method === 'fillText').map(({ args }) => args[0])).toContain(
    'sprite',
  )
  expect(
    screen.filter(({ method }) => method === 'drawImage').map(({ args }) => args.slice(1)),
  ).toEqual(positions)
  expect(log).toHaveBeenCalledExactlyOnceWith('[reforge] sprite gallery 1 catalog assets rendered')
  expect(Reflect.has(window, '__reforge')).toBe(false)
  expect(host.frames.size).toBe(0)
  expect(host.audioContexts).toHaveLength(0)
})
