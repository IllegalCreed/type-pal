import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'

const pose = (row, id = 'party') => row.cast.find((a) => a.id === id)
const picture = (row, id) => {
  const actor = pose(row, id)
  return actor ? [...actor.position, actor.facing, actor.frame] : null
}
const changes = (frames, get) =>
  frames.filter((r, i) => i === 0 || !equal(get(r), get(frames[i - 1])))
const blank = (r) => !r.slots.length && !r.marks.length
const witness = (id, r) => ({ id, frame: r.id })
const page = (pages, n) => {
  const shown = pages.find((p) => p.ids.includes(`dlg.${n}`))
  assert(Number.isInteger(shown?.frame), `missing submitted page ${n}`)
  return shown.frame
}
function elapsed(a, b, expected) {
  const ms = b.atMs - a.atMs
  assert(Math.abs(ms - expected) < 85, `frames ${a.id}–${b.id}: expected ${expected}ms, got ${ms}`)
  return ms
}
const atPose = (frames, id, expected) => {
  const poses = changes(frames, (r) => picture(r, id))
  assert.deepEqual(
    poses.map((r) => picture(r, id)),
    expected,
    `${id} gesture order`,
  )
  return poses
}

function beating(frames, pages, commands) {
  assert.deepEqual(commands[6770].operands, [525, 0, 2])
  const [entry, hit, shout, rescued] = atPose(
    frames,
    'e524',
    [0, 1, 0, 2].map((n) => [944, 792, 'down', n]),
  )
  const stop = frames.find((r) => pose(r).position[0] === 992)
  assert(stop && entry.id < stop.id && hit.id < page(pages, 2464) && shout.id <= page(pages, 2464))
  assert(page(pages, 2468) < rescued.id && rescued.id <= page(pages, 2470))
  assert(frames.filter((r) => r.id < shout.id).every(blank), 'speech before the second blow')
  assert(!blank(shout) || !blank(frames[frames.indexOf(shout) + 1]), 'missing outcry')
  return { frames: [hit, shout, rescued], ms: [elapsed(stop, hit, 500), elapsed(hit, shout, 300)] }
}

function banquet(dinner, night, pages) {
  const seated = [576, 400, 'down', 0]
  for (const row of [...dinner, ...night]) {
    assert.deepEqual(picture(row), seated, `wrong table position at ${row.id}`)
    assert(!pose(row, 'party-member-1'))
  }
  const [, cup] = atPose(
    dinner,
    'e505',
    [0, 1].map((n) => [608, 368, 'down', n]),
  )
  const full = dinner.find((r) => !r.fading)
  const thanks = dinner.find((r) => !blank(r))
  assert(cup.id < thanks.id && thanks.id <= page(pages, 2472))
  assert(dinner.at(-1).id >= page(pages, 2483))
  assert(night[0].id <= page(pages, 2484) && page(pages, 2484) <= night.at(-1).id)
  assert(
    night.every((r) => pose(r, 'e507') && !pose(r, 'e505')),
    'sleeping Linger missing',
  )
  return { cup, ms: [elapsed(full, cup, 200), elapsed(cup, thanks, 300)] }
}

// L_6848 walks the party east on each beat. L_6942 and L_6950 advance Liu
// southwest on alternate beats. Both walks return to the standing frame.
function farewellPaths(morning, commands, phase) {
  assert.deepEqual(commands[6846].operands, [510, 6942, 0])
  assert.deepEqual(commands[6848].operands, [20, 29, 0])
  assert.deepEqual(commands[6942].operands, [18, 30, 1])
  assert.deepEqual(commands[6950].operands, [18, 31, 0])
  for (const [ip, direction] of [
    [6944, 3],
    [6945, 2],
    [6948, 3],
    [6949, 0],
  ]) {
    assert.equal(commands[ip].opcode, 15)
    assert.deepEqual(commands[ip].operands, [direction, 0, 0])
  }
  const exit = (n) => [640 - 4 * n, 464 + 2 * n, 'down', [0, 1, 0, 2][n % 4]]
  const walk = (n, get) => Array.from({ length: n }, (_, i) => get(i + 1))
  const li = atPose(morning, 'party', [
    [592, 440, 'right', 9],
    ...walk(12, (n) => [
      592 + 4 * n,
      440 + 2 * n,
      'right',
      n === 12 ? 9 : [9, 10, 9, 11][(n + phase) % 4],
    ]),
    [640, 464, 'down', 0],
  ])
  const liu = atPose(morning, 'e509', [
    [640, 464, 'left', 3],
    ...walk(12, exit),
    [592, 488, 'right', 9],
    [592, 488, 'up', 6],
    [592, 488, 'right', 9],
    [592, 488, 'down', 0],
    ...walk(4, (n) => exit(n + 12)),
    null,
  ])
  return { li, liu }
}

// L_6942 and L_6950 are staggered on odd Game logic ticks for event 510.
// Bind each path to its own enable time: the key dwell can flip the second phase.
function nextWalkDelay(gameTrace, ip) {
  if (!gameTrace) return ip === 6942 ? 100 : 200
  const events = gameTrace.events.filter(
    (e) => e.kind === 'actor' && e.id === 'e509' && e.state.autoIp === ip,
  )
  const active = events[0]
  const moves = events.filter((e) => e.before && !equal(e.before.position, e.state.position))
  assert.equal(moves.length, ip === 6942 ? 12 : 4, `Game L_${ip} movement receipts`)
  const wait = 1 + (active.tick % 2)
  for (const [index, move] of moves.entries())
    assert.equal(move.tick, active.tick + wait + 2 * index, `Game L_${ip} staggered step ${index}`)
  return wait * 100
}

function sendOff(morning, pages, commands, gameTrace, phase) {
  const { li, liu } = farewellPaths(morning, commands, phase)
  if (gameTrace) {
    const receipts = gameTrace.events.filter(
      (e) =>
        e.kind === 'actor' &&
        e.id === 'party' &&
        e.source === 'commit:partyWalkTo' &&
        e.scene === 's026',
    )
    assert.equal(receipts.length, 12, 'Game L_6848 movement receipts')
    for (const [i, move] of receipts.entries()) {
      assert.equal(move.tick, receipts[0].tick + i)
      assert.deepEqual(move.state.position, pose(li[i + 1]).position)
      assert.equal(move.state.walking, i !== 11)
    }
  }
  const start = morning.find((r) => r.id > page(pages, 2491) && blank(r))
  const line = morning.find((r) => r.id > start.id && !blank(r))
  const end = morning.find((r) => r.id > page(pages, 2493) && blank(r))
  assert(morning[0].id <= page(pages, 2489) && start.id < liu[1].id && liu[1].id < li[1].id)
  assert(line.id <= page(pages, 2493) && end.id < liu[15].id)
  assert(
    morning.filter((r) => r.id >= end.id).every(blank),
    'farewell dialogue returned after dismissal',
  )
  const hero = li.slice(1).map((r, i) => elapsed(start, r, 400 + 100 * i))
  elapsed(li.at(-1), line, 1000)
  // The reference input selects the 0x11 branch where Liu finishes his turn
  // towards Li before speaking. Bind the whole line to the submitted pose.
  const first = nextWalkDelay(gameTrace, 6942)
  assert.equal(first, 100, 'farewell confirmation missed the facing cue')
  const leave = liu.slice(1, 14).map((r, i) => elapsed(start, r, first + 200 * i))
  const talking = morning.filter((r) => r.id >= line.id && r.id < end.id)
  assert(
    talking.length && talking.every((r) => equal(picture(r, 'e509'), picture(liu[14], 'e509'))),
    'wrong farewell pose or movement during last line',
  )
  leave.push(elapsed(start, liu[14], 2600))
  const turns = [elapsed(end, liu[15], 300), elapsed(end, liu[16], 400)]
  // End of the held line changes the parity for Game's next 0x11 walk.
  const resume = nextWalkDelay(gameTrace, 6950)
  const last = liu.slice(17, 21).map((r, i) => elapsed(liu[16], r, resume + 200 * i))
  last.push(elapsed(liu[20], liu[21], 100))
  return { li, liu, speaking: picture(line, 'e509'), timing: { hero, leave, turns, last } }
}

export function inspectJinyuanFarewell(parts, pages, commands, gameTrace) {
  const [house, dinner, night, morning] = parts.slice(3)
  const fight = beating(house, pages, commands)
  const drink = banquet(dinner, night, pages)
  // Game keeps the last input stride through the battle and the seated
  // poses. Reforge scripts a fixed phase 1 for this foreground cue.
  const last = pose(house.at(-1)).frame
  assert([4, 5].includes(last), 'missing casino approach step')
  const phase = gameTrace && last === 5 ? 3 : 1
  const { li, liu, speaking, timing } = sendOff(morning, pages, commands, gameTrace, phase)
  assert(morning.every((r) => !pose(r, 'party-member-1')))
  return {
    gestures: [
      fight.frames.map((r) => picture(r, 'e524')),
      picture(drink.cup, 'e505'),
      li.map((r) => {
        const p = picture(r)
        if (phase === 3 && [10, 11].includes(p[3])) p[3] = 21 - p[3]
        return p
      }),
      liu.map((r) => picture(r, 'e509')),
      speaking,
    ],
    gone: liu.at(-1).id,
    timing: {
      followFrames: li.map((r) => pose(r).frame),
      beating: fight.ms,
      cup: drink.ms,
      ...timing,
    },
    witnesses: [
      ...fight.frames.map((r, i) => witness(`rescue-${i}`, r)),
      witness('banquet-cup', drink.cup),
      ...li.slice(1).map((r, i) => witness(`send-off-${i}`, r)),
      ...liu.slice(1).map((r, i) => witness(`farewell-${i}`, r)),
    ],
  }
}
