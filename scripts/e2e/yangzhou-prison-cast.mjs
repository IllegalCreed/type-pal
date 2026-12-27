import assert from 'node:assert/strict'
import { changeRows, compact, renderPasses } from './suzhou-world-draws.mjs'
import { actorDraws, partyAt } from './yangzhou-field-cast.mjs'

function walkGuard(room, id, x, y, dx, dy, sheets) {
  const draws = actorDraws(room, id)
  const steps = compact(draws, (q) => q.slice(0, 2))
  assert.deepEqual(
    steps,
    Array.from({ length: 5 }, (_, i) => [x + i * dx, y + i * dy]),
    `${id} sidestep`,
  )
  for (const [sx, sy, d, f] of draws) {
    const at = (sx - x) / dx
    assert.equal(sy, y + at * dy)
    assert.equal(['down', 'left', 'up', 'right'][Math.floor(f / sheets)], d, id)
    if (at > 0 && at < 4) assert.equal(d, dy < 0 ? 'up' : 'down')
  }
  return draws
}

function passage(room, useParty, x, y, offsets) {
  const rows = changeRows(room, ({ row }) => useParty(row)[0].slice(0, 2))
  const start = rows.findIndex(({ row }) => useParty(row)[0][0] === x && useParty(row)[0][1] === y)
  assert(start >= 0)
  const evidence = []
  let delta = 0
  for (const [j, amount] of offsets.entries()) {
    delta += amount
    const row = rows[start + j + 1].row
    assert.deepEqual(useParty(row)[0], [x - delta, y + delta, 'down'], `stairs ${j}`)
    if (j > 0)
      assert(Math.abs(row.atMs - rows[start + 1].row.atMs - j * 100) < 90, `nudge timing ${j}`)
    evidence.push(row.id)
  }
  return evidence
}

function pose(owner, id, offset) {
  if (owner === 1615) return [928, 544, 'down', 0]
  if (owner === 1583) return id === 'outer-again' ? [1408, 944, 'left', 3] : [1392, 952, 'left', 3]
  if (owner === 1682) return [928, 1328, 'up', 2]
  if (owner === 1681) return [288, 1408, 'down', 0]
  assert.equal(owner, 1680)
  return [288, 1408, ...(offset === 1 || offset === 2 ? ['up', 2] : ['down', 0])]
}

// L15454 returns control without restoring her pose. L35639 owns the
// next turn. Its first update can fall on either side of the final paint.
export function thiefRelease(jail, story, page, game) {
  const tail = jail.filter(({ row }) => row.id >= page.sampledFrame)
  assert.equal(tail[0]?.row.id, page.sampledFrame)
  const submit = story.inputs.find((q) => q.type === 'keydown' && q.atMs >= page.atMs)
  assert.equal(submit?.key, game ? 'Space' : 'Enter')
  const events = story.causes.filter(
    (q) =>
      q.order > submit.order &&
      q.scene === 's091' &&
      (game ? q.actor === 1681 : q.occurrence?.self?.entity === 'e1681'),
  )
  const turn = events.find((q) => {
    if (q.phase !== 'command') return false
    if (game) return q.channel === 'auto' && q.ip === 35639
    return (
      q.occurrence.timing === 'auto' && q.occurrence.command.command?.kind === 'setEntityFacing'
    )
  })
  if (!game && turn) {
    const release = events.find(
      (q) => q.phase === 'run-ended' && q.occurrence.timing === 'interactive',
    )
    assert(release && release.order < turn.order)
    const target = { scene: 's091', entity: 'e1681' }
    assert.deepEqual(release.occurrence.command.command, { kind: 'releaseEntity', target })
    assert.deepEqual(turn.occurrence.command.command, {
      kind: 'setEntityFacing',
      target,
      facing: 'right',
    })
  }
  const pass = renderPasses(story)
  let first = null
  for (const { row } of tail) {
    const returned = turn && pass(row).order > turn.order
    const pose = returned ? ['right', 9] : ['down', 0]
    assert.deepEqual(
      actorDraws([{ row }], 'e1681'),
      [[288, 1408, ...pose]],
      `e1681 release ${row.id}`,
    )
    if (returned) first ??= row.id
  }
  return { submit: submit.order, turn: turn?.order ?? null, first, frames: tail.length }
}

export function prisonCast({ r, rows, story }, source, views) {
  const { thief, spec } = source
  const [street, hall, jail] = views[0].rooms.slice(thief ? 1 : 0)
  if (thief) {
    const court = views[0].rooms[0]
    assert.deepEqual(actorDraws(court, 'e1543'), [[1440, 1024, 'right', 3]])
    assert.deepEqual(actorDraws(court, 'e1544'), [[1472, 1008, 'right', 3]])
  }
  const useParty = (row) => partyAt(row, thief ? [2, 7] : [2])
  const party = views.flatMap((v) =>
    v.rooms.map((room) => compact(room, ({ row }) => useParty(row))),
  )
  const corner = street.filter(({ row }) => {
    const [x, y] = useParty(row)[0]
    return x === 1616 && y === 1064
  })
  const patrol = actorDraws(corner, 'e1585')
  assert(
    patrol.some(([x, y]) => x === 1664 && y === 992),
    'e1585 must reach the far turn before entering',
  )
  const guard = walkGuard(street, 'e1583', 1392, 952, 4, -2, 3)
  const guard2 = walkGuard(street, 'e1584', 1376, 960, -4, 2, 1)
  if (!thief) {
    const [decline, pay] = r.choices
    const reset = street.filter(
      ({ row }) => row.atMs >= decline.endedAt && row.atMs < pay.startedAt,
    )
    assert.deepEqual(guard.slice(0, 4), [
      [1392, 952, 'down', 0],
      [1392, 952, 'left', 3],
      [1392, 952, 'down', 0],
      [1392, 952, 'left', 3],
    ])
    assert.deepEqual(actorDraws(reset, 'e1583').at(-1), guard[2], 'guard before second question')
  }
  assert.deepEqual(guard.slice(-3), [
    [1408, 944, 'right', 9],
    [1408, 944, 'down', 0],
    [1408, 944, 'left', 3],
  ])
  assert.deepEqual(guard2.slice(-2), [
    [1360, 968, 'right', 3],
    [1360, 968, 'up', 2],
  ])
  const steps = [
    passage(hall, useParty, 432, 1576, [8, 8, 8, 8]),
    passage(
      jail,
      useParty,
      1616,
      1256,
      Array.from({ length: 24 }, (_, i) => (i % 2 ? 6 : 10)),
    ),
  ]
  const witnesses = []
  let page = 0
  for (const t of spec.visits) {
    for (let j = 0; j < t.pages; j++) {
      const frame = r.pages[page++].sampledFrame
      const sample = rows.find((q) => q.id === frame)
      const id = `e${t.owner}`
      const face = sample.cast.find((q) => q.id === id)
      assert(face, `${t.id} actor at ${sample.id}`)
      const draw = [...face.position, face.facing, face.frame]
      assert.deepEqual(draw, pose(t.owner, t.id, j), `${t.id} pose ${j}`)
      witnesses.push(draw)
    }
  }
  const cell = `e${thief ? 1681 : 1680}`
  const last = r.pages.at(-1)
  const release = thief ? thiefRelease(jail, story, last, r.engine === 'game') : undefined
  const prisoner = actorDraws(
    thief ? jail.filter(({ row }) => row.id <= last.sampledFrame) : jail,
    cell,
  )
  const desk = actorDraws(jail, 'e1682')
  assert.deepEqual(desk, [
    [928, 1328, 'down', 0],
    [928, 1328, 'up', 2],
  ])
  assert.deepEqual(
    prisoner,
    thief
      ? [
          [288, 1408, 'right', 9],
          // L15454 ends the conversation without turning her back.
          [288, 1408, 'down', 0],
        ]
      : [
          [288, 1408, 'right', 3],
          [288, 1408, 'down', 0],
          [288, 1408, 'up', 2],
          [288, 1408, 'down', 0],
          [288, 1408, 'up', 2],
        ],
  )
  if (views[1]) {
    // On restore the recurring L35639 facing command has control again.
    if (thief) {
      const turn = source.commands[35639]
      assert.deepEqual([turn.opcode, turn.operands], [15, [3, 0, 0]])
    }
    assert.deepEqual(actorDraws(views[1].rooms[0], cell), [thief ? prisoner[0] : prisoner.at(-1)])
  }
  return { release, figures: { prisoner, desk, guard, guard2, witnesses }, party, stairs: steps }
}
