import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { actorRenderPasses } from '../native-actor-passes.mjs'
import { readWorldSpritePose } from '../world-dialogue-review.mjs'

export const canonicalAsset = (value) =>
  typeof value === 'string' && value.startsWith('sprite.pal.')
    ? Number(value.slice('sprite.pal.'.length))
    : value

const byValue = (a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))
const dark = (sample) => Buffer.from(sample, 'base64').every((channel) => channel <= 7)
const isFollower = ({ id }) => id.startsWith('party-member-')

export function physicalCast(world, engine) {
  return [...world.cast]
    .sort((a, b) => a.drawOrder - b.drawOrder)
    .map(({ id, asset, position, facing, frame, rect }) => ({
      id,
      asset: canonicalAsset(asset),
      position,
      facing,
      frame,
      // Apply the same party draw-origin conversion used for the two engines in 021.
      rect:
        engine === 'reforge' && /^(party|party-member-\d+)$/u.test(id)
          ? [rect[0], rect[1] - 3, rect[2], rect[3]]
          : rect,
    }))
}

function physicalCover(cover) {
  // Game records repeated copies of the same cover blit.
  const unique = new Map()
  for (const { tile, rect, depth } of cover) {
    const layer = [tile, rect, depth]
    unique.set(JSON.stringify(layer), layer)
  }
  return [...unique.values()].sort(byValue)
}

export function completePageFrame(record, expectation) {
  const frame = record.rendered.frames.find(
    (entry) => entry.atMs === expectation.firstComplete.atMs,
  )
  const world = record.rendered.worlds[frame?.world]
  const pixels = record.rendered.pixels[frame?.pixels]
  const backdrop = record.rendered.pixels[frame?.backdrop]
  assert(
    frame?.painted && world && pixels && backdrop,
    'page requires the matching native composite and backdrop',
  )
  const spriteGeometry = physicalCast(world, record.engine)
  const cover = physicalCover(world.cover)
  const ink = record.rendered.ink[frame.ink]
    .filter(([kind]) => kind !== 'cursor')
    .map(([kind, value, x, y]) => {
      // The integer Game copy and centered Reforge portrait both occupy the
      // same raster origin after the existing PAL portrait draw conversion.
      if (kind === 'portrait')
        return [
          kind,
          Number(String(value).replace(/^portrait\.pal\./u, '')),
          Math.ceil(x),
          Math.ceil(y),
        ]
      return [kind, typeof value === 'string' ? value.replace(/∶/gu, '：').trimEnd() : value, x, y]
    })
    .sort(byValue)
  return {
    id: frame.id,
    scene: world.scene,
    map: world.map,
    camera: world.camera,
    cover:
      record.report.fragment === '005-shoes-revisit'
        ? cover.filter(([, rect]) => intersect(rect, [0, 0, 320, 200]))
        : cover,
    cast: spriteGeometry,
    ink,
    black: [pixels, backdrop].map(dark),
  }
}

function intersect([ax, ay, aw, ah], [bx, by, bw, bh]) {
  return ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah
}

const validRect = (rect) =>
  Array.isArray(rect) &&
  rect.length === 4 &&
  rect.every(Number.isFinite) &&
  rect[2] > 0 &&
  rect[3] > 0

function validCoverOwners(tile, world, engine) {
  if (
    engine !== 'reforge' ||
    !Array.isArray(tile.owners) ||
    tile.owners.length !== tile.revealedParty ||
    !validRect(tile.rect) ||
    !Number.isFinite(tile.depth) ||
    !Number.isFinite(world.partyLayer)
  )
    return false
  const [cx, cy] = world.camera
  const actors = new Set()
  for (const { actor, rect, depth } of tile.owners) {
    const actual = world.coverOwners?.[actor]
    if (
      (actor !== 'party' && !/^party-member-[1-9][0-9]*$/u.test(actor)) ||
      actors.has(actor) ||
      !validRect(actual?.rect) ||
      !Number.isFinite(actual.groundY) ||
      !validRect(rect) ||
      !Number.isFinite(depth) ||
      depth > tile.depth ||
      !intersect(tile.rect, rect)
    )
      return false
    actors.add(actor)
    const slot = actor === 'party' ? 0 : Number(actor.slice('party-member-'.length))
    const expectedDepth = actual.groundY + 10 + 8 * (world.partyLayer - 0.01 * slot)
    if (Math.abs(expectedDepth - depth) > 1e-6) return false
    const [x, y, width, height] = actual.rect
    if (!equal(rect, [Math.round(x - cx), Math.round(y - cy), width, height])) return false
  }
  return true
}

// Validate even the native passes between two composite submissions. A
// compressed run cannot cross a visit or extend beyond the recorded world.
function indexDraws(trace) {
  const views = new Map(trace.worldRenders.map((v) => [v.renderId, v]))
  const actors = new Map()
  for (const [id, event] of actorRenderPasses(trace)) {
    const view = views.get(id)
    assert(
      event.sceneVisit === view.sceneVisit && event.scene === view.scene,
      `actor draw visit mismatch at ${id}`,
    )
    if (event.state.drawStatus !== 'drawn') continue
    assert(validRect(event.state.geometry?.worldRect), `invalid draw geometry at ${id}`)
    if (!actors.has(id)) actors.set(id, [])
    actors.get(id).push(event)
  }
  return actors
}

export function inspectComposites(rendered, trace) {
  const actors = indexDraws(trace)
  const draws = trace.worldRenders
  const findings = new Map()
  const issue = (name, frame, detail) => {
    if (!findings.has(name)) findings.set(name, { issue: name, frame: frame.id, ...detail })
  }
  let cursor = 0
  let playerRevealFrames = 0
  const binds = new Set()
  const visits = []
  for (const frame of rendered.frames) {
    if (!frame.painted || frame.effects.held) continue
    const world = rendered.worlds[frame.world]
    while (draws[cursor + 1]?.atMs <= frame.atMs) cursor++
    const native = draws[cursor]
    if (
      !native ||
      native.atMs > frame.atMs ||
      native.scene !== world?.scene ||
      !native.view?.camera
    ) {
      issue('missing-matching-native-world', frame, { scene: world?.scene })
      continue
    }
    binds.add(native.renderId)
    const [cx, cy] = world.camera
    if (!equal([cx, cy], [native.view.camera.x, native.view.camera.y]))
      issue('composite-camera-differs-from-world-pass', frame, {
        camera: world.camera,
        raw: native.view.camera,
      })
    const inView = ([x, y, w, h]) => x + w > cx && y + h > cy && x < cx + 320 && y < cy + 200
    const observed = (actors.get(native.renderId) ?? [])
      .flatMap(({ id, state }) => {
        const rect = state.geometry.worldRect
        return inView(rect)
          ? [[id, rect, state.facing, state.frame, state.drawOrder, state.frameResourceId]]
          : []
      })
      .sort(byValue)
    const shown = world.cast
      .filter((pose) => !isFollower(pose))
      .map(({ id, rect, facing, frame, drawOrder, frameResourceId }) => [
        id,
        rect,
        facing,
        frame,
        drawOrder,
        frameResourceId,
      ])
      .sort(byValue)
    if (!equal(observed, shown))
      issue('composite-cast-differs-from-world-pass', frame, { observed, shown })
    const revealed = world.cover.filter(({ revealedParty }) => revealedParty > 0)
    if (revealed.length) {
      playerRevealFrames++
      const missing = revealed.filter(({ owners }) => owners === undefined)
      if (rendered.engine === 'reforge' && missing.length)
        issue('missing-cover-owner-evidence', frame, { tiles: missing })
      const unsupported = revealed.filter(
        (tile) =>
          (rendered.engine !== 'reforge' || tile.owners !== undefined) &&
          !validCoverOwners(tile, world, rendered.engine),
      )
      if (unsupported.length)
        issue('unauthorized-cover-transparency', frame, { revealed: unsupported, cast: world.cast })
    }
    if (visits.at(-1)?.sceneVisit !== native.sceneVisit)
      visits.push({ sceneVisit: native.sceneVisit, scene: world.scene })
    const visit = visits.at(-1)
    if (!visit.firstLit && frame.backdrop !== null && !dark(rendered.pixels[frame.backdrop])) {
      visit.firstLit = {
        frame: frame.id,
        map: world.map,
        camera: world.camera,
        party: physicalCast(world, rendered.engine).find(({ id }) => id === 'party'),
      }
    }
  }
  assert(binds.size, 'cannot bind any composite to the original world render')
  for (const visit of visits)
    if (!visit.firstLit)
      findings.set(`black-visit-${visit.sceneVisit}`, { issue: 'no-visible-scene-frame', visit })
  return { worldDraws: binds.size, playerRevealFrames, visits, findings: [...findings.values()] }
}

export async function inspectFollowerDraws(rendered, trace) {
  const resources = new Map(trace.resources.map((entry) => [entry.order, entry]))
  const decoded = new Map()
  const findings = new Map()
  let draws = 0
  // The composite taps the true sprite draw for followers. The generic
  // actor-render stream only includes NPCs and the controlled party member.
  for (const frame of rendered.frames) {
    if (!frame.painted || frame.effects.held) continue
    const world = rendered.worlds[frame.world]
    for (const pose of world.cast.filter(isFollower)) {
      const { id, rect, position, frame: spriteFrame, frameResourceId } = pose
      const asset = canonicalAsset(pose.asset)
      const key = `${asset}/${spriteFrame}/${frameResourceId}`
      const resource = resources.get(frameResourceId)
      if (!decoded.has(key)) {
        decoded.set(key, await readWorldSpritePose(asset, spriteFrame).catch(() => null))
      }
      const expected = decoded.get(key)
      const [x, y, width, height] = rect
      const origin = rendered.engine === 'game' ? 4 : 7
      const valid =
        expected &&
        resource &&
        equal([width, height], [resource.width, resource.height]) &&
        equal(resource.pixels, [...expected.pixels]) &&
        equal(resource.opaque, [...expected.opaque]) &&
        equal([x, y], [position[0] - Math.floor(width / 2), position[1] + origin - height])
      if (!valid && !findings.has(id))
        findings.set(id, { issue: 'unbound-follower-draw', frame: frame.id, pose })
      draws++
    }
  }
  return { draws, resources: decoded.size, findings: [...findings.values()] }
}

export function outsideStreetCamera([id, rect], tiles) {
  const tile = tiles[id]
  return (
    validRect(rect) &&
    tile?.width === rect[2] &&
    tile.height === rect[3] &&
    !intersect(rect, [0, 0, 320, 200])
  )
}
