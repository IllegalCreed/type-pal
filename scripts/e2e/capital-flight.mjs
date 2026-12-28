import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { altarExit } from './capital-altar-exit.mjs'
import { butterflies, gardenCast } from './capital-garden.mjs'
import { beat, poses } from './capital-motion.mjs'
import { cameraAt } from './story-world-frames.mjs'
import { caveStage } from './suzhou-cave-stage.mjs'
import { cycle, settle } from './suzhou-party-clock.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { changeRows, compact, leader, member, sceneActors, windows } from './suzhou-world-draws.mjs'
import { fieldCast, partyAt } from './yangzhou-field-cast.mjs'

// L20863 offsets the view during the approach. On the final walking
// update L20865 already adds the first of 42 pans. L20868 recenters.
const camera = [
  ...Array.from({ length: 6 }, (_, i) => [624 + 8 * i, 1272 - 4 * i]),
  ...Array.from({ length: 42 }, (_, i) => [682 + i * 10, 1241 - i * 7]),
  [544, 1344],
]
export function butterflyCamera(q) {
  const p = leader(q)
  return (
    (p && same(q.world.camera, cameraAt(p.position))) ||
    (q.world.scene === 's108' && camera.some((c) => same(q.world.camera, c)))
  )
}
const cast = ['e2009', 'e2010', 'e2011']
const props = Array.from({ length: 12 }, (_, i) => `e${2136 + i}`)
// L20862 seeds a formation, not a new step cycle. The contact stride
// can differ after a standalone restore. Derive both feet from the last
// two approach strides independently of the six post-battle nudges.
function approachPhase(before) {
  const steps = changeRows(before, (v) => leader(v.row).position)
  const a = leader(steps.at(-2).row),
    b = leader(steps.at(-1).row)
  assert.deepEqual(
    [a.position, b.position],
    [
      [672, 1488],
      [688, 1480],
    ],
  )
  const lifted = b.frame % 3
  const phase = lifted ? cycle.indexOf(lifted) : (cycle.indexOf(a.frame % 3) + 1) % 4
  assert.deepEqual([a.frame, b.frame], [6 + cycle[(phase + 3) % 4], 6 + cycle[phase]])
  return settle(phase)
}
function flight(room, game, commands, before) {
  for (const [ip, op, args] of [
    [20860, 126, [65535, 33, 0]],
    [20863, 127, [128, 65440, 0]],
    [20865, 127, [10, 65529, 42]],
    [20866, 9, [20, 0, 0]],
  ])
    assert.deepEqual([commands[ip].opcode, commands[ip].operands], [op, args])
  const view = changeRows(room, (v) => v.row.world.camera).map((v) => v.row)
  assert.deepEqual(
    view.map((q) => q.world.camera),
    camera,
  )
  beat(view, 0, 47)
  assert(Math.abs(view[48].atMs - view[47].atMs - 2100) < 90)
  let x = 752,
    y = 1368
  const path = Array.from({ length: 67 }, (_, i) => {
    const [, dx, dy] = commands[[19690, 19684, 19693, 19686][i % 4]].operands
    x += dx
    y += dy - 65536
    return [x, y, 0, i % 4 < 2 ? 4 : 5]
  })
  // First follow step keeps the opening pose. The last step triggers
  // two native updates, one from the walk and one from the pan.
  const marks = poses(
    room,
    game,
    'e2009',
    path.filter((_, i) => i !== 5),
  )
  const pick = ({ row }) =>
    row.cast
      .filter((a) => member(a.id))
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((a) => [a.asset, ...a.position, a.frame])
  const phase = approachPhase(before)
  const party = Array.from({ length: 7 }, (_, i) => {
    const f = 6 + cycle[(phase + i) % 4],
      j = Math.max(0, i - 2)
    return [
      [7, 656 + 8 * i, 1480 - 4 * i, f],
      [2, 640 + 8 * j, 1488 - 4 * j, f],
    ]
  })
  const raw = compact(room, pick)
  assert.deepEqual(raw, [...party, party[6].slice(0, 1), [], party[6]])
  const posesAt = raw.map((group) =>
    group.map(([asset, x, y, f]) => [asset, x, y, Math.floor(f / 3), f % 3 !== 0]),
  )
  // The camera stops at beat 47. Keep one extra still beat, then
  // require all 19 remaining updates even outside the view rectangle.
  const wing = marks.slice(-20)
  for (const [i, q] of wing.entries()) {
    const dt = q.atMs - view[47].atMs
    assert(Math.abs(dt - (i ? i + 1 : 0) * 100) < 90, `late wing ${i} at ${q.id}`)
  }
  for (const v of room) {
    const tick = camera.findIndex((q) => same(q, v.row.world.camera))
    assert.equal(v.pass.actors.get('e2009').visible, tick < 48)
    if (tick < 48) {
      const want =
        tick === 0
          ? 0
          : tick < 6
            ? tick - 1
            : tick < 47
              ? tick
              : 47 + wing.findLastIndex((q) => q.id <= v.row.id)
      const [x, y, d, f] = path[want]
      checkPose(v, game, 'e2009', [x, y], d, f)
    }
  }
  return { marks: marks.map((q) => q.id), posesAt }
}
export function butterflyStage(ctx, source, fight) {
  const { r, story, rows, fresh, reloaded } = ctx,
    game = r.engine === 'game'
  const actors = sceneActors(source.scenes)
  const restored = fight.at(-1).id
  const after = rows.find((q) => q.id > restored && q.lit)
  const views = (fresh ? [story, fresh] : [story]).map((trace, i) => {
    const frames = i ? reloaded : rows
    const parts = windows(
      frames,
      (i ? ['s108'] : ['s115', 's116', 's108']).map((s) => [s, 'day']),
    )
    const active = (id, row, pass) => {
      if (['e2150', 'e1998', 'e1999', 'e2002'].includes(id)) return false
      if (['e2007', 'e2008'].includes(id)) return true
      if (props.includes(id)) return id === 'e2146' ? pass.actors.get(id).visible : true
      if (cast.includes(id))
        return (
          !i && (row.id < restored || (id === 'e2009' && !same(row.world.camera, camera.at(-1))))
        )
    }
    return caveStage(
      {
        ...source,
        game,
        report: r,
        story: trace,
        submissions: frames,
        cameraOk: butterflyCamera,
        layerChanges: new Map([[after, [['e2009', 33]]]]),
      },
      trace,
      parts,
      actors,
      active,
    )
  })
  const [yard, , garden] = views[0].rooms
  for (const v of yard) checkPose(v, game, 'e2147', [592, 952], 0, 0)
  const courtyard = altarExit(
    yard,
    game,
    story,
    JSON.parse(ctx.original),
    true,
    !fresh,
    source.scenes,
  )
  const before = garden.filter((v) => v.row.id < restored)
  const path = [1, 0, 1, 0, 1, 0, 1, 0, 1].map((d) => [752, 1448, d, d])
  const turns = poses(before, game, 'e2009', path)
  for (const v of before) {
    checkPose(v, game, 'e2010', [768, 1456], 0, 0)
    checkPose(v, game, 'e2011', [672, 1424], 0, 0)
  }
  for (const v of views.flatMap((q) => q.rooms.at(-1))) {
    checkPose(v, game, 'e2007', [704, 1248], 0, 3)
    checkPose(v, game, 'e2008', [768, 1296], 0, 1)
  }
  const { marks, posesAt } = flight(
    garden.filter((v) => v.row.id > restored),
    game,
    source.commands,
    before,
  )
  const fixed = fieldCast(
    views,
    actors,
    source,
    game,
    new Set([...props, ...cast, ...butterflies, 'e1998', 'e1999', 'e2150', 'e2007', 'e2008']),
  )
  const runs = gardenCast(ctx, source, views, actors)
  const solo = views[0].rooms.map((a) =>
    compact(
      a.filter((v) => v.row.id < restored),
      (v) => partyAt(v.row, [2]),
    ),
  )
  const handoff = fresh ? compact(views[1].rooms[0], (v) => partyAt(v.row, [7, 2])) : []
  return {
    pose: { solo, posesAt, handoff },
    detail: { runs, marks, turns: turns.map((q) => q.id), fixed, ...courtyard },
  }
}
