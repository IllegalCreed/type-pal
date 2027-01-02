import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { councilExit } from './miao-council-exit.mjs'
import { laneClocks } from './miao-lane-clocks.mjs'
import { partyOrigins, treeProjection, treeRoute, verifyPan } from './miao-pans.mjs'
import { postTurns } from './miao-post-watch.mjs'
import { checkSlopeStride } from './miao-slope-stride.mjs'
import { valleyWatch } from './miao-valley-watch.mjs'
import { objectState } from './mountain-dialogue.mjs'
import { verifyStoryPartyMotion } from './story-motion-contract.mjs'
import { foot, sprite } from './story-world-frames.mjs'
import { clippedActor, compact, directions, escort, member, pixel } from './suzhou-world-draws.mjs'

// Sprite 47 has walking frames in four two-frame banks and a separate
// group of gestures. Opcode 0x14 resets direction to south and writes a
// frame beyond those banks. Require the specific pose committed before
// this draw on the same visit, as well as its source program.
function gesture(history, pass, game, commands, ref, actor) {
  const commit = history.findLast(
    (q) => q.order < pass.order && q.sceneVisit === pass.sceneVisit && q.id === actor.id,
  )
  assert(commit, actor.id)
  const { state } = commit
  const fixed = game ? state.frame : state.frameDebug.override
  if (fixed == null || fixed < 8) return false
  assert.deepEqual([ref.spriteNum, ref.nSpriteFrames, ref.autoLabel], [47, 2, 'L_36311'])
  assert.deepEqual(
    [state.visible, state.facing, actor.asset, actor.facing, actor.frame],
    [true, 'down', 47, 'down', fixed],
  )
  assert(
    commands.slice(36311, 36364).some((op) => op.opcode === 20 && same(op.operands, [fixed, 0, 0])),
    `${actor.id} unknown gesture`,
  )
  return true
}
// A random patrol can choose how long it stands. Every submitted location
// must still be on a movement leg in the event that drives the actor.
const roam = {
  3475: [29238, 29259],
  3476: [29262, 29276],
  3479: [29187, 29209],
  3480: [29214, 29223],
  3481: [29297, 29305],
  3562: [29450, 29459],
  3584: [29769, 29777],
}
function corridor(commands, actor) {
  const [a, b] = roam[actor.id]
  const targets = []
  for (const c of commands.slice(a, b + 1)) {
    if (![16, 17].includes(c.opcode)) continue
    const [x, y, h] = c.operands
    targets.push([32 * x + 16 * h, 16 * y + 8 * h, c.opcode === 16 ? 6 : 4])
  }
  if ([3479, 3480, 3481].includes(actor.id)) targets.push(targets[0])
  const origin = [actor.x, actor.y]
  let current = origin
  const points = new Set([origin.join()]),
    steps = new Set()
  for (const [u, v, speed] of targets) {
    while (current[0] !== u || current[1] !== v) {
      const [x, y] = current
      const dx = u - x,
        dy = v - y
      assert.equal(Math.abs(dx), Math.abs(dy * 2))
      const n = Math.abs(dx) < 2 * speed ? Math.abs(dx) : speed
      const next = [x + Math.sign(dx) * n, y + (Math.sign(dy) * n) / 2]
      const face = dy < 0 ? (dx < 0 ? 'left' : 'up') : dx < 0 ? 'down' : 'right'
      steps.add([...current, ...next, face].join())
      points.add(next.join())
      current = next
    }
  }
  return { points, steps }
}
// Native actor passes include candidates clipped outside the viewport.
// Each intermediate foot must belong to an actual source stride. A random
// pause can delay a stride but cannot jump across or reverse a path.
function patrols(room, cast, game, commands, lanes, tracks) {
  for (const [id, actor] of cast) {
    const n = actor.id
    if (!roam[n]) continue
    if (!lanes.has(n)) lanes.set(n, corridor(commands, actor))
    const lane = lanes.get(n)
    tracks[id] ??= []
    const seq = tracks[id]
    let before
    for (const { row, pass } of room) {
      const s = pass.actors.get(id)
      if (!s.visible) {
        before = undefined
        continue
      }
      const after = pixel(s.position, game)
      assert(lane.points.has(after.join()), `${id} patrol at ${row.id}`)
      if (before && !same(after, before))
        assert(lane.steps.has([...before, ...after, s.facing].join()), `${id} stride at ${row.id}`)
      const pose = [actor.spriteNum, ...after, s.facing, s.frame ?? s.viewportCull?.frame]
      if (!same(seq.at(-1), pose)) seq.push(pose)
      before = after
    }
  }
}
export function climbs(src) {
  const climbs = src.spec.dali
    .filter((e) => e.first >= 25931 && e.first <= 25949)
    .map((e) => ({
      ip: e.first,
      route: treeRoute(src.commands, e.first, e.at.position, e.after.position),
    }))
  const allowed = new Set(climbs.flatMap((x) => x.route.map(([a, b]) => `${a},${b}`)))
  if (climbs.length)
    src.spec = {
      ...src.spec,
      cameraOk: (q) => {
        const p = sprite(q)?.position
        const [x, y] = q.world.camera
        return (!!p && p[0] === x + 160 && p[1] === y + 112) || allowed.has(`${x},${y}`)
      },
    }
  return climbs
}
function state(save, scene, n, value) {
  const initial = n >= 3455 && n <= 3457 ? 0 : 2
  assert.equal(objectState(save, scene, n, initial), value, `terminal ${scene} e${n}`)
}
function story(ctx, src, draws) {
  const { fragment, dali = [] } = src.spec
  const game = ctx.r.engine === 'game'
  const end = ctx.save
  const edge = (n, xy, dir) => {
    const seen = draws.map((q) => q.row.cast.find((a) => a.id === `e${n}`)).filter(Boolean)
    assert(seen.length)
    const final = seen.at(-1)
    assert.deepEqual([final.position, final.facing], [foot(xy), dir])
  }
  if (fragment === '223') edge(3392, [72, -21], 'right')
  if (fragment === '226') {
    for (const [n, k] of [
      [3455, 1],
      [3456, 2],
      [3457, 2],
    ])
      state(end, 's205', n, k)
    state(end, 's206', 3472, 0)
    edge(3448, [102, 30], 'down')
    edge(3450, [105, 30], 'left')
  }
  if (fragment === '227') state(end, 's205', 3455, 0)
  if (fragment === '229') {
    state(end, 's206', 3471, 0)
    const trail = compact(draws, ({ pass }) => {
      const a = pass.actors.get('e3471')
      return a?.visible ? pixel(a.position, game) : null
    })
    let p = -1
    for (const target of [
      [113, 15],
      [113, 16],
      [114, 16],
      [114, 18],
    ]) {
      p = trail.findIndex((v, i) => i > p && same(v, foot(target)))
      assert(p >= 0, `guard missed ${target.join()}`)
    }
    assert.equal(trail.at(-1), null)
  }
  if (fragment === '242') {
    for (const n of [3582, 3583, 3584]) state(end, 's211', n, 2)
    assert.deepEqual([src.spec.end.scene, src.spec.end.position], ['s211', [97, 62]])
  }
  const patrols = dali.filter((e) => e.awaitActor)
  const visits = ctx.recording.events.filter(
    (q) => q.kind === 'scene-route-trigger' && patrols.some((e) => q.owner === `e${e.owner}`),
  )
  assert.deepEqual(
    visits.map((q) => q.owner),
    patrols.map((e) => `e${e.owner}`),
  )
  for (const [i, e] of patrols.entries()) {
    const target = e.awaitActor
    const search = visits[i]
    const last = draws
      .findLast((q) => q.row.atMs <= search.atMs)
      ?.row.cast.find((a) => a.id === `e${e.owner}`)
    assert.deepEqual(last?.position, foot(target), `patrol contact e${e.owner}`)
  }
}
// A 0x46 followed by a leader-only 0x15 must never rotate the entire
// party. Both engines owe the departure formation even if both turn early.
function checkTransferTurns({ commands, transfers, spec }, views) {
  for (const [i, { ip, leg }] of transfers.entries()) {
    if (commands[ip + 1].opcode !== 0x46 || commands[ip + 2].opcode !== 0x15) continue
    const { at, after } = spec.dali.find((e) => e.leg === leg && e.first === ip)
    const turn = directions.indexOf(after.facing)
    assert.deepEqual(commands[ip + 2].operands, [turn, 0, 0])
    const from = directions.indexOf(at.facing)
    assert.equal(sprite(views[0].rooms[i].at(-1).row).facing, at.facing)
    const [x, y] = foot(after.position)
    const [dx, dy] = [
      [16, -8],
      [16, 8],
      [-16, 8],
      [-16, -8],
    ][from]
    const check = ({ row }) => {
      const p = sprite(row)
      const q = sprite(row, escort)
      assert.deepEqual(
        [p.position, p.frame, q?.position, q?.frame],
        [[x, y], turn * 3, [x + dx, y + dy], from * 3],
        `placement before turn L${ip + 1} frame ${row.id}`,
      )
    }
    const room = views[0].rooms[i + 1]
    for (const draw of room) {
      check(draw)
      if (!draw.row.fading) break
    }
    if (views[1] && i === transfers.length - 1 && same(spec.end.position, after.position))
      check(views[1].rooms[0][0])
  }
}

// The two crossings are at [120,74] and [113,66]. Reconstruct the
// pedestrian's native location at the departure, including culled poses.
function beforeDeparture(room, from, to) {
  const start = foot(from),
    end = foot(to)
  const leave = room.findIndex(
    (p, i) =>
      i > 0 &&
      same(room[i - 1].row.cast.find((a) => a.id === 'party').position, start) &&
      same(p.row.cast.find((a) => a.id === 'party').position, end),
  )
  assert(leave > 0, `missing departure from ${from}`)
  return room[leave - 1]
}
function wellDeparture(room, story, game) {
  const { pass, row } = beforeDeparture(room, [67, 9], [68, 9])
  // The well is still beyond the camera, so require the actor's last
  // committed state before stepping off, then check the contact draw below.
  const point = story.events.findLast(
    (t) =>
      t.kind === 'actor' &&
      t.id === 'e3562' &&
      t.scene === 's208' &&
      t.sceneVisit === pass.sceneVisit &&
      t.order < pass.order,
  )
  assert(point?.state.visible)
  const { position, facing } = point.state
  assert.deepEqual([pixel(position, game), facing], [foot([82, 17]), 'left'])
  return { at: row.id, order: point.order }
}
function westDeparture(room, game) {
  const { pass, row: frame } = beforeDeparture(room, [131, 71], [131, 72])
  const point = pass.actors.get('e3479')
  assert(point.visible)
  const [x, y] = pixel(point.position, game)
  const col = (x + 2 * y) / 32,
    row = (2 * y - x) / 32
  assert(
    (row === 66 && col >= 106 && col <= 111) || (col === 106 && row >= 66 && row <= 69),
    'walker still in crossing',
  )
  return { at: frame.id, col, row }
}

export function performance(ctx, src, views, actors, pan = []) {
  if (src.spec.dali) checkTransferTurns(src, views)
  const game = ctx.r.engine === 'game'
  const rides = new Map()
  if (pan.length) {
    const project = treeProjection(ctx.story, game, pan)
    const room = views[0].rooms[0]
    for (const { row, pass } of room) {
      const ride = project(row, pass)
      if (ride) rides.set(row, ride)
    }
    checkSlopeStride(ctx, src.spec, room, rides)
  }
  const plan = src.spec
  if (plan.fragment === '227') councilExit(ctx, src.commands)
  const panels = [],
    tracks = {},
    lanes = new Map()
  const first = plan.fragment === '193-direct-from-tree' ? 2 : 5
  for (const [i, view] of views.entries()) {
    if (!game) verifyStoryPartyMotion(partyOrigins(i ? ctx.fresh : ctx.story))
    const clocks = laneClocks(ctx, src, view, actors, i ? ctx.fresh : ctx.story, game)
    if (Object.keys(clocks).length) tracks[i ? 'restoredLane' : 'lane'] = clocks
    const history = (i ? ctx.fresh : ctx.story).events.filter(
      (q) => q.scene === 's206' && q.kind === 'actor' && (q.id === 'e3493' || q.id === 'e3494'),
    )
    for (const room of view.rooms) {
      const cast = actors.get(room[0].row.world.scene)
      patrols(room, cast, game, src.commands, lanes, tracks)
      const post = i ? () => undefined : postTurns(ctx, src, room, cast)
      if (!i && plan.fragment === '224-han-gossip' && room[0].row.world.scene === 's208')
        tracks.well = wellDeparture(room, ctx.story, game)
      if (!i && plan.fragment === '224-town-voices') tracks.passage = westDeparture(room, game)
      const valley = room[0].row.world.scene === 's214'
      if (valley) tracks.valleyTurns = valleyWatch(ctx, src, room)
      const path = compact(room, ({ row, pass }) => {
        const stable = [],
          group = []
        for (const a of row.cast) {
          // Only the leader and events have independent actor spans. Companions
          // belong to the submitted world cast and its resource-backed frames.
          if (a.id !== escort) {
            const live = pass.actors.get(a.id)
            assert(live, `missing ${a.id} span at ${row.id}`)
            assert.deepEqual(
              [live.frame, live.facing],
              [a.frame, a.facing],
              `${a.id} draw ${row.id}`,
            )
          }
          if (member(a.id)) {
            assert.equal(Math.floor(a.frame / 3), directions.indexOf(a.facing))
            group.push([a.id, a.asset, ...a.position, a.facing])
            continue
          }
          const ref = cast.get(a.id),
            n = ref.id
          const posed =
            (n === 3493 || n === 3494) && gesture(history, pass, game, src.commands, ref, a)
          if (ref.nSpriteFrames && !posed)
            assert.equal(
              Math.floor(a.frame / ref.nSpriteFrames),
              directions.indexOf(a.facing),
              a.id,
            )
          if (clocks[a.id]) {
            stable.push([a.id, a.asset, ...a.position])
            continue
          }
          if (roam[n]) continue
          if (n === 3457 || n === 3488)
            assert.equal(a.frame, ref.currentFrameNum, `${a.id} fixed frame`)
          const pose = [a.asset, ...a.position, a.facing, a.frame]
          if (
            (valley && n === 3647) ||
            (n >= 3489 && n <= 3494) ||
            (ref.autoLabel && /^s(201|212|186)$/u.test(row.world.scene))
          ) {
            tracks[a.id] ??= []
            const seq = tracks[a.id]
            if (!same(seq.at(-1), pose)) seq.push(pose)
          } else {
            const standing = post(a, pass)
            stable.push(standing ? [a.id, a.asset, ...a.position, ...standing] : [a.id, ...pose])
          }
        }
        const lead = pass.actors.get('party')
        const p = sprite(row) ?? clippedActor(row, pass, 'party', game)
        const temporary = plan.encounter?.team === 224
        if (!temporary)
          assert.equal(
            p.asset ?? (game ? lead.assetId : Number(lead.resourceAssetId.split('.').at(-1))),
            first,
          )
        // At the council stairs Li is either a follower or event 3455.
        // L29514/L29698 place the latter, L29728 returns him to the party.
        // The candidate remains active while off camera upstairs.
        const downstairs = row.world.scene === 's205' && pass.actors.get('e3455').visible
        const solo = downstairs || (temporary && p.asset === 2)
        if (solo) {
          assert(!group.some(([id]) => id === escort), `duplicate actor at ${row.id}`)
          assert(!row.world.clippedCompanions?.length)
        } else if (!group.some(([id]) => id === escort)) clippedActor(row, pass, escort, game)
        if (group.length === 2)
          assert.deepEqual(
            group.sort().map((t) => t[1]),
            first === 2 ? [2, 5] : [5, 2],
          )
        const ride = rides.get(row)
        if (ride) {
          // Keep both slots in the shared path even when the opaque
          // original clips one or both. The follower must travel by
          // exactly the same displacement, retaining the source spacing.
          const companion = sprite(row, escort) ?? clippedActor(row, pass, escort, game)
          const follower =
            sprite(row, escort) ?? row.world.clippedCompanions.find((a) => a.id === escort)
          if (!game) assert.equal(group.length, 2, `missing tree passenger at ${row.id}`)
          const [x, y] = companion.position
          return [
            ride.key,
            [
              ['party', first, ...ride.key.slice(2)],
              [escort, follower.asset, x - ride.dx, y - ride.dy, follower.facing],
            ],
            stable.sort(),
          ]
        }
        return [[...row.world.camera, ...p.position, lead.facing], group.sort(), stable.sort()]
      })
      panels.push(path)
    }
  }
  const draws = views[0].rooms.flat()
  story(ctx, src, draws)
  const motions = pan.map(({ route, ip }) => {
    const poses = new Map(
      draws.map(({ row, pass }) => {
        const { position } = sprite(row) ?? clippedActor(row, pass, 'party', game)
        return [
          row,
          rides.get(row)?.key ?? [
            ...row.world.camera,
            ...position,
            pass.actors.get('party').facing,
          ],
        ]
      }),
    )
    return verifyPan([...poses.keys()], route, ip, (row) => poses.get(row))
  })
  return { panels, tracks, motions }
}
