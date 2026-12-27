import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { destination, quadrant } from './suzhou-city-paths.mjs'
import { compact, directions, pixel } from './suzhou-world-draws.mjs'
import { actorDraws, fieldCast, partyAt } from './yangzhou-field-cast.mjs'
import { gates } from './yangzhou-gates.mjs'
import { guests } from './yangzhou-guests.mjs'
import { visitContacts, visitRuns } from './yangzhou-visit-calls.mjs'

const confirm = 'confirm the fully drawn story page'
const hall = new Map([
  ['e1732', false],
  ['e1733', false],
  ['e1734', false],
  ['e1738', false],
  ['e1735', true],
  ['e1736', true],
  ['e1737', true],
  ['e1784', true],
])
const inn = {
  inputs: [
    ['face-lady', 'ask e1784'],
    ['lady-explains', confirm],
    ['lady-explains', 'ask e1784'],
    ['lady-dismisses', confirm],
    ['merchant-door', 'open e1751'],
    ['face-merchant', 'ask e1782'],
    ['merchant-stranded', confirm],
    ['merchant-stranded', 'ask e1782'],
    ['merchant-worried', confirm],
  ],
  lengths: [6, 12, 13, 11, 2, 6],
  scenes: ['s093', 's097', 's093', 's097'],
  ports: [13127, 13119, 13115],
  transferLegs: [0, 2, 4],
  active: (id) => hall.get(id),
}
const town = {
  inputs: [
    ['face-maid', 'ask e1649'],
    ['lady-away', confirm],
    ['north-gate', 'ask e1599'],
    ['city-closed', confirm],
    ['prison-guard', 'ask e1584'],
    ['guard-denial', confirm],
    ['prison-constable', 'ask e1583'],
    ['constable-denial', confirm],
    ['court-denial', confirm],
  ],
  lengths: [2, 64, 60, 14, 16, 34, 37, 3, 65],
  scenes: ['s093', 's082', 's084', 's089', 's084'],
  ports: [12986, 12966, 13087, 13099],
  transferLegs: [0, 1, 2, 4],
  active: () => undefined,
}

function expectPose(room, id, x, y, frames) {
  const draws = actorDraws(room, id)
  assert.deepEqual(
    draws,
    frames.map(([facing, frame]) => [x, y, facing, frame]),
    id,
  )
  return draws
}

const patrols = new Map([
  [1585, [13368, 13379]],
  [1588, [13381, 13399]],
  [1605, [15245, 15259]],
  [1606, [15245, 15259]],
])
// Build directed steps from each original slow-walk instruction. The
// two guards wait and turn on the spot at different times. Watch every
// committed movement, including the portion outside the viewport.
function northPatrol(room, game, actor, commands) {
  const id = `e${actor.id}`
  const [start, end] = patrols.get(actor.id)
  assert.equal(actor.autoLabel, `L_${start}`)
  const moves = []
  let pos = [actor.x, actor.y]
  const loop = commands[end].resetTo === start
  let restart = 0
  for (let pass = 0; pass < (loop ? 2 : 1); pass++) {
    if (pass) restart = moves.length
    for (let i = start; i < end; i++) {
      const c = commands[i]
      if (c.opcode !== 17) continue
      const goal = destination(c.operands)
      while (!same(pos, goal)) {
        const dx = goal[0] - pos[0],
          dy = goal[1] - pos[1]
        assert(Math.abs(dx) === 2 * Math.abs(dy) && dx % 4 === 0, id)
        const to = [pos[0] + Math.sign(dx) * 4, pos[1] + Math.sign(dy) * 2]
        moves.push([pos, to, directions[quadrant(dx, dy)]])
        pos = to
      }
    }
  }
  let prior,
    next,
    count = 0
  for (const { row, pass } of room) {
    const state = pass.actors.get(id)
    const at = pixel(state.position, game)
    if (!prior) {
      next = moves.flatMap(([from], i) => (same(at, from) ? [i] : []))
      assert(next.length || same(at, pos), id)
    } else if (!same(prior, at)) {
      next = next.flatMap((i) => {
        const j = i === moves.length && loop ? restart : i
        return same(moves[j], [prior, at, state.facing]) ? [j + 1] : []
      })
      assert(next.length, `${id} stride ${prior} to ${at} at ${row.id}`)
      count++
    }
    prior = at
    const paint = row.cast.find((v) => v.id === id)
    if (paint)
      assert.deepEqual(
        [paint.facing, Math.floor(paint.frame / 3)],
        [state.facing, directions.indexOf(state.facing)],
      )
  }
  if (room.at(-1).pass.tick - room[0].pass.tick > 50) assert(count, `frozen ${id}`)
  return count
}

function checkRooms({ r, fresh, rows }, views, party, source, actors) {
  const game = r.engine === 'game'
  const [opening, lady, corridor, merchant] = views[0].rooms
  const cast = new Set([...hall.keys(), 'e1751', 'e1752', 'e1753', 'e1754', 'e1782'])
  const moving = fieldCast(views, actors, source, game, cast)
  for (const [i, n] of [1735, 1736, 1737].entries()) {
    const [x, y] = [
      [624, 536],
      [688, 584],
      [640, 560],
    ][i]
    expectPose(opening, `e${n}`, x, y, [['down', 2]])
  }
  for (const [i, n] of [1751, 1752].entries()) {
    expectPose(opening, `e${n}`, 1024 + i * 16, 624 + i * 8, [['down', 0]])
    expectPose(corridor, `e${n}`, 1024 + i * 16, 624 + i * 8, [
      ['down', 0],
      ['down', 1],
    ])
    for (const room of [opening, corridor])
      expectPose(room, `e${n + 2}`, 864 + i * 16, 544 + i * 8, [['down', 1]])
  }
  const woman = expectPose(lady, 'e1784', 528, 1160, [
    ['up', 6],
    ['down', 0],
    ['up', 6],
    ['down', 0],
    ['up', 6],
  ])
  const dealer = expectPose(merchant, 'e1782', 1392, 376, [
    ['down', 0],
    ['right', 9],
  ])
  if (fresh) expectPose(views[1].rooms[0], 'e1782', 1392, 376, [['right', 9]])
  for (const [i, p] of r.pages.entries()) {
    const picture = rows.find((q) => q.id === p.sampledFrame)
    const npc = picture.cast.find((a) => a.id === (i < 2 ? 'e1784' : 'e1782'))
    assert.deepEqual([npc.facing, npc.frame], i < 2 ? ['down', 0] : ['right', 9])
  }
  assert.deepEqual(
    party.map((q) => q.length),
    [7, 26, 14, 8, ...(fresh ? [2] : [])],
  )
  return { moving, figures: { woman, dealer } }
}

function checkGates({ r, fresh, rows }, views, party, source, actors) {
  const game = r.engine === 'game'
  const [, , , house, street] = views[0].rooms
  const cast = new Set(['e1649', 'e1583', 'e1591', ...[...patrols.keys()].map((n) => `e${n}`)])
  const moving = fieldCast(views, actors, source, game, cast)
  const north = views.flatMap((v) =>
    v.rooms
      .filter((q) => q[0].pass.scene === 's084')
      .map((q) =>
        [...patrols.keys()].map((n) =>
          northPatrol(q, game, actors.get('s084').get(`e${n}`), source.commands),
        ),
      ),
  )
  const maid = expectPose(house, 'e1649', 1056, 1104, [
    ['up', 6],
    ['down', 0],
  ])
  const jail = expectPose(street, 'e1583', 1392, 952, [
    ['down', 0],
    ['left', 3],
    ['down', 0],
  ])
  const court = expectPose(street, 'e1591', 496, 904, [
    ['down', 0],
    ['right', 3],
    ['down', 0],
  ])
  if (fresh) expectPose(views[1].rooms[0], 'e1591', 496, 904, [['down', 0]])
  const people = [
    ['e1649', 'down', 0],
    ['e1599', 'down', 0],
    ['e1584', 'left', 1],
    ['e1583', 'left', 3],
    ['e1591', 'right', 3],
  ]
  for (const [i, p] of r.pages.entries()) {
    const picture = rows.find((q) => q.id === p.sampledFrame)
    const [id, ...expected] = people[i]
    const npc = picture.cast.find((a) => a.id === id)
    assert.deepEqual([npc.facing, npc.frame], expected)
  }
  // L13014 teleports before the first L13015 running step. Some paint
  // submissions share both effects. Verify the transient exact placement
  // and both neighbours before normalising the two sampled sequences.
  const exit = party[4]
  const origin = [
    [560, 920, 'up'],
    [512, 944, 'up'],
  ]
  const teleport = [
    [544, 912, 'up'],
    [528, 920, 'up'],
  ]
  const first = [
    [528, 920, 'down'],
    [528, 920, 'up'],
  ]
  const end = [
    [512, 928, 'down'],
    [528, 920, 'up'],
  ]
  const stamped = same(exit.at(-3), teleport)
  assert.deepEqual(exit.slice(stamped ? -4 : -3), [
    origin,
    ...(stamped ? [teleport] : []),
    first,
    end,
  ])
  if (stamped) exit.splice(-3, 1)
  assert.deepEqual(
    party.map((q) => q.length),
    [3, 65, 61, 31, 143, ...(fresh ? [2] : [])],
  )
  return { moving, north, stamped, figures: { maid, jail, court } }
}

export function inspectVisits(ctx, source) {
  const spec = source.spec
  const guest = spec.fragment === '067-guests'
  const check = guest ? inn : town
  return inspectScene(ctx, source, {
    ...check,
    track: 54,
    contacts: visitContacts(spec.fragment),
    lengths: [...check.lengths, ...(ctx.fresh ? [1] : [])],
    special(c, src, views, actors) {
      const runs = visitRuns(c, src)
      const party = views.flatMap((v) =>
        v.rooms.map((room) => compact(room, ({ row }) => partyAt(row))),
      )
      const { figures, ...observed } = (guest ? checkRooms : checkGates)(
        c,
        views,
        party,
        src,
        actors,
      )
      return { shared: { figures, party, kit: c.r.after }, runs, ...observed }
    },
  })
}
export const visitSource = (spec) =>
  sideSource(
    spec,
    spec.visits.map((v) => [v.first, v.last, v.scene]),
  )
export const compareGuests = async (g, r) =>
  compareSide(g, r, await visitSource(guests), inspectVisits)
export const compareGates = async (g, r) =>
  compareSide(g, r, await visitSource(gates), inspectVisits)
