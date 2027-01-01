import assert from 'node:assert/strict'
import { compareSide } from './baihe-side-evidence.mjs'
import { woodBattle } from './miao-peach-battle.mjs'
import { woodCommands } from './miao-peach-commands.mjs'
import { woodLight } from './miao-peach-light.mjs'
import { woodDialogue, woodSource } from './miao-peach-lines.mjs'
import { meetingStride } from './miao-peach-meeting.mjs'
import { sceneChanges } from './miao-peach-talk.mjs'
import { touchStride } from './miao-touch-stride.mjs'
import { result } from './mountain-dialogue.mjs'
import { foot, sprite } from './story-world-frames.mjs'
import { caveStage } from './suzhou-cave-stage.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { compact, directions, member, pixel, sceneActors, windows } from './suzhou-world-draws.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

function traceOrder(ctx) {
  const { r, recording, steps, fresh, story } = ctx
  const game = r.engine === 'game'
  const restored = (game ? story.gameRestores : story.restoreCommits).length
  assert.equal(restored, Number(Boolean(fresh)))
  assert.deepEqual(
    steps.walks.map((w) => w.length),
    [1, ...(fresh ? [1] : [])],
  )
  const events = (k) => recording.events.filter((e) => e.kind === k)
  assert.deepEqual(
    events('scene-route-trigger').map((e) => [e.scene, e.owner, e.position]),
    [['s181', 'e2979', [129, 81, 0]]],
  )
  assert.deepEqual(
    events('cave-audio-gesture').map((e) => e.trusted),
    game || !restored ? [] : [true],
  )
  if (fresh) assert.deepEqual(interactiveRuns(fresh, game), [])
  for (const t of [story, fresh].filter(Boolean)) {
    if (!game) verifyWorldCadence(t)
    assert.deepEqual(
      [t.final.control, t.final.routeReady, t.final.routeDialogue, t.final.scene],
      [true, true, false, 's182'],
    )
  }
}
function image(row, mapped, aligned) {
  const actors = row.cast.map((a) => (a.id === 'e2982' ? (aligned?.get(row) ?? a) : a))
  const cast = actors.map((a) => [
    a.id,
    a.asset,
    ...a.position,
    member(a.id) ? directions[Math.floor(a.frame / 3)] : a.facing,
    member(a.id) && mapped.get(row) ? 'raised' : a.frame,
  ])
  cast.sort(([a], [b]) => a.localeCompare(b))
  return [row.world.scene, row.world.camera, cast]
}
function anchors(view, game) {
  const [cliff, well, last] = view.rooms
  const check = (room, key, points) => {
    const steps = compact(
      room.filter((v) => v.pass.actors.get(key)?.visible),
      (v) => pixel(v.pass.actors.get(key).position, game),
    )
    let n = 0
    const expected = points.map(foot)
    assert.deepEqual(steps[0], expected[0], `${key} initial`)
    for (const [x, y] of steps) if (x === expected[n]?.[0] && y === expected[n]?.[1]) n++
    assert.equal(n, points.length, `${key} waypoints`)
    assert.deepEqual(steps.at(-1), expected.at(-1), `${key} end`)
  }
  check(cliff, 'e2981', [
    [130, 83],
    [124, 83],
    [125, 83],
  ])
  check(cliff, 'e2982', [
    [134, 82],
    [130, 82],
    [126, 82],
    [125, 82],
    [123, 82],
    [124.75, 82],
  ])
  check(well, 'e2993', [
    [113, 50],
    [113, 53],
    [113, 49],
  ])
  check(last, 'e2984', [[113, 49]])
  for (const { row } of well)
    assert.deepEqual(
      [sprite(row).asset, sprite(row).position, sprite(row, 'party-member-1')],
      [2, foot([113, 48]), undefined],
    )
  const paired = (q) => [sprite(q).asset, sprite(q, 'party-member-1')?.asset]
  for (const { row } of cliff) assert.deepEqual(paired(row), [2, 5])
  for (const { row, pass } of last) {
    assert.deepEqual(paired(row), pass.actors.get('e2984').visible ? [2, undefined] : [5, 2])
    assert.deepEqual(sprite(row).position, foot([113, 48]))
  }
  assert.deepEqual([paired(last.at(-1).row), sprite(last.at(-1).row).facing], [[5, 2], 'down'])
}
function reunion(row) {
  const companion = sprite(row, 'party-member-1')
  assert.deepEqual([sprite(row).asset, sprite(row).frame], [5, 0])
  assert.deepEqual(
    [companion.asset, companion.position, companion.facing, companion.frame],
    [2, foot([114, 48]), 'down', 0],
    'L27294 second slot pose after rejoining',
  )
}
function inspect(ctx, src) {
  traceOrder(ctx)
  const holds = woodCommands(ctx, src)
  const dialogue = woodDialogue(ctx, src)
  const battle = woodBattle(ctx, src, dialogue)
  const light = woodLight(ctx, src, dialogue)
  const { story, fresh, r } = ctx
  const game = r.engine === 'game'
  const actors = sceneActors(src.scenes)
  const active = sceneChanges(ctx, src)
  const views = [story, fresh].filter(Boolean).map((trace, i) => {
    const rows = i ? ctx.reloaded : ctx.rows
    const scenes = i ? ['s182'] : ['s181', 's183', 's182']
    const parts = windows(
      rows,
      scenes.map((s) => [s, 'day']),
    )
    return caveStage(
      { ...src, game, report: r, story: trace, submissions: rows },
      trace,
      parts,
      actors,
      (id, row, pass) => active(id, row, pass, i),
    )
  })
  const visual = light(views[0])
  anchors(views[0], game)
  for (const { row } of views[0].rooms[2]) if (sprite(row).asset === 5) reunion(row)
  if (fresh) reunion(views[1].rooms[0][0].row)
  if (game) assert.equal(ctx.save.gs.partyScriptedFrame[1], 0)
  else assert.deepEqual(ctx.save.formation.frozen[1], { dcol: 1, drow: 0, dir: 'down' })
  const cliff = views[0].rooms[0]
  const { mapped, landings } = touchStride(story, game, cliff, [2, 2])
  const restored = fresh ? touchStride(fresh, game, views[1].rooms[0], []) : undefined
  if (restored) for (const [row, foot] of restored.mapped) mapped.set(row, foot)
  const { aligned, origin, early, phases } = meetingStride(story, game, cliff)
  const path = views.map((v) =>
    v.rooms.map((room) => compact(room, ({ row }) => image(row, mapped, aligned))),
  )
  const poses = dialogue.pages.map((p) =>
    image(
      ctx.rows.find((q) => q.id === p.frame),
      mapped,
    ),
  )
  const cast = views.map(({ visible, overlays }) => ({ visible, overlays }))
  return result(
    ctx,
    src.spec,
    dialogue.pages,
    { ...battle.shared, path, poses },
    {
      ...visual,
      holds,
      cast,
      landings,
      restored: restored?.landings,
      meeting: { origin, early, phases },
      battle: { pages: dialogue.battle },
    },
    [
      ...battle.witnesses,
      ...dialogue.battle.map((p, i) => ({ id: `wood-line-${i}`, frame: p.frame })),
      { id: 'return-well', frame: visual.fade.firstLight },
      ...visual.dissolves.map((d) => ({ id: `after-${d.ip}`, frame: d.last })),
    ],
  )
}
export async function compareWood(game, reforge) {
  return compareSide(game, reforge, await woodSource(), inspect)
}
