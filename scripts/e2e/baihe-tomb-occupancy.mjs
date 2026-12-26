import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { formation } from './jade-gate-party.mjs'
import { foot } from './story-world-frames.mjs'
import { pixel } from './suzhou-world-draws.mjs'

// The first doorway has a mobile collision body. Game probes a full tile
// beyond it, Reforge sweeps a half tile. Only a witnessed difference at
// this corner is eligible for paired collision replay.
export function doorSample({ scene, history, pass, game, events, terrain, frame }) {
  const id = 'e1147'
  if (scene !== 's060' || history.length < 3) return
  const actor = new Map(pass.actors).get(id)
  if (!actor?.visible || !actor.position) return
  const state = events.get(id)?.findLast((e) => e.order < pass.order)?.state
  if (!(state?.state >= 2)) return
  const pos = pixel(actor.position, game)
  const [x, y] = history.at(-1).pos
  if (Math.abs(x - pos[0]) + 2 * Math.abs(y - pos[1]) > 96) return
  const trail = history.slice(-3)
  function project(point) {
    const actors = new Map(pass.actors)
    if (point) {
      const [u, v] = point
      actors.set(id, {
        ...actor,
        position: game ? point : [(2 * v + u) / 32, (2 * v - u) / 32, 0],
      })
    } else actors.delete(id)
    return formation(trail, terrain, { ...pass, actors }, game, events)
  }
  // At speed four the four native half-tile destinations are exhaustive.
  const alternatives = new Map()
  for (const [dx, dy] of [
    [0, 0],
    [-8, -4],
    [-8, 4],
    [8, -4],
    [8, 4],
  ]) {
    const point = [pos[0] + dx, pos[1] + dy]
    alternatives.set(point.join(), project(point))
  }
  return { id, pos, frame, order: pass.order, clear: project(null), alternatives }
}

// At the bend the same pursuer can make contact on any of the three
// committed steps. Reconstruct both occupancies from this
// visit's pre-battle state. Never infer a defeat from a missing drawing.
export function contactSample({ scene, history, pass, game, events, terrain, frame }, fights) {
  if (scene !== 's065' || history.length < 3) return
  const id = 'e1307'
  const fight = fights.find((q) => q.id === id && q.visit === pass.sceneVisit)
  if (!fight) return
  const active = frame <= fight.before
  if (!active && frame < fight.firstLight) return
  const states = events.get(id)
  const atContact = states?.findLast((e) => e.order < fight.turn)
  const current = states?.findLast((e) => e.order < pass.order)
  const actor = new Map(pass.actors).get(id)
  if (!actor?.position || !atContact?.state.visible || atContact.state.state < 2) return
  const pos = pixel(atContact.state.position, game)
  if (
    !equal(pixel(actor.position, game), pos) ||
    actor.visible !== active ||
    current?.state.visible !== active ||
    (active ? current.state.state < 2 : current.state.state > 0)
  )
    return
  const trail = history.slice(-3)
  if (!equal(trail[0].pos, [pos[0] - 16, pos[1] - 8])) return
  const actors = new Map(pass.actors)
  actors.delete(id)
  const clear = formation(trail, terrain, { ...pass, actors }, game, events)
  actors.set(id, { ...actor, visible: true })
  const contacts = new Map(events)
  contacts.set(id, [active ? current : atContact])
  if (!active && atContact.order >= pass.order) return
  const blocked = formation(trail, terrain, { ...pass, actors }, game, contacts)
  if (equal(clear, blocked)) return
  const contact = { active, before: fight.before, firstLight: fight.firstLight, base: trail[0].pos }
  // The middle landing is eligible only when the input commit and the last
  // party observation before the fight both put the leader on that tile.
  const [base, middle, corner] = trail
  if (!active && middle.order < fight.turn) {
    const party = events.get('party')
    const commit = party.find((e) => e.order === middle.order)
    const last = party.findLast((e) => e.order < fight.turn)
    assert(base.order < middle.order && fight.turn < corner.order && corner.order < pass.order)
    assert.deepEqual(
      [commit.sceneVisit, commit.source, pixel(commit.state.position, game)],
      [fight.visit, game ? 'commit:tickSceneInput' : 'commit:player.input', middle.pos],
    )
    assert.deepEqual([last.sceneVisit, pixel(last.state.position, game)], [fight.visit, middle.pos])
    assert.deepEqual(middle.pos, [pos[0] - 32, pos[1]])
    contact.middle = {
      position: middle.pos,
      commit: commit.order,
      observed: last.order,
      turn: fight.turn,
      corner: corner.order,
    }
  }
  return {
    id,
    pos,
    frame,
    order: pass.order,
    clear,
    blocked,
    contact,
  }
}

function projectPair(pair, sides, crew) {
  const [a, b] = pair
  if (!a.contact) {
    if (
      equal(a.pos, b.pos) ||
      !a.alternatives.has(b.pos.join()) ||
      !b.alternatives.has(a.pos.join())
    )
      return
    return pair.map((sample) => pair.map((q) => sample.alternatives.get(q.pos.join())))
  }
  if (!equal(a.pos, b.pos) || a.contact.active === b.contact.active) return
  const shared = []
  for (const [n, sample] of pair.entries()) {
    const {
      id,
      pos,
      contact: { active, base, middle, before, firstLight },
      frame,
    } = sample
    const { battle, cast } = sides[n].side
    const encounter = battle.encounters.find((e) => e.id === id)
    assert.equal(encounter.leg, 'to-e1287')
    assert.equal(encounter.scene, 's065')
    if (middle) {
      assert(!active && middle.commit <= middle.observed && middle.observed < middle.turn)
      assert(middle.turn < middle.corner && middle.corner < sample.order)
      assert.deepEqual(middle.position, [pos[0] - 32, pos[1]])
    }
    assert.deepEqual(foot(encounter.position), active ? crew[n][0][0] : (middle?.position ?? base))
    assert(active ? frame <= before : frame >= firstLight)
    assert.deepEqual(cast.pursuit.chase.s065.tracks[id].at(-1).slice(1, 3), pos)
    assert.deepEqual(sample.clear[0][2], pos)
    assert.deepEqual(sample.blocked[0][2], base)
    assert.deepEqual(sample.clear[0].slice(0, 2), sample.blocked[0].slice(0, 2))
    const projected = pair.map((q) => (q.contact.active ? sample.blocked : sample.clear))
    shared.push(projected)
  }
  return shared
}

// Each engine must produce the exact positions for BOTH measured
// occupancies. The unmodified frame-by-frame checks (including pursuit)
// run first. Keep the actual two outcomes and draw IDs in the receipt.
export function pairedDoorFormation(game, reforge) {
  const l = game.shared.formation,
    r = reforge.shared.formation
  const paired = [l.slice(), r.slice()]
  for (const [i, left] of l.entries()) {
    const right = r[i]
    if (!right || equal(left, right)) continue
    const a = game.doorSamples?.get(i),
      b = reforge.doorSamples?.get(i)
    if (
      !a ||
      !b ||
      a.id !== b.id ||
      !!a.contact !== !!b.contact ||
      !equal(l[i + 1], r[i + 1]) ||
      !equal(l[i - 1], r[i - 1]) ||
      !l[i + 1]
    )
      continue
    const pair = [a, b]
    const crew = [left, right].map((t) => [t[1], t[3]])
    if (equal(...crew)) continue
    const projections = projectPair(pair, [game, reforge], crew)
    if (!projections) continue
    for (const [n, sample] of pair.entries()) {
      const projected = projections[n]
      for (const j of [0, 1])
        assert.deepEqual(projected[j], crew[j], 'different placement under identical occupancy')
      const { clear } = sample
      assert(crew.filter((x) => equal(x, clear)).length === 1, 'unexplained follower obstruction')
      const [scene, , dir, rear, pose] = [left, right][n]
      paired[n][i] = [scene, projected, dir, rear, pose]
      const { id, pos, frame, order } = sample
      const cast = [game, reforge][n].side.cast
      const track = cast.pursuit.chase[scene].tracks[id]
      assert(
        track.some(([, x, y]) => x === pos[0] && y === pos[1]),
        'missing native pursuer step',
      )
      cast.occupancy ??= []
      cast.occupancy.push({
        step: i + 1,
        id,
        pos,
        frame,
        order,
        ...(sample.contact && { contact: sample.contact }),
        actual: crew[n],
        clear,
        projected,
      })
    }
  }
  return paired
}
