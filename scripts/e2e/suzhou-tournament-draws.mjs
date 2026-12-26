import assert from 'node:assert/strict'
import { verifyStreetReceipts } from './suzhou-street-receipts.mjs'
import { contest } from './suzhou-tournament-contest.mjs'
import { lights } from './suzhou-tournament-lights.mjs'
import { announcement, crowd } from './suzhou-tournament-return.mjs'
import { chamber, hall, readback, solo } from './suzhou-tournament-rooms.mjs'
import { beat, drawn, stage, timedRoom } from './suzhou-tournament-stage.mjs'
import { staggered } from './suzhou-tournament-stagger.mjs'
import {
  blackoutWindows,
  compact,
  renderPasses,
  sceneActors,
  windows,
} from './suzhou-world-draws.mjs'

export { tournamentCamera } from './suzhou-tournament-stage.mjs'

function transitions(rows) {
  const expected = [
    ['s032', 's034', [880, 552], [1072, 1128]],
    ['s034', 's038', [1072, 1128], [1376, 960]],
  ]
  const covered = new Set()
  const cuts = blackoutWindows(rows)
  assert.equal(cuts.length, 2, 'unexpected tournament blackout')
  const fades = cuts.map(({ from, firstBlack, end, to }, i) => {
    const [src, dest, a, b] = expected[i]
    const outMs = rows[firstBlack].atMs - rows[from].atMs
    const inMs = rows[to].atMs - rows[end].atMs
    assert(
      Math.abs(outMs - 600) < 100 && Math.abs(inMs - 600) < 110,
      `wrong ${src} -> ${dest} fade ${outMs}/${inMs}`,
    )
    assert(rows[from - 1].lit && rows[end + 1].lit && rows[to + 1].lit)
    for (let j = from - 1; j <= to + 1; j++) {
      const row = rows[j]
      covered.add(row)
      if (row.black) continue
      assert(row.lit || (row.effects.held && j < firstBlack), `bad transition at ${row.id}`)
      assert.deepEqual(
        [row.world.scene, row.world.camera],
        j < firstBlack ? [src, a] : [dest, b],
        `bad transition viewport ${row.id}`,
      )
    }
    return {
      from: rows[from].id,
      firstBlack: rows[firstBlack].id,
      firstLight: rows[end + 1].id,
      end: rows[to].id,
      outMs,
      inMs,
    }
  })
  const battle = rows.filter((r) => r.effects.battle)
  assert(
    battle.length && battle.at(-1).id - battle[0].id + 1 === battle.length,
    'battle return leakage',
  )
  for (const row of rows) {
    if (covered.has(row) || row.effects.battle) continue
    assert(row.lit && !row.fading && !row.backdropBlack, `unexpected dimming at ${row.id}`)
  }
  return { fades, entry: battle[0].id }
}

function retreatLayer(story, game, round, lin, passes) {
  const event = story.causes.find((c) => {
    if (c.phase !== 'command') return false
    if (game) return c.channel === 'trigger' && c.ip === 8069
    const op = c.occurrence?.command?.command
    return op?.kind === 'setEntityLayer' && op.target.entity === 'e548' && op.layer === 7
  })
  assert(event, 'missing L_8069')
  const frame = round.find((row) => passes.get(row).order > event.order)
  assert(frame)
  beat(frame, lin[2], 1)
  return frame
}

function signatures(parts, departure) {
  // Random warm-up and landing offsets, the persisted follower trail,
  // independent walk lifts and ambient phases are separately proven.
  const ids = parts.map((frames) =>
    [...new Set(frames.flatMap((r) => r.cast.map((a) => a.id)))].sort(),
  )
  const casts = parts.map((frames) =>
    compact(frames, (r) =>
      r.cast
        .filter(
          (a) =>
            !['e547', 'e549', 'party-member-1', 'e580', 'e626', 'e576', 'e623', 'e624'].includes(
              a.id,
            ),
        )
        .map((a) => [
          a.id,
          a.asset,
          ...a.position,
          a.facing,
          a.id === 'party' && a.asset === 2 ? Math.floor(a.frame / 3) : a.frame,
        ])
        .sort(([a], [b]) => a.localeCompare(b)),
    ),
  )
  // Compare routes separately from joint poses. For Liu the final
  // native foot may share the hide tick; never claim a paint for it.
  const liu = compact(parts[1], (row) => drawn(row, 'e576')?.slice(0, 3) ?? null)
  const landing = departure?.landing ?? liu.at(-2)
  if (!departure?.hiddenLanding) assert.deepEqual(liu.splice(-2, 1), [landing])
  return {
    tournamentWalks: [
      liu,
      landing,
      ...['e623', 'e624'].map((id) => compact(parts[2], (row) => drawn(row, id))),
    ],
    tournamentActors: ids,
    tournamentPoses: casts,
    tournamentCameras: parts.map((frames) => compact(frames, (r) => r.world.camera)),
  }
}

export function auditTournamentDraws(ctx, source) {
  const { r, story, fresh, rows, reloaded } = ctx,
    game = r.engine === 'game'
  const { fades, entry } = transitions(rows)
  const parts = windows(rows, [
    ['s032', 'day'],
    ['s034', 'day'],
    ['s038', 'day'],
  ])
  const [ring, guest, east] = parts
  const original = sceneActors(source.scenes)
  const pass = renderPasses(story)
  const [arena, visit, room] = parts.map((frames) =>
    stage(frames, pass, original.get(frames[0].world.scene), source.commands, game, r.hashes),
  )
  const before = ring.filter((row) => row.id < entry)
  const after = ring.slice(before.length)
  const continuous = r.mode === 'continuous'
  if (continuous) assert.equal(ctx.priorSide.engine, r.engine)
  const start = contest(before, arena, story, source, game, continuous)
  const { warm, flight, pan, jump, lin } = start
  crowd(ring, arena, flight.hit, source.commands)
  const post = announcement(after, arena, start, source.commands)
  const layer = retreatLayer(story, game, after, post.lin, arena.passes)
  arena.layers([
    [flight.landing, 'e549', 0],
    [layer, 'e548', 7],
  ])
  const timing = game
    ? Object.fromEntries(
        [576, 623, 624].map((id) => [
          id,
          staggered(story, id === 576 ? visit.passes : room.passes, source.commands, id),
        ]),
      )
    : {}
  const inside = hall(game ? guest : timedRoom(story, visit.passes), source.commands, timing[576])
  const end = chamber(
    game ? east : timedRoom(story, room.passes),
    story,
    r,
    source.commands,
    timing[623],
  )
  solo([...guest, ...east])
  for (const window of [visit, room]) window.layers()
  const advances = game ? null : verifyStreetReceipts(story)
  const ambience = {
    hall: lights(story, visit.passes, original.get('s034'), source.commands, advances),
    chamber: lights(story, room.passes, original.get('s038'), source.commands, advances),
  }
  if (!continuous) {
    const [restored] = windows(reloaded, [['s038', 'day']])
    assert.equal(restored.length, reloaded.length, 'incomplete chamber restore')
    const reload = stage(
      restored,
      renderPasses(fresh),
      original.get('s038'),
      source.commands,
      game,
      r.hashes,
    )
    readback(restored, fresh, game)
    solo(restored)
    reload.layers()
    ambience.restore = lights(
      fresh,
      reload.passes,
      original.get('s038'),
      source.commands,
      game ? null : verifyStreetReceipts(fresh),
      true,
    )
  }
  const witnesses = [
    ['pan-start', pan[2]],
    ['pan-end', warm.arrival],
    ['crowd-hit', flight.hit],
    ['lin-turn', lin[4]],
    ['challenger', flight.landing],
    ['leap', jump[4]],
    ['leap-end', jump[9]],
    ['ring-reentry', after[0]],
    ['lin-leaves', post.lin[10]],
    ['hall-first', guest[0]],
    ['liu-enters', inside.liu[10]],
    ['liu-exits', inside.liu[25]],
    ['linger-turn', inside.ling[1]],
    ['east-first', east[0]],
    ['maids', end.first[12]],
    ['last-maid', end.second[22]],
    ['clear-room', east.at(-1)],
  ].map(([id, row]) => ({ id, frame: row.id }))
  return {
    shared: signatures(parts, timing[576]),
    timing,
    witnesses,
    ambience,
    fades,
    duel: { beats: warm.beats, cycles: warm.cycles, final: warm.final },
    control: end.control,
  }
}
