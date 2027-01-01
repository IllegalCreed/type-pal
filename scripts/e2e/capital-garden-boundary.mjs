import assert from 'node:assert/strict'
import { waveBeforeFirstComposite, waveCycle } from './baihe-pool-clocks.mjs'
import { butterflies, gardenCast } from './capital-garden.mjs'
import { actorRenderPasses } from './native-actor-passes.mjs'
import { canCover } from './patrol-cover.mjs'
import { displayRows } from './story-world-frames.mjs'
import { caveStage } from './suzhou-cave-stage.mjs'
import { cycle } from './suzhou-party-clock.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { directions, member, memberDepth, pixel, sceneActors } from './suzhou-world-draws.mjs'

// The party is still. A passing actor can clip into view and re-sort
// both the sprite queue and its covers. Check every merged slot before
// removing that actor's independently verified step from the comparison.
function slots({ row, pass }, actors, report, game) {
  const {
    cover,
    camera: [cx, cy],
  } = row.world
  const source = Object.fromEntries([...actors.values()].map((a) => [a.id, a]))
  const drawn = [...row.cast]
  for (const [id, s] of pass.actors) {
    if (s.drawStatus === 'drawn' && !drawn.some((a) => a.id === id))
      drawn.push({
        id,
        position: pixel(s.position, game),
        rect: s.geometry.worldRect,
        drawOrder: s.drawOrder,
      })
  }
  // Game inserts a sprite's covers immediately after that sprite.
  // Reforge appends covers after all sprites. Equal depths are stable.
  const rank = ({ id }) =>
    member(id) ? (game ? -10 : 3000) + (id === 'party' ? 0 : 1) : actors.get(id).id
  drawn.sort((a, b) => rank(a) - rank(b))
  const queue = []
  const tiles = new Map()
  for (const t of cover) {
    if (!game) continue
    const y = t.rect[1] + cy + 8,
      half = (y / 8) % 2
    tiles.set([t.depth, ...t.rect].join(), {
      depth: t.depth,
      col: (t.rect[0] + cx + 16 - 16 * half) / 32,
      y: Math.trunc(y / 16),
      half,
      topDepth: y + 16 * Math.trunc((t.depth - y - 7) / 8),
    })
  }
  for (const actor of drawn) {
    const { id, position } = actor
    const depth =
      position[1] +
      (member(id)
        ? memberDepth(id, game, report.hashes)
        : 9 + 8 * source[Number(id.slice(1))].sLayer)
    queue.push({ depth, actor })
    for (const tile of tiles.values()) if (canCover(actor, tile, source)) queue.push(tile)
  }
  if (!game) queue.push(...cover)
  assert.equal(queue.length, drawn.length + cover.length, `cover count at ${row.id}`)
  queue.sort((a, b) => a.depth - b.depth)
  for (const [i, { actor }] of queue.entries())
    if (actor) assert.equal(actor.drawOrder, i, `draw slot ${actor.id} at ${row.id}`)
}

function projectCast(before, row, moving) {
  const still = (actor) => !moving.includes(actor.id)
  const prior = before.cast.filter(still)
  const current = row.cast.filter(still)
  assert.deepEqual(
    current.map((a) => a.id),
    prior.map((a) => a.id),
    `static cast ${row.id}`,
  )
  let next = 0
  const cast = before.cast.map((a) =>
    still(a) ? { ...current[next++], drawOrder: a.drawOrder } : a,
  )
  const { cover, coverOwners } = before.world
  return { ...row, cast, world: { ...row.world, cover, coverOwners } }
}

// During the incense spell the wave continues across the same-page
// boundary. Count draws before the first sample from the native clock.
function waves(rows, previous, report, story) {
  for (const q of rows) {
    assert(q.painted && !q.effects.held)
    assert.deepEqual([q.effects.wave, q.effects.fieldMotion.shift], [2, 0])
  }
  waveCycle(rows)
  if (!previous) return
  const first = rows[0]
  const render = story.worldRenders.findLast((e) => e.atMs <= first.atMs)
  const n = waveBeforeFirstComposite(story, report, first, render, first.world.scene)
  waveCycle([previous])
  const [, phase, advance] = previous.effects.fieldMotion.wave
  assert.equal(first.effects.fieldMotion.wave[1], (phase + Number(advance) + n) % 32)
}

// Releasing a direction at the end marker leaves the party mid-stride.
// A resumed page may submit draws both before and after the first update.
// Derive both poses from the parked phase, never from the incoming image.
export function releasedStride(previous, row, story, game, partySize = 2) {
  const frames = new Map()
  const party = previous.cast.filter((a) => member(a.id))
  // The submerged party is parked. The leader's four-frame resource
  // includes directional stands at 4 and 8. Neither is a released step.
  if (previous.world?.scene === 's144') {
    const { previousTrace } = suzhouEntry(story, game)
    const { scene, actors, control, routeReady, routeDialogue } = previousTrace.final
    const leader = actors.party
    assert.deepEqual(
      [scene, row.world.scene, control, routeReady, routeDialogue, leader.walking, leader.sprite],
      ['s144', 's144', true, true, false, false, game ? 534 : 'sprite-534'],
    )
    const assigned = game && leader.scriptedFrame != null
    if (assigned) {
      // L24776 explicitly assigns the party's first right pose at the dive.
      assert.deepEqual(
        [leader.scriptedFrame, leader.facing, leader.position],
        [9, 'right', [1184, 272]],
      )
    }
    const members = ['party', 'party-member-1', 'party-member-2']
    for (const cast of [party, row.cast.filter((a) => member(a.id))]) {
      assert.equal(cast.length, members.length)
      for (const [i, id] of members.entries()) {
        const a = cast.find((q) => q.id === id)
        const d = directions.indexOf(leader.facing)
        assert(a && d >= 0)
        assert.deepEqual(
          [a.asset, a.facing, a.frame],
          [[534, 532, 533][i], leader.facing, (i || assigned ? 3 : 4) * d],
        )
        if (!i) assert.deepEqual(a.position, pixel(leader.position, game))
      }
    }
    return frames
  }
  if (!party.some((a) => a.frame % 3)) return frames
  const { startTick, stepFrame } = suzhouEntry(story, game)
  const foot = cycle[stepFrame]
  assert(foot && (partySize === 1 || partySize === 2) && party.length === partySize)
  for (const actor of party) {
    const dir = directions.indexOf(actor.facing)
    assert(dir >= 0 && actor.frame === 3 * dir + foot)
    frames.set(actor.id, 3 * dir)
  }
  const draws = story.worldRenders.filter((d) => d.atMs <= row.atMs)
  const last = draws.at(-1)
  assert(last && last.tick > startTick)
  assert(
    !story.inputs.some(
      (e) => e.type === 'keydown' && (e.order <= last.order || e.atMs <= row.atMs),
    ),
  )
  const states = story.events.filter(
    (e) => e.kind === 'actor' && e.id === 'party' && e.order <= last.order,
  )
  const stop = states.find((e) => e.state.walking === false)
  assert(states[0]?.state.walking && stop?.tick === startTick + 1)
  for (const e of states) assert.equal(e.state.walking, e.order < stop.order)
  if (game) assert.equal(stop.source, 'commit:tickSceneInput')
  else {
    const first = story.causes.find((e) => e.phase === 'cadence' && e.after.tick > e.before.tick)
    assert(first && !first.frozen && first.order < stop.order)
    assert.deepEqual([first.before.tick, first.after.tick], [startTick, stop.tick])
  }
  // The native actor tap records the leader. The composite queue records
  // both sprites, including the companion, at every display submission.
  for (const id of ['party', 'party-member-1'].slice(0, partySize)) {
    assert(frames.has(id))
    assert.equal(row.cast.find((a) => a.id === id)?.frame, frames.get(id))
  }
  const pending = new Map(draws.map((d) => [d.renderId, d]))
  for (const [id, e] of actorRenderPasses(story)) {
    if (id > last.renderId || e.id !== 'party') continue
    const draw = pending.get(id)
    assert(draw && pending.delete(id) && draw.tick >= startTick)
    assert.equal(draw.tick === startTick, draw.order < stop.order)
    const a = party.find((q) => q.id === e.id)
    const s = e.state
    const expected = draw.tick === startTick ? a.frame : frames.get(e.id)
    assert.deepEqual(
      [
        s.visible,
        s.drawStatus,
        s.fallback,
        s.facing,
        pixel(s.position, game),
        s.frame,
        game ? s.assetId : s.resourceAssetId,
      ],
      [
        true,
        'drawn',
        game ? false : undefined,
        a.facing,
        a.position,
        expected,
        game ? a.asset : `sprite.pal.${String(a.asset).padStart(3, '0')}`,
      ],
      `released stride ${e.id} render ${id}`,
    )
  }
  assert.equal(pending.size, 0)
  return frames
}

export function mobileBoundary(rows, report, story, stage, moving, wave = false) {
  const game = report.engine === 'game'
  const tape = rows[0].id === 0 && suzhouEntry(story, game).previousPresentation
  const previous = tape ? displayRows(tape).at(-1) : undefined
  if (wave) waves(rows, previous, report, story)
  const claims = new Map()
  for (const [i, row] of rows.entries()) {
    if (stage) slots(stage.rooms[0][i], stage.sources.get(row.world.scene), report, game)
    const prior = i ? rows[i - 1] : previous
    if (!prior) continue
    claims.set(row.id, {
      frames: i ? new Map() : releasedStride(prior, row, story, game),
      beforeArrival() {
        const earlier = stage ? projectCast(prior, row, moving) : row
        if (!wave) return earlier
        const effects = earlier.effects
        return {
          ...earlier,
          effects: {
            ...effects,
            fieldMotion: { ...effects.fieldMotion, wave: prior.effects.fieldMotion.wave },
          },
        }
      },
    })
  }
  return claims
}

export function manorWaveBoundary(rows, report, story) {
  assert(rows.every((q) => q.world.scene === 's119'))
  return mobileBoundary(rows, report, story, null, [], true)
}

export function gardenBoundary(rows, report, story, source, entering) {
  assert(rows.every((q) => q.world.scene === 's108'))
  const { fragment } = report
  function active(id) {
    if (['104', '105'].includes(fragment)) return id === 'e2000' ? true : undefined
    if (fragment === '109' || (fragment === '110' && entering))
      return id === 'e2005' ? true : undefined
    if (['110', '111'].includes(fragment)) return id === 'e2002' ? true : undefined
    assert(['113', '114', '117', '118'].includes(fragment))
    if (['e1998', 'e1999'].includes(id)) return false
    if (['e2007', 'e2008'].includes(id)) return true
  }
  const actors = sceneActors(source.scenes)
  const stage = caveStage(
    { ...source, report, story, game: report.engine === 'game' },
    story,
    [rows],
    actors,
    active,
  )
  gardenCast({ r: report, story }, source, [stage], actors)
  return mobileBoundary(
    rows,
    report,
    story,
    { ...stage, sources: actors },
    butterflies,
    ['113', '114'].includes(fragment),
  )
}
