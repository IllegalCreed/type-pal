import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import {
  INN_DEPARTURE_BEDROOM,
  INN_DEPARTURE_END,
  INN_DEPARTURE_START,
} from './inn-departure-route.mjs'
import { actorRenderPasses } from './native-actor-passes.mjs'
import { assertDialogueCursors, renderedLabel } from './rendered-dialogue-comparison.mjs'
import { HANDOFF_SAMPLE_HEIGHT, HANDOFF_SAMPLE_WIDTH } from './scene-handoff.mjs'

const idNumber = (id) => (typeof id === 'string' ? Number(id.split('.').at(-1)) : id)
const text = (content) => content.replace(/\s/gu, '')
const name = (speaker) => speaker?.replace(/^spk\./u, '').replace(/[：∶:]$/u, '') ?? null
export const worldPx = ([col, row]) => [16 * (col - row), 8 * (col + row)]
export const blackCaptions = ['dlg.1031', 'dlg.1076']
const visitMusic = [24, 24, 24, 24, 8, 8, 8]
const visits = [
  ['s001', 'day'],
  ['s003', 'day'],
  ['s001', 'night'],
  ['s003', 'night'],
  ['s001', 'day'],
  ['s003', 'day'],
  ['s002', 'day'],
]
export function verifyHallDeparture(visual, frameRows, trace, engine, issue) {
  const start = visual.pages.find(({ id }) => id === 'dlg.1073')?.confirmedAtMs
  const curtain = visual.pages.find(({ id }) => id === 'dlg.1076')?.atMs
  const motion = visual.motion['night-hall']
  if (!start || !curtain || !motion) {
    issue('missing-hall-departure-timing', { start, curtain })
    return null
  }
  const interval = ({ atMs }) => atMs > start && atMs < curtain
  const firstStep = (actor, position) =>
    motion[actor].find(
      ({ atMs, pose }) =>
        interval({ atMs }) && pose?.facing === 'left' && !equal(pose.position, position),
    )
  const finish = (actor) => {
    const at = motion[actor].find(
      ({ atMs, pose }) => interval({ atMs }) && equal(pose?.position, [1376, 1408]),
    )
    const hidden = motion[actor].find(({ atMs, pose }) => atMs > at?.atMs && pose === null)
    return { at, hidden }
  }
  const auntStart = firstStep('e56', [1600, 1520])
  const lingerStart = firstStep('e68', [1616, 1528])
  const auntEnd = finish('e56')
  const lingerEnd = finish('e68')
  const leader = motion.party.findLast(
    ({ atMs, pose }) => interval({ atMs }) && pose?.facing === 'left',
  )
  const fade =
    engine === 'game'
      ? trace.causes.find(
          (event) =>
            interval(event) &&
            event.scene === 's003' &&
            event.phase === 'command' &&
            event.ip === 3050,
        )
      : frameRows.find(
          (row) =>
            interval(row) &&
            row.world?.scene === 's003' &&
            row.painted &&
            row.effects.paletteFade > 0 &&
            row.effects.paletteFade < 1,
        )
  const beat = (before, after) => {
    const difference = after?.atMs - before?.atMs
    return difference >= 55 && difference <= 145
  }
  const witness = { auntStart, lingerStart, auntEnd, lingerEnd, leader, fade, curtain }
  if (
    !beat(auntStart, lingerStart) ||
    !beat(auntEnd.at, auntEnd.hidden) ||
    !beat(lingerEnd.at, lingerEnd.hidden) ||
    !(auntEnd.hidden?.atMs < lingerEnd.hidden?.atMs && lingerEnd.hidden?.atMs < curtain) ||
    !(Math.abs(leader?.atMs - fade?.atMs) <= 45)
  )
    issue('wrong-hall-exit-and-curtain-timing', witness)
  return witness
}

export function departureFrames(presentation, engine) {
  const { frames, worlds, ink, dialogues, pixels, overflow, errors } = presentation
  assertDialogueCursors(presentation)
  assert.equal(presentation.engine, engine)
  assert.equal(overflow, false)
  assert.deepEqual(errors, [])
  assert(frames.length > 0, 'missing native composite frames')
  const darkness = pixels.map((sample) => {
    const bytes = Buffer.from(sample, 'base64')
    assert.equal(
      bytes.length,
      HANDOFF_SAMPLE_WIDTH * HANDOFF_SAMPLE_HEIGHT,
      'incomplete native sample',
    )
    return bytes.every((value) => value <= 7)
  })
  return frames.map((frame, index) => {
    assert.equal(frame.id, index)
    assert(Number.isFinite(frame.atMs) && (index === 0 || frame.atMs > frames[index - 1].atMs))
    assert(
      Number.isInteger(frame.pixels) && pixels[frame.pixels],
      'native composite has no pixel sample',
    )
    for (const [key, table] of [
      ['world', worlds],
      ['dialogue', dialogues],
      ['ink', ink],
      ['backdrop', pixels],
    ]) {
      const ref = frame[key]
      assert(
        ref === null || (Number.isInteger(ref) && table[ref]),
        `unbound native ${key} on frame ${index}`,
      )
    }
    return {
      ...frame,
      world: worlds[frame.world] ?? null,
      ink: ink[frame.ink] ?? [],
      slots: dialogues[frame.dialogue] ?? [],
      darkBackdrop: darkness[frame.backdrop],
      darkImage: darkness[frame.pixels],
    }
  })
}

function cast(row, engine, issue) {
  return (row.world?.cast ?? [])
    .map(({ id, asset, position, facing, frame, rect, frameResourceId }) => {
      const party = id === 'party' || id.startsWith('party-member-')
      const [x, y, w, h] = rect
      const gap = engine === 'game' && party ? 4 : 7
      if (
        !Number.isSafeInteger(frameResourceId) ||
        frameResourceId < 0 ||
        !Number.isInteger(w) ||
        w <= 0 ||
        !Number.isInteger(h) ||
        h <= 0 ||
        x !== position[0] - Math.floor(w / 2) ||
        y !== position[1] + gap - h
      )
        issue('unbound-native-sprite-rectangle', {
          id,
          frame: row.id,
          position,
          rect,
          frameResourceId,
        })
      // Preserve the project-wide per-engine anchor. Compare world poses in the same coordinates.
      return { id, asset: idNumber(asset), position, facing, frame, size: [w, h] }
    })
    .sort((a, b) => a.id.localeCompare(b.id))
}

function drawnInk(row) {
  return row.ink
    .map(([kind, asset, x, y, ...size]) => [
      kind,
      kind === 'portrait'
        ? idNumber(asset)
        : kind === 'cursor'
          ? null
          : kind === 'title'
            ? name(asset)
            : asset,
      Math.round(x),
      Math.round(y),
      ...size,
    ])
    .sort((a, b) => a[3] - b[3] || a[2] - b[2] || a[0].localeCompare(b[0]))
}

function occlusion(row) {
  if (!row.world) return null
  const {
    cast,
    camera: [cx, cy],
    cover,
  } = row.world
  const overlaps = ([x, y, w, h], [left, top, width, height]) =>
    x < left + width && x + w > left && y < top + height && y + h > top
  const tiles = cover.flatMap(({ tile, rect: [x, y, w, h], depth }) =>
    cast.some(({ rect }) => overlaps([x + cx, y + cy, w, h], rect))
      ? [JSON.stringify([tile, x, y, w, h, depth])]
      : [],
  )
  const actors = cast.flatMap((back) =>
    cast
      .filter((front) => back.drawOrder < front.drawOrder && overlaps(back.rect, front.rect))
      .map((front) => [back.id, front.id].join('/')),
  )
  return { tiles: [...new Set(tiles)].sort(), actors: actors.sort() }
}

function exposedWorld(row) {
  return (
    row.painted &&
    row.world &&
    !row.darkImage &&
    !row.darkBackdrop &&
    !row.effects.held &&
    !row.effects.blackHold
  )
}

function verifyInkLayout(row, engine, locale, issue) {
  if (!row.world || row.effects.blackHold || row.effects.held) return
  const marks = row.ink.filter(([kind]) => kind !== 'cursor')
  const expected = row.slots.flatMap(({ slot, portrait, portraitLayout, speaker, lines }) => {
    const top = slot === 'top'
    const y = top ? 26 : 126
    const x = portraitLayout ? (top ? 96 : 20) : 44
    const badge = portrait === null ? [] : [{ kind: 'portrait', portrait, slot }]
    const title = speaker
      ? [
          {
            kind: 'title',
            value: name(renderedLabel(locale, speaker)),
            x: portraitLayout ? (top ? 80 : 4) : 12,
            y: y - 18,
          },
        ]
      : []
    return [
      ...badge,
      ...title,
      ...lines.flatMap((value, index) =>
        value ? [{ kind: 'text', value: text(value), x, y: y + index * 18 }] : [],
      ),
    ]
  })
  const seen = new Set()
  for (const [kind, value, x, y, w, h] of marks) {
    const match = expected.findIndex((mark, index) => {
      if (seen.has(index) || mark.kind !== kind) return false
      if (kind === 'portrait') {
        const [cx, cy] = mark.slot === 'top' ? [48, 55] : [270, 144]
        const half = engine === 'game' ? (size) => Math.floor(size / 2) : (size) => size / 2
        return idNumber(value) === mark.portrait && x === cx - half(w) && y === cy - half(h)
      }
      return (
        x === mark.x &&
        y === mark.y &&
        (kind === 'text' ? text(value) : name(renderedLabel(locale, value))) === mark.value
      )
    })
    if (match >= 0) seen.add(match)
  }
  if (seen.size !== expected.length || seen.size !== marks.length) {
    issue('ordinary-ink-draw-outside-active-slot', { frame: row.id, marks, expected })
  }
}

function fullyPaints(row, page, group) {
  const expected = text(page.text)
  if (blackCaptions.includes(group.rows[0].id)) {
    return row.ink.some(([kind, value]) => kind === 'text' && text(value) === expected)
  }
  return row.slots.some(
    ({ slot, lines }) => slot === page.style && text(lines.join('')) === expected,
  )
}

function pageCursor(row, page, issue) {
  const inActiveSlot = ([, , , y]) => y < 100 === (page.style === 'top')
  const cursors = row.ink.filter(([kind]) => kind === 'cursor')
  const lastLine = row.ink.findLast((mark) => mark[0] === 'text' && inActiveSlot(mark))
  if (cursors.length !== 1 || cursors[0][3] !== lastLine?.[3])
    issue('wrong-confirmation-cursor', { frame: row.id, cursors, lastLine }, row.id)
}

function verifyVisibleTint(row, engine, ambiences, issue) {
  const { ambience } = row.world
  const expected = ambiences.get(ambience)
  if (engine === 'game') {
    if (row.effects.nightPalette !== (ambience === 'night'))
      issue('wrong-visible-game-palette', { frame: row.id, ambience }, ambience)
    return
  }
  const { before, after } = row.tintAudit ?? {}
  const tint = row.effects.tint
  if (
    !equal(tint, expected) ||
    before?.length !== 3 ||
    after?.length !== 3 ||
    before.some((level, index) => Math.abs((level * expected[index]) / 255 - after[index]) > 1.5)
  )
    issue(
      'wrong-visible-reforge-tint',
      { frame: row.id, ambience, tint, expected, before, after },
      ambience,
    )
}

export function bindNativeDraws(frameRows, trace, engine, locale, issue) {
  const draws = trace.worldRenders
  const actors = new Map()
  for (const [id, event] of actorRenderPasses(trace)) {
    if (event.state.drawStatus !== 'drawn') continue
    if (!actors.has(id)) actors.set(id, [])
    actors.get(id).push(event)
  }
  const dialogues = new Map()
  for (const event of trace.causes) {
    if (event.phase !== 'dialogue-presentation') continue
    if (!dialogues.has(event.renderId)) dialogues.set(event.renderId, [])
    dialogues.get(event.renderId).push(event)
  }
  const order = (a, b) => a[0].localeCompare(b[0])
  const commands = new Set()
  let cursor = 0
  let inspected = 0
  for (const row of frameRows) {
    if (!row.painted || row.effects.held || !row.world) continue
    inspected++
    while (draws[cursor + 1]?.atMs <= row.atMs) cursor++
    const draw = draws[cursor]
    if (draw?.atMs > row.atMs || draw?.scene !== row.world.scene || !draw.view?.camera) {
      issue('no-causal-world-draw', { frame: row.id, scene: row.world.scene })
      continue
    }
    commands.add(draw.renderId)
    const camera = [draw.view.camera.x, draw.view.camera.y]
    const party = row.world.cast.find(({ id }) => id === 'party')
    if (
      !equal(camera, row.world.camera) ||
      !equal(
        camera,
        party?.position.map((value, index) => value - [160, 112][index]),
      )
    )
      issue('wrong-composed-camera', { frame: row.id, actual: row.world.camera, causal: camera })
    const [cx, cy] = camera
    const observed = (actors.get(draw.renderId) ?? [])
      .flatMap(({ id, state }) => {
        const rect = state.geometry.worldRect
        const [x, y, w, h] = rect
        if (!(x + w > cx && y + h > cy && x < cx + 320 && y < cy + 200)) return []
        return [[id, state.facing, state.frame, rect, state.frameResourceId, state.drawOrder]]
      })
      .sort(order)
    const composed = row.world.cast
      .map(({ id, facing, frame, rect, frameResourceId, drawOrder }) => [
        id,
        facing,
        frame,
        rect,
        frameResourceId,
        drawOrder,
      ])
      .sort(order)
    if (!equal(observed, composed))
      issue('sprite-draw-absent-or-changed-in-composite', { frame: row.id, observed, composed })

    // During a palette fade Game can repaint its outgoing canvas after the dialogue has closed.
    // The live dialogue draw in the target world must still agree on every ordinary submission.
    if (engine === 'game' && row.effects.paletteFade !== null) continue
    const actualSlots = dialogues
      .get(draw.renderId)
      ?.findLast(
        (event) =>
          event.sceneVisit === draw.sceneVisit && event.atMs >= draw.atMs && event.atMs <= row.atMs,
      )?.slots
    const visible = (slots, read, portrait) =>
      slots
        .map((slot) => [
          slot.slot,
          text(read(slot)),
          name(renderedLabel(locale, slot.speaker)),
          idNumber(portrait(slot)),
        ])
        .sort(order)
    const expected =
      actualSlots &&
      visible(
        actualSlots,
        (slot) => slot.visibleText,
        (slot) => slot.portraitIcon ?? slot.portraitAsset ?? null,
      )
    const shown = visible(
      row.slots,
      (slot) => slot.lines.join(''),
      (slot) => slot.portrait,
    )
    if (!expected || !equal(shown, expected))
      issue('dialogue-draw-absent-or-changed-in-composite', { frame: row.id, shown, expected })
  }
  assert(inspected > 0 && commands.size > 0, 'missing independent draw bindings')
  return { frames: inspected, worldDraws: commands.size }
}

function actorTrack(witnesses, sceneVisit, actors, sequence, end, engine, issue) {
  const start = sequence[sceneVisit]
  if (!start) return {}
  const frames = witnesses.filter(
    (row) =>
      row.id >= start.frame &&
      row.id <= end &&
      row.id < (sequence[sceneVisit + 1]?.frame ?? end + 1) &&
      exposedWorld(row),
  )
  return Object.fromEntries(
    actors.map((actor) => {
      const poses = []
      for (const row of frames) {
        const pose = cast(row, engine, issue).find(({ id }) => id === actor) ?? null
        if (!poses.length || !equal(poses.at(-1).pose, pose))
          poses.push({ frame: row.id, atMs: row.atMs, pose })
      }
      return [actor, poses]
    }),
  )
}

export function inspectPresentation(report, frameRows, groups, locale, ambiences, issue) {
  const { engine, pages, markers } = report
  const opening = frameRows[markers.start?.frameId]
  const ending = frameRows[markers.end?.frameId]
  assert(opening && ending && opening.id < ending.id, 'missing story canvas boundaries')
  const sequence = []
  const npcTracks = []
  const witnesses = frameRows.slice(opening.id, ending.id + 1)
  const printed = new Map()
  const musicSequence = []
  const geometryIssue = (kind, detail) => issue(kind, detail, detail.id)
  for (const row of witnesses) {
    if (row.effects.battle || row.cinematic)
      issue('unexpected-presentation-host', { frame: row.id })
    const drawn = cast(row, engine, geometryIssue)
    if (exposedWorld(row)) {
      const visit = [row.world.scene, row.world.ambience]
      verifyVisibleTint(row, engine, ambiences, issue)
      const music = idNumber(row.effects.music)
      if (!musicSequence.length || musicSequence.at(-1) !== music) musicSequence.push(music)
      if (!equal(sequence.at(-1)?.visit, visit)) {
        if (row.ink.length || row.slots.length)
          issue('dialogue-carried-into-first-visible-frame', { frame: row.id, visit }, row.id)
        sequence.push({
          frame: row.id,
          visit,
          music,
          map: row.world.map,
          camera: row.world.camera,
          cast: drawn,
          occlusion: occlusion(row),
        })
        npcTracks.push(Object.create(null))
      }
      const tracks = npcTracks.at(-1)
      for (const pose of drawn) {
        if (pose.id === 'party' || pose.id.startsWith('party-member-')) continue
        tracks[pose.id] ??= []
        const track = tracks[pose.id]
        if (!equal(track.at(-1), pose)) track.push(pose)
      }
    }
    if (
      (row.darkBackdrop || row.darkImage) &&
      !row.effects.held &&
      !row.effects.blackHold &&
      row.slots.some(
        ({ lines, speaker, portrait }) => lines.some(Boolean) || speaker || portrait !== null,
      )
    )
      issue('ordinary-dialogue-over-missing-world', { frame: row.id })
    verifyInkLayout(row, engine, locale, issue)
    for (const [kind, value] of row.ink) {
      if (kind !== 'text') continue
      for (const group of groups.filter((g) => blackCaptions.includes(g.rows[0].id))) {
        const { id, text: label } = group.rows[0]
        if (text(value) !== text(label)) continue
        if (!printed.has(id)) printed.set(id, [])
        printed.get(id).push(row.id)
        if (
          (!row.darkBackdrop && !row.effects.held) ||
          row.ink.some(([mark]) => mark === 'portrait' || mark === 'title')
        )
          issue('wrong-black-caption-composite', { id, frame: row.id, ink: drawnInk(row) }, id)
      }
    }
  }
  if (
    !equal(
      sequence.map(({ visit }) => visit),
      visits,
    )
  )
    issue('wrong-visible-scene-or-ambience-sequence', { expected: visits, sequence })
  if (
    !equal(
      sequence.map(({ music }) => music),
      visitMusic,
    ) ||
    !equal(musicSequence, [24, 8])
  )
    issue('wrong-music-across-scene-handoff', { expected: visitMusic, musicSequence, sequence })
  for (const [key, point, ambience] of [
    ['start', INN_DEPARTURE_START, 'day'],
    ['night', INN_DEPARTURE_BEDROOM, 'night'],
    ['morning', INN_DEPARTURE_BEDROOM, 'day'],
    ['end', INN_DEPARTURE_END, 'day'],
  ]) {
    const row = frameRows[markers[key]?.frameId]
    const party = row?.world?.cast.find(({ id }) => id === 'party')
    if (
      !row?.painted ||
      row.darkImage ||
      row.world.scene !== point.scene ||
      row.world.ambience !== ambience ||
      !equal(party?.position, worldPx(point.position)) ||
      party?.facing !== point.facing ||
      row.ink.length ||
      row.slots.length
    )
      issue('wrong-control-return-frame', { id: key, marker: markers[key] }, key)
  }
  if (pages.length !== groups.length)
    issue('wrong-confirmed-page-count', { expected: groups.length, actual: pages.length })
  const confirmed = pages.flatMap((page, index) => {
    const group = groups[index]
    if (!group) return []
    const ids = group.rows.map(({ id }) => id)
    const id = ids[0]
    const restored = frameRows.findLast(
      (row) =>
        row.atMs <= page.atMs && row.atMs >= page.atMs - 140 && fullyPaints(row, page, group),
    )
    const expected = group.rows.map(({ text }) => text).join('')
    if (
      !equal(text(page.text), text(expected)) ||
      group.scene !== page.scene ||
      page.style !== group.slot ||
      idNumber(page.portrait) !== group.portrait ||
      name(renderedLabel(locale, page.speaker)) !== group.speaker ||
      (engine === 'reforge' && !equal(page.ids, ids))
    )
      issue('wrong-confirmed-page', { id, expected: group, actual: page }, id)
    if (!restored) {
      issue('input-without-fully-painted-dialogue', { id, atMs: page.atMs }, id)
      return []
    }
    const curtain = blackCaptions.includes(id)
    if (!curtain && !restored.world)
      issue('no-world-behind-dialogue', { id, frame: restored.id }, id)
    if (curtain && !printed.get(id)?.length)
      issue('unpainted-black-caption', { id, frame: restored.id }, id)
    pageCursor(restored, page, issue)
    return [
      {
        id,
        frame: restored.id,
        atMs: restored.atMs,
        confirmedAtMs: page.atMs,
        camera: restored.world?.camera ?? null,
        ink: drawnInk(restored),
        cast: curtain ? [] : cast(restored, engine, geometryIssue),
        ...(curtain ? {} : { occlusion: occlusion(restored) }),
        ...(curtain ? { blackFrames: printed.get(id) ?? [] } : {}),
      },
    ]
  })
  const motion = Object.fromEntries(
    [
      ['day-hall', 1, ['e56']],
      ['bedroom-night', 2, ['party']],
      ['night-hall', 3, ['party', 'e56', 'e68']],
      ['entrust', 6, ['e37', 'e38', 'e40']],
    ].map(([id, visit, actors]) => [
      id,
      actorTrack(
        witnesses,
        visit,
        actors,
        sequence,
        id === 'bedroom-night' ? markers.night.frameId : ending.id,
        engine,
        geometryIssue,
      ),
    ]),
  )
  return {
    sequence,
    musicSequence,
    pages: confirmed,
    motion,
    npcTracks,
    end: {
      frame: ending.id,
      camera: ending.world?.camera,
      cast: cast(ending, engine, geometryIssue),
      occlusion: occlusion(ending),
    },
  }
}
