import assert from 'node:assert/strict'
import { gardenPatrol } from './suzhou-alarm-garden.mjs'
import { alarmHall } from './suzhou-alarm-hall.mjs'
import { cityCover } from './suzhou-city-cover.mjs'
import { cityMotion, cityRestore } from './suzhou-city-motion.mjs'
import { cycle, restoredStride } from './suzhou-party-clock.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import {
  interactionClock,
  streetTriggers,
  verifyStreetReceipts,
} from './suzhou-street-receipts.mjs'
import { lights } from './suzhou-tournament-lights.mjs'
import {
  blackoutWindows,
  compact,
  directions,
  inspectLayers,
  inspectPresence,
  leader,
  pixel,
  renderPasses,
  sceneActors,
  windows,
} from './suzhou-world-draws.mjs'

const visits = ['s038', 's035', 's036', 's035', 's034']
const palette = (scene) => (scene === 's035' ? 'night' : 'day')

// The fifth blackout dismisses the fortune-teller without changing rooms.
// The last line stays on the outgoing composite, never on the incoming one.
function transitions(rows, game) {
  const cameras = [
    [
      [1248, 1056],
      [1152, 144],
    ],
    [
      [320, 736],
      [928, 384],
    ],
    [
      [976, 376],
      [368, 728],
    ],
    [
      [1424, 680],
      [560, 1032],
    ],
    [
      [960, 1152],
      [960, 1152],
    ],
  ]
  const cuts = blackoutWindows(rows)
  assert.equal(cuts.length, cameras.length, 'unexpected mansion blackout')
  const covered = new Set()
  const fades = cuts.map(({ from, firstBlack, end, to }, i) => {
    const before = rows[from - 1],
      after = rows[end + 1],
      key = `mansion cut ${i}`
    assert(before.lit && after.lit && rows[to + 1].lit, key)
    const outMs = rows[firstBlack].atMs - rows[from].atMs,
      inMs = rows[to].atMs - rows[end].atMs
    assert(Math.abs(outMs - 600) < 100 && Math.abs(inMs - 600) < 110, key)
    assert.equal(before.slots.length, i === 4 ? 1 : 0, key)
    for (let j = from; j <= to; j++) {
      const row = rows[j],
        outgoing = j < firstBlack
      covered.add(row)
      if (row.black) continue
      const scene = outgoing ? visits[i] : (visits[i + 1] ?? 's034')
      assert(row.lit || (row.effects.held && outgoing), key)
      assert.deepEqual(
        [row.world.scene, row.world.camera, row.slots],
        [scene, cameras[i][Number(!outgoing)], outgoing ? before.slots : []],
        `${key} at ${row.id}`,
      )
      if (!outgoing) assert.equal(row.marks.length, 0, key)
    }
    return {
      from: rows[from].id,
      firstBlack: rows[firstBlack].id,
      firstLight: after.id,
      end: rows[to].id,
      outMs,
      inMs,
    }
  })
  for (const row of rows) {
    assert(
      !row.effects.battle &&
        !row.cinematic &&
        !row.effects.dither &&
        !row.effects.shake &&
        !row.effects.wave,
      `unplanned effect ${row.id}`,
    )
    if (!covered.has(row))
      assert(row.lit && !row.fading && !row.backdropBlack, `unexpected darkness ${row.id}`)
    if (row.black) continue
    const dark = palette(row.world.scene) === 'night'
    if (game) assert.equal(row.effects.nightPalette, dark, `wrong game palette ${row.id}`)
    else
      assert.deepEqual(
        row.effects.tint,
        dark ? [117, 229, 255] : [255, 255, 255],
        `wrong world tint ${row.id}`,
      )
  }
  return fades
}

function meetings(story, game) {
  const clock = interactionClock(story, game)
  const turns = [...streetTriggers(story, game)].filter(({ id }) =>
    ['e601', 'e590', 'e594', 'e573'].includes(id),
  )
  assert.deepEqual(
    turns.map((t) => t.id),
    ['e601', 'e590', 'e594', 'e573'],
  )
  return turns.map(({ trigger, id }, index) => {
    const { start, stop } = clock(trigger, id)
    let contact = start.order
    if (!game && index) {
      const completed = story.causes.find(
        (c) =>
          c.runId === trigger.runId &&
          c.phase === 'leaf-completed' &&
          c.occurrence?.command.command?.kind === 'faceEntityToParty',
      )
      assert(
        completed && completed.occurrence.command.command.target.entity === id,
        `missing greeting ${id}`,
      )
      assert.equal(completed.tick, trigger.tick + Number(index >= 2), `delayed turn ${id}`)
      contact = completed.order
    }
    return { id, start: start.order, stop: stop.order, touch: index >= 2, contact }
  })
}
const ambient = new Set(['e583', 'e584', 'e585', 'e591'])
const lamps = new Set(['e579', 'e580', 'e604', 'e605', 'e606', 'e625', 'e626'])
const staged = new Set(['e573', 'e574', 'e575', 'e577', 'e578', 'e581'])

// All sprite-bearing candidates are required even outside the viewport.
// The first garden visit predates L_8528. Re-entering it cannot reset the
// patrol or fail to reveal the three women beside the flowers.
function stage(ctx, parts, sources, talks, fades) {
  const { story, game, report, scenes } = ctx
  const winter = story.causes.find((c) => {
    if (c.phase !== 'command') return false
    if (game) return c.channel === 'trigger' && c.ip === 8731
    const op = c.occurrence?.command?.command
    return op?.kind === 'setEntityState' && op.target.entity === 'e581' && op.state === 2
  })
  assert(winter, 'missing L_8731')
  const next = renderPasses(story),
    hero = story.events.filter((e) => e.kind === 'actor' && e.id === 'party')
  const frames = [],
    visible = {},
    passes = new Map()
  let overlays = 0,
    heroIndex = 0
  for (const [index, rows] of parts.entries()) {
    const scene = visits[index],
      cast = sources.get(scene)
    const cover = cityCover(scenes[scene], report.hashes, game)
    for (const row of rows) {
      const pass = next(row),
        view = { row, pass },
        li = leader(row),
        key = `mansion frame ${row.id}`
      passes.set(row, pass)
      while (hero[heroIndex + 1]?.order < pass.order) heroIndex++
      const state = hero[heroIndex].state
      assert(state.visible && li && hero[heroIndex].order < pass.order, key)
      assert.deepEqual(
        [li.asset, li.position, li.facing, Math.floor(li.frame / 3)],
        [2, pixel(state.position, game), state.facing, directions.indexOf(state.facing)],
        key,
      )
      // RF locks input at contact while retaining the landing pose
      // until the next native cadence dispatches faceEntityToParty.
      const landing =
        !game && talks.some((t) => t.touch && pass.order > t.start && pass.order < t.contact)
      frames.push({ ...view, walking: landing || state.walking })
      assert.equal(new Set(row.cast.map((a) => a.id)).size, row.cast.length, key)
      for (const a of row.cast) {
        if (a.id === 'party') continue
        assert.equal(a.asset, cast.get(a.id)?.spriteNum, `${key} ${a.id}`)
        visible[a.id] = (visible[a.id] ?? 0) + 1
      }
      inspectPresence(row, pass, cast, game, (id) => {
        if (['e623', 'e624', 'e572', 'e576'].includes(id)) return false
        if (id === 'e603') return pass.order > talks[0].stop
        if (['e590', 'e592', 'e593'].includes(id)) return index === 3
        if (id === 'e594') return pass.order > talks[1].stop
        if (id === 'e574') return row.id < fades[4].firstLight
        if (id === 'e581') return pass.order > winter.order
        return undefined
      })
      inspectLayers(row, cast, game, report.hashes)
      overlays += cover(row, pass)
      for (const [id, a] of cast) {
        if (staged.has(id) || ambient.has(id) || lamps.has(id) || !pass.actors.get(id)?.visible)
          continue
        const turn = talks.find((t) => t.id === id)
        const dir = a.nSpriteFrames && turn && pass.order > turn.contact ? 1 : a.direction
        checkPose(view, game, id, [a.x, a.y], dir, dir * a.nSpriteFrames + a.currentFrameNum)
      }
    }
  }
  return { frames, passes, overlays, visible }
}

// Handoff to the next scene test. The steward is still alive offscreen,
// moving along L_9028. A stale room, returned guest, stopped lamp or
// retained alternate lift on the single readback step must be observable.
function readback(config, rows, sources) {
  const { game, report, fresh, commands } = config
  const hidden = new Set(['e572', 'e574', 'e576'])
  const restored = cityRestore(config, sources, hidden)
  const next = renderPasses(fresh),
    passes = new Map(),
    source = sources.get('s034')
  const cover = cityCover(config.scenes.s034, report.hashes, game)
  const move = report.route.legs.find((l) => l.context === 'terminal-restore').replay.steps[0]
  const movement = fresh.events.find((e) => e.order === move.order)
  const { lift, turns } = restoredStride(fresh, game, movement)
  const idle = [...turns].find((t) => t > movement.tick)
  let lifted = false
  let last = 0
  for (const row of rows) {
    assert(
      row.lit &&
        !row.fading &&
        !row.slots.length &&
        !row.marks.length &&
        row.world.scene === 's034' &&
        row.world.ambience === 'day',
      `wrong alarm readback ${row.id}`,
    )
    const pass = next(row),
      view = { pass, row }
    passes.set(row, pass)
    inspectPresence(row, pass, source, game, (id) => !hidden.has(id))
    inspectLayers(row, source, game, report.hashes)
    cover(row, pass)
    // As in the east chamber, a captured tail may include the next
    // controllable update. Only that update can return Li to standing.
    lifted ||= pass.tick === movement.tick
    const frame = idle !== undefined && pass.tick >= idle ? 3 : 3 + lift
    const step = pass.tick >= movement.tick,
      li = leader(row)
    assert.deepEqual(
      [li.asset, ...li.position, li.facing, li.frame],
      step ? [2, 1104, 1256, 'left', frame] : [2, 1120, 1264, 'down', 0],
      `restored party at ${row.id}`,
    )
    assert.deepEqual(row.cast.map((a) => a.id).sort(), [
      'e573',
      'e577',
      'e578',
      'e580',
      'e581',
      'party',
    ])
    for (const a of row.cast)
      if (a.id !== 'party') assert.equal(a.asset, source.get(a.id).spriteNum)
    for (const [id, x, y, dir] of [
      ['e573', 1152, 1248, 0],
      ['e577', 1216, 1248, 0],
      ['e578', 1200, 1240, 0],
      ['e581', 1088, 1264, 3],
    ]) {
      checkPose(view, game, id, [x, y], dir, dir * source.get(id).nSpriteFrames)
    }
    const n = (1008 - pixel(pass.actors.get('e575').position, game)[0]) / 6
    assert(
      Number.isInteger(n) && n >= 10 && (!last || n === last || n === last + 1),
      'wrong resumed steward',
    )
    checkPose(view, game, 'e575', [1008 - 6 * n, 1304 - 3 * n], 1, 3 + cycle[n % 4])
    last = n
  }
  assert(lifted, 'missing alarm readback step')
  const lighting = lights(
    fresh,
    passes,
    source,
    commands,
    game ? null : verifyStreetReceipts(fresh),
    true,
  )
  return { restored, lighting }
}

export function auditAlarmDraws(ctx, source, pages) {
  const { r: report, rows, story, fresh } = ctx,
    game = report.engine === 'game'
  const { start, end, freshStep } = report.markers
  assert(rows[0]?.id === start.frameId && rows.at(-1)?.id === end.frameId, 'truncated alarm frames')
  assert(
    rows.every((r, i) => r.id === start.frameId + i),
    'missing alarm frame',
  )

  const config = { ...source, story, game, report, fresh }
  const sources = sceneActors(source.scenes),
    talks = meetings(story, game)
  const parts = windows(
    rows,
    visits.map((s) => [s, palette(s)]),
  )
  const fades = transitions(rows, game)
  const { frames, passes, overlays, visible } = stage(config, parts, sources, talks, fades)
  const { motion, gait } = cityMotion(config, parts, frames, talks)
  const advances = game ? null : verifyStreetReceipts(story)
  const lighting = {}
  for (const i of [0, 2, 4]) {
    const room = new Map(parts[i].map((row) => [row, passes.get(row)]))
    Object.assign(
      lighting,
      lights(story, room, sources.get(visits[i]), source.commands, advances, i !== 2),
    )
  }
  const patrol = gardenPatrol(
    config,
    frames.filter((v) => v.pass.scene === 's035'),
    sources.get('s035'),
  )
  const hall = alarmHall(config, parts[4], passes, pages, talks[3], fades[4])
  let restored
  if (report.mode !== 'continuous') {
    assert(
      freshStep && ctx.reloaded[freshStep.frameId]?.id === freshStep.frameId,
      'truncated alarm readback',
    )
    const proof = readback(config, ctx.reloaded, sources)
    restored = proof.restored
    lighting.restore = proof.lighting
  }
  const fixed = parts.map((rows) =>
    compact(rows, (r) =>
      r.cast
        .filter((a) => a.id !== 'party' && !ambient.has(a.id) && !lamps.has(a.id))
        .map((a) => [a.id, ...a.position, a.facing, a.frame]),
    ),
  )
  const witnesses = [
    ...fades.map((f, i) => ({ id: `mansion-reveal-${i + 1}`, frame: f.firstLight })),
    ...hall.witnesses,
    { id: 'hall-alarm-control', frame: report.markers.end.frameId },
  ]
  return {
    shared: { motion, fixed, ...(restored && { restored }) },
    witnesses,
    gait,
    fades,
    overlays,
    lighting,
    visible,
    patrol,
  }
}
