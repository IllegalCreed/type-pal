import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { cycle, settle } from './suzhou-party-clock.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import {
  activeWorldTicks,
  compact,
  directions,
  escort,
  leader,
  pixel,
} from './suzhou-world-draws.mjs'

const follower = (r) => r.cast.find((a) => a.id === escort)
const initial = [
  [[640, 464], null, 'down'],
  [[1136, 632], [1152, 624], 'down'],
  [[1152, 832], [1136, 824], 'right'],
  [[1376, 864], [1392, 872], 'left'],
]
const blank = (r) => !r.slots.length && !r.marks.length
const beat = (start, end, n) => {
  // Keep adjacent 100 ms beats disjoint even across a render boundary.
  const ms = end.atMs - start.atMs
  assert(
    Math.abs(ms - 100 * n) < 50,
    `incorrect choreography at ${end.id} after ${Math.round(ms)} ms`,
  )
}

function stairs(frames, commands) {
  const steps = frames
    .filter((r, i) => !i || !equal(leader(r).position, leader(frames[i - 1]).position))
    .slice(26, 38)
  const nudges = commands.slice(35682, 35708).filter((c) => c.opcode === 110)
  assert.equal(steps.length, 12)
  let x = 800,
    y = 544
  for (const [i, nudge] of nudges.entries()) {
    x += nudge.operands[0]
    y += nudge.operands[1]
    const hero = leader(steps[i])
    assert.deepEqual([...hero.position, hero.facing], [x, y, 'right'], `staircase step ${i}`)
    if (i) beat(steps[0], steps[i], i)
  }
  return [
    { id: 'stairs', frame: steps[0].id },
    { id: 'stairs-end', frame: steps.at(-1).id },
  ]
}

// L_6873/75 turn the two actors separately. L_6923/25 are two 8-pixel
// movements, each with a complete camera update. The follower looks back
// when the leader contests the fee and stays looking back at his release.
function market(frames, pages, commands, story, game) {
  const shape = (r) => [
    ...leader(r).position,
    leader(r).facing,
    ...follower(r).position,
    follower(r).facing,
  ]
  const before = frames.slice(
    0,
    frames.findIndex((r) => leader(r).position[0] === 1184),
  )
  const turns = before.filter((r, i) => !i || !equal(shape(r), shape(before[i - 1])))
  const pair = (x, h, b) => [x, 832 + (x - 1152) / 2, h, 1136, 824, b]
  assert.deepEqual(
    turns.map(shape),
    [
      pair(1152, 'right', 'right'),
      pair(1152, 'up', 'right'),
      pair(1152, 'up', 'up'),
      pair(1152, 'right', 'up'),
      pair(1160, 'right', 'right'),
      pair(1168, 'right', 'right'),
      pair(1168, 'up', 'up'),
      pair(1168, 'right', 'up'),
    ],
    'fortune teller party order',
  )
  const labels = ['initial', 'li-up', 'linger-up', 'leave', 'half-step', 'landing', 'fee', 'return']
  for (const [i, page] of pages.slice(4).entries()) {
    const visible = turns.findLast((r) => r.id <= page.frame)
    assert.equal(
      visible?.id,
      turns[i === 0 ? 0 : i < 12 ? 2 : i === 12 ? 5 : 6].id,
      `fortune teller turn at ${page.frame}`,
    )
  }
  assert(turns.slice(1).every(blank), 'old dialogue on fortune teller movement')
  // The 0x09 waits start at the first clear submission, not when the
  // previous line finished typing. A 0x05 redraw consumes one beat.
  const clear = (i) => {
    const frame = before.find((r) => r.id > pages[i].frame && blank(r))
    assert(
      frame && (!pages[i + 1] || frame.id < pages[i + 1].frame),
      `missing market wipe after ${i}`,
    )
    return frame
  }
  const nextInk = (i) => {
    const wipe = clear(i)
    const ink = before.find((r) => r.id > wipe.id && !blank(r))
    assert(ink && ink.id <= pages[i + 1].frame, `missing market ink after ${i}`)
    return ink
  }
  const opening = clear(4),
    answer = nextInk(4),
    bill = nextInk(15),
    objection = nextInk(16)
  for (const [i, turn] of [
    [15, 3],
    [16, 6],
    [18, 7],
  ])
    assert.equal(clear(i).id, turns[turn].id, `market turn must coincide with the wipe after ${i}`)
  for (const [ip, from, to] of [
    [6872, opening, turns[1]],
    [6874, turns[1], turns[2]],
    [6876, turns[2], answer],
    [6922, turns[3], turns[4]],
    [6924, turns[4], turns[5]],
    [6926, turns[5], bill],
    [6931, turns[6], objection],
  ]) {
    const op = commands[ip]
    assert.equal(op.opcode, ip < 6876 ? 9 : 5)
    beat(from, to, op.opcode === 9 ? op.operands[0] : 1)
  }
  if (game) {
    for (const [ip, row] of [
      [6872, opening],
      [6873, turns[1]],
      [6875, turns[2]],
      [6878, answer],
      [6921, turns[3]],
      [6923, turns[4]],
      [6925, turns[5]],
      [6928, bill],
      [6930, turns[6]],
      [6933, objection],
      [6939, turns[7]],
    ]) {
      const command = story.causes.findLast(
        (c) => c.scene === 's023' && c.phase === 'command' && c.ip === ip,
      )
      const render = story.worldRenders.findLast((p) => p.atMs <= row.atMs)
      assert(
        command && render.order > command.order && render.tick === command.tick,
        `market render at L_${ip}`,
      )
    }
  }
  return turns.slice(1).map((r, i) => ({ id: `market-${labels[i + 1]}`, frame: r.id }))
}

// Reforge settles once when interaction starts. A stationary touch or an
// onEnter on an already standing party does not. The first free world tick
// can precede the renderer's next control snapshot.
function reforgeHandoff(story, release, previous, beforeTalk) {
  const start = story.causes.findLast(
    (c) =>
      c.order < release.order &&
      c.phase === 'run-started' &&
      c.scope === 'flow' &&
      c.timing === 'interactive',
  )
  const end = story.causes.findLast(
    (c) => c.order < release.order && c.phase === 'run-ended' && c.runId === start?.runId,
  )
  assert(
    start && end && end.order > start.order && end.scene === release.scene,
    'missing party handoff',
  )
  const clock = (event) =>
    story.causes.findLast(
      (c) => c.order < event.order && c.phase === 'cadence' && c.after.tick > c.before.tick,
    )?.after.tick
  assert.deepEqual([end.tick, release.tick], [clock(end), clock(release)], 'party handoff clock')
  assert.equal(start.author.entity === 'e507', Boolean(beforeTalk), 'wrong bedside interaction')
  if (beforeTalk)
    assert(
      previous.order < start.order &&
        start.order < beforeTalk.order &&
        beforeTalk.order < end.order,
      'wrong bedside handoff',
    )
  return { resume: end.tick, interact: beforeTalk && start.tick }
}
function ledger(frames, stage, story, game, phase) {
  const scene = frames[0].world.scene
  const input = game ? 'commit:tickSceneInput' : 'commit:player.input'
  const shift = game ? 'commit:applyRawOpcode' : 'commit:nudgeParty'
  const moves = story.events.filter(
    (e) =>
      e.scene === scene &&
      e.kind === 'actor' &&
      e.id === 'party' &&
      e.before &&
      e.atMs > frames[0].atMs &&
      [input, shift].includes(e.source) &&
      !equal(e.state.position, e.before.position),
  )
  assert.equal(moves.length, [35, 61, 65, 10][stage], `movement budget in ${scene}`)
  const beats = activeWorldTicks(story, game, scene)
  const control = story.events.filter((e) => e.kind === 'control' && e.scene === scene)
  const plans = []
  for (const [i, m] of moves.entries()) {
    const previous = moves[i - 1]
    const player = m.source === input
    const a = pixel(m.before.position, game),
      b = pixel(m.state.position, game)
    if (player) {
      const turn = directions.indexOf(m.state.facing)
      assert.deepEqual(
        [b[0] - a[0], b[1] - a[1]],
        [turn < 2 ? -16 : 16, turn === 0 || turn === 3 ? 8 : -8],
        'wrong stride direction',
      )
      assert(beats.has(m.tick), 'missing native input clock')
    }
    const split = !previous || previous.source !== m.source || (stage === 0 && i === 16)
    if (!split) assert.equal(m.tick, previous.tick + 1, `interrupted walk at ${m.tick}`)
    if (split && player) {
      const release = control.findLast((c) => c.order < m.order && c.state)
      const beforeTalk =
        stage === 0 && i === 16 ? control.find((c) => !c.state && c.order > previous.order) : null
      // On a live handoff, the first control observation can belong to
      // the first ordinary tick itself. Count every idle update after the
      // last parked tick, including that observation.
      const start = stage === 0 && !previous ? suzhouEntry(story, game).startTick : undefined
      if (start !== undefined) {
        assert(start <= release.tick && release.tick <= m.tick)
        for (let t = start + 1; t < m.tick; t++) assert(beats.has(t), 'unobserved bedside tick')
      }
      const { resume, interact } =
        game || (stage === 0 && !previous)
          ? { resume: start ?? release.tick, interact: beforeTalk?.tick }
          : reforgeHandoff(story, release, previous, beforeTalk)
      if (!game && beforeTalk) phase = settle(phase)
      for (const t of beats)
        if (t < m.tick && (t > resume || (beforeTalk && t > previous.tick && t <= interact)))
          phase = settle(phase)
    }
    phase = (phase + 1) % 4
    plans.push({ point: b, foot: cycle[phase], facing: m.state.facing })
  }
  return { plans, phase }
}

export function inspectArenaMotion(parts, pages, commands, story, game) {
  let phase = suzhouEntry(story, game).stepFrame
  const motion = [],
    gait = []
  for (const [stage, frames] of parts.entries()) {
    const [start, rear, face] = initial[stage]
    const { plans, phase: next } = ledger(frames, stage, story, game, phase)
    phase = next
    gait.push(plans.map((p) => p.foot))
    assert.deepEqual(
      compact(frames, (r) => leader(r).position),
      [start, ...plans.map((p) => p.point)],
      'missing or extra camera position',
    )
    const first = frames[0]
    assert.deepEqual(
      [leader(first).facing, follower(first)?.position ?? null, follower(first)?.facing ?? null],
      [face, rear, rear ? face : null],
      'first picture after transfer',
    )
    let step = 0,
      settled = false
    const track = frames.map((row, i) => {
      const hero = leader(row),
        second = follower(row)
      if (i && !equal(hero.position, leader(frames[i - 1]).position)) {
        assert.equal(hero.facing, plans[step].facing, `party facing at ${row.id}`)
        step++
      }
      if (
        stage === 3 &&
        step === plans.length &&
        hero.frame === 3 &&
        equal(hero.position, leader(frames[i - 1]).position)
      )
        settled = true
      const expected = settled ? 0 : (plans[step - 1]?.foot ?? 0)
      assert.equal(hero.frame % 3, expected, `party gait at ${row.id}`)
      if (stage === 0 && step === 16) assert.equal(hero.facing, 'left', 'hero turned away from bed')
      const following =
        stage !== 0 ||
        (row.id > pages[3].frame && step >= 16 && !row.cast.some((a) => a.id === 'e508'))
      assert.equal(Boolean(second), following, `companion presence at ${row.id}`)
      if (second) assert.equal(second.frame % 3, expected, `companion gait at ${row.id}`)
      // Compare every lifted frame after resolving its exact side independently.
      return [
        hero.position,
        hero.facing,
        second?.position ?? null,
        second?.facing ?? null,
        Boolean(expected),
      ]
    })
    if (stage === 3)
      assert(
        settled && leader(frames.at(-1)).facing === 'left' && follower(frames.at(-1)).frame === 3,
        'terminal pair not standing',
      )
    motion.push(compact(track, (p) => p))
  }
  return {
    motion,
    gait,
    turns: [...stairs(parts[1], commands), ...market(parts[2], pages, commands, story, game)],
  }
}
