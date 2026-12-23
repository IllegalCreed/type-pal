import { validateSprites, type WorldState } from '@type-pal/content'
import { expect, test } from 'vitest'
import spritesJson from '../../../projects/pal/content/sprites.json' with { type: 'json' }
import { EntityActionPlayer, resolveSpriteActionBinding } from './entity-action-player.js'
import { deriveEntityLifecycleGates } from './entity-lifecycle.js'
import { palPresentationHost } from './pal-presentation-host.js'
import { palScene, roundTripPalWorld } from './pal-scene-fixture.js'
import { runtimeSceneView } from './runtime-project-view.js'

const sprites = new Map(validateSprites(spritesJson).map((sprite) => [sprite.id, sprite]))

// Re-project the selected page each time. Reusing the pre-save binding would let a
// failed restore render the expected frame in the test alone.
function projectedAction(world: WorldState, scene: string, id: string) {
  const script = world.script
  if (!script) throw new Error('missing saved script')
  const entity = runtimeSceneView(palScene(scene), script).entities.find((e) => e.id === id)
  const page = entity?.pages?.[0]
  if (!entity || !page?.animation) throw new Error(`missing action for ${scene}/${id}`)
  const sprite = sprites.get(page.animation.sprite)
  if (!sprite) throw new Error(`missing sprite ${page.animation.sprite}`)
  const player = new EntityActionPlayer()
  player.replaceScene([{ entity: id, ...resolveSpriteActionBinding(sprite, page.animation) }])
  return { player, entity, page }
}

test.each([
  ...['e70', 'e71'].map((entity, i) => ({ scene: 's003', entity, frame: 1, sprite: 54 - i })),
  ...Array.from({ length: 8 }, (_, i) => ({
    scene: 's093',
    entity: `e${1749 + i}`,
    frame: 1,
    sprite: 275 - (i % 2),
  })),
  { scene: 's047', entity: 'e757', frame: 3, sprite: 255 },
])('$scene/$entity 打开后保持门姿态，读档重建播放器仍显示帧 $frame', async ({
  scene,
  entity,
  frame,
  sprite,
}) => {
  const run = palPresentationHost(scene)
  if (entity === 'e757') await run.install(entity, 'c8-602d89c238c1')
  expect(await run.activate(entity)).toBe(true)
  if (entity === 'e757') {
    const motion = run.effects
      .map((e) => e.command)
      .filter((c) => c.kind === 'setEntityFrame' || c.kind === 'wait' || c.kind === 'playSound')
    const target = { scene, entity }
    expect(motion).toEqual([
      { kind: 'playSound', asset: 'sound.pal.155' },
      { kind: 'setEntityFrame', frame: 1, target },
      { kind: 'wait', ms: 200 },
      { kind: 'setEntityFrame', frame: 2, target },
      { kind: 'wait', ms: 200 },
      { kind: 'setEntityFrame', frame: 3, target },
    ])
  }
  const restored = await roundTripPalWorld(run.world, scene)
  expect(restored.version).toBe(12)
  for (const world of [run.world, restored.world]) {
    expect(world.script?.behaviors.entities?.[scene]?.[entity]?.page).toBe('open')
    expect(world.script?.entityState[scene]?.[entity]).toBe(1)
    const view = projectedAction(world, scene, entity)
    expect(view.page.animation).toEqual({ sprite: `sprite-${sprite}`, action: 'open', loop: false })
    if (entity === 'e757') {
      expect(view.page.trigger).toBeUndefined()
      const recheck = palPresentationHost(scene, { restoredWorld: world })
      expect(await recheck.activate(entity)).toBe(false)
    }
    expect(view.player.frame(entity)).toBe(frame)
    view.player.advance(6000)
    expect(view.player.frame(entity)).toBe(frame)
  }
})

test('鹿被捕后读档恢复帧 16，领取鹿茸后再次读档不能手动触发', async () => {
  const trap = palPresentationHost('s048', { near: true })
  expect(await trap.auto('e797')).toBe(true)
  expect(trap.world.script?.behaviors.entities?.s048?.e796?.page).toBe('caught')
  const saved = await roundTripPalWorld(trap.world, 's048')
  expect(saved.version).toBe(12)
  expect(saved.world.script?.behaviors.entities?.s048?.e796?.page).toBe('caught')
  const { player, page } = projectedAction(saved.world, 's048', 'e796')
  expect(page.trigger).toMatchObject({ on: 'interact', range: 1 })
  expect(player.frame('e796')).toBe(16)
  const reward = palPresentationHost('s048', { restoredWorld: saved.world })
  expect(await reward.activate('e796')).toBe(true)
  expect(
    reward.effects
      .map((e) => e.command)
      .filter(
        (c) =>
          c.kind === 'giveItem' ||
          c.kind === 'setEntityFrame' ||
          (c.kind === 'setEntityState' && c.target.entity === 'e796'),
      ),
  ).toEqual([
    { kind: 'giveItem', itemId: '283' },
    { kind: 'setEntityFrame', target: { scene: 's048', entity: 'e796' }, frame: 0 },
    { kind: 'setEntityState', target: { scene: 's048', entity: 'e796' }, state: 0 },
  ])
  const after = await roundTripPalWorld(reward.world, 's048')
  for (const world of [reward.world, after.world]) {
    expect(world.inventory).toEqual([{ itemId: '283', count: 1 }])
    const { entity, page } = projectedAction(world, 's048', 'e796')
    const entityState = world.script?.entityState.s048?.e796
    expect(entityState).toBe(0)
    expect(
      deriveEntityLifecycleGates({
        staticHidden: entity.hidden,
        staticCollide: entity.collide,
        entityState,
        hasTrigger: !!page.trigger,
        triggerKind: page.trigger?.on === 'interact' ? 'manual' : 'touch',
      }),
    ).toMatchObject({ visible: false, manualInteractable: false })
  }
})
