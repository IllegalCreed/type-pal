import assert from 'node:assert/strict'
import { sha256 } from './browser-journey.mjs'
import { admitsEventSprite } from './native-actor-passes.mjs'
import { asset } from './story-world-frames.mjs'
import { caveBeats, clocks } from './suzhou-cave-party.mjs'
import { cycle, settle } from './suzhou-party-clock.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { directions, member, pixel } from './suzhou-world-draws.mjs'

const scene = 's077'
const visit = [1487, 1488, 1489, 1490, 1491, 1492]
const moveIps = [12911, 12916, 12918, 12921, 12913]
const range = (count) => Array.from({ length: count }, (_, i) => i + 1)

// In L12824 the reveal holds the first step. L12922 advances the script
// pointer without turning, so the last escort turns two ticks after arrival.
function choreography({ scenes, commands }) {
  const cast = visit.map((id) => scenes[scene].eventObjects.find((a) => a.id === id))
  assert.deepEqual(
    cast.map((a) => [
      a.spriteNum,
      a.direction,
      a.currentFrameNum,
      a.sState,
      a.nSpriteFrames,
      a.autoLabel,
    ]),
    [
      [138, 1, 0, 2, 3, undefined],
      [91, 2, 0, 2, 3, 'L_12911'],
      [112, 2, 0, 2, 3, 'L_12916'],
      [13, 2, 0, 2, 3, 'L_12918'],
      [82, 2, 0, 2, 3, 'L_12921'],
      [229, 0, 6, 2, 0, undefined],
    ],
  )
  assert.deepEqual(
    [12824, 12826, 12838].map((i) => [commands[i].opcode, commands[i].operands[0]]),
    [
      [9, 16],
      [9, 20],
      [9, 10],
    ],
  )
  assert.deepEqual(
    [12825, 12834, 12835, 12837, 12914, 12919, 12923, 12851].map((i) => [
      commands[i].opcode,
      ...commands[i].operands,
    ]),
    [
      [22, 1488, 0, 0],
      [22, 1489, 1, 0],
      [22, 1488, 1, 0],
      [36, 1489, 12913, 0],
      [15, 2, 0, 0],
      [15, 1, 0, 0],
      [15, 3, 0, 0],
      [125, 1489, 32, 16],
    ],
  )
  assert.deepEqual(commands[12922], { op: 'end', advance: true })
  assert.deepEqual(
    [12820, 12821, 12822, 12823, 12846, 12847, 12848, 12849, 12850, 12891, 12892].map(
      (i) => commands[i].operands,
    ),
    [
      [0, 193, 0],
      [1, 0, 0],
      [0, 12, 0],
      [38, 61, 0],
      [1493, 0, 0],
      [0, 2, 0],
      [1, 3, 0],
      [3, 0, 0],
      [0, 0, 1],
      [0, 0, 0],
      [0, 0, 1],
    ],
  )
  const offsets = moveIps.map((ip) => {
    const {
      opcode,
      operands: [x, y, half],
    } = commands[ip]
    assert.equal(opcode, 16)
    return [x * 32 + 16 * half, 16 * y + 8 * half]
  })
  const paths = offsets.map(([x, y], n) => {
    const from = n === 4 ? offsets[0] : [cast[n + 1].x, cast[n + 1].y]
    const dx = x - from[0],
      dir = dx > 0 ? 2 : 1
    assert.equal(from[1] - y, Math.abs(dx) / 2)
    const count = Math.floor(Math.abs(dx) / 6)
    return range(count).map((i) => {
      const distance = i === count ? Math.abs(dx) : i * 6
      return [
        from[0] + Math.sign(dx) * distance,
        from[1] - distance / 2,
        dir,
        i === count ? 0 : i % 4,
      ]
    })
  })
  assert.deepEqual(
    paths.map((path) => path.length),
    [24, 21, 26, 32, 5],
  )
  // Each normalized step denotes one independently observable change.
  // Stage 33 is a hold. Stages 42/43 are the two new pictures under black.
  function pose(i, step) {
    const actor = cast[i]
    if (i === 0) return [actor.x, actor.y, step >= 16 && step < 35 ? 0 : 1, 0]
    if (i === 5) return [actor.x, actor.y, 0, 6]
    const path = paths[i - 1],
      point = path[Math.min(step, path.length) - 1]
    if (i === 1 && step >= 35) {
      if (step === 35) return [...offsets[0], 1, 0]
      if (step <= 40) return paths[4][step - 36]
      if (step === 41) return [...offsets[4], 2, 0]
      return [...offsets[0], 1, 0]
    }
    if (i === 3 && step >= 27) return [...offsets[2], 1, 0]
    if (i === 4 && step >= 34) return [...offsets[3], 3, 0]
    return point
  }
  return { cast, paths, pose }
}

function gameMarks(story, commands, paths) {
  const rows = story.causes.filter((q) => q.scene === scene && q.phase === 'command')
  const calls = (ip) => rows.filter((c) => c.ip === ip)
  for (const [index, ip] of moveIps.entries()) {
    const actor = index === 4 ? 1488 : 1488 + index
    const moves = calls(ip)
    assert.equal(moves.length, paths[index].length)
    for (const e of moves) assert.deepEqual([e.actor, e.command], [actor, commands[ip]])
    const committed = story.events.filter(
      (e) =>
        e.scene === scene &&
        e.id === `e${actor}` &&
        e.kind === 'actor' &&
        e.source === 'commit:npcWalkTo' &&
        e.order > moves[0].order &&
        e.order < calls(ip + 1)[0].order,
    )
    assert.deepEqual(
      committed.map((e) => [
        e.tick,
        ...e.state.position,
        directions.indexOf(e.state.facing),
        e.state.frame,
      ]),
      paths[index].map((p, i) => [moves[i].tick, ...p]),
      `L${ip} committed walk`,
    )
  }
  const first = calls(12921),
    turn = calls(12923),
    left = calls(12835),
    shift = calls(12913),
    up = calls(12914)
  const reveal = calls(12820)[0].tick
  assert.deepEqual(
    first.map((q) => q.tick - reveal),
    [1, ...range(31).map((n) => n + 7)],
  )
  assert.deepEqual(
    [calls(12825)[0].tick, turn[0].tick, calls(12827)[0].tick].map((t) => t - reveal),
    [22, 40, 42],
  )
  assert.deepEqual(
    [...shift, ...up, calls(12839)[0]].map((q) => q.tick - left[0].tick),
    [2, 3, 4, 5, 6, 7, 11],
  )
  return [...first, ...turn, ...left, ...shift, ...up, ...calls(12846), ...calls(12893)]
}

function reforgeMarks(story, paths) {
  const rows = story.causes.filter((q) => q.scene === scene)
  const command = (q) => q.occurrence.command.command
  const leaves = rows.filter(
    (q) => q.phase === 'leaf-completed' && command(q)?.target?.scene === scene,
  )
  const forTarget = (entity, kind) =>
    leaves.filter((q) => command(q).target.entity === entity && command(q).kind === kind)
  const turn = (id, dir) =>
    forTarget(id, 'setEntityFacing').filter((q) => command(q).facing === dir)
  const movement = (id) => forTarget(id, 'nudgeEntity')
  const timeline = rows.filter(
    (q) => q.phase === 'command' && q.occurrence.command.kind === 'sceneTimeline',
  )
  assert.equal(timeline.length, 2, 's077 needs both arrivals and treatment')
  assert.deepEqual(
    rows
      .filter(
        (q) =>
          q.phase === 'leaf-completed' &&
          command(q)?.kind === 'wait' &&
          q.occurrence.timing === 'interactive',
      )
      .map((q) => command(q).ms),
    [200, 400],
  )
  for (const q of leaves)
    if (visit.some((n) => command(q).target.entity === `e${n}`))
      assert.equal(q.occurrence.timing, 'interactive')
  const cues = timeline.map((q) => q.occurrence.command.cues)
  for (const [n, path] of paths.entries()) {
    const id = n === 4 ? 'e1488' : `e${1488 + n}`
    const deltas = path.map(([x, y], i) =>
      i ? [x - path[i - 1][0], y - path[i - 1][1]] : [n === 4 ? -6 : 6, -3],
    )
    const actual = movement(id).map((q) => [command(q).dx, command(q).dy])
    if (n === 4) assert.deepEqual(actual.slice(24), [...deltas, [32, 16]])
    else assert.deepEqual(n ? actual : actual.slice(0, 24), deltas, `${id} live steps`)
    const times = cues[Number(n === 4)]
      .filter((c) =>
        c.body.some((l) => l.command.kind === 'nudgeEntity' && l.command.target.entity === id),
      )
      .map((c) => c.atMs)
    assert.deepEqual(
      times,
      range(n === 4 ? 5 : path.length - 1).map((i) => 100 * (i + Number(n === 4))),
      `${id} cue times`,
    )
  }
  assert.deepEqual(
    cues.map((group) =>
      group.flatMap((c) =>
        c.body
          .filter((l) => l.command.kind === 'setEntityFacing')
          .map((l) => [c.atMs, l.command.target.entity, l.command.facing]),
      ),
    ),
    [
      [
        [1500, 'e1487', 'down'],
        [2600, 'e1490', 'left'],
        [3300, 'e1491', 'right'],
      ],
      [[700, 'e1488', 'up']],
    ],
  )
  return [
    ...movement('e1491'),
    ...turn('e1491', 'right'),
    ...turn('e1487', 'left'),
    ...movement('e1488').filter((q) => command(q).dx < 0),
    ...turn('e1488', 'up'),
    ...forTarget('e1492', 'setEntityState'),
    ...forTarget('e1487', 'setEntityState'),
  ]
}

function actorsAt(game, script, item, step, counts) {
  const { pass, row } = item
  assert.equal(pass.scene, scene)
  assert(row.lit)
  return script.cast.map((a, i) => {
    const id = `e${a.id}`,
      native = pass.actors.get(id)
    const [x, y, dir, phase] = script.pose(i, step)
    const key = `treatment ${id} frame ${row.id} step ${step}`
    const active = step < (i === 5 ? 42 : 43)
    const paint = row.cast.filter((c) => c.id === id)
    assert.deepEqual(
      [native?.visible, pixel(native.position, game), native.facing],
      [active, [x, y], directions[dir]],
      key,
    )
    if (!active) {
      assert.deepEqual([native.drawStatus, native.frame, paint.length], ['not-drawn', null, 0], key)
      return [id, false, x, y, dir]
    }
    const frame = a.nSpriteFrames === 3 ? dir * 3 + cycle[phase] : phase
    const [left, top, w, h] = native.geometry.worldRect
    assert.deepEqual([left + Math.floor(w / 2), top + h], [x, y + 7], key)
    const visible = admitsEventSprite(native.geometry.worldRect, pass.view.camera)
    assert.equal(checkPose(item, game, id, [x, y], dir, frame), visible, key)
    assert.equal(paint.length, Number(visible), key)
    if (visible) {
      assert.equal(asset(native.resourceAssetId ?? native.assetId), a.spriteNum, key)
      assert.deepEqual(
        [native.drawStatus, paint[0].asset, paint[0].frameResourceId],
        ['drawn', a.spriteNum, native.frameResourceId],
        key,
      )
      counts[id] = (counts[id] ?? 0) + 1
    } else {
      assert.equal(native.drawStatus, 'not-drawn', key)
      if (!game) assert.equal(asset(native.viewportCull.resourceAssetId), a.spriteNum, key)
    }
    return [id, true, x, y, dir, frame, visible]
  })
}

function patient(item, game, step, foot = 0, moved = false) {
  const { pass, row } = item
  const key = `treatment party frame ${row.id}`
  const up = step === 42
  // Game L12850 overwrites the logical party direction for the follower.
  // L12849 still supplies Xiaoyao's visible right-facing frame in both engines.
  const dir = moved ? 1 : up && !game ? 3 : 0
  const frame = step < 42 ? 12 : up ? 9 : moved ? 3 + foot : 0
  const pos = moved ? [1200, 968] : [1216, 976]
  assert.deepEqual(row.world.camera, [pos[0] - 160, pos[1] - 112], key)
  assert(checkPose(item, game, 'party', pos, dir, frame), key)
  const leader = pass.actors.get('party')
  assert.equal(asset(leader.resourceAssetId ?? leader.assetId), step < 42 ? 193 : 2, key)
  const group = row.cast.filter((a) => member(a.id)).sort((a, b) => a.id.localeCompare(b.id))
  const expected = [['party', step < 42 ? 193 : 2, pos, directions[dir], frame]]
  if (step >= 42) expected.push(['party-member-1', 7, [1232, 968], 'down', foot])
  assert.deepEqual(
    group.map((a) => [a.id, a.asset, a.position, a.facing, a.frame]),
    expected,
    key,
  )
}

function verifyReload(ctx, script, restored, counts, game) {
  if (!ctx.fresh) {
    assert(!restored?.length)
    return null
  }
  const gait = clocks(ctx.fresh, game, caveBeats(ctx.fresh, game, []))
  const actions = gait.actions(restored[0].pass)
  assert.equal(actions.filter((a) => a.move).length, 1, 'expected one post-save step')
  let index = 0,
    foot = 0,
    moved = false,
    phase = gait.phase
  const positions = new Set()
  for (const item of restored) {
    while (actions[index]?.order < item.pass.order) {
      const { move } = actions[index++]
      if (move) {
        assert.deepEqual(
          [pixel(move.before.position, game), pixel(move.state.position, game)],
          [
            [1216, 976],
            [1200, 968],
          ],
        )
        moved = true
      }
      phase = move ? (phase + 1) % 4 : settle(phase)
      foot = move ? cycle[phase] : 0
    }
    actorsAt(game, script, item, 43, counts)
    patient(item, game, 43, foot, moved)
    positions.add(moved)
  }
  assert.deepEqual([...positions], [false, true])
  return { frames: restored.length, from: gait.phase, to: phase }
}

export function elderTreatment(ctx, source, views, restored) {
  const game = ctx.r.engine === 'game',
    script = choreography(source)
  const marks = game
    ? gameMarks(ctx.story, source.commands, script.paths)
    : reforgeMarks(ctx.story, script.paths)
  const expected = range(43).filter((n) => n !== 33)
  assert.equal(marks.length, expected.length, 'missing treatment action')
  assert(marks.every((q, i) => !i || q.order > marks[i - 1].order))
  const counts = {},
    starts = new Map(),
    sequence = []
  let at = -1
  for (const item of views) {
    while (marks[at + 1]?.order < item.pass.order) at++
    const step = expected[at]
    assert(step, 'treatment visible before the first movement')
    const cast = actorsAt(game, script, item, step, counts)
    patient(item, game, step)
    if (!starts.has(step)) {
      starts.set(step, item.row.id)
      sequence.push([step, cast])
    }
  }
  assert.deepEqual([...starts.keys()], expected, 'missing rendered treatment beat')
  const reload = verifyReload(ctx, script, restored, counts, game)
  const witnesses = [
    [1, 'han-arrival'],
    [16, 'mengci-turn'],
    [34, 'escorts-ready'],
    [35, 'han-turn'],
    [36, 'han-approach'],
    [41, 'han-bedside'],
    [42, 'patients-standing'],
    [43, 'han-departure'],
  ].map(([n, id]) => ({ id, frame: starts.get(n) }))
  return {
    shared: {
      walks: script.paths.map((a) => a.length),
      beats: sequence.length,
      poses: sha256(JSON.stringify(sequence)),
    },
    witnesses,
    receipts: { frames: views.length, drawn: counts, starts: [...starts], reload },
  }
}
