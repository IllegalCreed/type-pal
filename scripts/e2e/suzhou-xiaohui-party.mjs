import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { destination } from './suzhou-city-paths.mjs'
import { cycle, freeClock, restoredStride, settle } from './suzhou-party-clock.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { streetTriggers } from './suzhou-street-receipts.mjs'
import { script } from './suzhou-tournament-stage.mjs'
import { compact, directions, escort, leader, pixel } from './suzhou-world-draws.mjs'

const vector = (d) => [d < 2 ? -16 : 16, d === 0 || d === 3 ? 8 : -8]
const rear = (row) => row.cast.find((a) => a.id === escort)

// 0x46 seeds one slot behind the leader. The hillside already has a walked
// trail from the preceding ascent. Only that first leg starts two slots back.
function formation(steps, i, start, cells) {
  const { pos, dir } = steps[0]
  if (i < 2) {
    const back = vector(dir)
    return [pos.map((x, k) => x - back[k] * (start ? 2 : 1)), dir]
  }
  const base = steps[i - 2]
  const [x, y] = base.pos.map((p, k) => 2 * p - steps[i - 1].pos[k])
  const cell = cells[Math.floor(y / 16)][Math.floor(x / 32)]
  const word = y % 16 ? cell.upper : cell.lower
  assert(Number.isInteger(word), 'missing follower tile')
  return [word & 0x2000 ? base.pos : [x, y], base.dir]
}

function pair(row, cave, pos, dir, [point, heading], foot) {
  const key = `party at frame ${row.id}`
  const paint = (a) => [a?.position, a?.asset, a?.facing, a?.frame]
  const lead = leader(row),
    second = rear(row)
  assert.deepEqual(paint(lead), [pos, cave ? 2 : 7, directions[dir], 3 * dir + foot], key)
  assert.deepEqual(
    paint(second),
    [point, cave ? 7 : 2, directions[heading], 3 * heading + foot],
    key,
  )
  return [pos, lead.facing, lead.asset, point, second.facing, second.asset]
}

// L_9142 and L_9173 turn only the leading member. Each turn must be
// visible at the cave mouth before the next cue or transfer.
function turning({ story, game, commands }, views) {
  const op = script(commands)
  const events = game
    ? story.events.filter(
        (e) =>
          e.scene === 's042' &&
          e.kind === 'actor' &&
          e.id === 'party' &&
          e.source === 'commit:applyRawOpcode' &&
          e.state.scriptedFrame != null,
      )
    : story.causes.filter(
        (c) =>
          c.scene === 's042' &&
          c.phase === 'leaf-completed' &&
          c.occurrence?.self?.entity === 'e687' &&
          c.occurrence.command?.command?.kind === 'setPartyFacing',
      )
  assert.equal(events.length, 2, 'missing cave turn')
  return events.map((e, i) => {
    const ip = i ? 9173 : 9142
    const [dir, frame, member] = op(ip, 0x15)
    assert.deepEqual([frame, member], [0, 0])
    if (game) {
      const command = story.causes.findLast((c) => c.phase === 'command' && c.order < e.order)
      assert.deepEqual(
        [command?.ip, command?.actor, command?.tick, command?.command],
        [ip, 687, e.tick, commands[ip]],
        'unbound cave turn',
      )
    } else
      assert.deepEqual(e.occurrence.command.command, {
        kind: 'setPartyFacing',
        facing: directions[dir],
      })
    const view = views.find((v) => v.pass.order > e.order)
    assert(view && !view.row.slots.length && !view.row.marks.length, `stale dialogue on L_${ip}`)
    return { id: i ? 'cave-face-entrance' : 'cave-face-xiaoyao', frame: view.row.id, dir }
  })
}

function stepsFor(config, views, opening, state) {
  const { story, game } = config
  const first = views[0].pass
  const moves = story.events.filter(
    (e) =>
      e.kind === 'actor' &&
      e.id === 'party' &&
      e.sceneVisit === first.sceneVisit &&
      e.before &&
      !equal(e.state.position, e.before.position) &&
      e.order > first.order &&
      e.order < views.at(-1).pass.order,
  )
  const { free } = state.clock(first.scene, first.sceneVisit)
  const steps = [opening]
  for (const move of moves) {
    const prior = steps.at(-1)
    const dir = directions.indexOf(move.state.facing)
    const pos = pixel(move.state.position, game)
    const key = `${first.scene} move ${move.tick}`
    const submitted = views.find((v) => v.pass.order > move.order)
    assert(
      move.source === (game ? 'commit:tickSceneInput' : 'commit:player.input') &&
        free.has(move.tick) &&
        submitted?.pass.tick === move.tick,
      key,
    )
    assert.deepEqual(pixel(move.before.position, game), prior.pos, key)
    assert.deepEqual(
      pos.map((x, i) => x - prior.pos[i]),
      vector(dir),
      key,
    )
    for (const tick of free)
      if (tick > (prior.tick ?? -1) && tick < move.tick) state.phase = settle(state.phase)
    // The elder's directional greeting settles the party. Empty transfer
    // zones preserve the step. A manual greeting also settles both partners.
    for (const trigger of state.talks)
      if (trigger.order > (prior.order ?? first.order) && trigger.order < move.order)
        state.phase = settle(state.phase)
    state.phase = (state.phase + 1) % 4
    const foot = cycle[state.phase]
    steps.push({ pos, dir, foot, tick: move.tick, order: move.order })
    state.gait.push(3 * dir + foot)
  }
  return steps
}

export function caveParty(config, rooms) {
  const { story, game, commands, terrain, scenes } = config
  const talks = [...streetTriggers(story, game, 's043')]
    .filter((t) => t.id === 'e696')
    .map((t) => t.trigger)
  assert.equal(talks.length, 3, 'elder conversations')
  const state = {
    talks,
    phase: suzhouEntry(story, game).stepFrame,
    gait: [],
    clock: freeClock(story, game),
  }
  const op = script(commands)
  const turns = turning(config, rooms[3])
  const motion = []
  for (const [n, views] of rooms.entries()) {
    const scene = views[0].pass.scene
    const pos = n ? destination(op([9132, 9194, 9198, 9177][n - 1], 0x46)) : [768, 912]
    const dir = [2, 1, 2, 0, 1][n]
    const steps = stepsFor(config, views, { pos, dir, foot: 0 }, state)
    const cells = terrain[scenes[scene].mapNum].cells
    let i = 0
    const poses = []
    for (const { row, pass } of views) {
      if (steps[i + 1]?.order < pass.order) i++
      const step = steps[i]
      let face = step.dir,
        foot = step.foot
      if (n === 3)
        for (const turn of turns)
          if (row.id >= turn.frame) {
            assert.equal(i, steps.length - 1, 'turn before cave mouth')
            face = turn.dir
            foot = 0
          }
      poses.push(pair(row, n === 4, step.pos, face, formation(steps, i, !n, cells), foot))
    }
    assert.equal(i, steps.length - 1, `undrawn movement in ${scene}`)
    motion.push(compact(poses, (p) => p))
  }
  return { motion, gait: state.gait, turns }
}

export function caveReadback(config, views) {
  const { game, fresh, report } = config
  const steps = report.route.legs
    .filter((l) => l.context === 'terminal-restore')
    .flatMap((l) => l.replay.steps)
  assert.equal(steps.length, 1, 'cave readback movement')
  const movement = fresh.events.find((e) => e.order === steps[0].order)
  const { lift, turns: free } = restoredStride(fresh, game, movement)
  const idle = [...free].find((t) => t > movement.tick)
  assert(idle !== undefined && !fresh.final.actors.party.walking, 'missing cave readback idle')
  const start = [1824, 1872],
    target = [1808, 1864]
  assert.deepEqual(
    [pixel(movement.before.position, game), pixel(movement.state.position, game)],
    [start, target],
  )
  let walked = false
  const track = []
  for (const { row, pass } of views) {
    const step = pass.order > movement.order
    const foot = step && pass.tick < idle ? lift : 0
    walked ||= foot !== 0
    track.push(pair(row, true, step ? target : start, 1, [[1840, 1880], 1], foot))
  }
  assert(
    walked && leader(views[report.markers.freshStep.frameId].row).frame === 3,
    'missing restored cave stride',
  )
  return compact(track, (p) => p)
}

export { formation as partyFormation, pair as checkPartyPair }
