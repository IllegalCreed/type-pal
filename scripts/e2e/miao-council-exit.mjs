import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { foot } from './story-world-frames.mjs'
import { destination } from './suzhou-city-paths.mjs'
import { cycle, settle } from './suzhou-party-clock.mjs'
import { directions, escort, leader, pixel } from './suzhou-world-draws.mjs'

// Follow both the logical party and the last frame actually submitted. The
// resident turns one tick after selection. The script finishes the final
// stride and requests the transfer without presenting that last position.
export function councilExit({ story, rows, r }, commands) {
  const game = r.engine === 'game'
  const calls = story.causes.filter(
    (e) =>
      e.phase === 'command' &&
      e.scene === 's205' &&
      (game ? e.channel === 'trigger' : e.occurrence?.timing === 'interactive'),
  )
  const at = (ip, kind) =>
    calls.find((e) => (game ? e.ip === ip : e.occurrence.command.command?.kind === kind))
  const start = at(29729, 'setParty')
  const end = at(29748, 'loadScene')
  assert(start && end && start.order < end.order, 'missing regroup or transfer')
  const strides = story.events.filter(
    (e) =>
      e.order > start.order &&
      e.order < end.order &&
      e.id === 'party' &&
      e.kind === 'actor' &&
      e.before &&
      !same(e.before.position, e.state.position),
  )
  assert.equal(strides.length, 22)
  assert.equal(strides[0].tick, start.tick, 'delayed regroup')
  assert.equal(strides.at(-1).tick, end.tick, 'late departure')
  const targets = new Map([
    [1, 29730],
    [8, 29732],
    [10, 29733],
    [13, 29745],
    [21, 29746],
  ])
  const screens = rows.filter((r) => r.world?.scene === 's205' && !r.black && !r.effects.held)
  const duo = screens.filter((r) => r.cast.some((a) => a.id === escort))
  assert(duo.length)
  const last = screens.findLast((r) => r.id < duo[0].id && leader(r)?.frame % 3)
  assert(last)
  assert.deepEqual(leader(last).position, foot([107, 55]))
  let phase = cycle.indexOf(leader(last).frame % 3)
  let count = 0
  for (const [i, e] of strides.entries()) {
    phase = (phase + 1) % 4
    const pos = pixel(e.state.position, game)
    if (targets.has(i)) {
      const c = commands[targets.get(i)]
      assert.equal(c.opcode, 0x7b)
      assert.deepEqual(pos, destination(c.operands))
      phase = settle(phase)
    }
    if (i === strides.length - 1) break
    if ([1, 8, 13].includes(i)) {
      assert.equal(strides[i + 1].tick, e.tick, 'walk corner added a beat')
      continue
    }
    const before = count
    while (count < duo.length && same(leader(duo[count])?.position, pos)) {
      const row = duo[count++]
      assert.deepEqual(row.world.camera, [pos[0] - 160, pos[1] - 112])
      for (const [id, asset] of [
        ['party', 5],
        [escort, 2],
      ]) {
        const a = row.cast.find((q) => q.id === id)
        assert(a)
        assert.deepEqual(
          [a.asset, a.frame],
          [asset, 3 * directions.indexOf(a.facing) + cycle[phase]],
          `${id} stride ${i}`,
        )
      }
      if (i <= 3) {
        const post = row.cast.find((a) => a.id === 'e3456')
        assert.deepEqual(
          [post?.facing, post?.frame],
          i === 3 ? ['up', 6] : ['left', 3],
          `resident turn at stride ${i}`,
        )
      }
    }
    assert(count > before, `missing or extra presentation before stride ${i}`)
  }
  assert.equal(count, duo.length, 'extra endpoint before fade')
}
