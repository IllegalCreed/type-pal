import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { bath } from './capital-bath.mjs'
import { brothel } from './capital-brothel.mjs'
import { danceSteps, hallLoops } from './capital-hall-loops.mjs'
import {
  checkStreet,
  contacts,
  door,
  marketCalls,
  marketState,
  streetActive,
  streetActors,
  streetReturn,
} from './capital-market-evidence.mjs'
import { confirm } from './mountain-dialogue.mjs'
import { verifyStreetReceipts } from './suzhou-street-receipts.mjs'
import { compact, directions, leader, pixel } from './suzhou-world-draws.mjs'
import { actorDraws, fieldCast, partyAt } from './yangzhou-field-cast.mjs'

const track = (v) => [v.first, v.last, v.scene]
function plan(spec) {
  const turns = spec.visits.map((v) => ({ ...v, at: spec.walks[v.leg].completion }))
  return spec === bath
    ? [
        door('s100', 1818, 15743, 129, 51),
        ...turns,
        door('s129', 2246, 15739, 74, 17),
        streetReturn,
      ]
    : [
        ...turns,
        door('s130', 2260, 15755, 93, 48),
        streetReturn,
        { ...door('s100', 1823, 16331, 94, 34), last: 16333 },
      ]
}
function inputs(ctx, events, runs) {
  const game = ctx.r.engine === 'game'
  const actions = [...ctx.steps.delivered].filter(([q]) => q.phase !== 'terminal-save')
  let position = 0,
    page = 0
  for (const [i, v] of events.entries()) {
    if (!v.id) continue
    const run = runs[i]
    const take = (reason) => {
      const [a, b] = actions[position++]
      assert.deepEqual([a.scene, a.reason, b.key], [v.scene, reason, game ? 'Space' : 'Enter'])
      return b.atMs
    }
    if (!v.touch) assert(take(`ask e${v.owner}`) <= run.at)
    for (let k = 0; k < v.pages; k++) {
      const at = take(confirm)
      assert.equal(ctx.r.pages[page++].id, v.id)
      assert(run.at < at && at <= run.ended)
    }
  }
  assert.equal(actions.length, position)
  assert.equal(page, ctx.r.pages.length)
  assert.deepEqual(ctx.r.before, ctx.r.after)
}

const solo = (row) => !row.cast.some((q) => q.id === 'party-member-1')
function split(_ctx, views, spec) {
  const washing = spec === bath
  const rows = views[0].rooms.flat().map((q) => q.row)
  const changes = rows.filter((q, i) => !i || solo(q) !== solo(rows[i - 1]))
  assert.deepEqual(changes.map(solo), [false, true, false])
  const [, first, last] = changes
  const alone = rows.filter(solo)
  const waiting = washing ? 'e2257' : 'e1823'
  const turn = alone.at(-1),
    pose = turn.cast.find((a) => a.id === waiting)
  const start = leader(first)
  const [scene, prior, after, face] = washing
    ? ['s129', [1024, 640], [1008, 648], 'up']
    : ['s100', [1008, 1016], [960, 1024], 'right']
  assert.deepEqual(
    [first.world.scene, start.asset, start.position, start.facing, start.frame],
    [scene, washing ? 7 : 2, prior, 'up', 6],
  )
  assert.deepEqual([last.world.scene, leader(last).position, leader(last).asset], [scene, after, 7])
  assert.deepEqual([pose.facing, pose.frame], [face, directions.indexOf(face)])
  const startTurn = alone.find((q) => q.cast.some((a) => a.id === waiting && a.facing === face))
  assert(startTurn && Math.abs(last.atMs - startTurn.atMs - 100) < 80)
  if (!washing) {
    const greet = alone.find((q) => leader(q).facing === 'down')
    assert(greet && Math.abs(greet.atMs - first.atMs - 100) < 80)
  }
  assert.deepEqual(
    views[1].rooms.flat().some((q) => solo(q.row)),
    false,
  )
  return views.map(({ rooms }) =>
    rooms.map((room) =>
      compact(room, ({ row }) => partyAt(row, solo(row) ? [washing ? 7 : 2] : [7, 2])),
    ),
  )
}

const dancers = ['e2275', 'e2276', 'e2277', 'e2278', 'e2279', 'e2280']
// The 83 steps include a stop at e2273. Search and L21117 cost one
// auto tick each in Game. Reforge animates on the actual action clock,
// including any fractional time at a step boundary. Bind every paint
// to the preceding receipt, then compare visibility at each position.
function originalSteps(story, i, steps) {
  const calls = story.causes.filter(
    (q) => q.scene === 's130' && q.phase === 'auto-step' && q.actor === 2275 + i,
  )
  assert.equal(calls.length, 85, dancers[i])
  return calls.map(({ order, before, after }, n) => {
    const phase = (n + (i % 2) * 36) % 73
    const frame = steps[Math.min(36, 1 + Math.floor(phase / 2))].frame
    assert.deepEqual(
      [before.ip, after.ip, after.frame],
      [17104 + phase, 17104 + ((phase + 1) % 73), frame],
      dancers[i],
    )
    return { order, frame }
  })
}
function dance(hall, ctx, source) {
  const { story, original } = ctx
  const steps = danceSteps(source.commands)
  const advances =
    ctx.r.engine === 'game'
      ? null
      : verifyStreetReceipts(story, hallLoops(story, JSON.parse(original), source))
  const tracks = dancers.map((id, i) =>
    advances
      ? advances
          .get(id)
          .map(({ end }) => ({ order: end.order, frame: steps[end.state.stepIndex].frame }))
      : originalSteps(story, i, steps),
  )
  const hits = new Set()
  const sequence = []
  let prior
  for (const { row, pass } of hall) {
    const visible = []
    for (const [i, id] of dancers.entries()) {
      const actor = row.cast.find((a) => a.id === id)
      if (!actor) continue
      hits.add(id)
      visible.push(id)
      const expected = tracks[i].findLast((q) => q.order < pass.order)
      assert(expected, `missing dancer receipt for ${id} at ${row.id}`)
      assert.deepEqual(
        [actor.asset, actor.facing, actor.frame],
        [439, 'down', expected.frame],
        `${id} on frame ${row.id}`,
      )
    }
    const foot = leader(row).position.join(',')
    if (foot !== prior) sequence.push(visible)
    else assert.deepEqual(visible, sequence.at(-1))
    prior = foot
  }
  assert.deepEqual([...hits].sort(), dancers)
  assert.equal(sequence.length, 84)
  return sequence
}
function locals(ctx, source, views, sources, washing) {
  const game = ctx.r.engine === 'game'
  const local = washing
    ? ['e2255', 'e2257']
    : ['e1823', 'e1826', 'e1827', 'e1828', 'e2267', 'e2273', ...dancers]
  const exceptions = new Set(['e1805', 'e1806', 'e1807', ...streetActors, ...local])
  const audit = fieldCast(views, sources, source, game, exceptions)
  const city = []
  const [entrance, hall, exit] = views[0].rooms
  for (const { rooms } of views)
    for (const room of rooms) {
      const scene = room[0].row.world.scene
      if (scene === 's100') city.push(checkStreet(room, sources, game))
      for (const id of local) {
        const actor = sources.get(scene).get(id)
        if (!actor) continue
        for (const { pass } of room)
          assert.deepEqual(pixel(pass.actors.get(id).position, game), [actor.x, actor.y])
      }
    }
  const show = (room, id) => actorDraws(room, id).map((q) => q.slice(2))
  if (washing) {
    assert.deepEqual(show(hall, 'e2255'), [
      ['down', 0],
      ['left', 1],
    ])
    assert.deepEqual(show(hall, 'e2257'), [
      ['right', 3],
      ['up', 2],
    ])
  } else {
    for (const [id, f, d] of [
      ['e1826', 3, 'right'],
      ['e1827', 0, 'down'],
      ['e1828', 1, 'left'],
    ]) {
      assert.deepEqual(show(entrance, id), [...(f === 1 ? [] : [[d, f]]), ['left', 1]])
      assert.deepEqual(show(exit, id), [['left', 1]])
    }
    assert.deepEqual(show(entrance, 'e1823'), [['up', 2]])
    assert.deepEqual(show(exit, 'e1823'), [
      ['up', 2],
      ['right', 3],
    ])
    const flash = show(hall, 'e2267')
    assert(
      flash.length > 2 &&
        flash.every(
          ([d, f], i) => d === 'down' && [0, 1].includes(f) && (!i || f !== flash[i - 1][1]),
        ),
    )
    assert.deepEqual(show(hall, 'e2273'), [
      ['left', 1],
      ['down', 0],
    ])
  }
  return { city, audit, dancers: washing ? [] : dance(hall, ctx, source) }
}

function inspect(ctx, source) {
  const { spec } = source,
    washing = spec === bath
  const events = plan(spec)
  const runs = marketCalls(ctx, source, events)
  inputs(ctx, events, runs)
  return inspectScene(ctx, source, {
    track: 53,
    lengths: washing ? [161, 4, 6, 17, 17, 3, 33, 10, 1, 1] : [83, 2, 9, 2, 41, 42, 1, 1],
    ports: washing ? [15743, 15739] : [15770, 15755],
    transferLegs: washing ? [0, 7] : [3, 5],
    scenes: ['s100', washing ? 's129' : 's130', 's100'],
    contacts: contacts(events),
    active: (id, row) => {
      if (id === (washing ? 'e2257' : 'e1823')) return solo(row)
      if (washing && id === 'e2256') return !solo(row)
      return streetActive(id)
    },
    interactions: () => runs,
    special(c, src, views, sources) {
      const path = split(c, views, spec)
      const details = locals(c, src, views, sources, washing)
      return {
        shared: { state: marketState(c), path, dancers: details.dancers },
        runs,
        city: details.city,
        audit: details.audit,
      }
    },
  })
}
export const inspectCapitalBath = inspect
export const inspectCapitalBrothel = inspect
export async function compareCapitalBath(g, r) {
  return compareSide(g, r, await sideSource(bath, bath.visits.map(track)), inspect)
}
export async function compareCapitalBrothel(g, r) {
  return compareSide(g, r, await sideSource(brothel, brothel.visits.map(track)), inspect)
}
