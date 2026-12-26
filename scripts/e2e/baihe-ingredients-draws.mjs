import assert from 'node:assert/strict'
import { auditForagingBackground } from './baihe-foraging-background.mjs'
import { foragingCast } from './baihe-ingredients-cast.mjs'
import { INGREDIENTS_BEATS } from './baihe-ingredients-route.mjs'
import { dialogueCursorIssue } from './rendered-dialogue-comparison.mjs'
import { assertStationaryReveal } from './stationary-reveal.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { caveStage, witness } from './suzhou-cave-stage.mjs'
import { checkTyping, visibleLines } from './suzhou-dialogue-ink.mjs'
import {
  blackoutWindows,
  compact,
  escort,
  leader,
  sceneActors,
  windows,
} from './suzhou-world-draws.mjs'

const visits = ['s052', 's049', 's051', 's049', 's051', 's049', 's048', 's049', 's052']
// Fishing leaves and restores the riverbank. Releasing the deer and brewing
// the medicine change actors behind black without loading another map.
const landings = [0, 1, 2, 3, 3, 3, 4, 5, 6, 6, 7, 8, 8]
const cameras = [
  [
    [240, 1160],
    [1440, 608],
  ],
  [
    [752, 1064],
    [592, 344],
  ],
  [
    [624, 360],
    [768, 1072],
  ],
  [
    [112, 1288],
    [64, 1344],
  ],
  [
    [64, 1344],
    [112, 1288],
  ],
  [
    [736, 1072],
    [592, 344],
  ],
  [
    [624, 360],
    [768, 1072],
  ],
  [
    [368, 1528],
    [1616, 1416],
  ],
  [
    [944, 408],
    [944, 408],
  ],
  [
    [1632, 1392],
    [416, 1520],
  ],
  [
    [1440, 592],
    [256, 1152],
  ],
  [
    [704, 784],
    [704, 784],
  ],
]
const actor = (row, id) => row.cast.find((a) => a.id === id)
const auto = (f) => f.slots.some((s) => s.slot === 'narration')
const keysByNotice = [
  [10223, 336, 728],
  [9949, 112, 1288],
  [10023, 64, 1344],
  [10421, 640, 912],
  [10445, 944, 408],
]
function notices(rows, commands, game, witnesses) {
  const starts = rows.filter((f, i) => auto(f) && !auto(rows[i - 1]))
  assert.equal(starts.length, keysByNotice.length)
  return starts.map((first, i) => {
    const [ip, x, y] = keysByNotice[i],
      { text, messageIndex } = commands[ip]
    const end = rows.find((f) => f.id > first.id && !auto(f))
    const frames = rows.slice(rows.indexOf(first), rows.indexOf(end))
    const stable = frames.find((f) => f.fading) ?? end
    const ms = stable.atMs - first.atMs
    assert(Math.abs(ms - 1400) < 100, `wrong narration hold L${ip} ${ms}`)
    const id = `dlg.${messageIndex}`
    const slot = {
      slot: 'narration',
      speaker: null,
      portrait: null,
      portraitLayout: false,
      lines: [text],
      ...(!game && { ids: [id] }),
    }
    for (const f of frames) {
      assert.deepEqual(
        [f.world.camera, f.slots, f.dialogueWait, f.marks],
        [[x, y], [slot], null, [['text', text, 168 - 8 * Array.from(text).length, 50]]],
        `L${ip} frame ${f.id}`,
      )
      assert((!f.fading && f.lit) || (i === 2 && f.effects.held))
    }
    witnesses.push(point(`notice-${id}`, first))
    return { id, frame: first.id, ms, text }
  })
}
const empty = (f) => !f.slots.length && !f.marks.length && !f.dialogueWait
const point = (id, f) => ({ id, frame: f.id })

function dialogue({ r, rows, steps, issue }, { groups, commands, locale }) {
  const confirm = 'confirm the fully drawn story page'
  const keys = presses(r, steps.delivered, confirm)
  assert.deepEqual(
    [keys.length, r.pages.length, groups.length, INGREDIENTS_BEATS.length, r.battlePages],
    [12, 12, 12, 12, []],
  )
  assert.deepEqual(
    r.pages.map((p) => p.id),
    r.actions.filter((a) => a.reason === confirm).map((a) => a.phase),
  )
  const manual = rows.filter((f) => !auto(f))
  const pages = inspectStoryDialogue(
    manual,
    r.pages,
    groups,
    commands,
    keys,
    r.engine,
    locale,
    issue,
  )
  const first = checkTyping(manual, groups, keys, commands, r.engine === 'game', [6, 11])
  assert.equal(first.length, 12)
  for (const f of rows) assert.equal(dialogueCursorIssue(f, f.marks), null)
  const witnesses = []
  for (const [i, p] of pages.entries()) {
    const id = p.ids[0]
    assert(Number.isInteger(p.frame) && (!i || p.frame > pages[i - 1].frame))
    if (r.profile === 'capture')
      assert(keys[i].atMs - r.markers.start.atMs >= INGREDIENTS_BEATS[i] * 100)
    const camera =
      i < 5
        ? [624, 232]
        : i === 5
          ? [944, 408]
          : i === 6
            ? [736, 816]
            : i < 9
              ? [752, 776]
              : [704, 784]
    witnesses.push({ id: `page-${id}`, frame: p.frame })
    for (const f of rows) {
      if (f.id < first[i].id || f.atMs >= keys[i].atMs) continue
      assert.deepEqual(
        [f.world.scene, f.world.camera],
        [groups[i].scene, camera],
        `wrong viewport on ${id}`,
      )
    }

    if (i && i !== 6 && i !== 11) {
      const gap = manual.filter((f) => f.atMs >= keys[i - 1].atMs && f.id < first[i].id)
      assert(gap.length && gap.every(empty), `stale ink before ${id}`)
    }
    if (i >= 7 && i <= 8) {
      for (const f of manual.filter((f) => f.id >= first[i].id && f.atMs < keys[i].atMs))
        assert.equal(actor(f, 'e887')?.frame, 9, 'Yueru must turn toward Xiaoyao')
    }
  }
  return {
    pages,
    witnesses,
    dialogues: pages.map(({ ids, slot, ink }) => [ids, slot, visibleLines(ink)]),
  }
}

// On arrival the resident patrol starts at full light. A step or wing
// change there must not become the reference for any earlier dim sample.
function patrolReveal(ramp, ids, next) {
  const full = ramp.at(-1),
    prior = ramp.at(-2)
  const pose = (f) =>
    ids.map((id) => {
      const a = actor(f, id)
      return a && [a.position, a.frame, a.rect]
    })
  const fixed = pose(prior),
    end = pose(full),
    boxes = []
  for (const f of ramp.slice(0, -1))
    if (!f.black) assert.deepEqual(pose(f), fixed, `early patrol at ${f.id}`)
  for (const [i, a] of fixed.entries()) {
    if (String(a) === String(end[i])) continue
    if (a) boxes.push(a[2])
    if (end[i]) boxes.push(end[i][2])
  }
  if (!boxes.length) return assertStationaryReveal(ramp, false)
  // The next held submission independently checks the new pose, including
  // every cell whose dim reference is about to come from the earlier pose.
  assert.deepEqual(next.cast, full.cast, `patrol landing at ${full.id}`)
  assertStationaryReveal([full, next], false)
  const gain = 1 - prior.effects.paletteFade
  assert(gain > 0.9)
  const [cx, cy] = full.world.camera
  const reference = Buffer.from(full.image.luma)
  for (let i = 0; i < reference.length; i++) {
    const x = cx + (i % 64) * 5 + 2,
      y = cy + Math.floor(i / 64) * 5 + 2
    if (boxes.some(([l, t, w, h]) => l <= x && x < l + w && t <= y && y < t + h))
      reference[i] = Math.min(255, Math.round(prior.image.luma[i] / gain))
  }
  const still = { ...full, image: { ...full.image, luma: reference } }
  assertStationaryReveal([...ramp.slice(0, -1), still], false)
}

// During a fade the river patrol can walk into the viewport. Compare each
// affected cell against another real submission with the same sprite coverage.
// A cell uncovered by a moving actor must match the exposed ground again.
function verifyMovingCells(ramp, ids, next) {
  const full = ramp.at(-1)
  const [cx, cy] = full.world.camera
  const frames = [...ramp]
  if (
    next?.lit &&
    !next.fading &&
    next.world.scene === full.world.scene &&
    String(next.world.camera) === String(full.world.camera)
  )
    frames.push(next)
  const samples = frames.map((f) => ({
    f,
    gain: 1 - f.effects.paletteFade,
    cast: f.cast.filter((a) => ids.includes(a.id)),
  }))
  const cells = new Set()
  for (const { cast } of samples)
    for (const {
      rect: [l, t, w, h],
    } of cast) {
      for (let y = 0; y < 40; y++)
        for (let x = 0; x < 64; x++) {
          const sx = cx + 5 * x + 2,
            sy = cy + 5 * y + 2
          if (l <= sx && sx < l + w && t <= sy && sy < t + h) cells.add(y * 64 + x)
        }
    }
  for (const i of cells) {
    const x = cx + (i % 64) * 5 + 2,
      y = cy + Math.floor(i / 64) * 5 + 2
    const byPose = Map.groupBy(samples, ({ cast }) =>
      JSON.stringify(
        cast
          .filter(({ rect: [l, t, w, h] }) => l <= x && x < l + w && t <= y && y < t + h)
          .map((a) => [a.id, a.asset, a.frame, a.rect]),
      ),
    )
    for (const [pose, group] of byPose) {
      if (group[0].f === next) continue
      const ref = group.at(-1)
      if (ref.gain === 0) {
        for (const { f, gain } of group) assert.deepEqual([gain, f.image.luma[i]], [0, 0])
        continue
      }
      assert(
        group.length >= 2 && ref.gain > 0,
        `single moving sample ${group[0].f.id} cell ${i} ${pose}`,
      )
      for (const { f, gain } of group) {
        const expected = (ref.f.image.luma[i] * gain) / ref.gain
        assert(
          Math.abs(f.image.luma[i] - expected) <= 2,
          `moving reveal at ${f.id} cell ${i} against ${ref.f.id}`,
        )
      }
    }
  }
}

// Fish and medicine keep moving throughout the ramp. Their actual
// geometry and poses are checked in caveStage and the per-actor audit.
function reveal(ramp, game, index, next) {
  if (!game && index === 0) return patrolReveal(ramp, ['e840', 'e841', 'e842'], next)
  if (!game && index === 10) return patrolReveal(ramp, ['e898', 'e899', 'e900', 'e901'], next)
  if (game || ![3, 4, 11].includes(index)) return assertStationaryReveal(ramp, game)
  const full = ramp.at(-1)
  const allowed = index === 11 ? ['e897'] : ['e819', 'e820', 'e831']
  verifyMovingCells(ramp, allowed, next)
  const [cx, cy] = full.world.camera
  const clean = ramp.map((f) => {
    const boxes = []
    for (const id of allowed) {
      const a = actor(f, id),
        b = actor(full, id)
      if (a?.frame === b?.frame && String(a?.position) === String(b?.position)) continue
      if (a) boxes.push(a.rect)
      if (b) boxes.push(b.rect)
    }
    if (!boxes.length) return f
    const luma = Buffer.from(f.image.luma)
    for (let i = 0; i < luma.length; i++) {
      const x = cx + (i % 64) * 5 + 2,
        y = cy + Math.floor(i / 64) * 5 + 2
      if (boxes.some(([l, t, w, h]) => l <= x && x < l + w && t <= y && y < t + h))
        luma[i] = Math.round(full.image.luma[i] * (1 - f.effects.paletteFade))
    }
    return { ...f, image: { ...f.image, luma } }
  })
  assertStationaryReveal(clean, false)
}
function transitions(rows, game) {
  const cuts = blackoutWindows(rows)
  assert.equal(cuts.length, cameras.length)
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
      (f, j) =>
        j >= firstBlack &&
        f.world?.scene === first.world.scene &&
        String(f.world.camera) === String(first.world.camera) &&
        (![8, 11].includes(i) || j >= end),
    )
    assert(switched >= firstBlack && switched <= end + 1)
    const ramp = rows.slice(switched, to + 2)
    reveal(ramp, game, i, rows[to + 2])
    for (let j = from - 1; j <= to + 1; j++) {
      const f = rows[j],
        out = j < firstBlack
      if (f.black) continue
      assert.deepEqual(
        [f.world.scene, f.world.camera],
        [visits[landings[i + Number(!out)]], cameras[i][Number(!out)]],
        `${tag} frame ${f.id}`,
      )
      if (out && [4, 8, 11].includes(i)) {
        assert.equal(f.slots.length, 1)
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
    visibility(frames, sequence.length === 1, game, trace),
  )
  return { parts, rooms, visible, overlays }
}

const _live = ['e796', 'e797', 'e819', 'e830', 'e877', 'e887']
// A paint can happen after the next tick begins but before its suspended
// runner is resumed. Bind the catch and the hide to that same invocation.
function trapWindow(trace) {
  const completed = trace.causes.filter(
    (e) =>
      e.scene === 's048' &&
      e.phase === 'leaf-completed' &&
      e.occurrence?.timing === 'auto' &&
      e.occurrence.self?.entity === 'e797',
  )
  const command = (e) => e.occurrence.command.command
  const hides = completed.filter((e) => command(e).kind === 'setEntityState')
  assert.equal(hides.length, 1, 'unique automatic trap release')
  const [hide] = hides
  const [caught, wait] = completed.slice(completed.indexOf(hide) - 2)
  assert.deepEqual([caught.runId, wait.runId], [hide.runId, hide.runId])
  assert.deepEqual(command(caught), {
    kind: 'selectEntityPage',
    target: { scene: 's048', entity: 'e796' },
    selection: { kind: 'use', value: 'caught' },
  })
  assert.deepEqual(command(wait), { kind: 'wait', ms: 100 })
  assert.deepEqual(command(hide), {
    kind: 'setEntityState',
    target: { scene: 's048', entity: 'e797' },
    state: 0,
  })
  assert.equal(hide.tick, caught.tick + 1, 'trap must clear on the next world step')
  const elapsed = wait.clock.now - caught.clock.now
  assert(Math.abs(elapsed - 100) < 35, 'trap latch cadence')
  return { caught, hide }
}

function visibility(frames, restored, game, trace) {
  const trap = !game && !restored && trapWindow(trace)
  let snap
  const joint = frames.find((f) => actor(f, escort))
  const caught = frames.find((f) => actor(f, 'e796')?.frame === 16)
  const released = frames.find((f) => f.slots[0]?.lines[0]?.startsWith('取得鹿茸'))
  const fishing = frames.find((f) => leader(f)?.asset === 259 && leader(f).frame === 17)
  const village = frames.find((f) => f.world?.scene === 's049')
  const prior = frames.find((f) => f.id > village?.id && f.world?.scene === 's052')
  const shore = frames.find((f) => f.id > fishing?.id && leader(f)?.asset === 2 && f.lit)
  return (id, row, pass) => {
    if (['e790', 'e791', 'e792', 'e793', 'e794'].includes(id)) return false
    if (id === 'e798') return true
    if (id === 'e887') return !restored && row.id >= prior.id && row.id < joint.id
    if (id === 'e796') return row.id < released.id
    if (id === 'e819') return row.id < fishing.id
    if (id === 'e830') return row.id < shore.id
    if (id === 'e797' && row.id >= caught.id) {
      if (trap) {
        assert(pass.order > trap.caught.order, 'deer painted before the trap fired')
        if (row.id === caught.id) assert(pass.order < trap.hide.order, 'trap vanished at impact')
        return pass.order < trap.hide.order
      }
      snap ??= pass.tick
      return snap === pass.tick
    }
    if (id === 'e797' || id === 'e877') return pass.actors.get(id).visible
  }
}

function formation(f) {
  const lead = leader(f),
    second = actor(f, escort)
  assert.equal(
    lead.asset,
    f.world.scene === 's049' && String(f.world.camera) === '64,1344' ? 259 : 2,
  )
  if (second)
    assert.deepEqual(
      [f.world.scene, lead.position, lead.frame, second.asset, second.position, second.frame],
      ['s052', [864, 896], 3, 7, [896, 896], 0],
    )
  return [
    f.world.camera,
    ...[lead, second]
      .filter(Boolean)
      .map((a) => [a.position, a.asset, a.asset === 259 ? a.frame : Math.floor(a.frame / 3)]),
  ]
}

export function ingredientsDraws(ctx, source) {
  const { r, rows, story, fresh, reloaded } = ctx
  const game = r.engine === 'game'
  const { pages, witnesses, dialogues } = dialogue(ctx, source)
  const messages = notices(rows, source.commands, game, witnesses)
  const fades = transitions(rows, game)
  const { parts, rooms, visible, overlays } = stage(ctx, source, rows, story, visits)
  const poses = parts.map((part) => compact(part, formation))
  const restored = fresh ? stage(ctx, source, reloaded, fresh, ['s052']).rooms : []
  const background = auditForagingBackground(ctx, source, rooms, restored)
  for (const f of reloaded)
    assert(empty(f) && f.lit && !f.fading && actor(f, escort)?.asset === 7 && leader(f).asset === 2)
  const cast = foragingCast(ctx, source, rooms, witnesses)
  const { start, end } = r.markers
  witnesses.push(
    witness(rows[0], start, 'courtyard-solo-control'),
    point(
      'courtyard-first-step',
      rows.find((f) => leader(f).position[0] !== start.position[0]),
    ),
  )
  for (const [i, cut] of fades.entries())
    witnesses.push({ id: `reveal-${i + 1}`, frame: cut.firstLight })
  witnesses.push(witness(rows.at(-1), end, 'six-spirit-pill-control'))
  witnesses.sort((a, b) => a.frame - b.frame)
  return {
    shared: { poses, dialogues, cast },
    pages,
    messages,
    background,
    visible,
    overlays,
    witnesses,
    fades,
  }
}
