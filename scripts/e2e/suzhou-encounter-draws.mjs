import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { compact, directions, escort as follower } from './suzhou-world-draws.mjs'

const pose = (row, id) => row?.cast.find((actor) => actor.id === id)
const picture = ({ asset, position, frame }) => [asset, ...position, frame]
const actor = (row, id) => {
  const drawn = pose(row, id)
  return drawn && picture(drawn)
}
export const hasDialogueInk = (row) =>
  row.marks.length > 0 ||
  row.slots.some((slot) => slot.lines.some(Boolean) || slot.speaker || slot.portrait)

const assets = {
  party: 2,
  'party-member-1': 3,
  e395: 194,
  e397: 7,
  e400: 195,
  e401: 110,
  e402: 148,
  e403: 229,
  e405: 231,
  e406: 40,
}
const gait = [10, 9, 11, 9]
const step = (index) => (index <= 4 ? index * 4 : 16 + 8 * (index - 4))
const offsets = (x, y, i) => [x + step(i), y + step(i) / 2, gait[(i - 1) % 4]]
const track = (rows, id) =>
  compact(rows, (row) => actor(row, id))
    .filter(Boolean)
    .map((p) => p.slice(1))

export function inspectCastAssets(rows, game, { expect, issue }) {
  for (const row of rows) {
    if (!row.effects.battle && !row.lit) issue('unexpected-missing-field', row)
    if (row.lit)
      for (const p of row.cast) {
        expect(p.asset === assets[p.id], 'unexpected-actor-or-asset', row, {
          id: p.id,
          asset: p.asset,
        })
        if (['e397', 'e401', 'e402', follower, 'party'].includes(p.id)) {
          const dir = directions[Math.floor(p.frame / 3)]
          // The last Game set-party-facing targets Ling'er but writes the global direction.
          const global =
            game && p.id === 'party' && p.frame === 0 && pose(row, follower)?.frame === 6
          expect(p.facing === (global ? 'up' : dir), 'actor-heading', row, {
            id: p.id,
            frame: p.frame,
            heading: p.facing,
          })
        }
      }
  }
}

export function inspectPartyPath(approach, release, game, { expect, check }) {
  const world = [...approach, ...release]
  const lead = track(world, 'party'),
    escort = track(world, follower)
  // Game may advance the idle half-cycle between loading and the first input.
  // Once the first moving foot is drawn it determines all 42 steps for both actors,
  // including the turn, plus the two scripted half-steps toward Yueru.
  const foot = lead[1]?.[2] - 6
  expect([1, 2].includes(foot), 'invalid-initial-foot', approach[1])
  const cycle = [0, foot, 0, 3 - foot]
  const gaitTrack = (poses, turnAt) => {
    for (let i = 1; i <= 42; i++) {
      const direction = i >= turnAt ? 3 : i <= 2 && turnAt === 19 ? (game ? 3 : 9) : 6
      check(
        'wrong-party-walk-cycle',
        poses[i]?.[2],
        direction + cycle[i % 4],
        approach.find((row) =>
          equal(pose(row, turnAt === 19 ? follower : 'party')?.position, poses[i]?.slice(0, 2)),
        ),
      )
    }
  }
  gaitTrack(lead, 17)
  gaitTrack(escort, 19)
  const relative = (path) =>
    path.map(([x, y, f]) => [x, y, foot === 2 && f % 3 !== 0 ? f + 3 - 2 * (f % 3) : f])
  check(
    'approach-and-turns',
    lead.slice(42),
    [
      [944, 1048, 3],
      [944, 1048, 6],
      [944, 1048, 3],
      [944, 1048, 6],
      [952, 1044, 9 - foot],
      [960, 1040, 6],
      [928, 1024, 6],
      [928, 1024, 9],
      [928, 1024, 0],
    ],
    approach.at(-1),
  )
  check(
    'restored-dock-formation',
    escort.slice(0, 3),
    game
      ? [
          [1120, 1392, 9],
          [1120, 1392, 3 + foot],
          [1088, 1392, 3],
        ]
      : [
          [1088, 1376, 9],
          [1088, 1376, 9 + foot],
          [1088, 1392, 9],
        ],
    approach[0],
  )
  check(
    'escort-turns',
    escort.slice(42),
    [
      [992, 1072, 3],
      [976, 1064, 6 - foot],
      [928, 1056, 3],
      [912, 1032, 6],
      [912, 1032, 9],
      [912, 1032, 6],
    ],
    release.at(-1),
  )

  return { lead, escort, relativeLead: relative(lead), relativeEscort: relative(escort.slice(3)) }
}

function inspectBoatDeparture(approach, expect) {
  const boats = {}
  for (const id of ['e405', 'e406']) {
    const path = track(approach, id)
    const gone = approach.findIndex((row) => !pose(row, id))
    const last = pose(approach[gone - 1], id)
    // Both renderers cull at blit top + 4. The boat moves at most one
    // vertical pixel before the next camera submission.
    const top = last?.rect[1] + 4
    expect(
      gone > 0 &&
        top < approach[gone - 1].world.camera[1] + 200 &&
        top + 1 >= approach[gone].world.camera[1] + 200 &&
        !approach.slice(gone).some((row) => pose(row, id)),
      'boat-disappeared-before-crop',
      approach[gone],
      { id, top },
    )
    boats[id] = {
      start: path[0],
      last: path.at(-1),
      draws: path.length,
      firstCulled: approach[gone]?.id,
    }
    expect(
      path.length >= 2 &&
        path.every(
          ([x, y, f], i) =>
            x === path[0][0] + i * 2 && y === path[0][1] + i && f === (id === 'e405' ? 0 : 3),
        ),
      'departing-boat-track',
      approach[0],
      { id, path },
    )
  }
  return boats
}

function inspectWhipping(approach, contact, expect) {
  const whip = track(approach, 'e395'),
    servants = track(approach, 'e400')
  // The loop may already be in progress when both sprites enter the
  // viewport. The first phase may vary. Check the order of paired poses from that phase.
  const cyclePairs = ['00', '10', '20', '21', '01']
  const pairs = compact(
    approach.filter((r) => pose(r, 'e395')),
    (r) => `${pose(r, 'e395').frame}${pose(r, 'e400')?.frame}`,
  )
  const start = cyclePairs.indexOf(pairs[0])
  expect(
    start >= 0 &&
      pairs.length >= cyclePairs.length &&
      pairs.every((p, i) => p === cyclePairs[(start + i) % cyclePairs.length]),
    'whip-reaction-out-of-phase',
    approach[contact - 1],
    { pairs },
  )
  expect(
    new Set(whip.map((p) => p[2])).size === 3 &&
      whip.every(([x, y, f], i) => x === 912 && y === 1032 && f === (whip[0][2] + i) % 3),
    'whip-animation',
    approach.at(-1),
    { whip },
  )
  expect(
    new Set(servants.map((p) => p[2])).size === 2 &&
      servants.every(([x, y, f]) => x === 976 && y === 1016 && [0, 1].includes(f)),
    'bound-servants-animation',
    approach.at(-1),
    { servants },
  )
  return { whip, servants, pairs }
}

export function inspectIntervention(approach, { check, expect, issue }) {
  const contact = approach.findIndex((row) => pose(row, 'e397'))
  for (const [i, row] of approach.entries()) {
    const [cx, cy] = row.world.camera
    // Two actors enter the viewport on the same step, through opposite edges.
    const reached = cx < 960 && cy < 1023
    for (const [id, needed] of [
      ['e395', reached && i < contact],
      ['e397', i >= contact],
      ['e400', reached],
    ])
      expect(Boolean(pose(row, id)) === needed, 'encounter-actor-visibility', row, { id, needed })
    if (!pose(row, 'party') || !pose(row, follower)) issue('missing-party-member', row)
  }

  const boats = inspectBoatDeparture(approach, expect)
  const { whip, servants, pairs } = inspectWhipping(approach, contact, expect)
  const yueru = track(approach, 'e397')
  check(
    'replacement-turns-and-six-steps',
    yueru,
    [
      [912, 1032, 3],
      [912, 1032, 9],
      [916, 1030, 7],
      [920, 1028, 6],
      [924, 1026, 8],
      [928, 1024, 6],
      [928, 1024, 9],
      [932, 1022, 7],
      [936, 1020, 6],
    ],
    approach.at(-1),
  )
  const moves = approach.filter((r) => pose(r, 'e397')?.position[0] > 912)
  const mid = moves.find((r) => pose(r, 'e397')?.frame === 9)
  const oldInk = moves.find(
    (r) => pose(r, 'e397').frame !== 9 && hasDialogueInk(r) && pose(r, 'e397').position[0] !== 936,
  )
  if (oldInk) issue('yueru-moving-with-field-dialogue', oldInk)
  if (!mid || hasDialogueInk(mid)) issue('missing-yueru-turn-before-dialogue', mid)
  const landed = moves.find((r) => pose(r, 'e397').position[0] === 936)
  if (!landed || hasDialogueInk(landed)) issue('missing-last-step-before-linger-dialogue', landed)

  return { boats, whip, servants, pairs, yueru }
}

function inspectTurns(release, expect) {
  const turns = []
  for (const [id, frame, other, otherFrame] of [
    ['party', 9, 'e401', 3],
    ['e401', 0, 'e402', 3],
    ['e402', 6, 'e401', 0],
    [follower, 9, 'e401', 0],
    ['party', 0, follower, 9],
  ]) {
    const row = release.find((r) => pose(r, id)?.frame === frame)
    expect(
      row &&
        !hasDialogueInk(row) &&
        pose(row, other)?.frame === otherFrame &&
        row.id > (turns.at(-1)?.frame ?? 0),
      'missing-clean-turn',
      row,
      { id, frame, other, otherFrame },
    )
    if (row) turns.push({ id: `turn-${id}-${frame}`, frame: row.id })
  }
  const back = release.find((r) => r.id > turns.at(-1)?.frame && pose(r, follower)?.frame === 6)
  expect(back && !hasDialogueInk(back), 'missing-linger-turn-back', back)
  if (back) turns.push({ id: 'turn-back', frame: back.id })
  return turns
}

// Both servants arrive at step 16. The original auto-script hides before submitting
// that step. The authored timeline submits its last pose before hiding.
function inspectServants(release, game, { check, expect, issue }) {
  const first = release[0]
  const exits = {}
  for (const [id, x, y, turn] of [
    ['e401', 960, 1056, 0],
    ['e402', 944, 1064, 6],
  ]) {
    const path = track(release, id)
    const expected = [
      [x, y, 3],
      [x, y, turn],
      ...Array.from({ length: game ? 15 : 16 }, (_, i) => offsets(x, y, i + 1)),
    ]
    check(`exit-${id}`, path, expected, first)
    const moving = release.filter((r) => pose(r, id)?.position[0] > x)
    const overlap = moving.find(hasDialogueInk)
    if (overlap) issue('dialogue-during-exit', overlap, { id })
    const changes = moving.filter((r, i) => !equal(actor(r, id), actor(moving[i - 1], id)))
    const hidden = release.find((r) => !pose(r, id))
    const beats = changes.map((r, i) => Math.round((changes[i + 1] ?? hidden)?.atMs - r.atMs))
    expect(
      beats.length === expected.length - 2 &&
        beats.every((t) => t >= 50 && t < 165) &&
        hidden &&
        !release.some((r) => r.id > hidden.id && pose(r, id)),
      `exit-rhythm-${id}`,
      hidden,
      { beats },
    )
    exits[id] = { path, beats, hidden: hidden?.id }
  }
  return exits
}

export function inspectBattleReturn(release, game, checks) {
  const { expect, check, issue } = checks
  const first = release[0]
  if (first && hasDialogueInk(first)) issue('first-return-not-cleared', first)
  check('first-return-camera', first?.world.camera, [768, 912], first)
  const starts = {
    party: [2, 928, 1024, 6],
    [follower]: [3, 912, 1032, 6],
    e403: [229, 960, 1008, 4],
    e401: [110, 960, 1056, 3],
    e402: [148, 944, 1064, 3],
  }
  for (const [id, pic] of Object.entries(starts))
    check(`first-return-${id}`, actor(first, id), pic, first)
  for (const r of release) {
    check('bound-yueru', actor(r, 'e403'), starts.e403, r)
    for (const p of r.cast)
      expect(Object.hasOwn(starts, p.id), 'actor-returned-after-battle', r, { id: p.id })
    expect(Boolean(pose(r, 'e401')) === Boolean(pose(r, 'e402')), 'unsynchronized-exit', r)
    const a = pose(r, 'e401'),
      b = pose(r, 'e402')
    if (a && b) {
      const [x, y] = a.position
      check('servants-relative-position', b.position, [x - 16, y + 8], r)
      if (x > 960) check('servants-stride', b.frame, a.frame, r)
    }
  }
  const turns = inspectTurns(release, expect)
  const exits = inspectServants(release, game, checks)
  return { first: first.id, turns, exits }
}

export function verifyRestoredCast(rows, engine) {
  const game = engine === 'game'
  const states = compact(rows, (r) => [actor(r, 'party'), actor(r, follower)])
  const foot = states[1]?.[0]?.[3]
  assert([1, 2].includes(foot))
  const escort = (offset) => (game ? [3, 912, 1032, 6 + offset] : [3, 944, 1016, offset])
  const expected = [
    [[2, 928, 1024, 0], escort(0)],
    [[2, 912, 1032, foot], escort(foot)],
  ]
  // The final archive may include the native idle beat after keyup.
  // Both actors must plant together, without moving either footpoint.
  if (states.length === 3) expected.push([[2, 912, 1032, 0], escort(0)])
  assert.deepEqual(states, expected)
  for (const row of rows) {
    assert(row.lit && !hasDialogueInk(row))
    assert.deepEqual(actor(row, 'e403'), [229, 960, 1008, 4])
    assert.deepEqual(row.cast.map((p) => p.id).sort(), ['e403', 'party', follower])
    assert.equal(pose(row, follower).facing, game ? 'up' : 'down')
    assert.equal(
      pose(row, 'party').facing,
      game && pose(row, 'party').position[0] === 928 ? 'up' : 'down',
    )
  }
}
