import assert from 'node:assert/strict'
import { changeRows, directions } from './suzhou-world-draws.mjs'

export const streetObservations = (rows, id) =>
  rows.flatMap((r) => {
    const actor = r.cast.find((a) => a.id === id)
    return actor ? [{ ...actor, at: r.atMs, paint: r.id }] : []
  })

export function streetCommands(story, id, game) {
  const calls = story.causes.filter(
    (c) =>
      c.phase === 'command' &&
      (game
        ? c.channel === 'auto' && `e${c.actor}` === id
        : c.occurrence?.self?.entity === id && c.occurrence.timing === 'auto'),
  )
  assert(calls.length, `missing automatic activity: ${id}`)
  return calls.map((c) => ({
    at: c.atMs,
    tick: c.tick,
    ip: c.ip,
    command: game ? c.command : (c.occurrence.command.command ?? c.occurrence.command),
  }))
}

// Auto L_35711 jumps to frame 2 immediately, or reaches frame 1 one
// beat later. Moving this wait before the branch breaks only the long arm.
function drink(calls, turns, game) {
  assert(
    /^0(?:10|232010)*(?:1|2|23|232|2320|23201)?$/u.test(turns.map((g) => g.value).join('')),
    'unknown inn drink gesture sequence',
  )
  const hold = (a, b, beats) => {
    const elapsed = game ? (b.tick - a.tick) * 100 : b.at - a.at
    assert(
      Math.abs(elapsed - beats * 100) < 85,
      `e482 drink rhythm expected ${beats} beats, got ${elapsed}ms`,
    )
  }
  const branches = []
  for (const [i, call] of calls.entries()) {
    if (game ? call.ip !== 35711 : call.command.kind !== 'branch') continue
    const before = calls[i - 1]
    if (game) assert.equal(before.ip, 35710)
    else assert.equal(before.command.ms, 100, 'e482 random gate must advance one beat')
    hold(before, call, 1)
    const action = turns.find((g) => g.at >= call.at && g.value !== 0)
    if (!action) {
      assert(
        calls.slice(i + 1).every((c) => c.command.kind === 'wait'),
        'missing e482 branch pose',
      )
      continue
    }
    hold(call, action, action.value === 2 ? 0 : 1)
    branches.push(action.value)
  }
  const holds = new Map([
    ['23', 8],
    ['32', 17],
    ['20', 7],
    ['10', 11],
  ])
  for (let i = 1; i < turns.length; i++) {
    const previous = turns[i - 1],
      next = turns[i]
    const beats =
      previous.value === 0 && turns[i - 2]?.value === 2
        ? 6
        : holds.get(`${previous.value}${next.value}`)
    if (beats) hold(previous, next, beats)
  }
  return branches
}

// The chance branches can change the length of the pause. Compare actual
// turns and poses to that side's last executed gesture, not a fixed RNG seed.
export function streetTurns(id, story, game, commands, turnOffset = 0) {
  const calls = streetCommands(story, id, game)
  const drinking = id === 'e482'
  const first = drinking ? 35709 : id === 'e409' ? 36132 : 36124
  const valid = drinking
    ? [0, 1, 2, 3]
    : [commands[first + 2].operands[0], commands[first + 5].operands[0]]
  const gestures = []
  const chances = new Set()
  // PAL auto jumps on 1..100 >= operand. The second branch either turns
  // back or takes the longer drinking animation.
  const rates = [first + 1, first + (drinking ? 2 : 4)].map((ip) => 101 - commands[ip].operands[0])
  for (const { at, tick, command: c } of calls) {
    if (
      game
        ? c.opcode === 6
        : c.cond?.kind === 'chance' &&
          (c.kind === 'branch' || (c.kind === 'loop' && c.mode === 'while'))
    ) {
      const rate = game ? 101 - c.operands[0] : c.cond.percent
      assert(rates.includes(rate), `wrong automatic probability for ${id}`)
      if (!game)
        assert.equal(
          c.kind,
          drinking && rate === rates[1] ? 'branch' : 'loop',
          `wrong random control for ${id}`,
        )
      chances.add(rate)
    }
    if (
      game
        ? c.opcode === (drinking ? 20 : 15)
        : c.kind === (drinking ? 'setEntityFrame' : 'setEntityFacing')
    ) {
      const value = game ? c.operands[0] : drinking ? c.frame : directions.indexOf(c.facing)
      assert(valid.includes(value), `unauthorized ${id} command`)
      gestures.push({ at, tick, value })
    }
  }
  assert(chances.has(rates[turnOffset]), `missing probability gate for ${id}`)
  const turns = changeRows(gestures, (g) => g.value)
  const branches = drinking ? drink(calls, turns, game) : null
  if (!drinking) {
    for (let i = 0; i < gestures.length; i++)
      assert.equal(gestures[i].value, valid[(i + turnOffset) % 2], `wrong turn sequence ${id}`)
  }
  return { gestures, chances, drinking, branches }
}

export function inspectStreetGesture(
  rows,
  id,
  story,
  game,
  commands,
  { initial = id === 'e427' ? 2 : 0, turnOffset = 0 } = {},
) {
  const { gestures, chances, drinking, branches } = streetTurns(
    id,
    story,
    game,
    commands,
    turnOffset,
  )
  const pictures = streetObservations(rows, id)
  assert(pictures.length, `no visible ${id}`)
  for (const a of pictures) {
    const selected = gestures.findLast((g) => g.at <= a.at)?.value ?? initial
    const expected = drinking
      ? ['down', selected]
      : [directions[selected], selected * (id === 'e434' ? 1 : 3)]
    assert.deepEqual(
      [a.facing, a.frame],
      expected,
      `${id} draw did not follow its gesture at ${a.paint}`,
    )
  }
  return {
    commands: gestures.length,
    chances: [...chances],
    ...(drinking ? { branches } : {}),
    poses: changeRows(pictures, (p) => p.frame).map((p) => [p.paint, p.frame]),
  }
}
