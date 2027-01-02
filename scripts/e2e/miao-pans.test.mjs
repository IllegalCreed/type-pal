import assert from 'node:assert/strict'
import test from 'node:test'
import slope from '../../projects/pal/content/scenes/s179.json' with { type: 'json' }
import nest from '../../projects/pal/content/scenes/s185.json' with { type: 'json' }
import canopy from '../../projects/pal/content/scenes/s192.json' with { type: 'json' }
import { panSamples, verifyPan } from './miao-pans.mjs'

// Fragment 162, e3245: the eighth step appears twice before the ninth.
// Both engines keep the logical foot at the entrance (1312, 1536).
function ride(game) {
  const party = { scene: 's192', sceneVisit: 1, id: 'party' }
  const entry = game ? [1312, 1536] : [137, 55, 0]
  const events = [
    {
      ...party,
      kind: 'actor',
      order: 1,
      state: { position: entry, facing: 'left', walking: false },
    },
  ]
  const worldRenders = []
  const rows = [32, 32, 36].map((dy, i) => {
    const renderId = i + 1
    const atMs = i * 50
    const [x, y] = [1152, 1424 - dy]
    const pose = { facing: 'left', frame: 3 }
    const position = game ? entry : [137 - dy / 16, 55 - dy / 16, 0]
    worldRenders.push({ ...party, renderId, atMs, order: 2 + i, view: { camera: { x, y } } })
    events.push({ ...party, kind: 'actor-render', renderId, state: { ...pose, position } })
    const sprite = { id: party.id, ...pose, asset: 2, position: [1312, game ? 1536 : 1536 - dy] }
    return { id: renderId, atMs, world: { scene: party.scene, camera: [x, y] }, cast: [sprite] }
  })
  const check = () =>
    verifyPan(
      rows,
      [
        [1152, 1392, 1312, 1536, 'left'],
        [1152, 1388, 1312, 1536, 'left'],
      ],
      25619,
      panSamples({ events, worldRenders }, rows, game),
    )
  return { rows, events, check }
}

test('同一段树道保留原盘逻辑脚点，半透明下每次实绘均须随镜头平移', () => {
  for (const game of [true, false])
    assert.deepEqual(ride(game).check(), { ip: 25619, first: 1, last: 3, steps: 2 })

  // Even a repeated picture must be checked before compacting the path.
  const { rows, events, check } = ride(false)
  events[2].state.position = [137, 55, 0]
  rows[1].cast[0].position = [1312, 1536]
  assert.throws(check, /tree rider draw at 2/)
  const missing = ride(false)
  missing.rows[1].cast = []
  assert.throws(missing.check, /missing rider at 2/)
})

test('树道内脚点正确仍需站定，不能在原地迈步', () => {
  const { rows, events, check } = ride(false)
  events[2].state.frame = rows[1].cast[0].frame = 4
  assert.throws(check, /tree rider gait at 2/)
})

// Identify rides by their landing sequence, independently of the option.
// A neighbouring story pan (e3115) must leave the party alone.
function checkStage(actor, body) {
  let rides = 0
  for (let i = 0; i < body.length; i++) {
    if (body[i].kind !== 'cameraPan') continue
    const first = i
    while (body[i + 1]?.kind === 'cameraPan') i++
    const ride =
      body[i + 1]?.kind === 'wait' &&
      body[i + 2]?.kind === 'teleportParty' &&
      body[i + 3]?.kind === 'cameraSnap'
    if (ride) rides++
    for (let j = first; j <= i; j++)
      assert.equal(body[j].carryParty, ride ? true : undefined, `${actor.id} pan ${j}`)
  }
  return rides
}

test('树道的每个转弯都携带队伍，普通剧情移镜仍独立', () => {
  for (const [scene, expected] of [
    [slope, 4],
    [nest, 55],
    [canopy, 48],
  ]) {
    let rides = 0
    for (const actor of scene.entities) {
      for (const variant of Object.values(actor.behaviors?.trigger ?? {}))
        for (const { body } of variant.flow.stages) rides += checkStage(actor, body)
    }
    assert.equal(rides, expected, scene.id)
  }
})
