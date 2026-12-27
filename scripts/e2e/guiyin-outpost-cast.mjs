import assert from 'node:assert/strict'
import { formation } from './jade-gate-party.mjs'
import { dialogueCursorIssue } from './rendered-dialogue-comparison.mjs'
import { asset, compact, sprite } from './story-world-frames.mjs'
import { caveStage } from './suzhou-cave-stage.mjs'
import { suzhouPrevious } from './suzhou-stage-entry.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { directions, pixel, sceneActors, windows } from './suzhou-world-draws.mjs'

const sentries = [
  ['e934', [240, 1528], 2],
  ['e935', [272, 1512], 3],
]
const crew = ['party', 'party-member-1', 'party-member-2']

function stage(ctx, source, trace, rows, resumedAt) {
  const { r } = ctx
  const game = r.engine === 'game'
  for (const q of rows) {
    assert.equal(dialogueCursorIssue(q, q.marks), null, `dialogue cursor at ${q.id}`)
    assert(!q.cinematic && !q.black && !q.fading && !q.effects.held)
    assert(!q.effects.dither && !q.effects.wave && !q.effects.shake)
    assert.equal(asset(q.effects.music), 78)
    if (q.effects.battle || q.id >= resumedAt)
      assert.deepEqual(
        [q.slots, q.marks, q.dialogueWait],
        [[], [], null],
        `residual dialogue at ${q.id}`,
      )
    if (q.effects.battle) {
      assert(!q.lit && !q.world)
      continue
    }
    assert(q.lit && !q.backdropBlack)
    if (game) assert.deepEqual([q.effects.paletteNumber, q.effects.nightPalette], [0, false])
    else assert.deepEqual(q.effects.tint, [255, 255, 255])
  }
  return caveStage(
    { ...source, game, report: r, story: trace },
    trace,
    windows(rows, [['s055', 'day']]),
    sceneActors(source.scenes),
    (id, row) => id === 'e931' || row.id < resumedAt,
  )
}

// Preserve the party trail across the battle and the independent readback.
// Look behind at the actual submitted steps, including blocked diagonals.
function route(ctx, source, views, resumedAt) {
  const game = ctx.r.engine === 'game'
  const path = []
  const terrain = source.terrain[source.scenes.s055.mapNum]
  const origin = pixel(ctx.steps.walks[0][0].from, game)
  let dir = 0,
    rear = 0
  let points = [0, 1, 2].map((n) => [origin[0] + 16 * n, origin[1] - 8 * n])
  const history = [{ pos: origin, dir }]
  for (const [i, { rooms }] of views.entries()) {
    const trace = i ? ctx.fresh : ctx.story
    const events = Map.groupBy(
      trace.events.filter((e) => e.kind === 'actor'),
      (e) => e.id,
    )
    const steps = ctx.steps.walks[i]
    let k = 0
    for (const { row, pass } of rooms[0]) {
      if (steps[k]?.order <= pass.order) {
        const step = steps[k++]
        dir = directions.indexOf(step.key.slice(5).toLowerCase())
        history.push({ pos: pixel(step.to, game), dir })
        ;[points, rear] = formation(history, terrain, pass, game, events)
        path.push([points, dir, rear])
      }
      const actors = crew.map((id) => sprite(row, id))
      const foot = actors[0].frame % 3
      if (!k || (!i && (row.id >= resumedAt || row.slots.length)))
        assert.equal(foot, 0, `step held at ${row.id}`)
      assert.deepEqual(
        actors.map((a) => [a.asset, a.position, a.facing, a.frame]),
        points.map((p, n) => {
          const axis = n ? rear : dir
          return [[2, 3, 7][n], p, directions[axis], axis * 3 + foot]
        }),
        `guard approach formation ${row.id}`,
      )
    }
    assert.equal(k, steps.length)
  }
  return path
}

// No load or simulation tick intervenes at a live boundary. Compare the
// entire native roster, including off-camera actors and rendered frames.
function checkEntry({ story, r }) {
  const previous = suzhouPrevious(story)
  assert.equal(Boolean(previous), r.mode === 'continuous')
  if (!previous) return
  const initial = story.events.filter((e) => e.kind === 'actor' && e.before === null)
  const actors = previous.final.actors
  assert.equal(initial.length, Object.keys(actors).length)
  assert.deepEqual(
    Object.fromEntries(initial.map((e) => [e.id, e.state])),
    actors,
    'outpost roster changed across the live boundary',
  )
}

function guardState(ctx, seen, resumedAt) {
  const { story, fresh, save, steps } = ctx
  const game = ctx.r.engine === 'game'
  checkEntry(ctx)
  const poses = (id) => story.events.filter((e) => e.kind === 'actor' && e.id === id)
  const turn = poses('e935').find((e) => e.state.facing === 'right')
  const last = steps.walks[0].at(-1)
  assert(turn?.order > last.order, 'e935 must turn on contact')
  const orders = []
  for (const [id, p, dir] of sentries) {
    const changes = poses(id).map(({ state: q }) => {
      if (!game) assert.equal(q.frame, q.frameRendered ?? 0)
      return [pixel(q.position, game), q.facing, q.visible, q.state, q.sprite, q.frame]
    })
    const facing = directions[dir]
    // On a live entry Reforge already drew the stationary guard facing up
    // in 054. Only a restore initializes him again at local frame zero.
    // The other guard always turns from down to right on contact.
    const carried = !game && ctx.r.mode === 'continuous' && id === 'e934'
    const pose = (frame, visible = true) => [p, facing, visible, visible ? 2 : 0, 341, frame]
    assert.deepEqual(
      compact(changes),
      [
        ...(id === 'e935' ? [[p, 'down', true, 2, 341, 0]] : []),
        ...(!carried ? [pose(0)] : []),
        ...(!game ? [pose(dir), pose(dir, false)] : []),
        pose(0, false),
      ],
      `guard state ${id}`,
    )
    const gone = poses(id).find((e) => e.state.state === 0)
    orders.push(gone.order)
    for (const trace of fresh ? [story, fresh] : [story]) {
      const a = trace.final.actors[id]
      assert.deepEqual(
        [pixel(a.position, game), a.facing, a.visible, a.state, a.sprite, a.frame],
        [p, facing, false, 0, 341, 0],
      )
    }
    if (game) {
      const q = save.gs.npcs.find((a) => `e${a.id}` === id)
      assert.deepEqual(
        [q.x, q.y, q.facing, q.sState, q.triggerLabel, q.triggerMode],
        [...p, facing, 0, 'L_10805', 6],
      )
    } else {
      const phase = save.world.script
      assert.deepEqual(
        [
          phase.entityState.s055[id],
          save.sceneRuntime.s055.entities[id].facing,
          phase.behaviors.entities.s055[id].trigger.selection,
        ],
        [0, facing, { kind: 'use', value: 'legacy-001' }],
      )
    }
  }
  const first = seen[0].rooms[0]
  const lastLive = first.findLast(({ row }) => row.id < resumedAt)
  const released = first.find(({ row }) => row.id >= resumedAt)
  assert(
    lastLive.pass.order < orders[0] && orders[0] < orders[1] && orders[1] < released.pass.order,
    'guard removal order',
  )
  for (const [i, view] of seen.entries()) {
    for (const v of view.rooms[0]) {
      checkPose(v, game, 'e931', [1472, 1536], 0, 0)
      if (i || v.row.id >= resumedAt) continue
      for (const [id, p, dir] of sentries) {
        const expected = id === 'e935' && v.pass.order < turn.order ? 0 : dir
        checkPose(v, game, id, p, expected, expected)
      }
    }
  }
  const pair = first.map(({ row }) => sentries.map(([id]) => sprite(row, id)?.frame ?? null))
  const turns = compact(pair)
  assert.deepEqual(turns, [
    [null, null],
    [null, 0],
    [2, 0],
    [2, 3],
    [null, null],
  ])
  const turned = first.find(({ row }) => sprite(row, 'e935')?.frame === 3)
  assert(turned.row.id < first.find(({ row }) => row.slots.length).row.id, 'unpainted e935 turn')
  for (const { row } of first)
    if (row.slots.length)
      assert.deepEqual(
        sentries.map(([id]) => sprite(row, id)?.frame),
        [2, 3],
      )
  return { turns, orders, turnFrame: turned.row.id, resumeFrame: released.row.id }
}

export function outpostCast(ctx, source) {
  const { rows, story, fresh, reloaded } = ctx
  assert.deepEqual(compact(rows.map((q) => q.effects.battle)), [false, true, false])
  const resumedAt = rows.findLast((q) => q.effects.battle).id + 1
  const views = [stage(ctx, source, story, rows, resumedAt)]
  if (fresh) {
    assert(reloaded.every((q) => !q.effects.battle))
    views.push(stage(ctx, source, fresh, reloaded, 0))
  }
  const { turns, ...timing } = guardState(ctx, views, resumedAt)
  const formationPath = route(ctx, source, views, resumedAt)
  return {
    formation: formationPath,
    turns,
    timing,
    counts: views.map(({ visible, overlays }) => ({ visible, overlays })),
  }
}
