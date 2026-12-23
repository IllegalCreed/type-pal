import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { steps } from './suzhou-serpent-patrol.mjs'
import { pixel } from './suzhou-world-draws.mjs'

// Resolve the original auto route, including PAL's short final step to a turn.
// Only follow the prefix we actually witness. e591's source pauses (0x09)
// do not consume a spatial step.
function patrol({ x, y, autoLabel, id }, commands) {
  const path = [[[x, y]]]
  for (let ip = Number(autoLabel.slice(2)); ; ip++) {
    const op = commands[ip]
    if (op.opcode === 9) continue
    if (op.opcode !== 0x10 && op.opcode !== 0x11) break
    path.push(...steps(path.at(-1)[0], op))
    if (id === 591 && ip === 9050) break
  }
  return path.filter(([p], i) => !i || !same(p, path[i - 1][0]))
}

// An intermediate fractional position may be committed and then snapped
// within the very same tick. Only a completed tick may advance the patrol.
function observed(trace, key, game) {
  const draws = new Map()
  for (const e of trace.events) {
    if (e.kind !== 'actor' || e.id !== key || e.scene !== 's035' || !e.state?.visible) continue
    draws.set(e.tick, { tick: e.tick, order: e.order, pixel: pixel(e.state.position, game) })
  }
  return [...draws.values()]
}

export function inspectPatrol(ctx, source, actor, activations, pages) {
  const { r, story, fresh } = ctx,
    game = r.engine === 'game'
  const { commands, garden } = source
  const key = `e${actor}`
  const raw = garden.eventObjects.find((a) => a.id === actor)
  const route = patrol(raw, commands)
  const draws = observed(story, key, game)
  const readback = observed(fresh, key, game)
  // The browser keeps recording after the save commit. Start readback
  // at that exact saved coordinate, never at a later recording boundary.
  const state = game
    ? ctx.save.gs.allEventObjects[actor]
    : ctx.save.world.script.entityPos.s035[key]
  const saved = game ? [state.x, state.y] : pixel([state.col, state.row], game)
  assert.deepEqual(readback[0].pixel, saved, `${key} restore position`)
  const unique = (events) =>
    events.filter((x, i, all) => !i || !same(x.pixel, all[i - 1].pixel)).map((x) => x.pixel)
  const movement = unique(draws),
    resumed = unique(readback)
  const cursor = movement.findIndex((p) => same(p, saved))
  assert(
    cursor >= 0 && movement.length > 1 && resumed.length > 1,
    `missing patrol or readback ${key}`,
  )
  assert.deepEqual(
    movement,
    route.slice(0, movement.length).map((x) => x[0]),
    `${key} missed a patrol step`,
  )
  assert.deepEqual(
    resumed,
    route.slice(cursor, cursor + resumed.length).map((x) => x[0]),
    `${key} missed readback step`,
  )
  const speeches = []
  for (const { run, keyDown } of activations) {
    const before = observed({ events: story.events.filter((e) => e.order < run) }, key, game)
    const edge = before.at(-1)
    // A moving actor may enter reach on its fractional update and snap
    // to the source destination on that same tick before the first paint.
    const at = draws.find((x) => x.tick === edge.tick)
    if (!same(edge.pixel, at.pixel)) {
      assert(!game && actor === 598 && run < at.order, `unexpected same-tick movement ${key}`)
      assert.deepEqual(
        [edge.pixel, at.pixel],
        [
          [1452, 762],
          [1456, 760],
        ],
      )
    }
    const down = keyDown && before.findLast((x) => x.order < keyDown)
    const index = route.findIndex(([p]) => same(p, at?.pixel))
    assert(index >= 0, `missing ${key}`)
    const delta = down ? index - route.findIndex(([p]) => same(p, down.pixel)) : 0
    if (down) {
      // Game may move between the physical keydown and the engine's
      // poll. Count the actual world step, never a pixel tolerance.
      assert(
        delta === 0 || (game && delta === 1),
        `moved more than one update while polling ${key}`,
      )
      if (delta) assert(at.order > keyDown)
    }
    speeches.push({
      run,
      keyDown,
      trigger: edge.pixel,
      down: down?.pixel,
      position: at.pixel,
      index,
      pollSteps: delta,
    })
  }
  for (const page of pages.filter((p) => p.scene === 's035')) {
    const frozen = page.cast.find((a) => a[0] === key)
    if (!frozen) continue
    const { position, index } = speeches[page.talk]
    assert.deepEqual(frozen.slice(1, 3), position, `${key} not held at its activation`)
    assert.equal(frozen[5], raw.spriteNum, `${key} wrong costume`)
    if (actor !== page.actor) {
      const [, dir] = route[index]
      assert.equal(frozen[3], ['down', 'left', 'up', 'right'][dir], `${key} interrupted facing`)
      if (!game) assert.equal(frozen[4], 3 * dir, `${key} not standing during hold`)
    }
  }
  return { key, steps: movement.length - 1, cursor, resumed: resumed.length - 1, speeches }
}
