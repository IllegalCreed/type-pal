import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { ferry } from './capital-ferry.mjs'
import { capitalResidents } from './capital-residents.mjs'
import { aftermath } from './mountain-aftermath.mjs'
import { confirm, runOrder } from './mountain-dialogue.mjs'
import { oneExitReceipt, sameExitCommand } from './source-exit-preparation.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { blackoutWindows, changeRows, compact, leader, pixel } from './suzhou-world-draws.mjs'
import { actorDraws, fieldCast, partyAt } from './yangzhou-field-cast.mjs'

const dock = ['e2074', 'e2075', 'e2076']
const street = ['e1805', 'e1806', 'e1807']

// Asset preparation retains the confirmed page before the fade clock starts.
// Match every unfiltered hold to loadScene IO, then every overlay to that run.
function ferryFade(events, rows, from, end) {
  const load = oneExitReceipt(
    events.filter(
      (e) =>
        e.phase === 'command' &&
        e.scene === 's111' &&
        e.occurrence?.self?.entity === 'e2071' &&
        e.occurrence.command?.command?.kind === 'loadScene',
    ),
    'ferry load',
  )
  assert.equal(load.occurrence.command.command.scene, 's100')
  const owned = events.filter(
    (e) => e.scene === 's111' && e.sceneVisit === load.sceneVisit && sameExitCommand(e, load),
  )
  const item = (phase) =>
    oneExitReceipt(
      owned.filter((e) => e.phase === phase),
      phase,
    )
  const start = item('work-io-start'),
    ready = item('work-io-end'),
    fade = item('presentation-start'),
    done = item('presentation-end')
  assert(start.workId === ready.workId && !start.aborted && !ready.aborted)
  assert(
    load.order < start.order &&
      start.order < ready.order &&
      ready.order < fade.order &&
      fade.order < done.order,
  )
  assert.deepEqual(ready.clock, fade.clock)
  assert.deepEqual(fade.presentation, {
    kind: 'fade',
    from: 0,
    to: 1,
    start: fade.clock.now,
    ms: 600,
  })
  assert.equal(done.effectId, fade.effectId)
  assert.deepEqual(done.presentation, { error: null, value: 1 })
  assert(done.clock.now >= fade.clock.now + 600)
  const draws = owned.filter((e) => e.phase === 'presentation-draw')
  const visible = rows
    .slice(from, end + 1)
    .filter((q) => q.effects.held && q.effects.paletteFade > 0 && q.effects.paletteFade < 1)
  assert(draws.length > 0)
  assert.equal(visible.length, draws.length)
  for (const [i, q] of visible.entries()) {
    const draw = draws[i]
    assert(draw.effectId === fade.effectId && draw.order > fade.order && draw.order < done.order)
    assert.equal(draw.presentation.color, 'black')
    assert.equal(draw.presentation.value, (draw.clock.now - fade.clock.now) / 600)
    assert.equal(q.effects.paletteFade, draw.presentation.value)
    assert(draw.atMs <= q.atMs && q.atMs < (draws[i + 1] ?? done).atMs)
  }
  return (q) => {
    assert(q.atMs >= start.atMs && q.atMs <= ready.atMs)
    assert.equal(q.pixels, rows[from - 1].pixels)
  }
}

// L15568 has the opposite order from an ordinary exit. The donor fades
// the last two speakers, then L17832 in the receiving room owns first light.
function landing({ game, commands }, rows, events) {
  assert.deepEqual(
    [commands[15568].opcode, commands[15569].sceneId, commands[17832].operands],
    [80, 101, [13, 21, 0]],
  )
  const cuts = blackoutWindows(rows)
  assert.equal(cuts.length, 1)
  const [{ from, firstBlack, end, to }] = cuts
  const verifyHold = game ? null : ferryFade(events, rows, from, end)
  const before = rows[from - 1],
    first = rows[end + 1],
    last = rows[to]
  const masked = new Set(rows.slice(from, to + 1))
  assert.equal(before.slots.length, 2)
  assert(before.dialogueWait)
  const outMs = rows[firstBlack].atMs - rows[from].atMs
  const inMs = game
    ? last.atMs - rows[end].atMs
    : (last.atMs - first.atMs) / (first.effects.paletteFade - last.effects.paletteFade)
  assert(Math.abs(outMs - 600) < 100 && Math.abs(inMs - 600) < 110, JSON.stringify({ outMs, inMs }))
  for (let j = from; j <= to; j++) {
    const q = rows[j],
      prior = rows[j - 1]
    if (q.black) continue
    if (j < firstBlack) {
      assert(q.effects.held)
      assert.deepEqual(
        [q.world.camera, q.slots, q.marks, q.cast, q.dialogueWait],
        [[1088, 784], before.slots, before.marks, before.cast, before.dialogueWait],
      )
    } else {
      assert(q.lit)
      assert.deepEqual(
        [q.world.scene, q.world.camera, q.slots, q.marks],
        ['s100', [256, 224], [], []],
      )
      assert.deepEqual(partyAt(q, [7, 2]), [
        [416, 336, 'up'],
        [400, 344, 'up'],
      ])
    }
    if (!game && q.effects.held && !q.effects.paletteFade) {
      assert(j < firstBlack)
      verifyHold(q)
      assert.equal(prior.effects.paletteFade, 0)
      assert.deepEqual(q.image.luma, before.image.luma)
    } else if (!game)
      assert(
        j < firstBlack
          ? q.effects.paletteFade > prior.effects.paletteFade
          : q.effects.paletteFade < prior.effects.paletteFade,
      )
  }
  return {
    masked,
    fades: [
      {
        from: rows[from].id,
        firstBlack: rows[firstBlack].id,
        firstLight: first.id,
        end: last.id,
        inMs,
        outMs,
      },
    ],
  }
}

function walk(id, room, start, n, turn) {
  const poses = actorDraws(room, id)
  const [x, y] = start
  const arriving = dock.includes(id)
  const first = arriving ? 'up' : 'down'
  const expected = [[x, y, first, arriving ? 6 : 0]]
  for (let i = 1; i <= n; i++) {
    const k = turn !== undefined && i > turn
    const dir = arriving ? (k ? 'right' : 'up') : 'left'
    const frame = (arriving ? (k ? 9 : 6) : 3) + [0, 1, 0, 2][i % 4]
    expected.push([x + (arriving ? 4 : -4) * i, y - 2 * i + (k ? 4 * (i - turn) : 0), dir, frame])
  }
  if (arriving && !turn) expected.push([...expected.at(-1).slice(0, 2), 'right', 9])
  assert.deepEqual(poses, expected, id)
  return poses
}
// L15523..25 starts all three together after the third page. L15581/85
// hides each independently once the exit tile is reached. Arbitrary holes
// or reappearance in this interval are never valid, including a single draw.
function windows(rows, pages) {
  const spans = new Map()
  for (const id of [...dock, ...street]) {
    const arrival = dock.includes(id)
    const room = rows.filter((q) => !q.black && q.world.scene === (arrival ? 's111' : 's100'))
    const seen = room.filter((q) => q.cast.some((a) => a.id === id))
    const a = seen[0].id,
      b = seen.at(-1).id
    if (arrival) {
      assert(a > pages[2].readyFrame && a < pages[3].readyFrame && b === room.at(-1).id)
      assert.equal(a, spans.get(dock[0])?.[0] ?? a)
    } else {
      assert(a === room[0].id && b > pages.at(-1).readyFrame && b < room.at(-1).id)
    }
    spans.set(id, [a, b])
  }
  return (id, row, _pass, fresh) => {
    const span = spans.get(id)
    if (span) return !fresh && row.id >= span[0] && row.id <= span[1]
  }
}

// L15537 selects the second player. Game changes the global direction
// in the same tick, but the leader's actual painted pose stays left (3).
// The transient is unique and anchored to the exact two feet and frames.
function scriptParty(row, game) {
  const lead = leader(row)
  if (game && row.world.scene === 's111' && lead.facing === 'down') {
    const other = row.cast.find((a) => a.id === 'party-member-1')
    assert.deepEqual(
      [lead.asset, lead.position, lead.frame, other.position, other.frame],
      [7, [1264, 920], 3, [1216, 896], 0],
    )
    return partyAt(
      { ...row, cast: row.cast.map((a) => (a === lead ? { ...a, facing: 'left' } : a)) },
      [7, 2],
    )
  }
  return partyAt(row, [7, 2])
}
function stride(room, id, first, last) {
  const moves = actorDraws(room, id)
  const start = moves.findIndex((a) => a[0] === first && a[3] % 3 !== 0)
  const feet = moves.slice(start, start + 4)
  assert.deepEqual(
    feet.map((a) => a[0]),
    [first, first + (last - first) / 3, first + (2 * (last - first)) / 3, last],
  )
  const phase = feet[0][3] % 3
  assert([1, 2].includes(phase))
  assert.deepEqual(
    feet.map((a) => a[3] % 3),
    [phase, 0, 3 - phase, 0],
  )
  return phase
}

function background({ rooms }, game, sources) {
  const audit = {}
  for (const room of rooms) {
    const scene = room[0].row.world.scene
    const actors = sources.get(scene)
    for (const id of ['e2072', 'e1800', 'e1801', 'e1802', 'e1803', 'e1804', 'e1832', 'e1833']) {
      const actor = actors.get(id)
      if (!actor) continue
      const poses = compact(room, ({ pass }) => {
        const a = pass.actors.get(id)
        assert.deepEqual(pixel(a.position, game), [actor.x, actor.y])
        return a.facing
      })
      if (id === 'e1833') {
        // L35636 is the first automatic tick, after the entry transition.
        assert.deepEqual(poses, game && poses[0] === 'down' ? ['down', 'left'] : ['left'])
        assert.equal(actorDraws(room, id).length, 0)
      } else {
        assert.deepEqual(poses, ['down'])
        for (const [, , dir, f] of actorDraws(room, id))
          assert(dir === 'down' && [0, 1].includes(f))
      }
      audit[id] = poses
    }
  }
  return audit
}

function actors(ctx, source, views, sources, pages) {
  const { r } = ctx
  const game = r.engine === 'game'
  const runs = runOrder(ctx, [
    ['s111', 2071, 15509, 'legacy-001'],
    ['s100', null, 17828],
  ])
  const sounds = bindBattleSounds(ctx.recording.events)
  assert.deepEqual([sounds.requests, sounds.sounds], [[], []])
  const { commands } = source
  const [landing, city] = views[0].rooms
  const group = [
    walk('e2074', landing, [1136, 904], 24, 16),
    walk('e2075', landing, [1120, 912], 20),
    walk('e2076', landing, [1104, 920], 20),
    walk('e1805', city, [448, 320], 20),
    walk('e1806', city, [480, 320], 24),
    walk('e1807', city, [496, 328], 28),
  ]
  const poses = pages.map((p, i) => {
    const q = ctx.rows.find((q) => q.id === p.frame)
    assert(q)
    const ids = i < 10 ? dock : street
    const units = ids.map((id) => q.cast.find((a) => a.id === id))
    if (i < 3) {
      assert(!units.some(Boolean))
      return []
    }
    return units.map((a) => [...a.position, a.facing, a.frame])
  })
  assert.deepEqual(poses.slice(3, 6), [
    [group[0][18], group[1][18], group[2][18]],
    [group[0][21], group[1].at(-1), group[2].at(-1)],
    [group[0].at(-1), group[1].at(-1), group[2].at(-1)],
  ])
  for (let i = 6; i < 10; i++) assert.deepEqual(poses[i], poses[5])
  for (let i = 12; i < 19; i++) assert.deepEqual(poses[i], poses[11])
  const turns = changeRows(city, (q) => leader(q.row).facing)
  assert.deepEqual(
    turns.map((q) => leader(q.row).facing),
    ['up', 'right', 'down', 'left', 'down', 'left'],
  )
  for (const [i, ip] of [17842, 17844, 17846].entries()) {
    const delta = turns[i + 2].row.atMs - turns[i + 1].row.atMs
    assert(Math.abs(delta - 100 * (commands[ip].operands[0] || 1)) < 85, `street turn L${ip}`)
  }
  fieldCast(
    views,
    sources,
    source,
    game,
    new Set([
      ...dock,
      ...street,
      'e2072',
      'e1800',
      'e1801',
      'e1802',
      'e1803',
      'e1804',
      'e1831',
      'e1832',
      'e1833',
    ]),
  )
  // Game dispatches 0x11 only on the actor's half-rate parity. Page
  // holds suppress those calls, so use the native opcode ticks to prove
  // *every* advance. Reforge uses the fixed timeline on both branches.
  if (game) {
    for (const [n, id] of street.entries()) {
      const actor = Number(id.slice(1))
      const ip = n === 0 ? 15580 : 15584
      assert.equal(commands[ip].opcode, 17)
      const steps = ctx.story.causes.filter(
        (c) =>
          c.phase === 'command' && c.actor === actor && c.ip === ip && c.tick % 2 === actor % 2,
      )
      const draws = changeRows(city, (v) => v.row.cast.find((a) => a.id === id)?.position)
      assert.deepEqual(
        draws.slice(1, -1).map((v) => v.pass.tick),
        steps.map((s) => s.tick),
        id,
      )
      for (const k of [10, 11]) {
        const tick = city.find((v) => v.row.id === pages[k].frame).pass.tick
        assert.deepEqual(poses[k][n], group[3 + n][steps.filter((s) => s.tick <= tick).length])
      }
    }
  } else {
    assert.deepEqual(poses[10], [group[3][6], group[4][4], group[5][5]])
    assert.deepEqual(poses[11], [group[3][19], group[4][16], group[5][18]])
  }
  const phases = [stride(landing, 'party', 1272, 1248), stride(city, 'party', 420, 432)]
  const extras = views.map((v) => background(v, game, sources))
  const path = views.flatMap((v) =>
    v.rooms.map((room) =>
      compact(room, ({ row }) => {
        const party = scriptParty(row, game)
        return party
      }),
    ),
  )
  return {
    shared: { group, path, state: aftermath(ctx, true, true) },
    poses,
    phases,
    extras,
    residents: capitalResidents(ctx, source, views, sources),
    runIds: runs.map((q) => q.runId),
  }
}

export async function compareFerry(g, r) {
  const src = await sideSource(ferry, [
    [15509, 15568, 's111'],
    [17828, 17885, 's100'],
  ])
  return compareSide(g, r, src, (ctx, source) => {
    const p = ctx.r.pages
    return inspectScene(ctx, source, {
      inputs: [
        ['hail', 'ask e2071'],
        ...Array(10).fill(['dock', confirm]),
        ...Array(9).fill(['arrival', confirm]),
      ],
      lengths: ctx.fresh ? [1] : [],
      contacts: [['s111', 'e2071', [97, 18, 0]]],
      track: 12,
      heldAfter: [10],
      musicChanges: [['music-start', 53]],
      trackAt: (q) => (q.world.scene === 's100' ? 53 : 12),
      ports: [],
      transitions: (origin, rows) => landing(origin, rows, ctx.story.causes),
      active: windows(ctx.rows, p),
      special: actors,
    })
  })
}
