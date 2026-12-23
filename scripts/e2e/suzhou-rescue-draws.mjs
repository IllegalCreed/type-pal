import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { restoredStride } from './suzhou-party-clock.mjs'
import { changeRows } from './suzhou-world-draws.mjs'

const pose = (row, id = 'party') => row.cast.find((a) => a.id === id)
const escort = 'party-member-1'
const music = (row) => Number(String(row.effects.music).split('.').at(-1))
const foot = (row, id) => pose(row, id)?.position
const frame = (row, id) => pose(row, id)?.frame
const page = (pages, n) => pages.find((p) => p.ids[0] === `dlg.${n}`)
const actorSet = (row) =>
  row.cast
    .map(({ id }) => id)
    .sort()
    .join(' ')
const sequence = (rows, get) => changeRows(rows, get).map(get)
const sample = (id, row) => ({ id, frame: row.id })
const asset = { party: 2, [escort]: 3, e396: 229, e397: 7, e398: 230, e399: 3, e403: 229 }
const fixed = { e396: [912, 1032], e398: [912, 1032], e399: [864, 992], e403: [960, 1008] }
const callSite = [1360, 408]

function inspectTurn(field, pages, id, ms) {
  const start = page(pages, id).frame
  const end = field.find((r) => r.id > start && !equal(foot(r), callSite))
  const held = field.filter((r) => r.id >= start && r.id < end.id)
  const gestures = (row) => [frame(row), frame(row, escort)]
  const turns = changeRows(held, gestures)
  const lead = frame(turns[0])
  assert([6, 7, 8].includes(lead))
  assert.deepEqual(
    turns.map(gestures),
    [
      [lead, lead],
      [lead, 9],
      [lead, 0],
      [lead, 9],
      [lead, 6],
      [9, 6],
      [0, 6],
      [0, 0],
    ],
    `member-selective turns after ${id}`,
  )
  const wait = turns[3].atMs - turns[2].atMs
  assert(Math.abs(wait - ms) < 95, `wrong call pause ${id}: ${wait}`)
  const half = changeRows(
    field.filter((r) => r.id >= end.id),
    (r) => foot(r),
  ).slice(0, 4)
  assert.deepEqual(
    half.map((r) => [foot(r), foot(r, escort)]),
    [
      [
        [1352, 412],
        [1328, 424],
      ],
      [
        [1344, 416],
        [1376, 400],
      ],
      [
        [1336, 420],
        [1368, 404],
      ],
      [
        [1328, 424],
        [1360, 408],
      ],
    ],
  )
  for (let i = 1; i < half.length; i++) assert(Math.abs(half[i].atMs - half[i - 1].atMs - 100) < 75)
  return {
    id,
    wait,
    witnesses: [...turns, ...half].map((r, i) => sample(`cry-${id}-beat-${i}`, r)),
  }
}

function inspectEscape(field, story, commands, engine) {
  // At L6026 the source auto script advances on all sixteen beats. The
  // sixteenth move is committed, but L6027 hides the actor before drawing.
  const beats = commands[6026].operands[0]
  assert.equal(beats, 16)
  assert.equal(commands[6184].to, 'L_6183')
  const positions = [[936, 1020]]
  for (let i = 0; i < beats; i++) {
    const op = commands[6181 + Math.min(i, 2)]
    assert.equal(op.opcode, 0x6c)
    positions.push(positions.at(-1).map((v, j) => v + ((op.operands[j + 1] << 16) >> 16)))
  }
  const actor = story.events.filter(
    (e) => e.kind === 'actor' && e.id === 'e397' && e.scene === 's021',
  )
  const start = actor.findIndex((e) => e.state.visible)
  assert(start >= 0)
  const exit = actor.slice(start)
  const point = ({ state: { position } }) => {
    if (engine === 'game') return position
    const [c, r] = position
    return [16 * (c - r), 8 * (c + r)]
  }
  const moves = changeRows(exit, point)
  assert.deepEqual(moves.map(point), positions, 'Yueru escape including hidden landing')
  const gone = exit.find((e) => !e.state.visible)
  assert(gone && gone.tick === moves.at(-1).tick && gone.order >= moves.at(-1).order)
  for (const { state, order } of exit) {
    if (order < gone.order) continue
    assert(!state.visible && state.state === 0)
    if (engine === 'game') assert.equal(state.triggerMode, 0)
    else assert.equal(state.behavior.triggerActivation.kind, 'disabled')
  }
  const opened = field.filter((row) => pose(row, 'e397'))
  assert(opened.length)
  const path = changeRows(opened, (row) => [foot(row, 'e397'), frame(row, 'e397')])
  const expected = [
    [...positions[0], 3],
    ...positions.slice(0, -1).map((pos, i) => [...pos, [6, 7, 6, 8][i % 4]]),
  ]
  assert.deepEqual(
    path.map((row) => [...foot(row, 'e397'), frame(row, 'e397')]),
    expected,
    'Yueru release, turn and flight',
  )
  const hidden = field.find((r) => r.id > opened.at(-1).id)
  assert(hidden && !pose(hidden, 'e397') && frame(hidden) === 2)
  assert(Math.abs(hidden.atMs - path[0].atMs - 1800) < 150)
  return [...path, hidden].map((row, i) => sample(`escape-${i}`, row))
}

function inspectRevival(field, commands) {
  const hero = field.filter((r) => pose(r).asset === 228)
  const actions = changeRows(hero, (row) => frame(row))
  const spell = []
  for (let ip = 6050; ip <= 6102; ip++) {
    const op = commands[ip]
    if (op.opcode !== 0x15) continue
    const delay = commands[ip + 1]
    assert.equal(delay.opcode, 9)
    spell.push({ frame: op.operands[1], duration: Math.max(1, delay.operands[0]) * 100 })
  }
  assert.equal(spell.length, 26)
  const expected = [0, 1, 2, 3, 2, 4, 5, ...spell.map((s) => s.frame), 16, 17, 18, 19]
  assert.deepEqual(
    actions.map((r) => frame(r)),
    expected,
    'injury, invocation and waking',
  )
  const clock = spell.slice(0, -1).map(({ frame, duration }, i) => {
    const ms = actions[i + 8].atMs - actions[i + 7].atMs
    assert(Math.abs(ms - duration) < 85, `spell hold ${i}: ${ms} vs ${duration}`)
    return [frame, ms]
  })
  const transition = field.filter((r) => pose(r, 'e396'))
  const posePair = (r) => [pose(r).asset, frame(r, 'e396'), frame(r), Boolean(pose(r, 'e399'))]
  const attack = changeRows(transition, posePair)
  const lastStep = frame(attack[1])
  assert([10, 11].includes(lastStep))
  assert.deepEqual(
    attack.map(posePair),
    [
      [2, 6, 9, true],
      [2, 6, lastStep, true],
      [2, 0, lastStep, true],
      [2, 0, 9, true],
      [2, 1, 9, true],
      [228, 1, 0, true],
      [228, 2, 0, true],
      [228, 2, 1, true],
      [228, 3, 1, true],
      [228, 3, 2, false],
      [228, 3, 3, false],
    ],
    'blade and party pose order',
  )
  // L5971–5975: the first half-step has no leg change. The stride
  // completion and the later return to standing happen on distinct draws.
  assert.deepEqual(
    sequence(
      transition.filter((r) => pose(r).asset === 2),
      (r) => [...foot(r), frame(r)],
    ),
    [
      [864, 1008, 9],
      [872, 1012, 9],
      [880, 1016, lastStep],
      [880, 1016, 9],
    ],
    'two scripted half-steps before the strike',
  )
  assert(hero.every((r) => equal(foot(r), [880, 1016])))
  // L5983, L5987, L5989, L5991, L5993. Do not include time spent
  // reading the preceding dialogue in the fixed-duration sword action.
  const strike = [100, 300, 300, 100, 100].map((duration, i) => {
    const ms = attack[i + 5].atMs - attack[i + 4].atMs
    assert(Math.abs(ms - duration) < 85, `strike hold ${i}: ${ms} vs ${duration}`)
    return ms
  })
  return {
    strike,
    clock,
    first: transition[0].id,
    witnesses: [
      ...attack.map((r, i) => sample(`attack-${i}`, r)),
      ...actions.map((r, i) => sample(`revive-${i}`, r)),
    ],
  }
}

function inspectFades(rows, pages, beforeGate) {
  const field = rows.filter((r) => !r.effects.battle)
  const black = changeRows(field, (r) => r.black)
  assert.deepEqual(
    black.map((r) => r.black),
    beforeGate ? [false, true, false] : [false, true, false, true, false],
  )
  const [, , wake, , gate] = black
  const cause = page(pages, 2134)
  assert(black[1].id > cause.frame && wake.id < page(pages, 2135).frame)
  if (!beforeGate) assert(black[3].id > page(pages, 2171).frame)
  const fade = field.filter((r) => r.id > cause.frame && r.id < black[1].id && r.fading)
  assert(fade.length)
  for (const r of fade) {
    assert.equal(frame(r), 15)
    assert.equal(r.slots.length, 1)
    assert.equal(r.slots[0].slot, 'center')
    assert.deepEqual(r.marks, cause.ink)
  }
  assert(Math.abs(black[1].atMs - fade[0].atMs - 1800) < 210)
  assert.equal(frame(wake), 16)
  if (beforeGate) {
    assert(wake.fading && !field.at(-1).fading)
    return [sample('recover-in', wake)]
  }
  const first = field.find((r) => r.world?.scene === 's022')
  assert(first && first.id >= black[3].id && first.id <= gate.id)
  for (const r of field.filter((r) => r.id >= first.id)) {
    assert.deepEqual(
      [
        r.world.scene,
        r.world.map,
        r.world.camera,
        foot(r),
        frame(r),
        foot(r, escort),
        frame(r, escort),
        r.slots.length,
        r.marks.length,
      ],
      ['s022', 'map-023', [288, 1184], [448, 1296], 6, [432, 1304], 6, 0, 0],
      'Suzhou first paint or later picture',
    )
  }
  assert(wake.fading && gate.fading && !field.at(-1).fading)
  return [sample('recover-in', wake), sample('city-in', gate)]
}

function inspectSwordReload(rows, fresh, game) {
  const source = game ? 'commit:tickSceneInput' : 'commit:player.input'
  const moves = fresh.events.filter(
    (e) =>
      e.scene === 's021' &&
      e.kind === 'actor' &&
      e.id === 'party' &&
      e.source === source &&
      e.before &&
      !equal(e.before.position, e.state.position),
  )
  assert.equal(moves.length, 1, 'sword readback step')
  const [move] = moves
  const { lift, turns } = restoredStride(fresh, game, move)
  const end = [...turns].find((tick) => tick > move.tick)
  const native = fresh.events.filter(
    (e) =>
      e.scene === 's021' && e.id === 'party' && e.kind === 'actor-render' && e.order > move.order,
  )
  assert.equal(native[0]?.tick, move.tick, 'sword step submission')
  const stopped =
    end !== undefined && fresh.worldRenders.some((r) => r.scene === 's021' && r.tick >= end)
  const steps = [3 + lift]
  if (stopped) steps.push(3)
  for (const e of native) {
    assert.equal(e.state.facing, 'left', 'sword readback facing')
    assert.equal(
      e.state.frame,
      end !== undefined && e.tick >= end ? 3 : 3 + lift,
      'sword readback gait',
    )
  }
  assert.deepEqual(
    sequence(native, (e) => e.state.frame),
    steps,
    'sword step or stop missing',
  )
  assert.deepEqual(
    sequence(rows, (r) => [foot(r), frame(r), foot(r, escort), frame(r, escort)]),
    [
      [[896, 1024], 9, game ? [856, 1004] : [880, 1016], 9],
      ...steps.map((pose) => [[880, 1016], pose, game ? [864, 1008] : [880, 1016], pose + 6]),
    ],
    'sword formation and stride',
  )
}

function inspectReadback(reloaded, fresh, cast, beforeGate, engine) {
  assert(
    reloaded.every(
      (row) => row.lit && actorSet(row) === cast.at(-1) && !row.slots.length && !row.marks.length,
    ),
  )
  if (beforeGate) {
    // Game persists the previous trail. Reforge reconstructs a one-step
    // formation on load. The live approach to the sword is checked below
    // before either engine has reloaded.
    inspectSwordReload(reloaded, fresh, engine === 'game')
  } else {
    assert.deepEqual(
      sequence(reloaded, (r) => [foot(r), foot(r, escort)]),
      [
        [
          [448, 1296],
          [432, 1304],
        ],
        [
          [464, 1288],
          [432, 1304],
        ],
      ],
    )
    for (const row of reloaded)
      assert(frame(row) === frame(row, escort) && [6, 7, 8].includes(frame(row)))
  }
}

export function inspectRescueCast(
  rows,
  reloaded,
  pages,
  commands,
  engine,
  story,
  beforeGate,
  fresh,
  continuous = false,
) {
  const field = rows.filter((r) => r.lit)
  const normal = 'party party-member-1',
    bound = `e403 ${normal}`
  const cast = sequence(field, actorSet)
  assert.deepEqual(cast, [
    bound,
    normal,
    bound,
    normal,
    bound,
    'e396 e399 party',
    'e396 party',
    'e397 e398 party',
    'e398 party',
    `e398 ${normal}`,
    ...(beforeGate ? [] : [normal]),
  ])
  assert.deepEqual(
    sequence(field, (r) => pose(r, 'e403')?.frame),
    [4, undefined, 4, undefined, 5, undefined],
  )
  assert.deepEqual(
    sequence(field, (r) => music(r)),
    beforeGate ? [71] : [71, 50],
  )
  assert.deepEqual(
    sequence(field, (r) => r.world.scene),
    beforeGate ? ['s021'] : ['s021', 's022'],
  )
  for (const row of continuous ? field : [...field, ...reloaded]) {
    const [x, y] = foot(row)
    assert.deepEqual(row.world.camera, [x - 160, y - 112], `camera at ${row.id}`)
    assert.equal(row.world.ambience, 'day')
    assert(!row.cinematic && !row.effects.wave && !row.effects.shake && !row.effects.dither)
    for (const a of row.cast) {
      const [left, top, width, height] = a.rect
      const party = a.id === 'party' || a.id === escort
      assert.deepEqual(
        [left + Math.floor(width / 2), top + height],
        [a.position[0], a.position[1] + (party ? 4 : 7)],
        `${a.id} sprite anchor at ${row.id}`,
      )
      if (a.id !== 'party' || a.asset !== 228) assert.equal(a.asset, asset[a.id])
      if (fixed[a.id]) assert.deepEqual(a.position, fixed[a.id])
      if (a.id === 'e399') assert.equal(a.frame, 9)
      if (a.id === 'e398') assert.equal(a.frame, 0)
    }
  }
  if (!continuous) inspectReadback(reloaded, fresh, cast, beforeGate, engine)
  const calls = [inspectTurn(field, pages, 2076, 800), inspectTurn(field, pages, 2089, 600)]
  const flight = inspectEscape(field, story, commands, engine)
  const revival = inspectRevival(field, commands)
  const fades = inspectFades(rows, pages, beforeGate)
  // Live playback preserves Ling’er’s upward trail. Only a Reforge reload
  // seeds it facing down. Game restores an upward
  // heading but still draws the leader facing down. Inspect each composite
  // before convergence, including repaints that did not change the footpoint.
  const route = changeRows(field, (r) => foot(r))
  assert.equal(route.length, beforeGate ? 303 : 385)
  const game = engine === 'game'
  const up = game || continuous
  const prior = up ? [912, 1032] : [944, 1016]
  const following = up ? 'up' : 'down'
  const heading = game ? 'up' : 'down'
  const direction = (row, id) => Math.floor(frame(row, id) / 3)
  assert.deepEqual(
    sequence(field.slice(0, field.indexOf(route[3])), (row) => [
      foot(row),
      pose(row).facing,
      direction(row),
      foot(row, escort),
      pose(row, escort).facing,
      direction(row, escort),
    ]),
    [
      [[928, 1024], heading, 0, prior, following, up ? 2 : 0],
      [[912, 1016], 'left', 1, prior, following, up ? 2 : 0],
      [[896, 1008], 'left', 1, [944, 1032], following, up ? 2 : 0],
    ],
    '025 formation and first two steps',
  )
  // Match visible poses independently of queue order. Page occlusion is
  // checked in pagePicture, and the stride audit checks each moving foot.
  const picture = (r) => [
    r.world.scene,
    r.world.camera,
    music(r),
    r.cast
      .map((a) => [
        a.id,
        a.asset,
        ...a.position,
        a.asset === 228 || !['party', escort].includes(a.id) ? a.frame : Math.floor(a.frame / 3),
      ])
      .sort(),
  ]
  const motion = sequence(
    field.filter((r) => r.id >= route[3].id),
    picture,
  )
  return {
    shared: { motion },
    cast,
    first: revival.first,
    clock: revival.clock,
    strike: revival.strike,
    cries: calls.map((c) => c.wait),
    witnesses: [...calls.flatMap((c) => c.witnesses), ...flight, ...revival.witnesses, ...fades],
  }
}
