import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import {
  clippedActor,
  compact,
  directions,
  leader,
  pixel,
  renderPasses,
} from './suzhou-world-draws.mjs'

const signed = (n) => (n > 32767 ? n - 65536 : n)
const world = ([x, y, h]) => [32 * x + 16 * h, 16 * y + 8 * h]
const follow = ([x, y]) => [x - 160, y - 112]
const stride = (pending, step) => Math.sign(pending) * Math.min(Math.abs(pending), step)

// The final step of a 0x7A is not a yield. A chain may pan, reposition
// and start another walk on that very beat. The pan leaves the actor in
// world space, so never replace a pan with a second copy of the walk.
export function treeRoute(commands, ip, foot, release, beats = []) {
  let pos = pixel(foot, false)
  let camera = follow(pos)
  let heading
  const samples = []
  let beat = 0
  let afterSnap = false
  const emit = () => {
    samples.push([...camera, ...pos, heading])
    beats.push(beat)
  }
  for (let i = ip; i < ip + 20; i++) {
    const c = commands[i]
    if (c.op === 'end') {
      assert.deepEqual(pos, pixel(release, false), `L${ip} landing`)
      assert.deepEqual(camera, follow(pos))
      emit()
      return samples
    }
    const [a, b, length] = c.operands
    const move = ([x, y]) => {
      camera = [camera[0] + x, camera[1] + y]
    }
    switch (c.opcode) {
      case 122: {
        const [tx, ty] = world(c.operands)
        while (tx !== pos[0] || ty !== pos[1]) {
          // A post-pan snap issues the first step immediately. Its
          // continuation is the next field tick (0x7a).
          if (!afterSnap) beat++
          afterSnap = false
          const dx = stride(tx - pos[0], 8)
          const dy = stride(ty - pos[1], 4)
          heading = dy < 0 ? (dx < 0 ? 'left' : 'up') : dx < 0 ? 'down' : 'right'
          pos = [pos[0] + dx, pos[1] + dy]
          move([dx, dy])
          if (tx !== pos[0] || ty !== pos[1]) emit()
        }
        break
      }
      case 110: {
        const delta = [signed(a), signed(b)]
        pos = [pos[0] + delta[0], pos[1] + delta[1]]
        move(delta)
        break
      }
      case 127:
        if (!a && !b) {
          camera = follow(pos)
          afterSnap = true
        } else {
          assert(length > 0 && length < 300)
          for (let j = 0; j < length; j++) {
            beat++
            move([signed(a), signed(b)])
            emit()
          }
        }
        break
      case 70:
        pos = world(c.operands)
        break
      default:
        assert.fail(`unexpected tree route command L${i}`)
    }
  }
  assert.fail(`missing tree route exit L${ip}`)
}
// The original hides the stationary actor behind the tree. In Reforge
// the translucent cover exposes the whole ride. Join the last logical
// commit to EACH native draw, including repeated pictures at one offset.
// Use the logical foot for the source route. The camera check in marchField
// admits only the exact off-centre keys of that route. The multi-actor
// comparison supplies its routes here because it also has other camera cues.
export function treeProjection(trace, game, pans) {
  const stops = pans && new Set(pans.flatMap(({ route }) => route.map((key) => key.join())))
  const commits = trace.events.filter((e) => e.kind === 'actor' && e.id === 'party')
  let index = 0
  return (row, pass) => {
    const camera = row.world.camera
    const state = pass.actors.get('party')
    const drawn = pixel(state.position, game)
    while (commits[index + 1]?.order < pass.order) index++
    const event = commits[index]
    assert(event && event.order < pass.order, `missing logical party before ${row.id}`)
    const foot = pixel(event.state.position, game)
    const key = [...camera, ...foot, state.facing]
    if (same(camera, follow(foot))) {
      assert.deepEqual(drawn, foot, `uncommanded party offset at ${row.id}`)
      return
    }
    if (stops) assert(stops.has(key.join()), `uncommanded party pan at ${row.id}`)
    assert.equal(event.sceneVisit, pass.sceneVisit)
    assert.equal(event.scene, pass.scene)
    assert.equal(event.state.walking, false, `tree rider walking at ${row.id}`)
    assert.equal(state.frame, 3 * directions.indexOf(state.facing), `tree rider gait at ${row.id}`)
    const expected = game ? foot : [camera[0] + 160, camera[1] + 112]
    if (!game) assert(leader(row), `missing rider at ${row.id}`)
    assert.deepEqual(drawn, expected, `tree rider draw at ${row.id}`)
    const actor = leader(row) ?? clippedActor(row, pass, 'party', game)
    assert.deepEqual(actor.position, expected, `tree rider sprite at ${row.id}`)
    return { key, dx: drawn[0] - foot[0], dy: drawn[1] - foot[1] }
  }
}

// In Game a pan can leave the party entirely outside the viewport.
// Reconstruct feet only when the submitted rectangle proves clipping.
export function panSamples(trace, frames, game) {
  const draw = renderPasses(trace)
  const projection = treeProjection(trace, game)
  const poses = new Map()
  for (const row of frames) {
    const pass = draw(row)
    const ride = projection(row, pass)
    const state = pass.actors.get('party')
    const hero = leader(row)
    const { position } = hero ?? clippedActor(row, pass, 'party', game)
    const { facing, frame } = state
    assert.deepEqual(position, pixel(state.position, game))
    assert.equal(Math.floor(frame / 3), directions.indexOf(facing))
    if (hero) assert.deepEqual([hero.frame, hero.facing, hero.asset], [frame, facing, 2])
    else assert.equal(game ? state.assetId : state.resourceAssetId, game ? 2 : 'sprite.pal.002')
    poses.set(row, ride?.key ?? [...row.world.camera, ...position, facing])
  }
  return (row) => poses.get(row)
}
export function verifyPan(rows, route, ip, pose, visit) {
  const actual = compact(rows, pose)
  const start = actual.findIndex((t) => same(t, route[0]))
  assert(start >= 0, `missing first stride L${ip}`)
  assert.deepEqual(actual.slice(start, start + route.length), route, `tree route L${ip}`)
  const frames = []
  let k = -1,
    previous
  for (const row of rows) {
    const key = pose(row)
    if (!same(previous, key)) {
      previous = key
      k++
    }
    if (k < start) continue
    const i = k - start
    if (i === route.length) break
    if (i < route.length - 1 || !frames.length || !same(pose(frames.at(-1)), key)) visit?.(row, i)
    frames.push(row)
  }
  return { ip, first: frames[0].id, last: frames.at(-1).id, steps: route.length }
}

// The generic world audit sees composited rows before it can join native
// actor passes. Only admit exact authored camera positions here. The second
// pass binds every offscreen foot to a native rectangle and the full path.
export function panCamera(src) {
  const { spec, scenes, commands } = src
  const admitted = new Map()
  for (const [id, , foot, release] of spec.segments) {
    if (!id) continue
    const ip = Number(
      scenes[spec.start.scene].eventObjects.find((e) => e.id === id).triggerLabel.slice(2),
    )
    for (const key of treeRoute(commands, ip, foot, release)) {
      const camera = key.slice(0, 2).join()
      if (!admitted.has(camera)) admitted.set(camera, new Set())
      admitted.get(camera).add(key.slice(2).join())
    }
  }
  return (row) => {
    const party = leader(row)
    const camera = row.world.camera
    if (party && same(camera, follow(party.position))) return true
    const poses = admitted.get(camera.join())
    return (
      row.world.scene === spec.start.scene &&
      Boolean(poses) &&
      (!party || poses.has([...party.position, party.facing].join()))
    )
  }
}

// Long traces store party commits once, in the ordered actor stream.
// Join the latest actual commit strictly before each registration.
export function partyOrigins(trace) {
  const actors = trace.events.filter((q) => q.kind === 'actor' && q.id === 'party')
  let i = 0
  const causes = trace.causes.map((q) => {
    if (q.phase !== 'party-motion-registered') return q
    while (i < actors.length && actors[i].order < q.order) i++
    const prior = actors[i - 1]
    assert(
      prior &&
        prior.order < q.order &&
        prior.sceneVisit === q.sceneVisit &&
        prior.scene === q.scene,
    )
    if (q.poses?.party) assert.deepEqual(q.poses.party.state.position, prior.state.position)
    return { ...q, poses: { ...q.poses, party: prior } }
  })
  return { ...trace, causes }
}
