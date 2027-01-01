import assert from 'node:assert/strict'
import { hasInk } from './story-world-frames.mjs'
import { changeRows, leader } from './suzhou-world-draws.mjs'
import { partyAt } from './yangzhou-field-cast.mjs'

const runners = ['e3302', 'e3303', 'e3304']
const find = (q, id) => q.cast.find((a) => a.id === id)
export function arrivals(story) {
  const guests = new Map()
  for (const id of runners) {
    const cues = story.events.filter(
      (e) => e.kind === 'actor' && e.id === id && e.before && e.before.visible !== e.state.visible,
    )
    assert.deepEqual(
      cues.map((e) => e.state.visible),
      [true, false],
      id,
    )
    guests.set(
      id,
      cues.map((q) => q.order),
    )
  }
  return (id, order) => {
    if (!guests.has(id)) return undefined
    const [show, hide] = guests.get(id)
    return order > show && order < hide
  }
}

function beat(rows, i, ms) {
  const q = rows[i]
  assert(Math.abs(rows[i + 1].atMs - q.atMs - ms) < 60, `interval after ${q.id}`)
}

// Three independent copies of L26111. This is a finite background
// movement which can outlive the foreground dialogue and player lock.
export function runnerProgram(ctx, commands, id) {
  assert(runners.includes(id))
  const game = ctx.r.engine === 'game',
    actor = Number(id.slice(1))
  const actual = ctx.story.causes.filter(
    (q) =>
      q.phase === 'command' &&
      (game
        ? q.channel === 'auto' && q.actor === actor
        : q.occurrence.timing === 'auto' && q.occurrence.self?.entity === id),
  )
  const ips = Array.from({ length: 14 }, (_, i) => 26111 + i)
  const target = { scene: 's192', entity: id }
  const expected = [{ kind: 'wait', ms: 100 }]
  for (const ip of ips) {
    const c = commands[ip]
    if (ip === 26115) {
      assert.equal(c.op, 'end')
      continue
    }
    if (ip === 26124) {
      assert.deepEqual([c.opcode, ...c.operands], [73, 65535, 0, 0])
      expected.push({ kind: 'setEntityState', target, state: 0 })
      continue
    }
    const dy = ip < 26115 ? 4 : 8
    assert.deepEqual([c.opcode, ...c.operands], [125, 65535, 65536 - 2 * dy, dy])
    expected.push(
      { kind: 'nudgeEntity', target, dx: -2 * dy, dy },
      { kind: 'wait', ms: ip === 26114 ? 200 : 100 },
    )
  }
  if (game)
    assert.deepEqual(
      actual.map((q) => [q.ip, q.command]),
      ips.map((ip) => [ip, commands[ip]]),
    )
  else {
    const path = actual.map((q) => q.occurrence.command)
    assert.deepEqual(
      path.filter((q) => q.kind !== 'leaf').map((q) => [q.kind, q.count]),
      [
        ['repeat', 3],
        ['repeat', 8],
      ],
    )
    assert.deepEqual(
      path.filter((q) => q.kind === 'leaf').map((q) => q.command),
      expected,
    )
  }
  return { id, first: actual[0].order, last: actual.at(-1).order, steps: 12 }
}

function crossing(ctx, id, call) {
  const pose = (q) => {
    const a = find(q, id)
    if (!a) return null
    assert.deepEqual([a.asset, a.facing], [447, 'down'])
    return [...a.position, a.frame]
  }
  const path = changeRows(ctx.rows, pose)
  const expected = [null, [768, 640, 0]]
  for (let i = 1; i <= 12; i++) {
    const dx = i <= 4 ? i * 8 : 32 + (i - 4) * 16
    expected.push([768 - dx, 640 + dx / 2, 0])
  }
  expected.push(null)
  assert.deepEqual(path.map(pose), expected, id)
  // L26107 reveals the last runner one beat after frame 15. The
  // leader faces right for four more beats before turning down.
  if (id === 'e3304') beat([call, path[1]], 0, 100)
  else assert.equal(path[1].id, call.id, `${id} enters on cue`)
  if (id !== 'e3302') beat(path, 1, 100)
  for (let i = 2; i < 14; i++) beat(path, i, i === 5 ? 200 : 100)
  assert(Math.abs(path[14].atMs - path[2].atMs - 1300) < 100)
  return { id, expected, frames: path.map((q) => q.id) }
}

export function troop(ctx, src, pages) {
  const { rows } = ctx
  const pose = (q) => {
    const a = find(q, src.spec.actor)
    const [[x, y, facing]] = partyAt(q, [2])
    assert.deepEqual([x, y, a.position, a.asset, a.facing], [720, 664, [736, 656], 447, 'down'])
    assert.equal(leader(q).frame % 3, 0)
    return [a.frame, facing]
  }
  const start = rows.findIndex((q) => q.id === pages[0].frame)
  assert(start >= 0)
  const path = changeRows(rows.slice(start), pose)
  const expected = [5, 4, 3, 4, 3, 4, 3, 9, 10, 11, 12, 13, 14, 15, 15].map((f, i) => [
    f,
    i === 14 ? 'down' : i === 13 ? 'right' : 'up',
  ])
  assert.deepEqual(path.map(pose), expected)
  for (const [i, q] of path.entries()) {
    if ((i > 0 && i < 6) || i >= 7) assert(!hasInk(q), `old text at ${q.id}`)
    if (i >= 1 && i < 6) beat(path, i, 200)
    if (i >= 8 && i < 14) beat(path, i, i === 13 ? 500 : 100)
  }
  assert.deepEqual(
    pages.map((p) => pose(rows.find((q) => q.id === p.frame))[0]),
    [5, 5, 3, 3, 9],
  )
  const guests = runners.map((id, i) => crossing(ctx, id, [path[7], path[11], path[13]][i]))
  const programs = runners.map((id) => runnerProgram(ctx, src.commands, id))
  const [one, two, three] = guests
  assert.equal(one.frames[2], path[9].id)
  assert.equal(two.frames[2], path[12].id)
  assert.equal(three.frames[1], one.frames[6])
  return {
    path: { expected, guests: guests.map((x) => x.expected) },
    frames: { programs, host: path.map((q) => q.id), guests: guests.map((x) => x.frames) },
  }
}
