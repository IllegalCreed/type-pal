import assert from 'node:assert/strict'
import { originalClock, quadrant } from './suzhou-city-paths.mjs'
import { streetCommands } from './suzhou-street-gestures.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { script } from './suzhou-tournament-stage.mjs'
import { directions, leader, pixel } from './suzhou-world-draws.mjs'

function patrolClock(story, game, views) {
  const visit = views[0].pass.sceneVisit
  const controls = story.events.filter((e) => e.sceneVisit === visit && e.kind === 'control')
  return story.causes.filter((c) => {
    if (c.sceneVisit !== visit || c.scene !== 's042') return false
    if (game) return c.phase === 'auto-batch-start'
    return (
      c.phase === 'cadence' &&
      c.after.tick > c.before.tick &&
      !c.frozen &&
      controls.findLast((e) => e.order < c.order)?.state
    )
  })
}

function pursuit(config, id, actor) {
  const { commands, exterior, story, game } = config
  const ip = Number(actor.autoLabel.slice(2))
  const [range, speed, floating] = script(commands)(ip, 0x4c)
  const chase = exterior.entities.find((e) => e.id === id).hostile.chase
  assert.deepEqual(
    [chase.range, chase.speed, !!chase.floating],
    [range || 8, speed || 4, !!floating],
    `chase definition ${id}`,
  )
  if (game) originalClock({ ...config, scene: 's042' }, id, streetCommands(story, id, game), actor)
  // Sprite 11 has an eleven-frame absolute strip. Only the directional
  // variant at the cave uses the two-frame bank selected by the source.
  assert(actor.nSpriteFrames === 2 || (!actor.nSpriteFrames && actor.spriteNum === 11), id)
  let dir = actor.direction,
    pos = [actor.x, actor.y],
    phase = actor.currentFrameNum
  const strides = []
  let paints = 0
  function advance(view, party) {
    const { row, pass } = view
    phase = (phase + 1) % (actor.nSpriteFrames || 11)
    const dx = party[0] - pos[0],
      dy = party[1] - pos[1]
    const distance = (Math.abs(dx) || Number(game)) + 2 * (Math.abs(dy) || Number(game))
    if (distance >= chase.range * 32) return
    assert(distance >= 48, `unexpected contact ${id}`)
    // PAL chooses randomly only on a zero pixel axis. Reforge's
    // facingToward resolves that tie to the positive axis.
    const actual = pass.actors.get(id),
      step = directions.indexOf(actual.facing)
    const sx = step < 2 ? -1 : 1,
      sy = step === 0 || step === 3 ? 1 : -1
    dir = quadrant(game && !dx ? sx : dx, game && !dy ? sy : dy)
    const expected = [
      pos[0] + (dir < 2 ? -2 : 2) * chase.speed,
      pos[1] + (dir === 0 || dir === 3 ? 1 : -1) * chase.speed,
    ]
    const key = `${id} chase at ${row.id}`
    assert.equal(step, dir, key)
    assert.deepEqual(pixel(actual.position, game), expected, key)
    pos = expected
    strides.push([row.id, ...pos, directions[dir], phase])
  }
  function pose(view) {
    if (checkPose(view, game, id, pos, dir, dir * actor.nSpriteFrames + phase)) paints++
  }
  return { advance, pose, record: () => ({ strides, paints }) }
}

export function cavePursuit(config, parts, source) {
  const { story, game } = config
  const actors = new Map(Array.from(source, ([id, actor]) => [id, pursuit(config, id, actor)]))
  const clocks = []
  // The first exterior visit advances the same registers the second
  // one resumes. Each chase targets the pre-step party, including on
  // the tick when the new position first comes into view.
  for (const views of parts) {
    const beats = patrolClock(story, game, views)
    let count = 0,
      point = leader(views[0].row).position
    for (const view of views) {
      const { row, pass } = view
      if (beats[count]?.order < pass.order) {
        const beat = beats[count++]
        assert.equal(
          pass.tick,
          game ? beat.tick : beat.after.tick,
          `missing chase paint at ${row.id}`,
        )
        for (const actor of actors.values()) actor.advance(view, point)
      }
      for (const actor of actors.values()) actor.pose(view)
      point = leader(row).position
    }
    assert(count && count === beats.length, 'truncated chase clock')
    clocks.push(count)
  }
  return { clocks, actors: Object.fromEntries(Array.from(actors, ([id, a]) => [id, a.record()])) }
}
