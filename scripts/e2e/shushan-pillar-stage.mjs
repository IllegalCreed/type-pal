import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { waveCycle } from './baihe-pool-clocks.mjs'
import { party } from './dragon-pillar/contract.mjs'
import { partyTurnEvidence } from './dragon-pillar/party-turns.mjs'
import { objectState, runOrder } from './mountain-dialogue.mjs'
import { verifyReforgeTimerRegistration } from './runtime-wait-history.mjs'
import { memoryCast } from './shushan-memory-cast.mjs'
import { linApproach, mingAssembly } from './shushan-ming-assembly.mjs'
import { checkProgram } from './shushan-pillar-script.mjs'
import { inspectWaits } from './shushan-pillar-waits.mjs'
import { poolDissolve } from './shushan-pool-dissolve.mjs'
import { inspectRuins } from './shushan-ruins.mjs'
import { asset, cameraAt, foot, hasInk, sprite } from './story-world-frames.mjs'
import { compact } from './suzhou-world-draws.mjs'

const tower = [
  ['s169', null, 24710],
  ['s170', null, 24734],
  ['s171', null, 24693],
  ['s169', null, 24720, 'default', 'legacy-002'],
  ['s145', null, 23975, 'legacy-001'],
  ['s153', null, 24148],
  ['s152', null, 24688],
]
const ruin = [
  ['s149', null, 24891],
  ['s150', null, 24998],
  ['s151', null, 24908],
  ['s173', null, 27740],
  ['s174', null, 27775],
  ['s193', null, 28624],
  ['s194', null, 28663],
  ['s195', null, 28717],
  ['s196', null, 28739],
  ['s197', null, 28765],
  ['s198', null, 28778],
  ['s199', null, 28840],
  ['s174', null, 27938, 'default', 'legacy-002'],
  ['s177', null, 27955],
  ['s174', null, 27950, 'default', 'legacy-003'],
]
const travel = [
  [91, 39],
  [68, -2],
  [155, 53],
  [38, 8],
  [60, 3],
  [81, 10],
  [73, -17],
  [76, 10],
  [92, 36],
  [46, 14],
  [121, 97],
  [79, -26],
  [47, 15],
  [88, 0],
  [47, 14],
]
const memories = [
  [416, 1376],
  [928, 1312],
  [720, 904],
  [992, 1040],
  [1504, 64],
  [1520, 296],
  [1520, 296],
]

export function pillarRuns(spec, game) {
  if (spec.actor === 'e2399')
    return [
      ['s145', 2399, 23933],
      ...tower.slice(0, 5),
      ...(game ? [['s145', null, 24109]] : []),
      ...tower.slice(5),
    ]
  if (!spec.dragon)
    return [
      ['s152', 2474, 24766],
      ['s144', null, 24769],
    ]
  const owner = Number(spec.actor.slice(1))
  return [
    ['s144', owner, spec.dragon.entry],
    ...(game ? [['s144', owner, spec.dragon.entry + 1]] : []),
    ...(spec.last ? ruin : []),
  ]
}

// The first draw in the pool precedes the scroll. Do not accept a later
// camera correction or a switch to swimming sprites behind the scroll.
function poolArrival(part, spec, game, instruction) {
  const scroll = part.find((q) => hasInk(q))
  assert(scroll, 'missing pool scroll')
  const frames = part.filter((q) => q.id < scroll.id)
  assert(frames.length && frames.some((q) => q.fading), 'no visible pool reveal')
  assert.deepEqual([instruction.opcode, ...instruction.operands], [0x15, 3, 0, 0])
  const [x, y] = foot(spec.end.position)
  const camera = cameraAt([x, y])
  // L24776 selects right, pose zero. Game's 0x15 uses a fixed stride of
  // three even for 534. As in comparePartyTurns, keep the actual right
  // group for that four-frame sprite in Reforge.
  const poses = [
    [534, game ? 9 : 12],
    [532, 9],
    [533, 9],
  ]
  for (const q of part) {
    assert.deepEqual(q.world.camera, camera)
    assert.equal(q.effects.wave, 2)
    for (const [i, [asset, frame]] of poses.entries()) {
      const actor = sprite(q, i ? `party-member-${i}` : 'party')
      assert.deepEqual(
        [actor?.asset, actor?.frame, actor?.position, actor?.facing],
        [asset, frame, [x - 16 * i, y - 8 * i], 'right'],
        `pool party ${i} frame ${q.id}`,
      )
    }
  }
}

// L24841 precedes removal on each intermediate victory. L24814 follows
// removal on the last. Both need a submitted world frame before advancing.
function poolRedraw(ctx, source, run) {
  const { spec, commands } = source
  const ip = spec.last ? 24814 : 24841
  const event = commands[ip]
  assert.deepEqual([event.opcode, ...event.operands], [5, 0, 0, 0])
  const { events } = ctx.recording
  const battles = events.filter((e) => e.kind === 'battle-finished')
  assert.equal(battles.length, 1)
  let start, stop, elapsed
  if (ctx.r.engine === 'game') {
    const calls = events.filter((e) => e.kind === 'script-op' && e.scene === 's144')
    const selected = calls.filter((e) => e.ip === ip)
    assert.equal(selected.length, 1)
    const [call] = selected
    const next = calls.find((e) => e.order > call.order)
    assert.equal(call.opcode, 5)
    assert.equal(next?.ip, ip + 1)
    start = call.atMs
    stop = next.atMs
    elapsed = stop - start
    assert(elapsed >= 60, 'short pillar redraw')
  } else {
    const { causes } = ctx.story
    const clocks = causes.filter((e) => e.phase === 'clock')
    const active = causes.filter(
      (e) =>
        e.runId === run.runId &&
        e.scene === 's144' &&
        e.phase === 'wait-start' &&
        e.occurrence?.timing === 'interactive' &&
        e.occurrence.command?.command?.kind === 'wait',
    )
    assert.deepEqual(
      active.map((t) => t.ms),
      spec.last ? [60, 1000, 600, 400, 200, 600, 400, 200, 600] : [60],
    )
    const [timer] = active
    assert.equal(timer.occurrence.command.command.ms, 60)
    verifyReforgeTimerRegistration(timer, clocks[0])
    const completions = causes.filter((e) => e.phase === 'wait-end' && e.waitId === timer.waitId)
    assert.equal(completions.length, 1)
    const [end] = completions
    const due = clocks.find((c) => c.order > timer.order && !c.frozen && c.now >= timer.deadline)
    assert(due && end.order > due.order)
    assert.deepEqual(
      [end.reason, end.runId, end.occurrence.id, end.now, end.clock.frameId],
      ['deadline', run.runId, timer.occurrence.id, due.now, due.clock.frameId],
    )
    start = timer.atMs
    stop = end.atMs
    elapsed = end.now - timer.now
  }
  assert(start >= battles[0].atMs && stop > start)
  const shown = ctx.rows.filter((q) => q.atMs >= start && q.atMs < stop)
  assert(shown.length, `missing pool redraw L${ip}`)
  for (const q of shown) {
    assert(
      q.lit &&
        !q.fading &&
        !q.cinematic &&
        q.world?.scene === 's144' &&
        q.effects.dither == null &&
        !hasInk(q) &&
        !q.slots.length &&
        !q.dialogueWait,
      `unclean pool redraw L${ip} frame ${q.id}`,
    )
    assert.equal(
      Boolean(sprite(q, spec.actor)),
      !spec.last,
      `wrong pillar visibility L${ip} frame ${q.id}`,
    )
  }
  return ['s144', ip, 60, elapsed]
}

function windows(ctx, source) {
  const { r, rows, recording } = ctx
  const { spec, commands } = source
  const game = r.engine === 'game'
  const program = pillarRuns(spec, game)
  const runs = runOrder(ctx, program)
  checkProgram(ctx, source, runs, program)
  const waits = inspectWaits(ctx, source, runs, program)
  const expected =
    spec.actor === 'e2399' ? tower : !spec.dragon ? [['s144', null, 24769]] : spec.last ? ruin : []
  const sceneIds = expected.map(([id]) => id)
  const loads = recording.events.filter((e) => e.kind === 'script-op' && e.target)
  assert.deepEqual(
    loads.map((e) => e.target),
    sceneIds,
  )
  if (game)
    for (const op of loads)
      assert.deepEqual(
        [commands[op.ip].op, commands[op.ip].sceneId],
        ['loadScene', Number(op.target.slice(1)) + 1],
      )
  const parts = []
  for (const q of rows) {
    if (!q.lit || q.cinematic || q.effects.film) continue
    if (parts.at(-1)?.[0].world.scene !== q.world.scene) parts.push([])
    parts.at(-1).push(q)
  }
  assert.deepEqual(
    parts.map((p) => p[0].world.scene),
    [spec.start.scene, ...sceneIds],
  )
  const cameras =
    spec.actor === 'e2399'
      ? memories
      : spec.last
        ? travel.map((x) => cameraAt(foot(x)))
        : spec.dragon
          ? []
          : [cameraAt(foot(spec.end.position))]
  for (const [i, p] of parts.slice(1).entries()) {
    assert.deepEqual(p[0].world.camera, cameras[i], `first visible camera ${sceneIds[i]}`)
    assert(p[0].atMs >= loads[i].atMs)
  }
  if (spec.dragon) waits.unshift(poolRedraw(ctx, source, runs[0]))
  else if (spec.actor === 'e2474') poolArrival(parts[1], spec, game, commands[24776])
  return { parts, waits }
}

function poses(part, id) {
  const active = part.filter((q) => sprite(q, id))
  assert(active.length, `no actual draw ${part[0].world.scene}/${id}`)
  return compact(active, (q) => {
    const p = sprite(q, id)
    return [p.asset, p.frame, p.facing, ...p.position]
  })
}
function pointList(part, id) {
  const path = poses(part, id)
  return compact(path, (p) => p.slice(-2))
}
function roster(part, ids) {
  return Object.fromEntries(ids.map((id) => [id, poses(part, id)]))
}
function sequence(values, wanted, label) {
  let n = 0
  for (const value of values) if (same(value, wanted[n])) n++
  assert.equal(n, wanted.length, `${label} first missing ${JSON.stringify(wanted[n])}`)
}
function shake(part) {
  return compact(part, (q) => q.effects.fieldMotion?.shift ?? 0).filter(Boolean)
}

function reunion(parts, ctx, source, details) {
  const [arrival, first, barge, field, again, returning, assembly] = parts
  assert(arrival.some((q) => sprite(q, 'e2398')?.asset === 500))
  poses(arrival, 'e2400')
  memoryCast(first, barge, field, again)
  const dreams = [first, barge, field, again].map((p, i) => {
    const start = p[0]
    const expected = [
      [193, 12],
      [361, 4],
      [228, 16],
      [2, 0],
    ][i]
    const lead = sprite(start)
    assert.deepEqual([lead?.asset, lead?.frame], expected)
    return [start.world.scene, ...expected]
  })
  for (const [part, id, spriteId, frame] of [
    [barge, 'e2852', 339, 10],
    [field, 'e2853', 230, 0],
    [again, 'e2851', 364, 0],
    [assembly, 'e2476', 400, 3],
  ]) {
    const actor = sprite(part[0], id)
    assert.deepEqual([actor?.asset, actor?.frame], [spriteId, frame], `${id} first draw`)
  }
  const descent = returning.filter(
    (q) =>
      sprite(q)?.asset === 511 &&
      sprite(q).position[0] === 1696 &&
      sprite(q).position[1] >= 272 &&
      sprite(q).position[1] <= 416,
  )
  const phases = compact(descent, (q) => [sprite(q).position[1], sprite(q).frame])
  assert.deepEqual(phases, [
    [272, 1],
    [288, 0],
    [304, 1],
    [320, 0],
    [336, 1],
    [352, 0],
    [368, 1],
    [384, 0],
    [400, 1],
    [416, 2],
    [416, 3],
    [416, 4],
  ])
  details.linApproach = poses(returning, 'e2401')
  const lin = linApproach(source, details.linApproach, ctx.r.engine === 'game')
  assert.deepEqual(lin, [
    [1600, 400],
    [1664, 432],
    [1680, 424],
  ])
  const king = pointList(returning, 'e2402')
  assert.deepEqual(king, [
    [1872, 328],
    [1856, 336],
    [1840, 344],
    [1828, 350],
    [1816, 356],
    [1808, 360],
    [1800, 364],
    [1794, 367],
    [1788, 370],
    [1784, 372],
    [1780, 374],
    [1778, 375],
    [1776, 376],
  ])
  const tremor = shake(returning)
  assert.deepEqual(
    tremor,
    Array.from({ length: 10 }, (_, i) => (i % 2 ? -4 : 4)),
  )
  const cast = roster(assembly, ['e2476', 'e2477', 'e2478', 'e2489'])
  details.assembly = mingAssembly(ctx, source, assembly)
  const ending = assembly.at(-1)
  assert(!sprite(ending, 'e2489') && !sprite(ending, 'e2478'))
  const before = JSON.parse(ctx.original)
  assert.equal(objectState(before, 's145', 2399, 1), 1)
  assert.equal(objectState(ctx.save, 's145', 2399, 1), 0)
  if (ctx.save.gs) {
    assert.equal(before.gs.allEventObjects[2804].triggerLabel, 'L_22603')
    assert.equal(ctx.save.gs.allEventObjects[2804].triggerLabel, 'L_22599')
    assert.equal(ctx.save.gs.sceneOnEnterIp[153], 24692)
  } else {
    const scripts = ctx.save.world.script.behaviors
    assert.deepEqual(scripts.entities.s168.e2804.trigger.selection, {
      kind: 'use',
      value: 'legacy-001',
    })
    assert.equal(scripts.scenes.s152.onEnter.cursor.at.kind, 'completed')
  }
  return { dreams, phases, lin, king, tremor, cast }
}

function pillarStates(ctx, source, details) {
  const { spec } = source
  const before = JSON.parse(ctx.original)
  const { dragon } = spec
  const defeated = dragon?.prior ?? []
  const after = dragon ? [...defeated, Number(spec.actor.slice(1))] : []
  for (const [world, removed] of [
    [before, defeated],
    [ctx.save, after],
  ]) {
    for (let id = 2390; id <= 2396; id++)
      assert.equal(
        objectState(world, 's144', id, 2),
        removed.includes(id) ? 0 : 2,
        `e${id} pillar state`,
      )
  }
  if (dragon) {
    assert.deepEqual(ctx.r.before.party, party)
    const run = ctx.rows.filter((q) => q.lit && q.world.scene === 's144')
    const active = run.filter((q) => sprite(q, spec.actor))
    assert(active.length && active.at(-1).id < run.at(-1).id, 'pillar must disappear')
    const vanish = run.find((q) => q.id > active.at(-1).id)
    assert(vanish.atMs > ctx.recording.events.find((e) => e.kind === 'battle-finished').atMs)
    if (!spec.last) {
      const layer = run.filter((q) => q.effects.dither != null)
      assert(layer.length && layer[0].effects.dither === 0)
      assert(layer[0].atMs >= vanish.atMs)
      details.dissolve = poolDissolve(ctx, source, layer)
      const ms = layer.at(-1).atMs - layer[0].atMs
      assert(Math.abs(ms - 2160) < 110, `pillar dissolve ${ms} ms`)
      assert(!run.at(-1).effects.dither && !hasInk(run.at(-1)))
    }
  }
  for (const frames of [ctx.rows, ctx.reloaded ?? []]) {
    const wet = frames.filter((q) => q.lit && !q.fading && q.world.scene === 's144')
    if (!wet.length) continue
    const track = frames.filter((q) => q.id >= wet[0].id && q.id <= wet.at(-1).id)
    waveCycle(track)
    const entering = wet[0]
    assert.deepEqual(
      ['party', 'party-member-1', 'party-member-2'].map((id) => sprite(entering, id)?.asset),
      [534, 532, 533],
    )
  }
  return after
}

// Drive both witnesses independently from the original commands. In
// particular, two ports turning the wrong member together must still fail.
function checkHallwayPoses(samples, commands, game) {
  const poses = [
    { resource: 534, frame: 8, world: [480, 720] },
    { resource: 532, frame: 3, world: [496, 744] },
    { resource: 533, frame: 3, world: [464, 744] },
  ]
  for (const { pc, sequences, renderCount } of samples) {
    if (pc !== 24818) {
      const { opcode, operands } = commands[pc]
      assert.equal(opcode, 0x15)
      const [direction, offset, slot] = operands
      // The reference writes direction * 3 even for the four-pose serpent.
      poses[slot].frame = direction * (!game && slot === 0 ? 4 : 3) + offset
    }
    assert(renderCount, `no hallway draw at L${pc}`)
    for (const [slot, id] of party.entries()) {
      assert.deepEqual(sequences[id], [poses[slot]], `${id} pose at L${pc}`)
    }
  }
}

function collapseTurns(ctx, pool, commands) {
  const { engine } = ctx.r
  const events = ctx.recording.events.filter((e) => e.kind === 'script-op' && e.scene === 's144')
  const start = events.find((e) => (engine === 'game' ? e.ip === 24818 : e.op === 'shakeScreen'))
  assert(start, 'collapse shake')
  const phases = pool.filter((q) => q.atMs >= start.atMs)
  const shakes = shake(phases)
  assert.deepEqual(
    compact(shakes, (x) => Math.abs(x)),
    [1, 2, 3],
  )
  for (const n of [1, 2, 3]) assert(shakes.includes(n) && shakes.includes(-n))
  const renders = pool.map((q) => ({
    atMs: q.atMs,
    party: party.map((id, slot) => {
      const actor = q.world.cast.find((p) => p.id === (slot ? `party-member-${slot}` : 'party'))
      assert(actor, 'missing party member in the pool')
      // Full-story draws use sprite.pal.N. partyTurnEvidence reads the
      // earlier standalone observer's sprite-N format.
      if (engine === 'reforge') assert.match(actor.asset, /^sprite\.pal\.(0|[1-9]\d*)$/u)
      const spriteId = engine === 'game' ? actor.asset : `sprite-${asset(actor.asset)}`
      return { id, slot, spriteId, frame: actor.frame, world: actor.position }
    }),
  }))
  const evidence = partyTurnEvidence({ events }, engine, {
    renders,
    overflow: ctx.recording.overflow,
  })
  checkHallwayPoses(evidence.samples, commands, engine === 'game')
  return evidence
}

function finalControl({ story, recording, r }, lit) {
  const visit = story.events.findLast((e) => e.kind === 'scene' && e.scene === 's174')
  const releases = story.events.filter((e) => e.kind === 'control' && e.state && e.scene === 's174')
  assert.equal(releases.length, 1, 's174 control count')
  const [release] = releases
  assert(
    visit &&
      release.before === false &&
      release.sceneVisit === visit.sceneVisit &&
      release.order > visit.order &&
      visit.atMs <= release.atMs,
    'early return to field control',
  )
  const events = recording.events.filter((e) => e.scene === 's174' && e.atMs >= visit.atMs)
  const paints = events.filter((e) => e.kind === 'paint' && e.surface === 'world')
  assert.deepEqual(
    paints.map((e) => e.ready),
    [false, true],
    's174 input before reveal',
  )
  const [dark, ready] = paints
  assert(
    dark.atMs <= lit.atMs && lit.atMs <= ready.atMs && release.atMs <= ready.atMs,
    's174 reveal order',
  )
  if (r.engine === 'reforge') {
    assert(release.atMs >= lit.atMs, 'early return to field control')
    return
  }
  // Game returns to explore at L27953, before the first black draw. Its
  // next explore tick starts the pending fade before accepting any input.
  const end = events.find((e) => e.kind === 'script-op' && e.ip === 27953 && e.op === 'end')
  assert(
    end && release.atMs >= end.atMs && release.atMs <= dark.atMs,
    's174 release outside L27953',
  )
  const ticks = story.causes.filter(
    (e) =>
      e.phase === 'auto-explore-start' && e.sceneVisit === visit.sceneVisit && e.atMs < ready.atMs,
  )
  assert(
    ticks.length &&
      ticks.every((e, i) => e.tick === release.tick + i + 1 && e.paletteFade === true),
    's174 unguarded input',
  )
}

function collapse(ctx, parts, cast, commands) {
  const [pool, , cliff, spirits, dream, home, ...later] = parts
  const turns = collapseTurns(ctx, pool, commands)
  for (const [part, ids] of [
    [cliff, ['e2464', 'e2465', 'e2466']],
    [spirits, ['e2467', 'e2468', 'e2469', 'e2470', 'e2471', 'e2472']],
    [dream, ['e2866']],
    [home, ['e2871', 'e2873', 'e2874', 'e2869']],
    [ctx.rows.filter((q) => q.painted && q.world?.scene === 's193'), ['e3332']],
    [later[1], ['e3336']],
    [later[2], ['e3339']],
    [later[3], ['e3342']],
    [later[4], ['e3345']],
    [later[5], ['e3346', 'e3347', 'e3348']],
    [later[6], ['e3349', 'e3350']],
    [ctx.rows.filter((q) => q.painted && q.world?.scene === 's177'), ['e2944']],
    [later[8], ['e2945']],
  ])
    Object.assign(cast, roster(part, ids))
  const cliffPath = pointList(cliff, 'e2465')
  const moves = pointList(home, 'party')
  sequence(
    moves,
    [
      [60, 3],
      [60, 12],
      [47, 12],
      [47, 11],
      [47, 15],
    ].map(foot),
    'bedside movement',
  )
  const yueru = poses([...home, ...later[7], ...later[9]], 'e2869')
  sequence(
    yueru.map((p) => p[1]),
    [1, 2, 3, 4],
    'bedside gestures',
  )
  const third = later[9]
  assert.deepEqual(
    [sprite(third.at(-1)).position, sprite(third.at(-1)).facing],
    [[528, 488], 'right'],
  )
  finalControl(ctx, third[0])
  for (const [n, target] of [
    [2871, 0],
    [2873, 0],
    [2874, 0],
    [2875, 2],
  ])
    assert.equal(objectState(ctx.save, 's174', n, null), target)
  for (const id of [2944, 2945]) assert.equal(objectState(ctx.save, 's177', id, 1), 0)
  if (ctx.save.gs) assert.equal(ctx.save.gs.sceneOnEnterIp[175], 27954)
  else assert.equal(ctx.save.world.script.behaviors.scenes.s174.onEnter.cursor.at.kind, 'completed')
  return { turns, cast, cliffPath, moves, yueru }
}

export function pillarStage(ctx, source) {
  const { spec } = source
  const { parts, waits } = windows(ctx, source)
  const firstViews = parts.map((p) => [p[0].world.scene, p[0].world.camera])
  const entries = parts.map((p, i) => ({
    id: `arrival-${i}-${p[0].world.scene}`,
    frame: p[0].id,
  }))
  const shared = { firstViews }
  const details = { waits }
  if (spec.actor === 'e2399') Object.assign(shared, reunion(parts, ctx, source, details))
  else {
    shared.broken = pillarStates(ctx, source, details)
    if (spec.last) {
      const {
        gallery: { casts, ...hall },
        ...ruins
      } = inspectRuins(ctx, source, parts)
      const { turns, ...motion } = collapse(ctx, parts, casts, source.commands)
      details.ruins = { ...ruins, hall }
      details.turns = turns
      Object.assign(shared, motion, { frameHashes: ctx.film.frameHashes })
      entries.push(...ctx.film.anchors)
    }
  }
  assert.equal(asset(ctx.rows.at(-1).effects.music) ?? 0, spec.last ? 0 : 36)
  return { shared, details, entries }
}
