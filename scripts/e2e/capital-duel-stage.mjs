import assert from 'node:assert/strict'
import { beat, poses, timedPath, walkPoses } from './capital-motion.mjs'
import { capitalResidents } from './capital-residents.mjs'
import { cameraAt } from './story-world-frames.mjs'
import { caveStage } from './suzhou-cave-stage.mjs'
import { inspectCurtain } from './suzhou-curtain.mjs'
import {
  blackoutWindows,
  changeRows,
  compact,
  directions,
  leader,
  member,
  sceneActors,
  windows,
} from './suzhou-world-draws.mjs'
import { fieldCast } from './yangzhou-field-cast.mjs'

function reveal(rows, cut, positions) {
  const all = rows.slice(cut.end + 1, cut.to + 2)
  const advancing = changeRows(all, (q) => leader(q).position)
  assert(advancing.length === 6 || advancing.length === 7)
  timedPath(all, (q) => leader(q).position, positions.slice(0, advancing.length))
  const cameras = new Map()
  let n = 0
  for (const q of all) {
    if (q === advancing[n + 1]) n++
    cameras.set(q.id, cameraAt(positions[n]))
  }
  return cameras
}
export function linCuts(rows, game) {
  const cuts = blackoutWindows(rows)
  assert.equal(cuts.length, 2)
  const masked = new Set()
  const fades = cuts.map((cut, i) => {
    const steps = i
      ? Array.from({ length: 7 }, (_, n) => [296 + 4 * n, 1804 - 2 * n])
      : [
          [1088, 640],
          [1080, 636],
          [1080, 628],
          [1088, 624],
          [1096, 620],
          [1104, 616],
          [1112, 612],
        ]
    return inspectCurtain({
      game,
      cut,
      rows,
      ip: i ? 18433 : 15658,
      scenes: i ? ['s118', 's117'] : ['s114', 's118'],
      departing: cameraAt(i ? [1120, 608] : [1248, 1056]),
      incoming: cameraAt(steps[0]),
      moving: reveal(rows, cut, steps),
      hold: i === 1,
      masked,
    })
  })
  return { fades, masked }
}
const still = (x, y, turns) => turns.map((dir) => [x, y, dir, dir * 3])
function hall(room, game) {
  const a = poses(
    room,
    game,
    'e2168',
    [1, 3, 2, 3].map((d) => [1024, 576, d, d]),
  )
  const b = poses(room, game, 'e2169', still(1072, 568, [0, 3, 0, 3]))
  assert(a[1].id < b[1].id && b[1].id < b[2].id && b[2].id < a[2].id && a[3] === b[3])
  return [a, b]
}
function woods(room, game) {
  const lin = poses(room, game, 'e2153', [
    ...still(416, 1744, [2, 3, 0]),
    ...still(336, 1784, [2, 0, 3, 0]),
    ...walkPoses(16, 336, 1784, -8, 4, 0),
  ])
  const cai = poses(room, game, 'e2154', [
    [224, 1824, 2, 6],
    ...walkPoses(20, 224, 1824, 6, -3, 2),
    ...still(352, 1760, [2, 3, 0, 2, 3, 2]),
    [356, 1758, 2, 7],
    [360, 1756, 2, 6],
    [352, 1760, 2, 7],
    ...still(352, 1760, [0, 3, 2]),
    ...walkPoses(4, 352, 1760, 8, 0, 2),
    ...walkPoses(2, 384, 1760, 8, -4, 2),
    ...still(400, 1752, [1, 2, 1, 3, 0, 1]),
  ])
  const yue = poses(room, game, 'e2155', [
    [480, 1632, 0, 0],
    ...walkPoses(4, 480, 1632, -16, 8, 0),
    ...walkPoses(8, 416, 1664, 6, 3, 3),
    ...walkPoses(4, 464, 1688, -6, 3, 0),
    [432, 1704, 0, 0],
    ...walkPoses(8, 432, 1704, 6, 3, 3),
    ...walkPoses(41, 480, 1728, -6, 3, 0),
    [224, 1856, 0, 0],
  ])
  beat(lin, 1, 2)
  beat(lin, 7, 11, 200)
  beat(lin, 12, 22, 200)
  beat(cai, 0, 12)
  beat(cai, 13, 21)
  beat(cai, 31, 32)
  beat(cai, 33, 39)
  beat(yue, 0, 17)
  beat(yue, 18, 67)
  assert(lin[3].id < cai[0].id && cai[0].id < lin[4].id)
  assert(cai[28].id < yue[0].id && yue[17].id < cai[29].id)
  return [lin, cai, yue]
}
// L18737 advances on alternating ticks. The last stride leaves the camera
// before page 50. L18738 hides the offscreen sprite on the next automatic
// tick, which can fall on either side of the three-page dialogue.
function linExit(grove, story, game, final, last, page) {
  const k = grove.findIndex(({ row }) => row.id === final.id)
  assert(page(49) < final.id && final.id < page(50))
  assert.equal(grove[k - 1].pass.actors.get('e2153').drawStatus, 'drawn')
  const tail = grove.slice(k)
  for (const { pass } of tail) assert.equal(pass.actors.get('e2153').drawStatus, 'not-drawn')
  if (!game) {
    assert(page(52) < last && last < page(53))
    return
  }
  const arrival = tail[0].pass
  const auto = story.causes.filter(
    (q) => q.scene === 's117' && q.channel === 'auto' && q.phase === 'command',
  )
  const exits = auto.filter((q) => q.actor === 2153 && q.ip === 18738)
  assert.equal(exits.length, 1)
  const [hide] = exits
  const slot = auto.find((q) => q.tick > arrival.tick && q.actor === 2154)
  assert.equal(hide.tick, slot.tick)
  assert.deepEqual(hide.command.operands, [65535, 0, 0])
  assert.equal(hide.command.opcode, 73)
  assert.deepEqual(hide.poses.e2153.state.position, [208, 1848])
  assert(hide.order > arrival.order && last < page(53))
  if (hide.tick === arrival.tick + 1) assert.equal(last, final.id)
  else assert(page(52) < last)
  for (const { pass, row } of tail) assert.equal(pass.order < hide.order, row.id <= last)
}
function windowFor(room, id) {
  const all = room.filter((v) => v.pass.actors.get(id).visible)
  assert(all.length > 0)
  const first = all[0].row.id,
    last = all.at(-1).row.id
  for (const { row, pass } of room)
    assert.equal(pass.actors.get(id).visible, row.id >= first && row.id <= last)
  return [first, last]
}
function crew(room, game, fresh) {
  const scene = room[0].pass.scene
  const figures = room.map(({ row }) => {
    const party = row.cast.filter((a) => member(a.id)).sort((a, b) => a.id.localeCompare(b.id))
    const joined = scene !== 's117' || fresh || party.length === 2
    assert.deepEqual(
      party.map((a) => a.asset),
      joined ? [7, 2] : [2],
    )
    return party.map((a, i) => {
      const d = directions[Math.floor(a.frame / 3)]
      // Game's logical facing is also written by a turn of the second
      // member. The leader keeps her own scripted right-facing sprite.
      if (d !== a.facing)
        assert(game && scene === 's118' && !i && a.frame === 9 && party[1].facing === a.facing)
      return [...a.position, d, a.frame]
    })
  })
  if (!fresh && scene !== 's114') {
    const changes = compact(figures, (x) => x)
    const motion = scene === 's118' ? changes.slice(0, 8) : changes.slice(0, 11)
    const phase = motion[1][0][3] % 3
    assert(phase === 1 || phase === 2)
    const clock = [0, phase, 0, 3 - phase]
    for (const [i, group] of motion.entries()) {
      const tick = scene === 's118' && i >= 2 ? i - 1 : i
      for (const [, , , f] of group) assert.equal(f % 3, clock[tick % 4], `stride ${scene} ${i}`)
    }
    for (const group of changes.slice(motion.length))
      for (const [x, y, , f] of group) {
        if (scene === 's118' || group.length === 2) assert.equal(f % 3, 0)
        else if (x === 380 && y === 1746) assert.equal(f % 3, phase)
        else if (f % 3 !== 0) assert.deepEqual([x, y, f], [384, 1744, 3 - phase])
      }
  }
  return compact(figures, (g) => g.map((p) => p.slice(0, 3)))
}
export function linStage(ctx, source) {
  const { r, rows, story, fresh, reloaded } = ctx
  const game = r.engine === 'game'
  const sources = sceneActors(source.scenes)
  const traces = fresh ? [story, fresh] : [story]
  const intervals = {}
  const views = traces.map((trace, i) => {
    const frames = i ? reloaded : rows
    const parts = windows(
      frames,
      (i ? ['s117'] : ['s114', 's118', 's117']).map((s) => [s, 'day']),
    )
    const active = (id, _row, pass) => {
      if (['e2168', 'e2169'].includes(id)) return true
      if (id === 'e2167') return false
      if (['e2153', 'e2154', 'e2155'].includes(id)) {
        if (i) return false
        // Capture the edges, then prove each against the original sequence
        // and dialogue clocks. Never skip an invisible frame in the middle.
        return pass.actors.get(id).visible
      }
    }
    return caveStage(
      { ...source, game, story: trace, report: r, submissions: frames },
      trace,
      parts,
      sources,
      active,
    )
  })
  const [yard, lobby, grove] = views[0].rooms
  assert(yard.length)
  for (const id of ['e2153', 'e2154', 'e2155']) intervals[id] = windowFor(grove, id)
  const actions = [...hall(lobby, game), ...woods(grove, game)]
  const page = (n) => r.pages[n - 1].readyFrame
  const { e2153: lin, e2154: cai, e2155: yue } = intervals
  assert.equal(lin[0], grove[0].row.id)
  assert(page(44) < cai[0] && cai[0] < page(45))
  linExit(grove, story, game, actions[2].at(-1), lin[1], page)
  assert(page(61) < yue[0] && yue[0] < page(62))
  assert(page(75) < yue[1] && yue[1] < page(76))
  assert(page(77) <= cai[1] && cai[1] < grove.at(-1).row.id)
  const fixed = fieldCast(
    views,
    sources,
    source,
    game,
    new Set(['e2167', 'e2164', 'e2168', 'e2169', 'e2153', 'e2154', 'e2155']),
  )
  const residents = capitalResidents(ctx, source, views, sources)
  const pose = views.flatMap((v, i) => v.rooms.map((room) => crew(room, game, !!i)))
  return {
    pose,
    intervals,
    fixed,
    residents,
    actions: actions.map((a) => a.map((q) => q.id)),
    cast: views.map(({ visible, overlays }) => ({ visible, overlays })),
  }
}
