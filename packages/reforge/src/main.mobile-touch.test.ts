// @vitest-environment jsdom
import { expect, test } from 'vitest'
import {
  automatic,
  bootAutomaticScene,
  sprite,
  target,
} from './__tests__/runtime-shell/automatic-scene.js'
import { drain, key } from './__tests__/runtime-shell/driver.js'
import { shellScene } from './__tests__/runtime-shell/project.js'
import { advance, state } from './__tests__/runtime-shell/scenarios.js'
import { interactiveWalker } from './__tests__/runtime-shell/scene-entry.js'

async function approach(col: number, walk: boolean, range = 1) {
  const first = shellScene('a')
  const actor = interactiveWalker(target.entity, 1, [
    { kind: 'takeEntity', target },
    { kind: 'faceEntityToParty', target },
    { kind: 'setEntityFrame', target, frame: 0 },
    { kind: 'giveMoney', delta: 7 },
    { kind: 'wait', ms: 500 },
    { kind: 'releaseEntity', target },
  ])
  actor.pos = { col, row: 2, height: 0 }
  const page = actor.pages?.[0]
  if (!page || !actor.behaviors) throw new Error('missing contact page')
  page.triggerActivation = { on: 'touch', range }
  if (walk) {
    const patrol = automatic(target.entity, [
      { kind: 'moveEntity', target, to: { col: 2.75, row: 2, height: 0 }, speed: 'normal' },
    ])
    if (!patrol.behaviors?.auto) throw new Error('missing patrol')
    actor.behaviors.auto = patrol.behaviors.auto
    page.auto = 'routine'
  }
  first.entities = [actor]
  return bootAutomaticScene(first, {
    presentationSprite: { ...sprite, layout: { kind: 'directional', framesPerDir: 2 } },
  })
}

test.each([
  [4.5, 1, 50],
  [4.4375, 1, 57],
  [4.25, 1.25, 57],
  [4.3125, 1.25, 50],
])('field contact at column %d respects reach %d', async (col, range, balance) => {
  const { h, unchanged } = await approach(col, false, range)
  await key(h, 'ArrowRight')
  for (let i = 0; i < 10; i++) {
    await h.frame(100)
    await drain()
  }
  expect(state().player.pos).toEqual({ col: 3, row: 2, height: 0 })
  expect(state().world.money).toBe(balance)
  unchanged()
})

test('a moving contact can enter a standing party once and resume the same walk', async () => {
  const { h, unchanged } = await approach(4.625, true)
  const location = () => state().entities.find((actor) => actor.id === target.entity)?.pos
  await advance(h, () => location()?.col === 3.5)
  expect(state().world.money).toBe(50)
  await advance(h, () => state().world.money === 57)
  expect(location()).toEqual({ col: 3.125, row: 2, height: 0 })
  for (let i = 0; i < 3; i++) {
    await h.frame(100)
    await drain()
    expect(location()?.col).toBe(3.125)
  }
  await advance(h, () => location()?.col === 2.75)
  for (let i = 0; i < 10; i++) await h.frame(100)
  expect(state().player.pos).toEqual({ col: 2, row: 2, height: 0 })
  expect(state().world.money).toBe(57)
  unchanged()
})
