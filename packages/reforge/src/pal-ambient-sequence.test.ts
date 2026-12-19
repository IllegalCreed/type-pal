import { expect, test } from 'vitest'
import { digest, hostOptions, worldFixture } from './__tests__/script-world-fixture.js'
import { palScene } from './pal-scene-fixture.js'
import { ScriptProjectRuntime } from './runtime-script-project.js'

// 原盘 17140–17176 先播 6…11 三轮，归位多占一拍，再接 17104 的 0…5 三轮。
function expectedChanges() {
  const frames: number[][] = []
  for (let start = 0; start < 30000; start += 7300) {
    for (const [offset, first] of [
      [0, 6],
      [3700, 0],
    ] as const) {
      for (let i = 0; i < 18; i++) {
        const at = start + offset + i * 200
        if (at < 30000) frames.push([at, first + (i % 6)])
      }
    }
  }
  return frames
}

test.each([
  'e2276',
  'e2278',
  'e2280',
])('s130/%s 的两组动作按完整 7300 ms 周期交替', async (entity) => {
  const scene = palScene('s130')
  let now = 0
  const controller = new AbortController()
  const frames: number[][] = []
  const advance = (ms: number) => {
    now += ms
    if (now >= 30000) controller.abort()
  }
  const runtime = new ScriptProjectRuntime(
    { sharedScripts: {} },
    worldFixture(),
    digest,
    hostOptions(scene, {
      currentSceneId: () => scene.id,
      gameplayNow: () => now,
      wait: async (ms) => advance(ms),
      waitWorldTick: async () => advance(100),
      executeEffect(command) {
        if (command.kind === 'wait') return advance(command.ms)
        if (command.kind === 'setEntityFrame') {
          expect(command.target).toEqual({ scene: scene.id, entity })
          frames.push([now, command.frame])
          return
        }
        if (command.kind !== 'setEntityFacing') throw new Error(`unexpected motion ${command.kind}`)
        expect(command.target).toEqual({ scene: scene.id, entity })
        expect(command.facing).toBe('down')
      },
    }),
  )
  await expect(
    runtime.runEntityBehavior(scene, entity, 'auto', { signal: controller.signal }),
  ).rejects.toMatchObject({ name: 'AbortError' })
  expect(now).toBeGreaterThanOrEqual(30000)
  expect(frames).toEqual(expectedChanges())
})
