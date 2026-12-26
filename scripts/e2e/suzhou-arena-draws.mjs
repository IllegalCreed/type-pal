import assert from 'node:assert/strict'
import { inspectArenaDuel } from './suzhou-arena-duel.mjs'
import { inspectArenaMotion } from './suzhou-arena-motion.mjs'
import { inspectArenaStreet } from './suzhou-arena-street.mjs'
import { arenaRefreshes } from './suzhou-city-arena.mjs'
import { settle } from './suzhou-party-clock.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import {
  activeWorldTicks,
  compact,
  escort,
  inspectLayers,
  inspectPoses,
  inspectPresence,
  leader,
  member,
  pixel,
  renderPasses,
  sceneActors,
  windows,
} from './suzhou-world-draws.mjs'

const moving = new Set(['e480', 'e425', 'e547', 'e549'])
const acting = new Set([...moving, 'e434'])
const pose = (r, id) => r.cast.find((a) => a.id === id)
const witness = (id, r) => ({ id, frame: r.id })

// Each room change must cross one uninterrupted blackout, with no exposed
// previous scene or transient extra dark frame in the middle of a dialogue.
function visits(rows, game) {
  const names = ['s026', 's025', 's023', 's032']
  const frames = windows(
    rows,
    names.map((s) => [s, 'day']),
  )
  assert.deepEqual(
    compact(rows, (r) =>
      r.black ? 'black' : r.lit ? r.world.scene : r.effects.held ? 'hold' : 'unexpected',
    ),
    names.flatMap((name, i) => (i === 3 ? [name] : [name, ...(game ? ['hold'] : []), 'black'])),
    'unexpected picture between Suzhou scenes',
  )
  return frames
}

// L_6981/82 replace the sleeping sprite. After the laugh L_6987/88
// exchange the seated sprite and follower on one submitted picture.
function bedside(room, pages) {
  const first = (id) => room.find((r) => pose(r, id))
  const sitting = first('e508'),
    walking = first(escort)
  assert(
    sitting &&
      walking &&
      pages[2].frame < sitting.id &&
      sitting.id < pages[3].frame &&
      pages[3].frame < walking.id,
    'wake-up order',
  )
  assert.deepEqual(
    compact(
      room.filter((r) => r.id >= pages[0].frame),
      (r) => r.cast.filter((a) => ['e507', 'e508', escort].includes(a.id)).map((a) => a.id),
    ),
    [['e507'], ['e508'], [escort]],
    'missing or duplicate Linger at handoff',
  )
  for (const r of [sitting, walking])
    assert(!r.slots.length && !r.marks.length, 'stale wake dialogue')
  return { sitting, walking }
}

function auditWindow(frames, story, game, source, commands, wake, passAt, hashes) {
  const scene = frames[0].world.scene
  const { payload } = suzhouEntry(story, game)
  const saved = game ? payload.gs.allEventObjects : payload.world.script.entityState[scene]
  const initial = new Map(
    [...source].map(([id, actor]) => [
      id,
      game ? saved[actor.id].sState > 0 : (saved?.[id] ?? actor.sState) > 0,
    ]),
  )
  const seen = new Set()
  const ringside = new Map()
  const animated = wake ? acting : new Set([...acting, 'e550'])
  for (const row of frames) {
    const pass = passAt(row)
    if (scene === 's032') ringside.set(row, pass)
    const active = (id) => {
      const state = pass.actors.get(id)
      if (state?.visible && !moving.has(id)) {
        const actor = source.get(id)
        assert.deepEqual(
          pixel(state.position, game),
          [actor.x, actor.y],
          `${id} changed its fixed position`,
        )
        if (wake && id === 'e550')
          assert.equal(state.facing, 'left', 'early Liu turn outside viewport')
      }
      if (id === 'e507') return row.id < wake.sitting.id
      if (id === 'e508') return row.id >= wake.sitting.id && row.id < wake.walking.id
      return initial.get(id)
    }
    assert.equal(new Set(row.cast.map((a) => a.id)).size, row.cast.length, 'duplicate sprite')
    assert(
      leader(row) && row.cast.every((a) => member(a.id) || source.has(a.id)),
      `unexpected actor at ${row.id}`,
    )
    inspectPresence(row, pass, source, game, active)
    inspectLayers(row, source, game, hashes)
    inspectPoses(row, source, commands, animated, moving)
    for (const a of row.cast) seen.add(a.id)
  }
  return {
    actors: [...seen].sort(),
    ringside,
    scenery: compact(frames, (r) =>
      r.cast
        .filter((a) => !member(a.id) && !acting.has(a.id))
        .map((a) => [a.id, a.asset, ...a.position, a.facing, a.frame]),
    ),
  }
}

// The restored Reforge follower starts one tile back; Game saves the running
// trail. Neither may move Liu before the actual greeting trigger has fired.
function restore(frames, fresh, game, source, commands, hashes) {
  assert(
    frames.length &&
      frames.every((r) => r.lit && r.world.scene === 's032' && r.world.ambience === 'day'),
  )
  const { ringside } = auditWindow(
    frames,
    fresh,
    game,
    source,
    commands,
    null,
    renderPasses(fresh),
    hashes,
  )
  const stamp = (a) => [...a.position, a.facing, a.frame]
  const changes = compact(frames, (r) => {
    const hero = leader(r),
      second = pose(r, escort),
      liu = pose(r, 'e550')
    assert(
      second && liu && second.frame % 3 === hero.frame % 3,
      'missing restored companion or Liu',
    )
    return [stamp(hero), stamp(second), stamp(liu)]
  })
  const input = game ? 'commit:tickSceneInput' : 'commit:player.input'
  const move = fresh.events.find(
    (e) =>
      e.kind === 'actor' &&
      e.id === 'party' &&
      e.source === input &&
      e.before &&
      e.state.position[0] !== e.before.position[0],
  )
  const ticks = activeWorldTicks(fresh, game, 's032')
  assert(move && ticks.has(move.tick), 'missing restored stride')
  let phase = game ? fresh.gameRestores[0].payload.gs.walkingFrame.stepFrame : 0
  for (const tick of ticks) if (tick < move.tick) phase = settle(phase)
  const lift = phase === 2 ? 5 : 4
  const waiting = [1200, 760, 'left', 3]
  const rear = game ? [1248, 800] : [1232, 792]
  assert.deepEqual(
    changes,
    [
      [[1216, 784, 'left', 3], [...(game ? [1264, 808] : rear), 'left', 3], waiting],
      [[1200, 776, 'left', lift], [...rear, 'left', lift], waiting],
      [
        [1200, 776, 'left', 3],
        [...rear, 'left', 3],
        [1200, 760, 'down', 0],
      ],
    ],
    'restored party or premature Liu turn',
  )
  const rounds = game ? undefined : arenaRefreshes(fresh, ringside, commands, { readback: true })
  return { changes, duel: inspectArenaDuel(ringside, fresh, commands, game, true, rounds) }
}

export function auditArenaDraws(
  rows,
  reloaded,
  pages,
  commands,
  engine,
  story,
  scenes,
  fresh,
  hashes,
  continuous = false,
) {
  const game = engine === 'game'
  const parts = visits(rows, game)
  const [room, hall, street, arena] = parts
  const wake = bedside(room, pages)
  const original = sceneActors(scenes)
  const passAt = renderPasses(story)
  const actors = [],
    scenery = [],
    witnesses = []
  let duel
  for (const frames of parts) {
    const first = frames[0]
    const leg = auditWindow(
      frames,
      story,
      game,
      original.get(first.world.scene),
      commands,
      wake,
      passAt,
      hashes,
    )
    if (frames === arena) duel = inspectArenaDuel(leg.ringside, story, commands, game, false)
    actors.push(leg.actors)
    scenery.push(leg.scenery)
    witnesses.push(witness(`arrival-${first.world.scene}`, first))
  }
  const { motion, gait, turns } = inspectArenaMotion(parts, pages, commands, story, game)
  const crowd = inspectArenaStreet(hall, street, story, commands, game)
  const restored = continuous
    ? undefined
    : restore(reloaded, fresh, game, original.get('s032'), commands, hashes)
  witnesses.push(
    witness('sitting', wake.sitting),
    witness('joined', wake.walking),
    ...turns,
    witness(
      'arena-challenger',
      arena.find((r) => pose(r, 'e549')),
    ),
    witness(
      'arena-lin',
      arena.find((r) => pose(r, 'e547')),
    ),
  )
  return { shared: { actors, scenery, motion }, actors, gait, crowd, duel, restored, witnesses }
}
