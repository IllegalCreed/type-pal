import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { admitsEventSprite } from './native-actor-passes.mjs'
import { checkPose, nativePoseFrame } from './suzhou-street-poses.mjs'
import { directions, pixel, renderPasses, sceneActors } from './suzhou-world-draws.mjs'

const deltas = [
  [-4, 2],
  [-4, -2],
  [4, -2],
  [4, 2],
]
const signed = (n) => (n >= 32768 ? n - 65536 : n)
const label = (a) => Number(a.autoLabel?.slice(2))

// In these routes the random back edges retry stationary gestures only.
// Remove time from the oracle, never displacements or intermediate poses.
function cycleOf(commands, actor) {
  const start = label(actor),
    cycle = []
  if (![9789, 9882, 9890, 10032, 35725, 35799, 35858, 35931, 36252, 36275, 36311].includes(start))
    return cycle
  for (let ip = start; ; ip++) {
    const { opcode, operands, resetTo, to } = commands[ip]
    if (resetTo === start || to === actor.autoLabel) break
    if (opcode >= 11 && opcode <= 14) cycle.push({ delta: deltas[opcode - 11] })
    if (opcode === 108) cycle.push({ delta: operands.slice(1).map(signed) })
    if (opcode === 16 || opcode === 17) {
      const [x, y, h] = operands
      cycle.push({ to: [32 * x + 16 * h, 16 * y + 8 * h], speed: opcode === 16 ? 3 : 2 })
    }
  }
  return cycle
}

function stride(track, point, game, key) {
  const [x, y] = track.point,
    dx = point[0] - x,
    dy = point[1] - y
  const motion = track.cycle[track.index % track.cycle.length]
  if (label(track.actor) === 36491) {
    const speed = game ? 4 : 8
    assert.deepEqual([Math.abs(dx), Math.abs(dy)], [2 * speed, speed], key)
  } else if (motion?.to) {
    const { to, speed } = motion
    const rx = to[0] - x,
      ry = to[1] - y
    const snap = Math.abs(ry) < speed * (game ? 2 : 1)
    const expected = snap ? to : [x + Math.sign(rx) * 2 * speed, y + Math.sign(ry) * speed]
    assert.deepEqual(point, expected, key)
    if (same(point, to)) track.index++
  } else {
    assert.deepEqual([dx, dy], motion?.delta, key)
    track.index++
  }
  track.moves++
  track.point = point
}

function observe(track, e, game) {
  const point = pixel(e.state.position, game)
  if (e.source === 'commit:scene-materialization') return
  if (!same(track.point, point)) {
    const [x, y] = track.point
    stride(track, point, game, `${e.id} movement ${track.moves + 1} at tick ${e.tick}`)
    if (x !== point[0] && y !== point[1])
      track.stride = {
        tick: e.tick,
        direction: point[0] < x ? (point[1] < y ? 1 : 0) : point[1] < y ? 2 : 3,
      }
  }
  track.last = e
}

function animates(c, game) {
  return (
    c.phase === 'command' &&
    (game
      ? c.channel === 'auto' && c.actor === 897 && c.command.opcode === 135
      : c.occurrence?.timing === 'auto' &&
        c.occurrence.self?.entity === 'e897' &&
        c.occurrence.command.command?.kind === 'animEntity')
  )
}

function retryCount(trace, game, source) {
  const { opcode, operands } = source.commands[10033]
  assert.deepEqual([opcode, operands], [6, [6, 10032, 0]])
  const retries = trace.causes.filter(
    (c) =>
      c.phase === 'command' &&
      (game
        ? c.actor === 908 && c.channel === 'auto' && c.ip === 10033
        : c.occurrence?.self?.entity === 'e908' &&
          c.occurrence.timing === 'auto' &&
          c.occurrence.command.kind === 'branch'),
  )
  assert(retries.length, 'missing Han Mengci retry activity')
  if (!game)
    for (const c of retries) {
      assert.deepEqual(c.occurrence.command.cond, {
        kind: 'not',
        cond: { kind: 'chance', percent: 95 },
      })
    }
  return retries.length
}

function verifyViews(trace, rows, tracks, game, source, restored) {
  const next = renderPasses(trace)
  const restoredAt = restored && !game ? trace.restoreCommits[0].order : 0
  const actors = trace.events.filter(
    (e) =>
      e.kind === 'actor' &&
      tracks.has(e.id) &&
      (e.order > restoredAt || e.source === 'commit:scene-ready'),
  )
  const medicine = trace.causes.filter((c) => animates(c, game))
  let i = 0,
    j = 0,
    initial,
    stirring = 0,
    previous
  const poses = new Map(),
    han = []
  for (const row of rows) {
    if (!row.painted || !row.world) continue
    const pass = next(row)
    while (actors[i]?.order <= pass.order || actors[i]?.renderId === pass.renderId) {
      const e = actors[i++]
      observe(tracks.get(e.id), e, game)
    }
    while (medicine[j]?.order < pass.order) j++
    if (pass.scene === 's053') assert(pass.actors.has('e908'), 'missing clinic candidate')
    for (const [id, s] of pass.actors) {
      const t = tracks.get(id)
      if (!t) continue
      const a = t.actor,
        key = `${id} background pose at ${row.id}`,
        q = t.last?.state
      assert(q?.visible && t.last.sceneVisit === pass.sceneVisit, key)
      const dir = directions.indexOf(q.facing),
        f = nativePoseFrame(q, a, game)
      const drawn = checkPose({ row, pass }, game, id, t.point, dir, f)
      if (id === 'e908') {
        const [left, top, w, h] = s.geometry.worldRect
        assert.deepEqual([left + Math.floor(w / 2), top + h], [t.point[0], t.point[1] + 7], key)
        // Native +11 admission precedes the +7 blit. At the top edge an
        // admitted draw can still have no submitted pixels.
        const camera = pass.view.camera
        const admitted = admitsEventSprite(s.geometry.worldRect, camera)
        assert.equal(s.drawStatus === 'drawn', admitted, key)
        // L10033 may delay her on either visit. Derive entry and exit from
        // the projected footprint, including a sliver on the edge of the shot.
        const width = Math.min(left + w, camera.x + 320) - Math.max(left, camera.x)
        const height = Math.min(top + h, camera.y + 200) - Math.max(top, camera.y)
        const expected = admitted && width > 0 && height > 0
        assert.equal(drawn, expected, key)
        if (han.at(-1)?.visit !== pass.sceneVisit)
          han.push({ visit: pass.sceneVisit, draws: 0, expected: 0, first: null, last: null })
        const visit = han.at(-1)
        if (expected) visit.expected++
        if (drawn) {
          const edge = { frame: row.id, point: t.point, width, height }
          visit.first ??= edge
          visit.last = edge
          visit.draws++
        }
      }
      if (id === 'e897') {
        initial ??= restored ? (f + j) % 2 : 0
        assert.deepEqual([dir, f], [0, (initial + j) % 2], key)
        if (drawn && row.slots.length && previous !== f) stirring++
        previous = f
      }
      if (!drawn) continue
      if (t.stride?.tick === pass.tick) assert.equal(dir, t.stride.direction, key)
      if (a.nSpriteFrames) assert.equal(Math.floor(f / a.nSpriteFrames), dir, key)
      if (!a.autoLabel || (label(a) >= 35630 && label(a) <= 35639)) {
        const facing = a.autoLabel ? source.commands[label(a)].operands[0] : a.direction
        assert.deepEqual([dir, f], [facing, facing * a.nSpriteFrames + a.currentFrameNum], key)
      }
      if (!poses.has(id)) poses.set(id, new Set())
      poses.get(id).add([t.point, dir, f].join())
    }
  }
  if (!restored) {
    assert.equal(han.length, 2, 'missing Han Mengci visit')
    han[0].checks = retryCount(trace, game, source)
    for (const visit of han) assert.equal(visit.draws, visit.expected)
    // The live world can still advance between the last story draw and the save.
    const saved = game
      ? trace.saveCaptures?.at(-1)?.order
      : trace.causes.findLast((c) => c.phase === 'runtime-save-payload')?.order
    while (actors[i]?.order < saved) {
      const e = actors[i++]
      observe(tracks.get(e.id), e, game)
    }
    assert(poses.get('e897')?.size === 2, 'A-Bao must stir the medicine in place')
    if (!game) assert(stirring >= 2, 'A-Bao stopped stirring during the prescription dialogue')
    for (const id of ['e816', 'e817', 'e840', 'e841', 'e842', 'e898', 'e899', 'e900', 'e901']) {
      assert(poses.get(id)?.size > 1, `no visible movement of ${id}`)
    }
  }
  return { han, poses: Object.fromEntries([...poses].map(([id, p]) => [id, p.size])), stirring }
}

export function auditBaiheBackground(ctx, source) {
  const game = ctx.r.engine === 'game',
    tracks = new Map()
  for (const area of sceneActors(source.scenes).values()) {
    for (const [id, actor] of area) {
      if (!actor.sState || id === 'e904' || id === 'e905') continue
      tracks.set(id, {
        actor,
        cycle: cycleOf(source.commands, actor),
        point: [actor.x, actor.y],
        index: 0,
        moves: 0,
      })
    }
  }
  const summary = verifyViews(ctx.story, ctx.rows, tracks, game, source, false)
  if (ctx.fresh) summary.restored = verifyViews(ctx.fresh, ctx.reloaded, tracks, game, source, true)
  summary.moves = Object.fromEntries(
    [...tracks].filter(([, t]) => t.moves).map(([id, t]) => [id, t.moves]),
  )
  return summary
}
