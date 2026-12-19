import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { assertDialogueCursors, compareRenderedDialogue } from './rendered-dialogue-comparison.mjs'
import { compositeSamples } from './story-world-frames.mjs'

const nightStart = [688, 392]
const contact = [704, 384]
const dawn = [672, 400]
const sprite = (asset) => (typeof asset === 'number' ? asset : Number(asset?.split('.').at(-1)))
const normalized = (text) =>
  String(text)
    .replace(/\s/gu, '')
    .replace(/[∶：:]/gu, '：')
const lit = (luma) => luma.some((value) => value > 7)
const distinctCover = (cover) =>
  cover
    .map(({ tile, rect, depth }) => ({ tile, rect, depth }))
    .filter((tile, index, cover) => cover.findLastIndex((entry) => equal(tile, entry)) === index)
const visibleInk = (rows) => rows.some(([kind]) => kind !== 'cursor')

/** Ignore attenuation while requiring the composed picture to remain the held source. */
function fadeSourceError(reference, actual) {
  let sourcePower = 0
  let outputPower = 0
  let projection = 0
  for (const [index, value] of reference.entries()) {
    const drawn = actual[index]
    sourcePower += value * value
    outputPower += drawn * drawn
    projection += value * drawn
  }
  return Math.sqrt(Math.max(0, 1 - projection ** 2 / (sourcePower * outputPower)))
}

export const TEACHING_RANGES = [
  [0, 112],
  [113, 162],
  [163, 186],
  [187, 195],
  [196, 266],
  [267, 409],
]
export const TEACHING_SOUNDS = [86, 87, 85, 85, 88]

function viewCast(world, engine) {
  return world.cast.map(({ id, position, facing, asset, frame, rect }) => ({
    id,
    position,
    facing,
    sprite: sprite(asset),
    frame,
    rect: rect.map(
      (coordinate, index) =>
        coordinate - (index === 1 && engine === 'reforge' && id === 'party' ? 3 : 0),
    ),
  }))
}

function frameView(frame) {
  const { id, atMs, world, party, cast, film, dither, laidInk } = frame
  return {
    id,
    atMs,
    camera: world?.camera,
    ambience: world?.ambience,
    party: party?.position,
    cast,
    film,
    dither,
    ink: laidInk,
    cover: world && distinctCover(world.cover),
  }
}

const withoutFrameClock = ({ id: _id, atMs: _atMs, film: _film, dither: _dither, ...rest }) => rest

function teachingFrames(presentation) {
  const { engine, frames, worlds, pixels } = presentation
  assertDialogueCursors(presentation)
  const game = engine === 'game'
  assert.equal(presentation.overflow, false)
  assert.deepEqual(presentation.errors, [])
  assert.deepEqual([presentation.width, presentation.height], [64, 40])
  assert(frames.length > 20 && worlds.length)
  const lumas = pixels.map((content) => {
    const bytes = Buffer.from(content, 'base64')
    assert.equal(bytes.length, 2560)
    return bytes
  })
  return frames.map((row, index) => {
    assert.equal(row.id, index)
    assert(!index || row.atMs > frames[index - 1].atMs)
    const { world, slots, marks, image } = compositeSamples(row, presentation, lumas)
    const cast = world ? viewCast(world, engine) : []
    const laidInk = marks.map(([kind, text, x, y, ...dimensions]) => [
      kind,
      kind === 'portrait' ? sprite(text) : kind === 'cursor' ? null : normalized(text),
      Math.round(x),
      Math.round(y),
      ...dimensions,
    ])
    return {
      ...row,
      world,
      cast,
      laidInk,
      lit: lit(image),
      image,
      slots,
      party: cast.find(({ id }) => id === 'party'),
      fade: game
        ? row.effects.paletteFade !== null && row.effects.paletteFade !== undefined
        : row.effects.paletteFade > 0,
      film: row.effects.film?.frame ?? null,
      dither: row.effects.dither ?? null,
    }
  })
}

function teachingFilmTimeline(filmRecord, engine, issue) {
  const game = engine === 'game'
  const { segments, paints } = filmRecord
  const ranges = segments.map(({ asset, start, end, speed }) => [
    asset,
    start,
    end === null || end === -1 ? 409 : end,
    speed,
  ])
  const key = game ? 1 : 'frame-animation.pal.001'
  if (
    !equal(
      ranges,
      TEACHING_RANGES.map(([start, end]) => [key, start, end, 16]),
    )
  )
    issue('wrong-film-ranges', null, ranges)
  const allFrames = Array.from({ length: 410 }, (_, i) => i)
  if (
    !equal(
      paints.map(({ frame }) => frame),
      allFrames,
    ) ||
    paints.some(({ asset }) => asset !== key)
  )
    issue(
      'missing-repeated-or-wrong-film-frame',
      null,
      paints.map(({ frame }) => frame),
    )
  assert(paints.length && segments.length, 'no independently painted teaching film')
  const filmStart = paints[0].atMs
  const filmEnd = paints.at(-1).atMs
  const soundtrackBoundary = []
  for (const [index, [first, last]] of TEACHING_RANGES.entries()) {
    const segment = segments[index]
    if (!segment) continue
    const begin = paints.find(({ frame }) => frame === first)
    const end = paints.find(({ frame }) => frame === last)
    if (
      !begin ||
      !end ||
      !Number.isFinite(segment.startAtMs) ||
      !Number.isFinite(segment.endAtMs) ||
      segment.startAtMs > begin.atMs ||
      end.atMs > segment.endAtMs
    )
      issue('unbound-film-segment', null, { index, segment, begin, end })
    soundtrackBoundary.push({ first, last, startAtMs: segment.startAtMs, endAtMs: segment.endAtMs })
  }
  const splitIntervals = new Set(TEACHING_RANGES.map(([first]) => first))
  const intervals = paints
    .slice(2)
    .flatMap(({ frame, atMs }, index) =>
      splitIntervals.has(frame) ? [] : [atMs - paints[index + 1].atMs],
    )
    .sort((a, b) => a - b)
  const timing = {
    durationMs: filmEnd - filmStart,
    medianFrameMs: intervals[Math.floor(intervals.length / 2)],
    p90FrameMs: intervals[Math.floor(intervals.length * 0.9)],
  }
  if (
    !intervals.length ||
    timing.medianFrameMs < 50 ||
    timing.medianFrameMs > 76 ||
    timing.durationMs < 25_000 ||
    timing.durationMs > 29_000
  )
    issue('drifting-film-clock', null, timing)

  return { filmStart, filmEnd, timing, soundtrackBoundary }
}

function inspectTempleFrames(rows, paints, { filmStart, filmEnd }, issue) {
  const afterFilm = rows.find(
    ({ atMs, lit: visible, world, film, effects }) =>
      atMs > filmEnd && visible && world && film === null && !effects.held,
  )
  if (
    !afterFilm ||
    afterFilm.world.ambience !== 'day' ||
    !equal(afterFilm.party?.position, dawn) ||
    afterFilm.party?.sprite !== 193 ||
    afterFilm.party.frame !== 9 ||
    afterFilm.cast.find(({ id }) => id === 'e195')?.facing !== 'down'
  )
    issue('wrong-first-visible-dawn-frame', afterFilm)
  const dawnAt = afterFilm?.atMs ?? Infinity
  const ditherFrames = rows.filter(({ dither }) => dither !== null)
  const ditherAt = ditherFrames[0]?.atMs ?? Infinity
  const stable = []
  const completeFilm = new Map()
  if (!rows.some(({ atMs, lit }) => atMs > filmEnd && atMs < dawnAt && !lit))
    issue('missing-black-interval-before-dawn', afterFilm)
  for (const row of rows) {
    const { world, party, cast, lit: visible, film, atMs, effects, fade, dither, laidInk } = row
    if (effects.battle) issue('battle-during-teaching', row)
    if (atMs >= filmStart && atMs <= filmEnd && film === null)
      issue('exposed-world-or-blank-frame-between-film-segments', row)
    if (film !== null) {
      // A native paint can be presented repeatedly, but never before it was drawn
      // or after the player painted the next frame.
      const paint = paints[film]
      const next = paints[film + 1]
      if (!paint || atMs < paint.atMs || (next && atMs > next.atMs))
        issue('unbound-film-paint', row, { paint, next })
      if (visibleInk(laidInk)) issue('dialogue-over-film', row)
      if (!fade) completeFilm.set(film, row.image)
      continue
    }
    if (!visible) {
      if (visibleInk(laidInk) && !effects.held && !fade && !effects.blackHold)
        issue('black-background-with-dialogue', row)
      continue
    }
    if (!world || !party) {
      if (!effects.held && !fade) issue('unbound-visible-world-frame', row)
      continue
    }
    if (atMs > filmEnd && atMs < dawnAt && !effects.held && !fade)
      issue('lit-world-before-dawn-handoff', row)
    if (
      world.scene !== 's011' ||
      world.map !== 'map-019' ||
      !equal(world.camera, [party.position[0] - 160, party.position[1] - 112]) ||
      ![nightStart, contact, dawn].some((point) => equal(point, party.position))
    )
      issue('wrong-map-camera-or-party-footpoint', row)
    const day = atMs >= dawnAt
    if (
      !effects.held &&
      !fade &&
      (world.ambience !== (day ? 'day' : 'night') || (day && !equal(party.position, dawn)))
    )
      issue('unexpected-world-palette-or-landing', row)
    if (
      cast.some(
        ({ id, sprite: asset, position }) =>
          id !== 'party' && (id !== 'e195' || asset !== 16 || !equal(position, [736, 368])),
      )
    )
      issue('unexpected-drawn-npc', row)
    const npc = cast.find(({ id }) => id === 'e195')
    if (!effects.held && !fade && atMs < ditherAt && !npc)
      issue('required-teacher-missing-from-world-draw', row)
    if (npc && npc.frame !== (npc.facing === 'up' ? 6 : 0)) issue('wrong-teacher-sprite-frame', row)
    if (!day && (party.sprite !== 2 || party.facing !== 'up' || ![6, 7, 8].includes(party.frame)))
      issue('wrong-night-player-pose', row)
    if (!day && visibleInk(laidInk) && party.frame !== 6)
      issue('walking-pose-held-in-dialogue', row)
    if (
      day &&
      atMs < ditherAt &&
      (party.sprite !== 193 || party.facing !== 'down' || ![8, 9].includes(party.frame))
    )
      issue('wrong-dawn-kneeling-pose', row)
    if (visibleInk(laidInk) && npc && npc.facing !== 'down')
      issue('npc-faces-away-during-dialogue', row)
    if (dither !== null && visibleInk(laidInk) && !effects.held)
      issue('dialogue-left-on-dither', row)
    if (!effects.held && !fade && dither === null) stable.push(row)
  }

  return { stable, completeFilm, afterFilm, dawnAt, ditherFrames }
}

function teachingPages(rows, stable, report, groups, locale, issue) {
  const game = report.engine === 'game'
  const dialogue = compareRenderedDialogue(
    rows.map(({ atMs, slots }) => ({ scene: 's011', atMs, slots })),
    groups,
    locale,
  )
  if (dialogue.findings.length) issue('wrong-drawn-dialogue', null, dialogue.findings)
  assert.equal(report.pages.length, groups.length)
  return report.pages.map((page, index) => {
    const group = groups[index]
    const text = normalized(group.rows.map((row) => row.text).join(''))
    const ids = group.rows.map(({ id }) => id)
    const previous = report.pages[index - 1]?.atMs ?? report.storyBounds.startAtMs
    const row = stable.findLast(
      (row) =>
        row.atMs > previous &&
        row.atMs <= page.atMs &&
        row.slots.some(
          (slot) => slot.slot === group.slot && normalized(slot.lines.join('')) === text,
        ),
    )
    if (
      !row ||
      normalized(page.text) !== text ||
      (game ? page.caller !== group.rows.at(-1).ip + 1 : !equal(page.textIds, ids))
    ) {
      issue(`unbound-dialogue-confirm-${index + 1}`, row, { ids, page, expected: text })
      return null
    }
    const visible = row.laidInk.filter(([kind]) => kind !== 'cursor')
    const cursors = row.laidInk.filter(([kind]) => kind === 'cursor')
    if (
      cursors.length !== Number(group.slot !== 'center') ||
      cursors.some(([, , , y]) => y < 100 !== (group.slot === 'top'))
    )
      issue('wrong-teaching-dialogue-cursor', row, { ids, cursors })
    return {
      ids,
      ...frameView(row),
      ink: visible.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))),
      activeCursor: cursors[0] ?? null,
    }
  })
}

function inspectFilmFades(rows, pages, { filmStart, filmEnd }, dawnAt, completeFilm, issue) {
  // The fifth native page is the last night scene. Compare its fade separately
  // from the final film frame, which owns the transition into dawn.
  const finalNight = pages[4] && rows[pages[4].id]
  if (finalNight) {
    const before = rows.filter(
      ({ atMs, lit }) => atMs >= finalNight.atMs && atMs < filmStart && lit,
    )
    const wrongSource = before.find(({ image }) => fadeSourceError(finalNight.image, image) > 0.33)
    if (wrongSource) issue('night-dialogue-or-background-lost-in-fade', wrongSource)
  }
  const lastFilm = completeFilm.get(409)
  if (lastFilm) {
    const after = rows.filter(({ atMs, lit }) => atMs > filmEnd && atMs < dawnAt && lit)
    const leaked = after.find(({ image }) => fadeSourceError(lastFilm, image) > 0.33)
    if (leaked) issue('old-world-frame-exposed-during-film-fade', leaked)
  }
}

function teacherDeparture(stable, ditherFrames, issue) {
  // Several draws can hold a step, and one slow draw can advance multiple steps.
  const ditherSteps = []
  for (const row of ditherFrames) {
    const step = row.dither
    if (!Number.isInteger(step) || step < 0 || step > 72) issue('invalid-teaching-dither', row)
    if (step < ditherSteps.at(-1)) issue('reversed-teaching-dither', row)
    if (step !== ditherSteps.at(-1)) ditherSteps.push(step)
  }
  if (ditherSteps[0] !== 0 || ditherSteps.at(-1) !== 72)
    issue('missing-teacher-disappearance-transition', ditherFrames[0])
  const post = stable.filter(({ atMs }) => atMs > (ditherFrames.at(-1)?.atMs ?? Infinity))
  const poses = []
  for (const row of post) {
    const pose = [row.party.sprite, row.party.facing, row.party.frame]
    if (row.party.facing !== 'down' && visibleInk(row.laidInk))
      issue('dialogue-left-on-post-teaching-turn', row)
    if (row.cast.length !== 1) issue('teacher-visible-after-disappearance', row)
    if (!equal(poses.at(-1)?.pose, pose)) poses.push({ pose, atMs: row.atMs })
  }
  const expected = [
    [193, 'down', 9],
    [2, 'up', 6],
    [2, 'right', 9],
    [2, 'left', 3],
    [2, 'down', 0],
  ]
  const waits = poses.slice(1).map(({ atMs }, index) => atMs - poses[index].atMs)
  if (
    !equal(
      poses.map(({ pose }) => pose),
      expected,
    ) ||
    waits.some((ms, index) => Math.abs(ms - [500, 400, 200, 200][index]) > 105)
  )
    issue('wrong-post-disappearance-pose-or-beat', post[0], { poses, waits })
  return { poses, waits, ditherSteps }
}

export function inspectTeachingPresentation(presentation, filmRecord, report, groups, locale) {
  const { engine } = presentation
  const rows = teachingFrames(presentation)
  const findings = []
  const failures = new Set()
  const issue = (kind, row, detail) => {
    if (failures.has(kind)) return
    failures.add(kind)
    findings.push({ issue: kind, engine, row: row ? frameView(row) : null, detail })
  }
  const timeline = teachingFilmTimeline(filmRecord, engine, issue)
  const { stable, completeFilm, afterFilm, dawnAt, ditherFrames } = inspectTempleFrames(
    rows,
    filmRecord.paints,
    timeline,
    issue,
  )
  const pages = teachingPages(rows, stable, report, groups, locale, issue)
  inspectFilmFades(rows, pages, timeline, dawnAt, completeFilm, issue)
  const departure = teacherDeparture(stable, ditherFrames, issue)
  const end = rows.at(-1)
  if (
    end.slots.length ||
    visibleInk(end.laidInk) ||
    end.film !== null ||
    end.fade ||
    end.dither !== null ||
    !end.lit ||
    end.cast.length !== 1 ||
    !equal(end.party?.position, dawn) ||
    end.party.facing !== 'down' ||
    end.party.sprite !== 2 ||
    end.party.frame !== 0
  )
    issue('uncleared-or-wrong-teaching-terminal-presentation', end)
  return {
    engine,
    findings,
    paintedFrames: rows.length,
    filmFrames: filmRecord.paints.length,
    ...timeline,
    pages,
    ...departure,
    firstReveal: afterFilm ? frameView(afterFilm) : null,
    terminal: frameView(end),
    completeFilm,
  }
}

export function verifyTeachingPresentationParity(game, reforge) {
  const findings = []
  const { pages } = game
  for (const [index, expected] of pages.entries()) {
    const actual = reforge.pages[index]
    if (!expected || !actual) continue
    if (!equal(withoutFrameClock(expected), withoutFrameClock(actual)))
      findings.push({
        issue: 'same-page-composition-differs',
        page: index + 1,
        expected: withoutFrameClock(expected),
        actual: withoutFrameClock(actual),
      })
  }
  for (const field of ['firstReveal', 'terminal']) {
    if (!game[field] || !reforge[field]) continue
    const original = withoutFrameClock(game[field])
    const translated = withoutFrameClock(reforge[field])
    if (!equal(original, translated))
      findings.push({ issue: 'same-handoff-composition-differs', field, original, translated })
  }
  let minCorrelation = 1
  let meanLumaShift = 0
  let compared = 0
  for (const [index, original] of game.completeFilm) {
    const translated = reforge.completeFilm.get(index)
    if (!translated) continue
    let x = 0,
      y = 0,
      xy = 0,
      xx = 0,
      yy = 0
    const n = original.length
    for (const [i, a] of original.entries()) {
      const b = translated[i]
      x += a
      y += b
      xy += a * b
      xx += a * a
      yy += b * b
    }
    const correlation = (n * xy - x * y) / Math.sqrt((n * xx - x * x) * (n * yy - y * y))
    if (!Number.isFinite(correlation) || correlation < 0.985)
      findings.push({ issue: 'same-film-frame-image-differs', index, correlation })
    minCorrelation = Math.min(minCorrelation, correlation)
    meanLumaShift += (y - x) / n
    compared++
  }
  if (compared !== 410) findings.push({ issue: 'uncompared-film-frame', compared })
  return { findings, compared, minCorrelation, meanLumaShift: meanLumaShift / compared }
}
