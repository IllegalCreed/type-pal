import assert from 'node:assert/strict'
import { auditBaiheBackground } from './baihe-background.mjs'
import { PRESCRIPTION_BEATS } from './baihe-prescription-route.mjs'
import { dialogueCursorIssue } from './rendered-dialogue-comparison.mjs'
import { assertStationaryReveal } from './stationary-reveal.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { caveBeats, clocks } from './suzhou-cave-party.mjs'
import { caveStage, witness } from './suzhou-cave-stage.mjs'
import { checkTyping, visibleLines } from './suzhou-dialogue-ink.mjs'
import { cycle, settle } from './suzhou-party-clock.mjs'
import {
  blackoutWindows,
  changeRows,
  compact,
  directions,
  escort,
  leader,
  sceneActors,
  windows,
} from './suzhou-world-draws.mjs'

const visits = ['s049', 's052', 's053', 's052', 's053', 's052']
const cameras = [
  [
    [1440, 592],
    [256, 1152],
  ],
  [
    [720, 712],
    [1120, 768],
  ],
  [
    [1152, 768],
    [736, 720],
  ],
  [
    [704, 768],
    [1280, 464],
  ],
  [
    [1280, 464],
    [736, 784],
  ],
]
const empty = (f) => !f.slots.length && !f.marks.length && !f.dialogueWait
const point = (id, f) => ({ id, frame: f.id })

function dialogue({ r, rows, steps, issue }, { groups, commands, locale }) {
  const confirm = 'confirm the fully drawn story page'
  const keys = presses(r, steps.delivered, confirm)
  assert.deepEqual(
    [keys.length, r.pages.length, groups.length, PRESCRIPTION_BEATS.length, r.battlePages],
    [25, 25, 25, 25, []],
  )
  assert.deepEqual(
    r.pages.map((p) => p.id),
    r.actions.filter((a) => a.reason === confirm).map((a) => a.phase),
  )
  const pages = inspectStoryDialogue(rows, r.pages, groups, commands, keys, r.engine, locale, issue)
  const first = checkTyping(rows, groups, keys, commands, r.engine === 'game', [18, 25])
  assert.equal(first.length, 25)
  for (const f of rows) assert.equal(dialogueCursorIssue(f, f.marks), null)
  const witnesses = []
  for (const [i, p] of pages.entries()) {
    const id = p.ids[0]
    assert(Number.isInteger(p.frame) && (!i || p.frame > pages[i - 1].frame))
    if (r.profile === 'capture')
      assert(keys[i].atMs - r.markers.start.atMs >= PRESCRIPTION_BEATS[i] * 100)
    const camera = i < 12 ? [1232, 504] : i < 18 ? [704, 768] : [1280, 464]
    witnesses.push({ id: `page-${id}`, frame: p.frame })
    for (const f of rows) {
      if (f.id < first[i].id || f.atMs >= keys[i].atMs) continue
      assert.deepEqual(
        [f.world.scene, f.world.camera],
        [groups[i].scene, camera],
        `wrong viewport on ${id}`,
      )
    }
    if (!i) continue
    const gap = rows.filter((f) => f.atMs >= keys[i - 1].atMs && f.id < first[i].id)
    // Two same-speaker page turns and four upper/lower replies keep the active picture.
    if ([9, 10, 13, 17, 20, 23].includes(i)) {
      assert(
        gap.every((f) => f.slots.length && !f.fading),
        `false wipe before ${id}`,
      )
      continue
    }
    if (i === 18) continue
    assert(gap.length && gap.every(empty), `old ink before ${id}`)
    if (i === 12) continue
    const hold = i === 11 ? 600 : 100
    assert(gap.every((f) => f.lit && !f.fading))
    assert(Math.abs(first[i].atMs - gap[0].atMs - hold) < 50, `wrong clear duration before ${id}`)
  }
  return {
    pages,
    witnesses,
    dialogues: pages.map(({ ids, slot, ink }) => [ids, slot, visibleLines(ink)]),
  }
}

// On the first courtyard landing the four visible butterflies switch frames
// at full light. Use the last dim submission for those sprite pixels only.
export function courtyardLight(ramp) {
  const full = ramp.at(-1),
    prior = ramp.at(-2)
  const [cx, cy] = full.world.camera
  const changing = prior.cast.filter((a) => actor(full, a.id)?.frame !== a.frame)
  if (!changing.length) return assertStationaryReveal(ramp, false)
  const opacity = 1 - prior.effects.paletteFade
  assert(opacity > 0.9)
  const boxes = changing.flatMap((a) => {
    assert(['e898', 'e899', 'e900', 'e901'].includes(a.id))
    const last = actor(full, a.id)
    assert.deepEqual(last.position, a.position)
    return [a.rect, last.rect]
  })
  const reference = Buffer.from(full.image.luma)
  for (let i = 0; i < reference.length; i++) {
    const x = cx + (i % 64) * 5 + 2,
      y = cy + Math.floor(i / 64) * 5 + 2
    if (boxes.some(([l, t, w, h]) => l <= x && x < l + w && t <= y && y < t + h))
      reference[i] = Math.min(255, Math.round(prior.image.luma[i] / opacity))
  }
  const still = { ...full, image: { ...full.image, luma: reference } }
  assertStationaryReveal([...ramp.slice(0, -1), still], false)
}

function transitions(rows, game) {
  const cuts = blackoutWindows(rows)
  assert.equal(cuts.length, 5)
  const fades = cuts.map(({ from, firstBlack, end, to }, i) => {
    const departure = rows[from - 1],
      first = rows[end + 1],
      full = rows[to + 1]
    const outMs = rows[firstBlack].atMs - rows[from].atMs
    const inMs = full.atMs - first.atMs
    const tag = `transfer ${i + 1}`
    assert(departure.lit && first.lit && full.lit && from < firstBlack && end < to, tag)
    assert(Math.abs(outMs - 600) < 100 && Math.abs(inMs - 600) < 100, tag)
    assert(rows[end + 1].atMs - rows[firstBlack].atMs < 500, `long blackout at ${tag}`)
    const switched = rows.findIndex(
      (f, j) => j >= firstBlack && f.world?.scene === first.world.scene,
    )
    assert(switched >= firstBlack && switched <= end + 1)
    const ramp = rows.slice(switched, to + 2)
    if (!game && i === 0) courtyardLight(ramp)
    else assertStationaryReveal(ramp, game)
    for (let j = from - 1; j <= to + 1; j++) {
      const f = rows[j],
        out = j < firstBlack
      if (f.black) continue
      assert.deepEqual(
        [f.world.scene, f.world.camera],
        [visits[i + Number(!out)], cameras[i][Number(!out)]],
        `${tag} frame ${f.id}`,
      )
      if (out && i >= 3) {
        assert.equal(f.slots.length, i === 3 ? 2 : 1)
        assert.deepEqual(f.marks, departure.marks)
      } else assert(empty(f), tag)
      if (f.effects.held) assert.deepEqual(f.cast, departure.cast)
      if (j < from || j > to) continue
      if (game) assert.equal(f.effects.paletteFade, out ? 'out' : 'in', tag)
      else {
        const last = rows[j - 1].effects.paletteFade,
          v = f.effects.paletteFade
        assert(
          out ? v > last || (j === from && f.effects.held && v === 0 && last === 0) : v < last,
          `fade direction ${f.id}`,
        )
      }
    }
    return {
      from: rows[from].id,
      firstBlack: rows[firstBlack].id,
      firstLight: first.id,
      end: rows[to].id,
      outMs,
      inMs,
    }
  })
  for (const [i, f] of rows.entries()) {
    if (!cuts.some((c) => c.from <= i && i <= c.to))
      assert(f.lit && !f.black && !f.fading && !f.backdropBlack, `unexpected blackout ${f.id}`)
  }
  return fades
}

function stage(ctx, source, frames, trace, sequence) {
  const game = ctx.r.engine === 'game'
  const parts = windows(
    frames,
    sequence.map((id) => [id, 'day']),
  )
  for (const f of frames) {
    const fx = f.effects
    assert(!fx.battle && !fx.victoryReturn && !f.cinematic && !fx.dither && !fx.shake && !fx.wave)
    if (f.black) continue
    if (game) assert.deepEqual([fx.paletteNumber, fx.nightPalette], [0, false])
    else assert.deepEqual(fx.tint, [255, 255, 255])
  }
  const config = { game, scenes: source.scenes, report: ctx.r }
  const { rooms, visible, overlays } = caveStage(
    config,
    trace,
    parts,
    sceneActors(source.scenes),
    () => undefined,
  )
  return { parts, rooms, visible, overlays }
}

const actor = (f, id) => f.cast.find((a) => a.id === id)
// Idle world ticks, including the one before leaving the courtyard door,
// determine the physical foot. Check each submitted pose against its own
// native clock before comparing the path and rendered directions across runs.
function fieldGait({ story, r, steps }, rooms) {
  const game = r.engine === 'game'
  const clock = clocks(story, game, caveBeats(story, game, []))
  const contact = steps.walks[2].at(-1)
  const gait = []
  let landing
  for (const views of rooms.slice(0, 4)) {
    const actions = clock.actions(views[0].pass)
    let j = 0,
      foot = 0,
      landingTick
    for (const { row, pass } of views) {
      const key = `party stride at ${row.id}`
      // Han turns on the next field tick. The contact tick still paints
      // the incoming step, even across multiple submissions of that tick.
      if (landingTick !== undefined && pass.tick !== landingTick) {
        assert.equal(pass.tick, landingTick + 1, key)
        assert.equal(actor(row, 'e905').frame, 0, key)
        clock.phase = settle(clock.phase)
        foot = 0
        landingTick = undefined
      }
      while (actions[j]?.order <= pass.order) {
        const { move } = actions[j++]
        if (!move) {
          clock.phase = settle(clock.phase)
          foot = 0
          continue
        }
        assert.equal(pass.tick, move.tick, key)
        clock.phase = (clock.phase + 1) % 4
        foot = cycle[clock.phase]
        if (move.order === contact.order) {
          landingTick = move.tick
          landing = foot
        }
        gait.push(foot)
      }
      if (landingTick !== undefined) {
        assert.equal(actor(row, 'e905').frame, 6, key)
        assert(empty(row), key)
      }
      if (row.slots.length) foot = 0
      assert.deepEqual([leader(row).frame % 3, actor(row, escort).frame % 3], [foot, foot], key)
    }
    assert.equal(landingTick, undefined)
    assert(!actions.slice(j).some((a) => a.move))
  }
  assert.equal(gait.length, 281)
  return { gait, landing }
}
function formation(f, visit) {
  const lead = leader(f),
    second = actor(f, escort)
  assert.equal(lead.asset, visit === 4 ? 232 : 2)
  assert.equal(second?.asset, visit < 4 ? 7 : undefined)
  // A member-only turn can change the logical direction before the leader turns.
  return [
    f.world.camera,
    ...[lead, second].filter(Boolean).map((a) => [a.position, a.asset, Math.floor(a.frame / 3)]),
  ]
}

// The doctor's resident loop can resume before the first step away.
// Keep the scripted turns separate and bind the return to the actual
// automatic command, whether or not the camera has moved by then.
function bedsideViews({ r, story, steps }, views) {
  const game = r.engine === 'game'
  const trigger = steps.runs[2]
  const actions = story.causes.filter(
    (c) =>
      c.sceneVisit === trigger.sceneVisit &&
      c.order > trigger.order &&
      (game
        ? c.phase === 'command' && c.actor === 905
        : c.phase === 'leaf-completed' && c.occurrence?.self?.entity === 'e905'),
  )
  const release = actions.find(
    (c) =>
      c.runId === trigger.runId &&
      (game ? c.ip === 10146 : c.occurrence.command.command?.kind === 'releaseEntity'),
  )
  assert(release, 'missing Han release')
  const turn = actions.find(
    (c) =>
      c.order > release.order &&
      (game
        ? c.channel === 'auto' && c.ip === 35630
        : c.occurrence.timing === 'auto' &&
          c.occurrence.command.command?.kind === 'setEntityFacing'),
  )
  assert(turn, 'missing Han automatic turn')
  if (game) {
    const { opcode, operands } = turn.occurrence.command
    assert.deepEqual([release.occurrence.command.op, opcode, operands], ['end', 0x0f, [2, 0, 0]])
  } else {
    const target = { scene: 's053', entity: 'e905' }
    assert.deepEqual(release.occurrence.command.command.target, target)
    assert.deepEqual(turn.occurrence.command.command, {
      kind: 'setEntityFacing',
      facing: 'up',
      target,
    })
    for (const done of [release, turn]) {
      const start = story.causes.find(
        (c) =>
          c.phase === 'command' && c.runId === done.runId && c.occurrence.id === done.occurrence.id,
      )
      const after = done === release ? trigger : release
      assert(start && after.order < start.order && start.order < done.order, 'Han command order')
      assert.deepEqual(start.occurrence, done.occurrence)
    }
  }
  const scripted = []
  let returned = false
  for (const { row, pass } of views) {
    const [x, y] = row.world.camera
    const atBed = x === 1232 && y === 504
    if (pass.order < release.order) {
      if (atBed) scripted.push(row)
      continue
    }
    assert(empty(row), `stale dialogue after Han release at ${row.id}`)
    if (atBed) assert.deepEqual([leader(row).frame, actor(row, escort).frame], [3, 3])
    const han = actor(row, 'e905')
    if (!han) continue
    returned = pass.order > turn.order
    assert.equal(han.frame, returned ? 6 : 9, `Han automatic turn at ${row.id}`)
  }
  assert(returned, 'missing visible Han return')
  return scripted
}

function bedside(parts, witnesses, landing, atBed) {
  const pose = (f) => [actor(f, 'e905').frame, leader(f).frame, actor(f, escort).frame]
  const turns = changeRows(atBed, pose)
  assert.deepEqual(turns.map(pose), [
    [6, 3 + landing, 3 + landing],
    [0, 3, 3],
    [0, 6, 6],
    [0, 6, 3],
    [0, 3, 3],
    [6, 3, 3],
    [9, 3, 3],
  ])
  for (const [i, t] of [
    [1, 100],
    [2, 100],
    [6, 500],
  ])
    assert(Math.abs(turns[i].atMs - turns[i - 1].atMs - t) < 50, `bedside hold ${i}`)
  for (const [i, f] of turns.entries()) {
    assert(empty(f), `turn with stale dialogue at ${f.id}`)
    witnesses.push(point(`bedside-turn-${i}`, f))
  }
  const privateTalk = parts[4]
  const looks = changeRows(privateTalk, (f) => actor(f, 'e905').frame)
  assert.deepEqual(
    looks.map((f) => actor(f, 'e905').frame),
    [9, 6],
  )
  const full = privateTalk.find((f) => !f.fading)
  assert(Math.abs(looks[1].atMs - full.atMs - 100) < 50)
  witnesses.push(point('han-speaks-to-linger', looks[1]))
  for (const [i, part] of parts.entries()) {
    for (const f of part) {
      const han = actor(f, 'e905'),
        linger = actor(f, 'e904')
      if (han)
        assert.deepEqual([han.position, han.facing], [[1392, 584], directions[han.frame / 3]])
      if (linger)
        assert.deepEqual(
          [linger.position, linger.facing, linger.frame],
          [[1456, 584], 'down', i === 4 ? 1 : 0],
        )
      if (i === 4)
        assert.deepEqual(
          [leader(f).position, leader(f).frame, actor(f, escort)],
          [[1440, 576], 0, undefined],
        )
      if (i === 5)
        assert.deepEqual([leader(f).position, leader(f).frame, empty(f)], [[896, 896], 9, true])
    }
  }
  return parts.map((part) =>
    compact(part, (f) => [actor(f, 'e905')?.frame, actor(f, 'e904')?.frame]),
  )
}

export function prescriptionDraws(ctx, source) {
  const { r, rows, story, fresh, reloaded } = ctx
  const { pages, witnesses, dialogues } = dialogue(ctx, source)
  const fades = transitions(rows, r.engine === 'game')
  const { parts, rooms, visible, overlays } = stage(ctx, source, rows, story, visits)
  const { gait, landing } = fieldGait(ctx, rooms)
  const poses = parts.map((part, i) => compact(part, (f) => formation(f, i)))
  assert.deepEqual(
    poses.map((p) => p.length),
    [155, 56, 70, 7, 1, 1],
  )
  const cast = bedside(parts, witnesses, landing, bedsideViews(ctx, rooms[2]))
  const background = auditBaiheBackground(ctx, source)
  const { start, end } = r.markers
  witnesses.push(
    witness(rows[0], start, 'baihe-village-control'),
    point(
      'village-first-step',
      rows.find((f) => leader(f).position[0] !== start.position[0]),
    ),
  )
  for (const [i, part] of parts.entries())
    if (i)
      witnesses.push(
        point(
          `reveal-${i}`,
          part.find((f) => !f.fading),
        ),
      )
  if (fresh) {
    stage(ctx, source, reloaded, fresh, ['s052'])
    for (const f of reloaded)
      assert(empty(f) && f.lit && !f.fading && !actor(f, escort) && leader(f).asset === 2)
  }
  // Game can hand control back on the first fully lit submission.
  witnesses.push(witness(rows.at(-1), end, 'courtyard-solo-control'))
  witnesses.sort((a, b) => a.frame - b.frame)
  return {
    shared: { poses, cast, dialogues },
    pages,
    gait,
    background,
    visible,
    overlays,
    witnesses,
    fades,
  }
}
