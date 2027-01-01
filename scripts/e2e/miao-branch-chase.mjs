import assert from 'node:assert/strict'
import { quadrant } from './suzhou-city-paths.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { directions, pixel } from './suzhou-world-draws.mjs'

// A flying pursuer has no terrain probe. Game moves at every 0x4c,
// including the scripted descent. Reforge moves after world release.
export function flightPath(story, game, source, id) {
  const n = Number(id.slice(1))
  const { events, causes } = story
  const { x, y, autoLabel } = source.scenes.s185.eventObjects.find((a) => a.id === n)
  const ip = Number(autoLabel.slice(2))
  const { opcode, operands } = source.commands[ip]
  const { chase } = source.definitions.s185.entities.find((a) => a.id === id).hostile
  assert.deepEqual(
    [opcode, operands, chase],
    [76, [8, 6, 1], { speed: 6, range: 8, floating: true }],
  )
  const moves = [],
    native = game
      ? causes.filter(
          (c) =>
            c.phase === 'auto-step' &&
            c.actor === n &&
            c.before.position.join() !== c.after.position.join(),
        )
      : []
  let previous = [x, y],
    party
  for (const q of events) {
    if (q.kind !== 'actor' || q.scene !== 's185') continue
    if (q.id === 'party') party = pixel(q.state.position, game)
    if (q.id !== id || !q.before || q.before.position.join() === q.state.position.join()) continue
    assert.deepEqual(
      [pixel(q.before.position, game), q.source, q.state.visible, q.state.state],
      [previous, game ? 'commit:monsterChasePlayer' : 'commit:meta.entity.pos', true, 2],
    )
    const dx = party[0] - previous[0],
      dy = party[1] - previous[1]
    assert((Math.abs(dx) || Number(game)) + 2 * (Math.abs(dy) || Number(game)) < 32 * chase.range)
    const facing = directions.indexOf(q.state.facing)
    const dir = quadrant(
      game && !dx ? (facing < 2 ? -1 : 1) : dx,
      game && !dy ? ([1, 2].includes(facing) ? -1 : 1) : dy,
    )
    const position = [
      previous[0] + (dir < 2 ? -12 : 12),
      previous[1] + ([1, 2].includes(dir) ? -6 : 6),
    ]
    assert.deepEqual(pixel(q.state.position, game), position)
    if (game) {
      const command = native[moves.length]
      assert.deepEqual(
        [
          command.occurrence.ip,
          command.occurrence.command,
          command.tick,
          command.before.position,
          command.after.position,
          command.after.facing,
          facing,
        ],
        [ip, source.commands[ip], q.tick, previous, position, q.state.facing, dir],
      )
    }
    previous = position
    moves.push({ order: q.order, tick: q.tick, position, dir, party })
  }
  if (game) assert.equal(moves.length, native.length)
  return moves
}

export function upperPursuit(story, game, source) {
  const moves = flightPath(story, game, source, 'e3125')
  const control = story.events.filter((q) => q.kind === 'control')
  const departure = interactiveRuns(story, game)[0]
  const release = control.find((q) => q.state && q.order > departure.order)
  const landing = control.find((q) => !q.state && q.order > release.order)
  assert.equal(moves[0].tick - release.tick, game ? -4 : 1)
  if (game) assert.equal(moves.at(-1).tick - landing.tick, 17)
  else {
    // Resolve the party's pre-input foot on every released beat. An
    // immediate south turn can leave the radius exactly on beat seven.
    const path = story.events.filter((q) => q.kind === 'actor' && q.id === 'party')
    let previous = [1712, 600]
    const expected = []
    for (let tick = release.tick + 1; tick <= landing.tick; tick++) {
      const last = path.findLast((q) => q.tick < tick)
      const party = pixel(last.state.position, false)
      const dx = party[0] - previous[0],
        dy = party[1] - previous[1]
      if (Math.abs(dx) + 2 * Math.abs(dy) >= 8 * 32) continue
      previous = [previous[0] + (dx < 0 ? -12 : 12), previous[1] + (dy < 0 ? -6 : 6)]
      expected.push([tick, party, previous])
    }
    assert.deepEqual(
      moves.map(({ tick, party, position }) => [tick, party, position]),
      expected,
    )
  }
  return moves
}
