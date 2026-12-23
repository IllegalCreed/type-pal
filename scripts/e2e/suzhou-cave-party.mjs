import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { destination } from './suzhou-city-paths.mjs'
import { cycle, settle } from './suzhou-party-clock.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { compact, directions, pixel } from './suzhou-world-draws.mjs'
import { checkPartyPair, partyFormation } from './suzhou-xiaohui-party.mjs'

// Only the field owner may advance a chase or a player step. A pre-step
// encounter spends the cadence on the contact before any motion occurs.
export function caveBeats(trace, game, fights) {
  const control = trace.events.filter((e) => e.kind === 'control')
  const byVisit = new Map()
  for (const c of trace.causes) {
    if (
      game
        ? c.phase !== 'auto-batch-start'
        : c.phase !== 'cadence' || c.frozen || c.after.tick === c.before.tick
    )
      continue
    const last = control.findLast((e) => e.order < c.order)
    if (last?.sceneVisit !== c.sceneVisit || !last.state) continue
    const tick = game ? c.tick : c.after.tick
    if (fights.some((f) => f.preempt && f.visit === c.sceneVisit && f.tick === tick)) continue
    if (!byVisit.has(c.sceneVisit)) byVisit.set(c.sceneVisit, [])
    byVisit.get(c.sceneVisit).push({ tick, order: c.order })
  }
  return byVisit
}
export function clocks(trace, game, beats) {
  const moves = trace.events.filter(
    (e) =>
      e.kind === 'actor' &&
      e.id === 'party' &&
      e.before &&
      !equal(e.before.position, e.state.position) &&
      e.source === (game ? 'commit:tickSceneInput' : 'commit:player.input'),
  )
  return {
    phase: suzhouEntry(trace, game).stepFrame,
    gait: [],
    actions({ sceneVisit }) {
      const local = moves.filter((e) => e.sceneVisit === sceneVisit)
      const byTick = new Map(local.map((e) => [e.tick, e]))
      assert.equal(byTick.size, local.length, 'overlapping party moves')
      const actions = []
      for (const { tick, order } of beats.get(sceneVisit) ?? []) {
        const move = byTick.get(tick)
        actions.push({ tick, order: move?.order ?? order, move })
        byTick.delete(tick)
      }
      assert(!byTick.size, 'party moved outside control')
      return actions
    },
  }
}

// A wall or an unopened chest forces Yueru onto the base trail tile.
// Only a transfer replaces the trail. Both battle and readback retain it.
function companion(steps, scene, terrain) {
  const i = steps.length - 1
  const [[x, y], dir] = partyFormation(steps, i, false, terrain[scene.mapNum].cells)
  const occupied = scene.eventObjects.some(
    (a) => a.sState >= 2 && Math.abs(x - a.x) + 2 * Math.abs(y - a.y) < 16,
  )
  const fallback = i > 0 && (x < 160 || y < 112 || occupied)
  return [fallback ? steps[Math.max(i - 2, 0)].pos : [x, y], dir]
}

export function roomParty(config, clock, views, steps, fights = []) {
  const { game, scenes, terrain } = config
  const first = views[0].pass,
    scene = scenes[first.scene]
  const actions = clock.actions(first)
  for (const f of fights) {
    if (f.visit === first.sceneVisit && f.actor.nSpriteFrames) actions.push({ order: f.turn })
  }
  actions.sort((a, b) => a.order - b.order)
  let foot = 0,
    j = 0
  const poses = []
  for (const { row, pass } of views) {
    const key = `cave stride at ${row.id}`
    while (actions[j]?.order <= pass.order) {
      const { move } = actions[j++]
      if (!move) {
        clock.phase = settle(clock.phase)
        foot = 0
        continue
      }
      const previous = steps.at(-1)
      const dir = directions.indexOf(move.state.facing)
      const pos = pixel(move.state.position, game)
      assert(pass.tick === move.tick && dir >= 0, key)
      assert.deepEqual(pixel(move.before.position, game), previous.pos, key)
      assert.deepEqual(
        pos.map((n, i) => n - previous.pos[i]),
        [dir < 2 ? -16 : 16, dir === 0 || dir === 3 ? 8 : -8],
        key,
      )
      steps.push({ pos, dir })
      clock.phase = (clock.phase + 1) % 4
      foot = cycle[clock.phase]
      clock.gait.push(dir * 3 + foot)
    }
    const { pos, dir } = steps.at(-1)
    poses.push(checkPartyPair(row, true, pos, dir, companion(steps, scene, terrain), foot))
  }
  assert(!actions.slice(j).some((a) => a.move), 'missing party submission')
  return compact(poses, (p) => p)
}

export function caveFormation(config, rooms, again, fights, ports) {
  const { game, story, fresh, commands } = config
  const clock = clocks(story, game, config.beats)
  let steps = [{ pos: [1824, 1872], dir: 1 }]
  const motion = rooms.map((views, i) => {
    if (i) steps = [{ pos: destination(commands[ports[i - 1][0]].operands), dir: steps.at(-1).dir }]
    return roomParty(config, clock, views, steps, fights)
  })
  const end = steps.at(-1)
  assert.deepEqual(end, { pos: [880, 808], dir: 1 }, 'boss approach')
  if (!fresh) return { motion, gait: clock.gait }
  const replay = clocks(fresh, game, config.readbackBeats)
  const restored = roomParty(config, replay, again, steps)
  assert.equal(replay.gait.length, 1, 'boss contact movement')
  assert.deepEqual(steps.at(-1), { pos: [864, 800], dir: 1 })
  return { motion, restored, gait: clock.gait }
}
