import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inspectRainRouteFrames } from './boss-entrances/rain-route-presentation.mjs'

function soldierVisit() {
  const scene = 's230'
  // Original event objects 4132–4137, in actor order. The two sides of
  // each exchange have different sheets and do not advance in lockstep.
  const soldiers = [
    [4132, 1648, 296, 567],
    [4133, 1600, 320, 598],
    [4134, 1520, 408, 567],
    [4135, 1472, 432, 598],
    [4136, 1504, 288, 566],
    [4137, 1552, 312, 597],
  ].map(([id, x, y, spriteNum]) => ({ id, x, y, spriteNum }))
  const entry = { kind: 'scene-hook', scene, atMs: 0, order: 0 }
  const events = [entry]
  const frames = [
    [0, 0, 0, 0, 0, 0],
    [2, 1, 2, 1, 2, 1],
    [1, 1, 1, 1, 1, 1],
    [1, 0, 1, 0, 1, 1],
    [2, 0, 2, 0, 2, 0],
    [2, 1, 2, 1, 2, 0],
    [2, 1, 2, 1, 2, 2],
    [1, 0, 1, 1, 1, 2],
  ]
  const renders = []
  for (const [index, poses] of frames.entries()) {
    const atMs = index === 0 ? 1 : 151 + index * 100
    const view = events.length
    const actors = Object.fromEntries(
      soldiers.map(({ id, spriteNum, x, y }, i) => [
        `e${id}`,
        { asset: spriteNum, position: [x, y], facing: 'down', frame: poses[i] },
      ]),
    )
    events.push({
      kind: 'world-drawn',
      scene,
      order: view,
      atMs,
      camera: [1376, 240],
      actors,
      party: [],
    })
    // The renderer can present an unchanged world again without a new draw.
    for (const delay of index === 3 ? [0, 17] : [0]) {
      const render = {
        kind: 'world-render',
        scene,
        order: events.length,
        atMs: atMs + delay,
        renderId: renders.length,
        view,
        backdrop: { textured: true, dark: false, lit: true },
        dialogue: false,
      }
      renders.push(render)
      events.push(render)
    }
  }
  const launch = { atMs: 951, order: events.length }
  const check = () => {
    const issues = []
    inspectRainRouteFrames({
      events,
      hooks: [entry],
      launch,
      source: { rainRouteActors: { [scene]: soldiers } },
      issues,
    })
    return issues
  }
  return { events, renders, check }
}

test('a submitted blank frame interrupts the visible soldiers even outside dialogue', () => {
  const { renders, check } = soldierVisit()
  assert.deepEqual(check(), [])
  const hidden = renders[4]
  hidden.view = null
  hidden.backdrop = null
  assert.deepEqual(
    check().map(({ issue, actual }) => [issue, actual?.renderId]),
    [['rain-route-interrupted-visible-world', 4]],
  )
})

test('a repeated submission must use the current world, even when an earlier view is valid', () => {
  const { renders, check } = soldierVisit()
  renders[4].view = renders[2].view
  const issues = check()
  assert.deepEqual(
    issues.map(({ issue, actual }) => [issue, actual?.renderId]),
    [['rain-route-unbound-presented-world', 4]],
  )
})

test('a soldier holding a displaced position throughout the exchange still misses the original mark', () => {
  const { events, check } = soldierVisit()
  for (const event of events) {
    if (event.kind === 'world-drawn') event.actors.e4132.position[0]++
  }
  assert.deepEqual(
    check().map(({ issue, actor }) => [issue, actor]),
    [['rain-fighter-mark', 'e4132']],
  )
})
