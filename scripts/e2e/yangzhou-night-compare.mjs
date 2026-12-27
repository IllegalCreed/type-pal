import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { asset } from './story-world-frames.mjs'
import { caveTransfers } from './suzhou-cave-stage.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { blackoutWindows, changeRows, compact, leader } from './suzhou-world-draws.mjs'
import { actorDraws, partyAt } from './yangzhou-field-cast.mjs'
import { night } from './yangzhou-night.mjs'

export function innDay(id) {
  const n = Number(id.slice(1))
  if (n >= 1732 && n <= 1738) return n >= 1735 && n <= 1737
  if (n === 1784 || n === 1785) return true
}

export function changesFor({ story }, expected, rest) {
  const steps = new Map()
  for (const [id, sequence] of Object.entries(expected)) {
    const commits = story.events.filter(
      (e) =>
        e.kind === 'actor' &&
        e.id === id &&
        e.state &&
        e.source !== 'commit:scene-materialization' &&
        e.source.startsWith('commit:'),
    )
    const ready = commits.findIndex(
      (e) => e.source === 'commit:scene-ready' || e.source === 'commit:scene-materialized',
    )
    const events = changeRows(commits.slice(Math.max(0, ready)), (e) => e.state.visible)
    if (events[0]?.state.visible === sequence[0]) events.shift()
    assert.deepEqual(
      events.map((e) => e.state.visible),
      sequence.slice(1),
      id,
    )
    steps.set(id, events)
  }
  return (id, row, pass, reloaded) => {
    const sequence = expected[id]
    if (!sequence) return rest(id, row, pass, reloaded)
    if (reloaded) return sequence.at(-1)
    return sequence[steps.get(id).filter((e) => e.order < pass.order).length]
  }
}

function bedtime(config, rows, scenes, ports) {
  const cuts = blackoutWindows(rows)
  assert.equal(cuts.length, 2)
  const { from, firstBlack, end, to } = cuts[1]
  const { masked, fades } = caveTransfers(config, rows.slice(0, from), scenes, ports)
  const outMs = rows[firstBlack].atMs - rows[from].atMs,
    inMs = rows[to + 1].atMs - rows[end + 1].atMs
  assert(
    Math.abs(outMs - 1200) < 100 &&
      Math.abs(inMs - 600) < 100 &&
      rows[end + 1].atMs - rows[firstBlack].atMs < 500,
  )
  for (let i = from - 1; i <= to + 1; i++) {
    const row = rows[i],
      leaving = i < firstBlack
    assert.deepEqual([row.slots, row.marks], [[], []])
    if (i >= from && i <= to) masked.add(row)
    if (row.black) {
      if (!config.game) {
        const previous = rows[i - 1],
          phase = row.world.ambience
        assert(!row.effects.held && row.painted)
        if (phase === 'day') {
          assert.equal(previous.world.ambience, 'day')
          assert.deepEqual([row.world.camera, row.cast], [[368, 360], rows[from - 1].cast])
        } else {
          assert.equal(phase, 'night')
          assert.deepEqual([row.world.camera, row.cast], [[352, 368], rows[to + 1].cast])
        }
      }
      continue
    }
    const ref = rows[leaving ? from - 1 : to + 1]
    assert.deepEqual(
      [row.world.scene, row.world.camera, row.cast],
      ['s097', leaving ? [368, 360] : [352, 368], ref.cast],
      `bedside fade ${row.id}`,
    )
    if (!masked.has(row)) continue
    if (config.game) assert.equal(row.effects.paletteFade, leaving ? 'out' : 'in')
    else {
      const old = rows[i - 1].effects.paletteFade,
        v = row.effects.paletteFade
      assert(leaving ? v > old : v < old, `bedtime fade ${row.id}`)
    }
  }
  fades.push({
    from: rows[from].id,
    firstBlack: rows[firstBlack].id,
    firstLight: rows[end + 1].id,
    end: rows[to].id,
    outMs,
    inMs,
  })
  return { masked, fades }
}

function room(ctx, _src, views, _actors, _pages) {
  const { r, story } = ctx
  const game = r.engine === 'game'
  const runs = interactiveRuns(story, game)
  assert.deepEqual(
    runs.map((x) => (game ? [x.actor, x.ip] : [x.author?.entity, x.stage])),
    game
      ? [
          [1749, 13356],
          [1727, 13107],
          [1785, 13606],
        ]
      : [
          ['e1749', 'initial'],
          ['e1727', 'initial'],
          ['e1785', 'initial'],
        ],
  )
  const [hall, day, dark] = views[0].rooms
  const walking = compact(hall, ({ row }) => partyAt(row))
  const door = [1749, 1750].map((n) => actorDraws(hall, `e${n}`))
  assert.deepEqual(
    door.map((q) => q.map((a) => a[3])),
    [
      [0, 1],
      [0, 1],
    ],
  )
  const yue = actorDraws(day, 'e1787')
  assert.deepEqual(yue, [
    [528, 424, 'left', 3],
    [528, 424, 'down', 0],
    [528, 424, 'right', 9],
    [528, 424, 'left', 3],
    ...Array.from({ length: 7 }, (_, i) => [524 - 4 * i, 422 - 2 * i, 'left', [4, 3, 5, 3][i % 4]]),
  ])
  const wake = actorDraws(dark, 'e1786')
  assert.deepEqual(wake, [
    [496, 472, 'right', 9],
    [496, 472, 'down', 0],
    [490, 469, 'left', 4],
    [480, 464, 'left', 3],
    [480, 464, 'down', 0],
    [480, 464, 'right', 9],
    [480, 464, 'down', 0],
    ...Array.from({ length: 8 }, (_, i) => [
      464 - 16 * i,
      472 + 8 * i,
      'down',
      [1, 0, 2, 0][i % 4],
    ]),
  ])
  const dreams = compact(dark, ({ row }) => {
    const a = leader(row)
    assert.equal(row.cast.filter((d) => d.id.startsWith('party')).length, 1)
    return [a.asset, ...a.position, a.facing, a.frame]
  })
  assert.deepEqual(dreams, [
    ...[0, 1, 2, 3, 4].map((i) => [379, 512, 480, 'down', i]),
    [2, 528, 472, 'down', 0],
  ])
  const trail = bedroomTrail(day, story, game)
  return { shared: { walking, door, yue, wake, dreams }, trail }
}
export async function compareNight(game, reforge) {
  const src = await sideSource(night, [[13606, 13732]])
  return compareSide(game, reforge, src, (ctx, source) => {
    const events = ctx.recording.events.filter((e) => e.kind.startsWith('music-'))
    const changes = [
      ['music-stop', 54],
      ['music-start', 35],
      ['music-stop', 35],
      ['music-start', 36],
    ]
    const live = events.slice(-4)
    const tracks = changeRows(ctx.rows, (q) => asset(q.effects.music) ?? 0)
    assert.deepEqual(
      tracks.map((q) => asset(q.effects.music) ?? 0),
      [54, 0, 35, 0, 36],
    )
    for (const [i, frame] of tracks.slice(1).entries())
      assert(
        Math.abs(frame.atMs - live[i].atMs) < 105,
        'audio starts within one world tick of the music change',
      )
    return inspectScene(ctx, source, {
      inputs: [
        ['last-room', 'open e1749'],
        ...Array(11).fill(['wake-at-night', 'confirm the fully drawn story page']),
      ],
      lengths: [25, 2, ...(ctx.fresh ? [1] : [])],
      contacts: [
        ['s093', 'e1749', [82, 8, 0]],
        ['s093', 'e1727', [82, 6, 0]],
        ['s097', 'e1785', [44, 19, 0]],
      ],
      track: 54,
      musicChanges: changes,
      trackAt: (q, i) =>
        i ? 36 : [54, 0, 35, 0, 36][tracks.filter((t) => t.id <= q.id).length - 1],
      ports: [13107],
      transferLegs: [1],
      transitions: bedtime,
      // Both pictures are s097. Day draws before L13682 belong to
      // the outgoing scene even where its curtain is already opaque.
      beforeReveal: (prior, row) =>
        row.world.ambience === 'night' && prior.world.ambience === 'day',
      lighting: [
        [
          ['s093', 'day'],
          ['s097', 'day'],
          ['s097', 'night'],
        ],
        [['s097', 'night']],
      ],
      partyLayer: (q) => (leader(q)?.asset === 379 ? 5 : 0),
      active: changesFor(
        ctx,
        {
          e1787: [false, true, false],
          e1786: [false, true, false, true, false],
          e1784: [true, false],
          e1785: [true, false],
          e1783: [true, false],
        },
        innDay,
      ),
      special: room,
    })
  })
}

// L13632–33, L13658–61: Game can consume the last microstep and the next
// instruction before the same screen submission. Bind those exact omissions
// to executed steps. Reforge presents the endpoints, as PAL_PartyWalkTo does.
export function bedroomTrail(day, story, game) {
  const trail = compact(day, ({ row }) =>
    row.cast
      .filter((a) => a.id.startsWith('party'))
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((a) => [...a.position, a.facing, a.frame]),
  )
  const commands = story.causes.filter((q) => q.phase === 'command')
  if (game) {
    const counts = [
      [13632, 9],
      [13633, 4],
      [13658, 2],
      [13659, 12],
      [13661, 4],
    ]
    assert.deepEqual(
      commands.filter((q) => counts.some(([ip]) => ip === q.ip)).map((q) => q.ip),
      counts.flatMap(([ip, n]) => Array(n).fill(ip)),
    )
  } else {
    const moves = commands
      .map((q) => q.occurrence?.command?.command)
      .filter((q) => q?.kind === 'moveParty')
    assert.deepEqual(
      moves.map(({ to }) => [to.col, to.row]),
      [
        [44, 10],
        [40, 10],
        [40, 11],
        [46, 11],
        [46, 13],
      ],
    )
  }
  const phase = trail[1][0][3] - 6
  assert([1, 2].includes(phase))
  const foot = (i) => [0, phase, 0, 3 - phase][i % 4]
  const expected = []
  const up = (i, step) => [400 + 16 * i, 504 - 8 * i, 'up', 6 + step]
  const left = (i, step) => [544 - 16 * i, 432 - 8 * i, 'left', 3 + step]
  for (let i = 0; i <= (game ? 8 : 9); i++) {
    const f = i === 9 ? 0 : foot(i)
    expected.push([up(i, f), up(Math.max(-1, i - 3), f)])
  }
  for (let i = 1; i <= 4; i++) {
    const f = foot(10 + i)
    expected.push([left(i, f), i < 4 ? up(i + 6, f) : left(1, f)])
  }
  for (const [facing, pose] of [['up', 6], ...(game ? [['left', 6]] : []), ['right', 9]])
    expected.push([[480, 400, facing, pose], left(1, 0)])
  if (!game) expected.push([[480, 400, 'right', 9]])
  const solo = (x, y, d, n) => expected.push([[x, y, d, n]])
  solo(472, 404, 'down', phase)
  if (!game) solo(464, 408, 'down', 0)
  for (let i = 1; i <= (game ? 11 : 12); i++) solo(464 + 8 * i, 408 + 4 * i, 'right', 9 + foot(i))
  for (let i = 1; i <= 4; i++) solo(560 - 8 * i, 456 + 4 * i, 'down', foot(14 + i))
  solo(528, 472, 'left', 3)
  assert.deepEqual(trail, expected)
  return trail
}
