import { validateSprites } from '@type-pal/content'
import { expect, test } from 'vitest'
import spritesJson from '../../../projects/pal/content/sprites.json' with { type: 'json' }
import { digest, hostOptions, worldFixture } from './__tests__/script-world-fixture.js'
import { expectDefined } from './defined.js'
import { EntityActionPlayer, resolveSpriteActionBinding } from './entity-action-player.js'
import { palScene } from './pal-scene-fixture.js'
import { ScriptProjectRuntime } from './runtime-script-project.js'

const dancer = expectDefined(
  validateSprites(spritesJson).find((sprite) => sprite.id === 'sprite-439'),
)
const owner = 'e2275'

// L17104–76 每帧两拍，各跳三轮，末帧归位多占一拍。第二队从 L17140 起步。
// 进场首拍还未运行自动脚本，两队均显示初始帧。
function expectedFrame(tick: number, offset: number) {
  if (!tick) return 0
  const phase = (tick - 1 + offset) % 73
  const step = Math.min(35, Math.floor(phase / 2))
  return (step < 18 ? 0 : 6) + (step % 6)
}

test.each([
  'e2276',
  'e2278',
  'e2280',
])('s130/%s 的两组动作按完整 7300 ms 周期交替', async (entity) => {
  const scene = palScene('s130')
  const signal = new AbortController().signal
  const player = new EntityActionPlayer()
  const installed: string[] = []
  const runtime = new ScriptProjectRuntime(
    { sharedScripts: {} },
    worldFixture(),
    digest,
    hostOptions(scene, {
      currentSceneId: () => scene.id,
      executeEffect(command) {
        if (command.kind !== 'playEntityAction')
          throw new Error(`unexpected motion ${command.kind}`)
        const { target, sprite, action, loop, startAtMs, wait } = command
        const actor = expectDefined(scene.entities.find((item) => item.id === target.entity))
        expect(target.scene).toBe(scene.id)
        expect(actor).toMatchObject({ sprite: dancer.id })
        expect(actor.facing ?? 'down').toBe('down')
        expect(
          expectDefined(actor.pages?.find((page) => page.id === actor.initialPage)).animation,
        ).toBeUndefined()
        expect(loop).toBe(true)
        expect(wait).toBe(false)
        installed.push(actor.id)
        const binding = { sprite, action, loop, ...(startAtMs === undefined ? {} : { startAtMs }) }
        return player.play(
          actor.id,
          resolveSpriteActionBinding(dancer, binding),
          signal,
          'automatic',
          owner,
          wait,
        )
      },
    }),
  )
  expect(await runtime.runEntityBehavior(scene, owner, 'auto', { signal })).toBe(true)
  expect(await runtime.runEntityBehavior(scene, owner, 'auto', { signal })).toBe(false)
  expect(installed).toEqual(['e2275', 'e2276', 'e2277', 'e2278', 'e2279', 'e2280'])
  const partner = `e${Number(entity.slice(1)) - 1}`
  for (let tick = 0; tick < 300; tick++) {
    const pair = [expectedFrame(tick, 0), expectedFrame(tick, 36)]
    expect([player.frame(partner), player.frame(entity)], `tick ${tick}`).toEqual(pair)
    player.advance(99)
    expect([player.frame(partner), player.frame(entity)], `tick ${tick} + 99 ms`).toEqual(pair)
    player.advance(1)
  }
})
