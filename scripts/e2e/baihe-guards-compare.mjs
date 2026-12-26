import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { guards } from './baihe-guards-route.mjs'
import { checkPassageChase } from './baihe-passage-hunt.mjs'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { formation } from './jade-gate-party.mjs'
import { sprite } from './story-world-frames.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { compact, directions, pixel } from './suzhou-world-draws.mjs'

export const guardSource = () =>
  sideSource(guards, [
    [10750, 10756],
    [10757, 10759],
    [10750, 10756],
    [10757, 10759],
  ])
const enabled = (id) => id !== 'e927' && id !== 'e929'
const crew = ['party', 'party-member-1', 'party-member-2']
// Keep the last three submitted trail points across the save/readback boundary.
function party(ctx, source, rooms) {
  const game = ctx.r.engine === 'game'
  const edges = Array.from(ctx.steps.delivered)
    .filter(([a]) => a.reason.startsWith('ask e'))
    .map(([, k]) => k)
  const path = []
  let points,
    history,
    dir,
    rear,
    ask = 0
  for (const [i, room] of rooms.entries()) {
    const trace = i === 3 ? ctx.fresh : ctx.story
    const events = Map.groupBy(
      trace.events.filter((e) => e.kind === 'actor'),
      (e) => e.id,
    )
    const moves = i === 2 ? ctx.steps.walks.slice(2, -1).flat() : ctx.steps.walks[i === 3 ? 5 : i]
    const terrain = source.terrain[source.scenes[room[0].pass.scene].mapNum]
    if (i < 3) {
      const origin = pixel(moves[0].from, game)
      rear = dir = i === 2 ? 0 : 3
      history = [{ pos: origin, dir }]
      points = [0, 1, 2].map((n) => [origin[0] + (dir === 0 ? 16 : -16) * n, origin[1] - 8 * n])
    }
    let k = 0
    for (const { row, pass } of room) {
      if (moves[k]?.order <= pass.order) {
        const step = moves[k++]
        dir = directions.indexOf(step.key.slice(5).toLowerCase())
        history.push({ pos: pixel(step.to, game), dir })
        ;[points, rear] = formation(history, terrain, pass, game, events)
        path.push([points, dir, rear])
      }
      while (i === 2 && edges[ask]?.order <= pass.order) {
        rear = dir
        ask++
      }
      const actors = crew.map((id) => sprite(row, id))
      const foot = actors[0].frame % 3
      assert.deepEqual(
        actors.map((a) => [a?.asset, a?.position, a?.frame]),
        points.map((p, n) => [[2, 3, 7][n], p, (n ? rear : dir) * 3 + foot]),
        `guards formation frame ${row.id}`,
      )
    }
    assert.equal(k, moves.length)
  }
  assert.equal(ask, 3)
  return path
}
function guardPoses(ctx, source, views, sources, pages) {
  const { r, story, fresh, save, issue } = ctx
  const game = r.engine === 'game'
  const rooms = views[0].rooms,
    restored = views[1].rooms[0]
  const runs = interactiveRuns(story, game)
  const owners = [944, null, 925, null, 935, 935, 934, 934]
  assert.deepEqual(
    runs.map((c) => (game ? c.actor : c.author.entity ? Number(c.author.entity.slice(1)) : null)),
    owners,
  )
  if (game)
    assert.deepEqual(
      runs.map((c) => c.ip),
      [11114, 11107, 9688, 11105, 10750, 10757, 10750, 10757],
    )
  else
    assert.deepEqual(
      runs.slice(-4).map((c) => c.stage),
      ['initial', 'legacy-002', 'initial', 'legacy-002'],
    )
  const chase = checkPassageChase(
    { ...source, game, trace: story, fights: [] },
    rooms.slice(0, 2),
    sources,
    enabled,
  )
  const path = party(ctx, source, [...rooms, restored])
  // The two guards take turns before the first warning. Per-actor
  // sequences alone cannot detect a missing intermediate paint.
  const pair = compact(
    rooms[2].filter(({ row }) => sprite(row, 'e934') && sprite(row, 'e935')),
    ({ row }) => [sprite(row, 'e934').frame, sprite(row, 'e935').frame],
  )
  const expectedPair = [
    [2, 0],
    [2, 3],
    [3, 3],
    [2, 3],
    [3, 3],
    [2, 3],
  ]
  if (!equal(pair, expectedPair))
    issue('guards-concurrent-turns', null, { actual: pair, expected: expectedPair })
  const turns = { pair }
  for (const view of [...rooms[2], ...restored]) checkPose(view, game, 'e931', [1472, 1536], 0, 0)
  for (const [id, point, directionsAt, exit] of [
    ['e934', [240, 1528], [2, 3, 2, 3, 2], 2],
    ['e935', [272, 1512], [0, 3], 3],
  ]) {
    const visible = rooms[2].filter((v) => sprite(v.row, id))
    assert(visible.length)
    for (const view of visible) {
      const a = sprite(view.row, id)
      checkPose(view, game, id, point, directions.indexOf(a.facing), directions.indexOf(a.facing))
    }
    const seq = compact(visible, (v) => sprite(v.row, id).frame)
    turns[id] = seq
    if (!equal(seq, directionsAt))
      issue('guard-turn-sequence', visible[0].row, { id, actual: seq, expected: directionsAt })
    for (const [i, p] of pages.entries()) {
      const row = visible.find((v) => v.row.id === r.pages[i].sampledFrame)?.row
      const actor = row && sprite(row, id)
      const expected = id === 'e934' && i === 3 ? 2 : 3
      if (actor?.frame !== expected)
        issue('guard-facing-at-dialogue', row, { id, page: p.ids, expected, actual: actor?.frame })
    }
    for (const tr of [story, fresh]) {
      const actor = tr.final.actors[id]
      assert.deepEqual([actor.visible, actor.state, pixel(actor.position, game)], [true, 2, point])
      if (actor.facing !== directions[exit])
        issue('guard-facing-not-persisted', null, {
          id,
          fresh: tr === fresh,
          actual: actor.facing,
          expected: directions[exit],
        })
    }
    for (const v of restored)
      if (sprite(v.row, id)?.frame !== exit) {
        issue('guard-readback-pose', v.row, { id, expected: exit })
        break
      }
    if (game) {
      const npc = save.gs.npcs.find((a) => `e${a.id}` === id)
      assert.deepEqual([npc.triggerMode, npc.triggerResume.ip], [2, 10757])
    } else {
      const state = save.world.script.behaviors.entities.s055[id]
      assert.deepEqual(state.triggerActivation, {
        kind: 'use',
        value: { on: 'interact', range: 2 },
      })
      assert.equal(state.trigger.cursor.at.stage, 'legacy-002')
    }
  }
  const counts = Object.fromEntries(
    Object.entries(chase).map(([scene, q]) => [
      scene,
      {
        beats: q.beats,
        tracks: Object.fromEntries(Object.entries(q.tracks).map(([id, p]) => [id, p.length])),
      },
    ]),
  )
  return { shared: { formation: path, turns }, turns, chase: counts }
}
const advance = 'confirm the fully drawn story page'
export function inspectGuards(ctx, source) {
  return inspectScene(ctx, source, {
    inputs: [
      ['stop-at-guard', advance],
      ['face-e935', 'ask e935'],
      ['reply-935-0', advance],
      ['face-e934', 'ask e934'],
      ['reply-934-0', advance],
      ['reply-934-0', 'ask e934'],
      ['reply-934-1', advance],
    ],
    lengths: [189, 254, 184, 2, 1, 1],
    ports: [11114, 9688],
    track: 78,
    contacts: [
      ['s057', 'e944', [162, 67, 0]],
      ['s054', 'e925', [88, 74, 0]],
      ['s055', 'e935', [105, 85, 0]],
      ['s055', 'e935', [104, 86, 0]],
      ['s055', 'e934', [104, 87, 0]],
      ['s055', 'e934', [104, 87, 0]],
    ],
    active: enabled,
    special: guardPoses,
  })
}
export async function compareGuards(game, reforge) {
  return compareSide(game, reforge, await guardSource(), inspectGuards)
}
