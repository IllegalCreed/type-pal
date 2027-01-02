import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { cycle, freeClock, settle } from './suzhou-party-clock.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { directions, escort, pixel } from './suzhou-world-draws.mjs'

function checkFoot({ row, pass }, foot) {
  const actors = [...row.cast, ...(row.world.clippedCompanions ?? [])]
  for (const id of ['party', escort]) {
    const actor = actors.find((a) => a.id === id) ?? (id === 'party' && pass.actors.get(id))
    assert(actor, `lost ${id} at ${row.id}`)
    const d = directions.indexOf(actor.facing)
    assert(d >= 0)
    assert.equal(actor.frame, 3 * d + foot, `slope ${id} at ${row.id}`)
  }
}

// The approach, contact hold, pan, snap and resumption all share one
// four-phase clock. Read the starting foot from the actual entry, never
// from the images being checked. The two engines can start on opposite feet.
export function checkSlopeStride(ctx, spec, room, rides) {
  const { story } = ctx
  const game = ctx.r.engine === 'game'
  const entry = suzhouEntry(story, game)
  const { scene, sceneVisit } = room[0].pass
  const { free } = freeClock(story, game)(scene, sceneVisit)
  const moves = story.events.filter(
    (a) =>
      a.kind === 'actor' &&
      a.id === 'party' &&
      a.before &&
      a.order > entry.order &&
      a.sceneVisit === sceneVisit &&
      !same(a.before.position, a.state.position),
  )
  const runs = interactiveRuns(story, game)
  const contacts = spec.dali
    .filter((e) => e.scene === scene)
    .map((e, i) => ({ visit: e, run: runs[i] }))
  const approaches = contacts.filter(({ visit }) => visit.reward)
  const manual = (a) => a.source === (game ? 'commit:tickSceneInput' : 'commit:player.input')
  const snap = (j) =>
    game
      ? moves[j].source === 'commit:applyRawOpcode'
      : moves[j + 1]?.source === 'commit:nudgeParty'
  let phase = entry.stepFrame
  let i = 0
  let snaps = 0
  for (; i < room.length && room[i].pass.order < moves[0].order; i++) checkFoot(room[i], 0)
  for (const [j, move] of moves.entries()) {
    const previous = moves[j - 1]
    const next = moves[j + 1]
    if (snap(j)) {
      // Reposition and the first partial step must be one presentation.
      assert.equal(move.tick, next.tick)
      assert(room[i].pass.order > next.order)
      snaps++
      continue
    }
    const search = approaches.find(({ run }) => move.order < run.order && run.order < next?.order)
    if (manual(move)) {
      assert(free.has(move.tick))
      for (const tick of free)
        if (tick > (previous?.tick ?? -1) && tick < move.tick) phase = settle(phase)
      // A stationary touch trigger holds its landed gait. An explicit
      // search releases that gait on takeover in Reforge.
      if (
        !game &&
        approaches.some(({ run }) => previous?.order < run.order && run.order < move.order)
      )
        phase = settle(phase)
    } else {
      const nudge = !game && move.source === 'commit:nudgeParty'
      if (nudge) {
        assert(snap(j - 1))
        if (previous.state.facing !== move.state.facing) phase = settle(phase)
      } else assert.equal(move.source, game ? 'commit:partyWalkTo' : 'commit:player.pos')
    }
    phase = (phase + 1) % 4
    if (!manual(move) && (manual(next) || snap(j + 1))) phase = settle(phase)
    const begin = i
    while (i < room.length && (!next || room[i].pass.order < next.order)) {
      const draw = room[i++]
      assert.deepEqual(
        rides.get(draw.row)?.key.slice(2, 4) ?? pixel(draw.pass.actors.get('party').position, game),
        pixel(move.state.position, game),
      )
      // A free stationary tick can be painted before the search takes
      // ownership. Derive it from the clock, never from the observed pose.
      const stopped = draw.pass.tick > move.tick && free.has(move.tick + 1)
      const idle =
        search &&
        (game ? draw.pass.tick > move.tick : stopped || draw.pass.order > search.run.order)
      checkFoot(draw, idle ? 0 : cycle[phase])
    }
    assert(i > begin, `missing slope movement ${move.order}`)
  }
  assert.equal(
    snaps,
    contacts.filter(({ visit }) => visit.first >= 25931 && visit.first <= 25949).length,
  )
}
