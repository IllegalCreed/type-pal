import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { actorRenderPasses } from './native-actor-passes.mjs'
export const directions = ['down', 'left', 'up', 'right']
export const escort = 'party-member-1'
export const leader = (row) => row.cast.find((a) => a.id === 'party')
const partySlots = ['party', escort, 'party-member-2']
export const member = (id) => partySlots.includes(id)
// The old Reforge sprite queue subtracted 0.01 tile per companion.
// Choose by the verified producer, never by whichever order was painted.
const biasedProducers = new Set([
  'e50de7c5f86dd8849e04a78ec884a0fa9436b66390837155977bbd5e98fdde16',
  '72596f5ff86604b1566ec6348a901d3cbc2bc075e85869caa001c6f6bb653b2a',
  'a890442ff4848a157d38b752067d4c9319811abd6665dfdaf1909ad6fc953871',
  'f8195baea371623b6451ae426560cf3b03b71c1971b01ddc5abce58aee4da2b6',
  '78a32a1121167610565c3b1fd9f32cf9a5bfcd54c63b7b0982ac655c084ae989',
  '1457062263f86a52541866800177fcb572c26357627bb36dbb2dada583af6acf',
])
const stableProducers = new Set([
  'db3596e7f97d9a6dab7b10355878d2ef7ea7d7520aa602e57c70b846926845e7',
  // Independent guest slots and gait. No change to the depth key.
  '5608b8268a095a1d2b27fb52b816cb445102f2913ee731d6d803202e928deebf',
])
export function memberDepth(id, game, hashes, layer = 0) {
  const sort = 10 + 8 * layer
  if (game) return sort
  const producer = hashes['packages/reforge/src/world-scene-presentation.ts']
  if (stableProducers.has(producer)) return sort
  assert(biasedProducers.has(producer), 'unknown Reforge party depth producer')
  return sort - 0.08 * partySlots.indexOf(id)
}
export const pixel = (p, game) =>
  game ? p : [16 * (p[0] - p[1]), 8 * (p[0] + p[1]) - 16 * (p[2] ?? 0)]
// Keep the first row even when its selected pose is absent. The interval
// before an actor enters is evidence, and its timestamp must survive.
export const changeRows = (rows, get) => {
  let last
  return rows.filter((row, i) => {
    const v = get(row)
    if (i && equal(v, last)) return false
    last = v
    return true
  })
}

export const compact = (rows, select) => {
  const sequence = []
  for (const row of rows) {
    const next = select(row)
    if (!equal(next, sequence.at(-1))) sequence.push(next)
  }
  return sequence
}

// Keep the inclusive fade and blackout bounds. Which text may remain on
// the outgoing picture and how long it stays depend on the scene script.
export function blackoutWindows(rows) {
  const windows = []
  for (let i = 0; i < rows.length; i++) {
    if (!rows[i].black) continue
    const firstBlack = i
    let from = i
    while (rows[from - 1]?.fading) from--
    while (rows[i + 1]?.black) i++
    let to = i
    while (rows[to + 1]?.fading) to++
    assert(from > 0 && to + 1 < rows.length, 'incomplete fade')
    windows.push({ from, firstBlack, end: i, to })
  }
  return windows
}

// Each visit owns both the departing picture and the first visible picture.
export function windows(rows, expected) {
  const views = []
  let previous
  for (const row of rows) {
    if (row.effects.held && !row.black) {
      assert(
        previous?.world && equal(row.world, previous.world),
        `changed held picture at ${row.id}`,
      )
    }
    assert(
      row.lit || row.black || row.effects.held || row.effects.battle,
      `unaccounted submission at ${row.id}`,
    )
    previous = row
    if (!row.lit) continue
    const { scene, ambience } = row.world
    if (scene !== views.at(-1)?.scene || ambience !== views.at(-1)?.ambience)
      views.push({ scene, ambience, frames: [] })
    views.at(-1).frames.push(row)
  }
  assert.deepEqual(
    views.map((v) => [v.scene, v.ambience]),
    expected,
    'Suzhou scene and palette sequence',
  )
  return views.map((v) => v.frames)
}

// Drawn spans are checked separately by inspectStoryActorDraws. Here we also
// require the non-drawn candidates, so a missing actor in both taps cannot pass.
export function renderPasses(story) {
  const passes = story.worldRenders.map((r) => ({ ...r, actors: new Map() }))
  const byId = new Map(passes.map((p) => [p.renderId, p]))
  for (const [i, e] of actorRenderPasses(story)) {
    const pass = byId.get(i)
    assert(
      pass && pass.scene === e.scene && pass.sceneVisit === e.sceneVisit && !pass.actors.has(e.id),
      `ambiguous actor span ${i} ${e.id}`,
    )
    pass.actors.set(e.id, e.state)
  }
  let index = 0
  return (row) => {
    while (passes[index + 1]?.atMs <= row.atMs) index++
    const pass = passes[index]
    assert(
      pass?.scene === row.world.scene && pass.atMs <= row.atMs,
      `missing world pass at ${row.id}`,
    )
    const { x, y } = pass.view.camera
    assert.deepEqual([x, y], row.world.camera, `wrong native camera at ${row.id}`)
    return pass
  }
}

export function inspectPresence(row, pass, source, game, activeOf) {
  const [cx, cy] = row.world.camera
  for (const [id, actor] of source) {
    const key = `${id} frame ${row.id}`
    const state = pass.actors.get(id)
    const active = activeOf(id) ?? actor.sState > 0
    assert.equal(state?.visible, active, `wrong live visibility of ${key}`)
    const pose = row.cast.find((a) => a.id === id)
    if (!active) {
      assert(!pose, `hidden actor still on screen: ${key}`)
      continue
    }
    const [x, y] = pixel(state.position, game)
    // She is visible in bed at night. The morning camera starts one
    // pixel below that sprite, and must clip it instead of hiding her.
    if (id === 'e507') assert.deepEqual([x, y, state.facing], [640, 320, 'down'], key)
    const [left, top, w, h] = state.geometry.worldRect
    assert.deepEqual(
      [left + Math.floor(w / 2), top + h],
      [x, y + 7],
      `wrong candidate anchor of ${key}`,
    )
    // PAL rejects an event at its +11 culling edge, then blits it at +7.
    const visible = left + w > cx && left < cx + 320 && top + 4 < cy + 200 && top + h > cy
    assert.equal(Boolean(pose), visible, `wrong viewport clipping of ${key}`)
    if (pose) assert.deepEqual(pose.position, [x, y], `wrong submitted foot of ${key}`)
  }
}

// At equal depth both queues keep insertion order. In these scenes the
// drawable event objects retain their source order. Game enqueues the
// party first, Reforge enqueues the event objects first.
function precedes(first, second, source, game) {
  if (member(first) !== member(second)) return member(first) === game
  if (member(first)) return partySlots.indexOf(first) < partySlots.indexOf(second)
  return source.get(first).id < source.get(second).id
}

// A foreground veil may intersect an offscreen party member while its
// sprite is clipped out. Accept only a real native draw wholly outside the
// viewport. Use the recorded foot for depth and its exact submitted rect.
export function clippedActor(row, pass, id, game) {
  const [cx, cy] = row.world.camera
  const state = pass?.actors.get(id)
  const companion = row.world.clippedCompanions?.find((a) => a.id === id)
  assert(
    member(id) && (companion || (state?.visible && state.drawStatus === 'drawn')),
    `no cover source for ${id} at ${row.id}`,
  )
  if (companion) {
    assert(id !== 'party' && !row.world.cast.some((a) => a.id === id))
    assert(
      Number.isInteger(companion.frame) &&
        companion.frame >= 0 &&
        directions.includes(companion.facing),
    )
    if (state) {
      assert(state.visible && state.drawStatus === 'drawn')
      assert.deepEqual(
        [companion.rect, companion.position],
        [state.geometry.worldRect, pixel(state.position, game)],
      )
    }
  }
  const rect = companion?.rect ?? state.geometry.worldRect
  const [x, y, w, h] = rect
  const position = companion?.position ?? pixel(state.position, game)
  assert(
    w > 0 && h > 0 && (x + w <= cx || y + h <= cy || x >= cx + 320 || y >= cy + 200),
    `missing ${id} at frame ${row.id}`,
  )
  assert.deepEqual([x + Math.floor(w / 2), y + h], [position[0], position[1] + (game ? 4 : 7)])
  return { id, rect, position }
}

export function inspectLayers(row, source, game, hashes, cameraOk, layer = 0, pass) {
  const [cx, cy] = row.world.camera
  if (cameraOk) assert(cameraOk(row), `scripted camera at frame ${row.id}`)
  else {
    const [x, y] = leader(row).position
    assert.deepEqual([cx, cy], [x - 160, y - 112], `camera at frame ${row.id}`)
  }
  let previous = -Infinity
  let prior
  let order = -1
  for (const pose of row.cast) {
    const {
      id,
      position,
      rect: [left, top, w, h],
    } = pose
    const crew = member(id)
    const key = `${id} frame ${row.id}`
    assert.deepEqual(
      [left + Math.floor(w / 2), top + h],
      [position[0], position[1] + (crew ? 4 : 7)],
      `wrong sprite anchor of ${key}`,
    )
    const depth =
      position[1] + (crew ? memberDepth(id, game, hashes, layer) : 9 + 8 * source.get(id).sLayer)
    assert(previous <= depth && order < pose.drawOrder, `bad actor depth at ${key}`)
    if (previous === depth)
      assert(precedes(prior, id, source, game), `unstable actor order at ${key}`)
    prior = id
    previous = depth
    order = pose.drawOrder
  }
  for (const tile of row.world.cover) {
    const owners = tile.owners ?? []
    assert.equal(owners.length, tile.revealedParty ?? 0)
    if (!owners.length) continue
    assert(!game && new Set(owners.map((o) => o.actor)).size === owners.length)
    const [tx, ty, tw, th] = tile.rect
    for (const owner of owners) {
      assert(member(owner.actor), `non-player foreground reveal at ${row.id}`)
      const actor =
        row.world.cast.find((a) => a.id === owner.actor) ??
        clippedActor(row, pass, owner.actor, false)
      const [l, t, w, h] = actor.rect
      const [left, top] = [l - cx, t - cy]
      assert.deepEqual(owner.rect, [left, top, w, h])
      assert.equal(owner.depth, actor.position[1] + memberDepth(owner.actor, false, hashes, layer))
      assert(
        owner.depth <= tile.depth &&
          left < tx + tw &&
          left + w > tx &&
          top < ty + th &&
          top + h > ty,
      )
    }
  }
}

export function inspectPoses(row, source, commands, acting, moving, seated = false) {
  for (const { id, asset, position, frame, facing } of row.cast) {
    const key = `${id} frame ${row.id}`
    if (member(id)) {
      assert.equal(asset, id === escort ? 3 : seated ? 236 : 2, key)
      assert.equal(Math.floor(frame / 3), directions.indexOf(facing), key)
      continue
    }
    const actor = source.get(id)
    assert.equal(asset, actor.spriteNum, key)
    if (!moving.has(id)) assert.deepEqual(position, [actor.x, actor.y], key)
    if (acting.has(id)) continue
    const first = commands[Number(actor.autoLabel?.slice(2))]
    const heading = first?.opcode === 15 ? first.operands[0] : actor.direction
    assert.deepEqual(
      [facing, frame],
      [directions[heading], heading * actor.nSpriteFrames + actor.currentFrameNum],
      key,
    )
  }
}

export function sceneActors(scenes) {
  return new Map(
    Object.entries(scenes).map(([scene, doc]) => [
      scene,
      new Map(doc.eventObjects.filter((e) => e.spriteNum).map((e) => [`e${e.id}`, e])),
    ]),
  )
}

export function activeWorldTicks(story, game, scene) {
  const active = story.causes.filter(
    (c) =>
      c.scene === scene &&
      (game
        ? c.channel === 'auto' && c.phase === 'command'
        : c.phase === 'cadence' && c.after.tick > c.before.tick && c.lifecycle.activations.length),
  )
  return new Set(active.map((c) => (game ? c.tick : c.after.tick)))
}
