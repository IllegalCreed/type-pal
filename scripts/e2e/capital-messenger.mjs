import assert from 'node:assert/strict'
import { patrolClock, stride } from './capital-patrol.mjs'
import { destination, walkEvents } from './suzhou-city-paths.mjs'
import { cycle } from './suzhou-party-clock.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { activeWorldTicks, directions, pixel } from './suzhou-world-draws.mjs'

const id = 'e1808',
  scene = 's100'
const goal = (commands, ip) => {
  const c = commands[ip]
  assert.equal(c.opcode, 16)
  return { ip, to: destination(c.operands), speed: 3 }
}
const within = ([x, y]) => Math.abs(x - 512) + 2 * Math.abs(y - 784) < 144

// L17742 makes the messenger visible. The first contact rewrites the
// automatic cursor at L20246. Neither line permits her to walk away
// during the message or to resume the previous patrol afterwards.
function gameClock(story, contact, commands) {
  const active = [...activeWorldTicks(story, true, scene)].filter(
    (t) => !contact.show || t >= contact.show.tick,
  )
  const calls = story.causes.filter(
    (c) => c.phase === 'command' && c.actor === 1808 && c.channel === 'auto',
  )
  assert.deepEqual(
    calls.map((c) => c.tick),
    active,
  )
  let waits = 0
  const path = []
  for (const c of calls) {
    assert.deepEqual(c.command, commands[c.ip])
    if (contact.turn && c.order > contact.turn.order) {
      if (waits < 5) {
        assert.equal(c.ip, 20236)
        waits++
        continue
      }
      assert(c.ip === 20237 || c.ip === 20238)
    } else assert.equal(c.ip, 20223)
    path.push([c.tick, c.ip])
  }
  if (contact.turn) assert.equal(waits, commands[20236].operands[0])
  return path
}
function reforgeClock({ story, start }, contact, source, initial) {
  const { commands } = source
  const { slots, starts, active } = patrolClock(
    { story, start, scene, scenes: source.scenes },
    id,
    initial,
  )
  const legs = contact.turn ? [20223, 20237, 20238] : [20223]
  assert.equal(starts.length, legs.length)
  return starts.flatMap((c, i) => {
    const ip = legs[i],
      to = goal(commands, ip).to
    const {
      slot: { speed, activationOwnerId, to: target },
    } = c
    assert.deepEqual(
      [speed, activationOwnerId, pixel([target.col, target.row, target.height], false)],
      ['normal', id, to],
    )
    const end = slots.find(
      (e) =>
        e.slotId === c.slotId &&
        ['motion-slot-committed', 'motion-slot-cancelled'].includes(e.phase),
    )
    if (contact.turn && i === 0) {
      assert.equal(end.phase, 'motion-slot-cancelled')
      assert(contact.take.order < end.order && end.order < contact.release.order)
    }
    if (i === 1) {
      assert.equal(end.phase, 'motion-slot-committed')
      assert(c.tick - contact.release.tick >= 3 && c.tick - contact.release.tick <= 6)
    }
    if (contact.show) assert(c.order > contact.release.order)
    return active
      .filter(
        (t) =>
          t.after.tick > c.tick &&
          (!end || t.order < end.order) &&
          (!contact.turn || i > 0 || t.order < contact.take.order),
      )
      .map((t) => [t.after.tick, ip])
  })
}
function border(story, game, mode) {
  const calls = story.causes.filter((c) => c.phase === 'command')
  const cmd = (ip, kind) =>
    calls.find((c) =>
      game
        ? c.ip === ip
        : c.occurrence?.command?.command?.target?.entity === id &&
          c.occurrence.command.command.kind === kind,
    )
  if (mode === 'restore') return {}
  const release = cmd(mode === 'show' ? 17784 : 20264, 'releaseEntity')
  assert(release)
  if (mode === 'show') return { release, show: cmd(17742, 'setEntityState') }
  const turn = cmd(20245, 'faceEntityToParty')
  assert(turn && turn.order < release.order)
  // A touch consumes the current gait before the script runs. Reforge
  // acquires authority after the landing draw. Game scans the same
  // contact on the next automatic tick. Both owe the standing frame.
  const take = story.causes.find(
    (c) =>
      c.scene === scene &&
      (game
        ? c.phase === 'auto-explore-triggered' && c.mode === 'event'
        : c.phase === 'authority-changed' && c.actor === id && c.after?.kind === 'script'),
  )
  assert(take && take.order < turn.order)
  if (!game) assert(cmd(0, 'takeEntity').order < take.order)
  return { turn, take, release }
}
function motion(ctx, source, mode) {
  const { story, start, game, frames } = ctx
  const saved = start.gs?.npcs.find((n) => n.id === 1808) ?? start.gs?.allEventObjects[1808]
  const original = start.world?.script.entityPos.s100?.e1808
  const s = start.sceneRuntime?.s100?.entities?.e1808
  let pos = saved
    ? [saved.x, saved.y]
    : original
      ? pixel([original.col, original.row, original.height], false)
      : [736, 608]
  let dir = directions.indexOf(saved?.facing ?? s?.facing ?? 'right')
  let phase = saved?.scriptedFrame ?? s?.motion?.gait?.phase ?? 0
  const contact = border(story, game, mode)
  const path = game
    ? gameClock(story, contact, source.commands)
    : reforgeClock(ctx, contact, source, pos)
  const moves = walkEvents(story, id)
  assert.deepEqual(
    moves.map((m) => m.tick),
    path.map(([tick]) => tick),
  )
  const updates = []
  let met = false
  let arrived = false
  for (const [i, m] of moves.entries()) {
    const ip = path[i][1]
    if (contact.release)
      assert(m.order > contact.release.order || m.order < contact.turn?.order, 'moving in dialogue')
    if (ip === 20223) assert(!met && !arrived, 'late patrol')
    if (ip === 20237) {
      assert(m.order > contact.release.order && met && !arrived)
    }
    if (ip === 20238) assert(arrived)
    const q = stride(pos, goal(source.commands, ip), game)
    assert.deepEqual(pixel(m.state.position, game), q.pos, `messenger move ${i}`)
    updates.push({ ...q, order: m.order })
    if (ip === 20223 && contact.turn && within(q.pos)) {
      assert(!within(pos), 'missed first automatic contact')
      met = true
    }
    if (ip === 20237 && !q.advance) arrived = true
    pos = q.pos
  }
  if (contact.turn) {
    assert(met && arrived)
    updates.push({ order: contact.take.order, dir: 0, advance: false })
    updates.sort((a, b) => a.order - b.order)
  }
  pos = saved
    ? [saved.x, saved.y]
    : original
      ? pixel([original.col, original.row, original.height], false)
      : [736, 608]
  let j = 0,
    seen = 0
  for (const v of frames) {
    if (contact.show && v.pass.order <= contact.show.order) continue
    while (updates[j]?.order < v.pass.order) {
      const u = updates[j++]
      pos = u.pos ?? pos
      dir = u.dir
      phase = u.advance ? phase + 1 : 0
    }
    if (checkPose(v, game, id, pos, dir, dir * 3 + cycle[phase % 4])) seen++
  }
  return { steps: moves.length, seen }
}
export function messenger(ctx, source, views) {
  const game = ctx.r.engine === 'game'
  return views.flatMap((v, i) => {
    const frames = v.rooms.filter((room) => room[0].pass.scene === 's100').flat()
    if (!frames.length) return []
    const story = i ? ctx.fresh : ctx.story,
      start = i ? ctx.save : JSON.parse(ctx.original)
    return [
      motion(
        { frames, game, start, story },
        source,
        i ? 'restore' : ctx.r.fragment === '105' ? 'show' : 'contact',
      ),
    ]
  })
}
