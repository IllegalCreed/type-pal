import assert from 'node:assert/strict'
import { verifyButterflyIdle } from './capital-butterfly-idle.mjs'
import { battleAudio, defense } from './capital-defense.mjs'
import { drawSpell, phase } from './suzhou-guardian-effects.mjs'

const duel = {
  party: ['lin-yueru', 'li-xiaoyao'],
  experience: 0,
  scene: 's108',
  owner: 'e2009',
  ip: 20852,
  team: 39,
  field: 29,
  music: 48,
  enemy: 'enemy-468',
  health: 2090,
  result: 'enemyFled',
  draws: 46,
  slot: 'top',
  speeches: [
    [1, 41036, 41043, 2],
    [2, 41044, 41049, 2],
    [3, 41050, 41054, 1],
  ],
  turns: [
    ['pass', 0, 0, 0],
    ['pass', 1, 0, 0],
    [355, 1, 67, 72],
    [355, 0, 111, 143],
    [355, 1, 155, 214],
    [355, 0, 200, 287],
  ],
}
function spells(source, game, of, requests) {
  const { commands } = source
  assert.deepEqual(
    [41042, 41053, 41058].map((i) => [commands[i].opcode, ...commands[i].operands]),
    [
      [103, 65535, 0, 0],
      [103, 355, 0, 0],
      [105, 0, 0, 0],
    ],
  )
  const a = source.skills.skills.find((t) => t.id === '355').animation
  assert.deepEqual([a.effectSprite, a.speed, a.effectTimes, a.placement], [18, 0, 3, 'attackField'])
  const shots = of('effect-drawn')
  const actions = of('action')
  const commandsInFight = of('command')
  for (let i = 0; i < 4; i++) {
    const first = shots[0],
      last = shots[47],
      cue = requests[i]
    const turn = 3 + i
    const move = actions[turn * 3 - 1]
    const open = game ? actions[turn * 3 - 2].order : move.order
    const close = game ? move.order : (commandsInFight[turn * 2] ?? requests[4]).order
    assert(
      open < cue.order && cue.order < first.order && last.order < close,
      'spell outside action',
    )
    phase(first, cue, 80)
    for (let j = 0; j < 4; j++) {
      phase(shots[0], first, 600 * j)
      drawSpell(shots, game, {
        sprite: 18,
        frames: 12,
        size: [320, 200],
        points: [[160, 200]],
        speed: 0,
      })
    }
  }
  assert.equal(shots.length, 0)
}

// Both compositors emit only changed fighter draws. A defended hit moves
// the two allies by 4, 2 then 1 pixels before returning to their marks.
function allies(of) {
  const expected = []
  function pose(slot, frame, dx = 0, dy = 0) {
    const [x, y, size] = slot ? [256, 152, [57, 66]] : [200, 176, [61, 61]]
    expected.push([slot, frame, x + dx, y + dy, size, false])
  }
  function pair(...args) {
    pose(1, ...args)
    pose(0, ...args)
  }
  pair(0)
  for (const [skill] of duel.turns) {
    pose(0, 3)
    pose(1, 3)
    if (skill === 355) {
      pair(4)
      pair(4, 4, 2)
      pair(4, 6, 3)
      pair(4, 7, 3)
      pair(3)
    }
    pair(0)
  }
  const changed = of('fighter-drawn')
    .filter((q) => q.side === 'player')
    .map((q) => [q.slot, q.frame, q.x, q.y, q.size, q.fading])
  assert.deepEqual(changed, expected, 'defense and two-person impact')
  return changed
}
function casting(poses, game) {
  const idle = (frame = 0) => [0, frame, 100, 141, null]
  const sequence = [idle()]
  for (const [i, [skill, target]] of duel.turns.entries()) {
    if (skill !== 355) continue
    const active = { turn: i + 1, side: 'enemy', slot: 0, kind: game ? 'magic' : 'cast', target }
    sequence.push(
      [0, 0, 112, 147, active],
      [0, 0, 116, 149, active],
      [0, 1, 116, 149, active],
      [0, 0, 100, 141, active],
      idle(),
      idle(1),
      idle(),
    )
  }
  assert.deepEqual(
    poses.map((t) => [t.slot, t.frame, t.x, t.y, t.active]),
    sequence,
    'butterfly casts',
  )
  return poses.map((t) => [t.frame, t.x, t.y, t.active?.turn ?? null, t.active?.target ?? null])
}
function departure(of, one, flight, cue) {
  const all = of('boss-frame')
  const changed = all.filter(
    (q, i) =>
      i === 0 || q.x !== all[i - 1].x || q.y !== all[i - 1].y || q.frame !== all[i - 1].frame,
  )
  const fighters = of('fighter-drawn')
  const enemy = fighters.filter((q) => q.side === 'enemy')
  assert(fighters.every((t) => t.side === 'enemy' || t.side === 'player'))
  assert.deepEqual(
    enemy.map((t) => [t.slot, t.frame, t.x, t.y, t.size, t.fading]),
    changed.map((t) => [0, t.frame, t.x, t.y, [152, 141], false]),
    'stale butterfly draw',
  )
  // 0x69 moves 5 px per 10 ms until the full sprite has cleared the
  // display. RAF may combine steps. Check every submission on that clock.
  let x = 100
  for (const q of flight) {
    assert.deepEqual([q.slot, q.frame, q.y, q.active], [0, 0, 141, null])
    assert(q.x < x && q.x % 5 === 0, 'escape stopped or changed direction')
    phase(q, cue, 2 * (100 - q.x))
    x = q.x
  }
  assert.equal(x, -155, 'escape did not reach full width')
  const stop = one('battle-finished')
  const hold = stop.atMs - flight.at(-1).atMs
  assert(hold >= 480 && hold <= 580, `offscreen escape hold ${hold}`)
  assert(cue.order > of('action').at(-1).order && stop.order > flight.at(-1).order)
  return [100, x, 141]
}

function draw({ game, source, of, one, events }, fight) {
  const requests = battleAudio(one, events)
  const audio = requests.map((t) => t.asset)
  assert.deepEqual(audio, [457, 457, 457, 457, 45])
  spells(source, game, of, requests)
  const cue = requests.at(-1)
  const { menus, casts } = verifyButterflyIdle(
    source,
    game,
    of,
    fight,
    of('boss-frame').filter((t) => t.order < cue.order),
  )
  const exit = departure(
    of,
    one,
    of('boss-frame').filter((t) => t.order > cue.order),
    cue,
  )
  return { menus, shared: { audio, casts: casting(casts, game), exit, allies: allies(of) } }
}

export function butterflyBattle(ctx, source, fight) {
  const battle = defense(ctx, source, fight, duel, (q) => draw(q, fight))
  const { menus, shared } = battle.shared.painted
  return { ...battle, menus, shared: { ...battle.shared, painted: shared } }
}
