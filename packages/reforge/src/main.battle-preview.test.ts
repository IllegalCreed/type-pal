// @vitest-environment jsdom
import { expect, onTestFinished, test, vi } from 'vitest'
import { installShellHost } from './__tests__/runtime-shell/dom-host.js'
import { projectData } from './__tests__/runtime-shell/project.js'
import {
  opponent,
  type ScenarioOptions,
  scenarioProject,
} from './__tests__/runtime-shell/scenarios.js'

async function preview(query: string, enemies?: ScenarioOptions['enemies']) {
  const host = await installShellHost(query)
  onTestFinished(() => host.close())
  const { project } = await scenarioProject({ enemies })
  const before = structuredClone(projectData(project))
  const log = vi.spyOn(console, 'log')
  const { bootGame } = await import('./main.js')
  const start = () => bootGame(project, { kind: 'project', projectId: project.manifest.id })
  function positions() {
    expect(host.frames.size).toBe(0)
    expect(host.audioContexts).toHaveLength(0)
    expect(Reflect.has(window, '__reforge')).toBe(false)
    expect(projectData(project)).toEqual(before)
    return host.draws
      .filter(({ canvas, method }) => canvas.id === 'screen' && method === 'drawImage')
      .map(({ args }) => args.slice(1))
  }
  return { start, log, positions }
}

// Shell 项目里的敌我精灵都是 2×2。底部中心锚点换算为画布左上角，按遮挡顺序核实际落笔。
test.each(['0', 'abc', '-5'])('战场参数 %s 回退 24，单敌和队员按原站位落笔', async (field) => {
  const { start, log, positions } = await preview(`?battle-preview=${field}&enemies=foe`)
  await start()
  expect(positions()).toEqual([
    [99, 108],
    [239, 168],
  ])
  expect(log).toHaveBeenCalledExactlyOnceWith('[reforge] battle preview: field 24, 1 敌 / 1 队员')
})

test('未传敌队时只预览工程前 3 名，按各自偏移绘制', async () => {
  const { start, log, positions } = await preview('?battle-preview=12', [
    opponent(),
    opponent({ id: 'second', yPosOffset: 3 }),
    opponent({ id: 'third', yPosOffset: 5 }),
    opponent({ id: 'fourth', yPosOffset: 16 }),
  ])
  await start()
  expect(positions()).toEqual([
    [159, 103],
    [99, 111],
    [69, 138],
    [239, 168],
  ])
  expect(log).toHaveBeenCalledExactlyOnceWith('[reforge] battle preview: field 12, 3 敌 / 1 队员')
})

test('显式空敌队只画队员', async () => {
  const { start, log, positions } = await preview('?battle-preview=24&enemies=')
  await start()
  expect(positions()).toEqual([[239, 168]])
  expect(log).toHaveBeenCalledExactlyOnceWith('[reforge] battle preview: field 24, 0 敌 / 1 队员')
})

test('有同名敌人时按定义准备战斗精灵', async () => {
  const { start, log, positions } = await preview('?battle-preview=24&enemies=constructor', [
    opponent(),
    opponent({ id: 'constructor', yPosOffset: 7 }),
  ])
  await start()
  expect(positions()).toEqual([
    [99, 115],
    [239, 168],
  ])
  expect(log).toHaveBeenCalledExactlyOnceWith('[reforge] battle preview: field 24, 1 敌 / 1 队员')
})

test.each(['ghost', 'constructor'])('缺失的敌人和战斗精灵 %s 在绘制前拒绝', async (id) => {
  const { start, log, positions } = await preview(`?battle-preview=24&enemies=${id}`)
  await expect(start()).rejects.toThrow(
    new Error(`battle preview 敌人/战斗精灵定义 "${id}" 不存在`),
  )
  expect(log).not.toHaveBeenCalled()
  expect(positions()).toEqual([])
})
