import assert from 'node:assert/strict'
import { sprite } from './story-world-frames.mjs'
import { cycle } from './suzhou-party-clock.mjs'

// Game's slow walk (L27419) tries every other world update depending
// on the object id and frame parity. Reforge schedules the sixteen
// half-steps on a sceneTimeline. Check the two actors together on every
// submission, before pairing the same strides for the cast comparison.
export function meetingStride(story, game, cliff) {
  const start = cliff.findIndex(({ pass }) => pass.actors.get('e2982').visible)
  assert(start > 0)
  const reveal = cliff[start].pass.tick
  const clocks = story.causes.filter((q) => q.phase === 'clock')
  const clock = (pass) => clocks.findLast((q) => q.order < pass.order).clock
  const origin = game ? reveal : clock(cliff[start].pass).now
  const early = game && (reveal + 1 + 2982) % 2 === 0
  const aligned = new Map(),
    steps = [],
    seen = new Set()
  for (const { row, pass } of cliff.slice(start)) {
    const beat = game ? pass.tick - origin : Math.floor((clock(pass).now - origin) / 100)
    if (beat > 32) break
    assert(beat >= 0)
    seen.add(beat)
    const stride = Math.floor((beat + Number(early)) / 2)
    const song = sprite(row, 'e2982')
    const tao = sprite(row, 'e2981')
    const n = Number(beat >= 28) + Number(beat >= 29)
    const pose = (a) => [a.asset, ...a.position, a.facing, a.frame]
    assert.deepEqual(
      pose(song),
      [83, 832 - 4 * stride, 1728 - 2 * stride, 'left', 3 + cycle[stride % 4]],
      `Song beat ${beat}`,
    )
    assert.deepEqual(
      pose(tao),
      [
        22,
        656 + 8 * n,
        1656 + 4 * n,
        beat < 20 ? 'up' : 'right',
        beat < 20 ? 6 : 9 + Number(n === 1),
      ],
      `Tao beat ${beat}`,
    )
    if (steps.length === stride) steps.push(song)
    if (early && beat % 2 === 1) aligned.set(row, steps[stride - 1])
  }
  assert.deepEqual(
    [...seen],
    Array.from({ length: 33 }, (_, i) => i),
  )
  assert.equal(steps.length, 17)
  const phases = invitations(story, game, cliff, clock, aligned)
  return { aligned, origin, early, phases }
}

// L27315 starts a fast walk, two yields and then the slow walk at
// L27419. L27395 starts a second slow walk directly. Only the first
// eligible *even* update can start those slow strides in Game. Turns
// and the seven L27423 nudges keep their original clocks throughout.
function invitations(story, game, cliff, clock, aligned) {
  const calls = story.causes.filter((c) => c.phase === 'command' && c.scene === 's181')
  const tracks = calls.filter((c) => c.occurrence?.command?.kind === 'sceneTimeline')
  return [27315, 27395].map((ip, i) => {
    const cue = game ? calls.findLast((q) => q.ip === ip) : tracks[2 + i]
    const start = game ? cue.tick : cue.clock.now
    const begin = i ? 1 : 13
    const reference = i ? 1 : 14
    const first = game ? begin + ((start + begin + 2982) % 2) : reference
    const through = i ? 49 : 22
    const seen = new Set()
    const samples = new Map()
    const corrections = []
    for (const { row, pass } of cliff) {
      if (pass.order < cue.order) continue
      const beat = game ? pass.tick - start : Math.floor((clock(pass).now - start) / 100)
      if (beat > through) break
      seen.add(beat)
      const fast = i ? 0 : Math.min(10, beat)
      const step = (at) => Math.min(i ? 8 : 4, Math.max(0, 1 + Math.floor((beat - at) / 2)))
      const n = step(first)
      const back = i ? Math.max(0, Math.floor((beat - 28) / 3)) : 0
      const x = (i ? 688 : 768 - 6 * fast - Number(fast === 10) * 4) - 4 * n + 4 * back
      const song = sprite(row, 'e2982')
      const phase = !i && fast < 10 ? fast : n
      const tao = i ? (beat < 6 ? 2 : 1) : beat < 16 ? 3 : beat < 22 ? 2 : 1
      const chief = i && beat < 26 ? 0 : 1
      const stance = (a) => [a.asset, ...a.position, a.facing, a.frame]
      assert.deepEqual(
        stance(song),
        [83, x, 1312 + x / 2, 'left', 3 + cycle[phase % 4]],
        `Song ${ip} beat ${beat}`,
      )
      assert.deepEqual(
        stance(sprite(row, 'e2981')),
        [22, 672, 1664, ['down', 'left', 'up', 'right'][tao], tao * 3],
        `Tao ${ip} beat ${beat}`,
      )
      assert.deepEqual(
        stance(sprite(row, 'e2980')),
        [596, 640, 1632, chief ? 'right' : 'down', chief * 3],
        `chief ${ip} beat ${beat}`,
      )
      if (!back && fast === (i ? 0 : 10)) samples.set(n, song)
      if (n !== step(reference)) corrections.push([row, step(reference)])
    }
    assert.deepEqual(
      [...seen],
      Array.from({ length: through + 1 }, (_, j) => j),
    )
    assert.equal(samples.size, i ? 9 : 5)
    for (const [row, n] of corrections) {
      assert(samples.has(n) && !aligned.has(row))
      aligned.set(row, samples.get(n))
    }
    return { ip, start, first, through }
  })
}
