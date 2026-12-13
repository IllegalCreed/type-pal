import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { isDeepStrictEqual as equal } from 'node:util'
import { assertBoatGameSaveCapture } from './boat-game-save-domain.mjs'
import { repoRoot } from './browser-journey.mjs'
import { committedRouteReceipt } from './committed-route.mjs'
import { continuousGrid } from './continuous-route.mjs'
import { readCheckpointInput, readEvidenceArtifact } from './evidence-artifact.mjs'
import { assertDependencyClosure, recordingDependencies } from './evidence-dependencies.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { assertInnDepartureAuntRoomFade } from './inn-departure-fade.mjs'
import {
  INN_DEPARTURE_BEDROOM,
  INN_DEPARTURE_END,
  INN_DEPARTURE_ROUTE,
  INN_DEPARTURE_START,
  TRAVEL_BUNDLE,
} from './inn-departure-route.mjs'
import { assertInputLedger } from './input-ledger.mjs'
import { readLongEvidenceArtifact } from './long-evidence.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'

const engineScene = (scene, engine) => (engine === 'game' ? Number(scene.slice(1)) + 1 : scene)
const idNumber = (id) => (typeof id === 'string' ? Number(id.split('.').at(-1)) : id)
const text = (content) => content.replace(/\s/gu, '')
const name = (speaker) => speaker?.replace(/^spk\./u, '').replace(/[：∶:]$/u, '') ?? null
const worldPx = ([col, row]) => [16 * (col - row), 8 * (col + row)]
const blackCaptions = ['dlg.1031', 'dlg.1076']
const visitMusic = [24, 24, 24, 24, 8, 8, 8]
const dark = (sample) => sample && Buffer.from(sample, 'base64').every((value) => value <= 7)
const spec = INN_DEPARTURE_ROUTE
const legs = [...spec.visitAunt, spec.night, ...spec.morning, spec.enterAuntRoom, spec.trust]
const visits = [
  ['s001', 'day'],
  ['s003', 'day'],
  ['s001', 'night'],
  ['s003', 'night'],
  ['s001', 'day'],
  ['s003', 'day'],
  ['s002', 'day'],
]
const dialogueWindows = [
  { scene: 's003', first: 2887, last: 2908, initialSlot: 'bottom' },
  { scene: 's001', first: 2920, last: 2937, initialSlot: 'top' },
  { scene: 's003', first: 2939, last: 3063, initialSlot: 'top' },
  { scene: 's002', first: 3081, last: 3191, initialSlot: 'bottom' },
]

function verifyRoute(report, story, fresh) {
  const { engine, route } = report
  assert.equal(route.status, 'passed')
  assertInputLedger(report.actions, { requireReceipts: true })
  assertInputLedger(route.inputs, { requireReceipts: true })
  const expected = fresh ? [...legs, spec.fresh] : legs
  assert.equal(route.legs.length, expected.length)
  return expected.map((leg, index) => {
    const record = route.legs[index]
    const plan = fixedRoutePlan(engine, leg)
    const dialogue = plan.completion.mode === 'dialogue'
    assert.deepEqual(record.inputPlan, plan)
    const witness = committedRouteReceipt({
      ...record,
      id: leg.id,
      engine,
      trace: leg === spec.fresh ? fresh : story,
      ready: !dialogue,
      inputCount: plan.steps.length,
      end: {
        scene: engineScene(plan.completion.scene, engine),
        position: plan.completion.position,
        ...(engine === 'game' ? { dialog: dialogue } : { runtime: { dialogue } }),
      },
    })
    assert.deepEqual(witness, record.replay)
    assert.deepEqual(
      witness.steps.map(({ order: _order, ...step }) => step),
      plan.steps,
    )
    return {
      id: leg.id,
      movement: witness.steps.map(({ key, to }) => [key, continuousGrid(to, engine)]),
      completion: {
        ...witness.completion,
        position: continuousGrid(witness.completion.position, engine),
      },
    }
  })
}

function verifyConfirmations(report, trace, issue) {
  const { actions, pages, storyBounds } = report
  const ledger = actions.filter(
    ({ key, kind, phase }) => key === 'Enter' && kind === 'press' && phase !== 'restore',
  )
  const beforeDoor = pages.findIndex(({ phase }) => phase === 'aunt-entrusts-linger')
  const phases = pages.map(({ phase }) => phase)
  phases.splice(beforeDoor, 0, 'open-aunt-door')
  const pressed = trace.inputs.filter(
    ({ type, key, repeat, atMs }) =>
      type === 'keydown' &&
      key === 'Enter' &&
      !repeat &&
      atMs >= storyBounds.startAtMs &&
      atMs <= storyBounds.endAtMs,
  )
  const consumed = trace.causes.filter((event) =>
    report.engine === 'game'
      ? event.phase === 'dialog-input'
      : event.phase === 'dialogue' &&
        event.source === 'advance' &&
        event.before?.phase === 'waiting-input',
  )
  if (
    beforeDoor < 0 ||
    !equal(
      ledger.map(({ phase }) => phase),
      phases,
    ) ||
    pressed.length !== phases.length ||
    consumed.length !== pages.length
  ) {
    issue('unbound-dialogue-or-door-input-ledger', {
      phases,
      dispatched: ledger.length,
      native: pressed.length,
      advanced: consumed.length,
    })
    return
  }
  const openings = trace.events.filter(
    (row) =>
      row.kind === 'actor' &&
      row.scene === 's003' &&
      ['e70', 'e71'].includes(row.id) &&
      row.before?.state === 2 &&
      row.state.state < 2,
  )
  const door = pressed[beforeDoor]
  if (
    !equal(openings.map(({ id }) => id).sort(), ['e70', 'e71']) ||
    openings[0].sceneVisit !== openings[1].sceneVisit ||
    openings.some(({ atMs }) => atMs < door.atMs || atMs >= pages[beforeDoor].atMs)
  )
    issue('door-input-did-not-open-both-leaves', { nativeOrder: door.order, openings })
  const pageKeys = pressed.filter((_, index) => index !== beforeDoor)
  for (const [index, page] of pages.entries()) {
    const release = consumed[index]
    if (
      pageKeys[index].atMs < page.atMs ||
      release.atMs < pageKeys[index].atMs ||
      release.atMs >= (pages[index + 1]?.atMs ?? storyBounds.endAtMs) ||
      release.scene !== page.scene
    )
      issue(
        'dialogue-confirmation-outside-its-page',
        { index, page, native: pageKeys[index], release },
        index,
      )
  }
}

function verifyHallDeparture(visual, frameRows, trace, engine, issue) {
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

function rows(presentation, engine) {
  const { frames, worlds, ink, dialogues, pixels, overflow, errors } = presentation
  assert.equal(presentation.engine, engine)
  assert.equal(overflow, false)
  assert.deepEqual(errors, [])
  assert(frames.length > 0, 'missing native composite frames')
  return frames.map((frame, index) => {
    assert.equal(frame.id, index)
    assert(Number.isFinite(frame.atMs) && (index === 0 || frame.atMs > frames[index - 1].atMs))
    assert(pixels[frame.pixels], 'native composite has no pixel sample')
    return {
      ...frame,
      world: worlds[frame.world] ?? null,
      ink: ink[frame.ink] ?? [],
      slots: dialogues[frame.dialogue] ?? [],
      darkBackdrop: dark(pixels[frame.backdrop]),
      darkImage: dark(pixels[frame.pixels]),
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
        !Number.isInteger(frameResourceId) ||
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

function drawnInk(row, retainedCursor) {
  return row.ink
    .filter((mark) => mark !== retainedCursor)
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
            value: name(locale[speaker] ?? speaker),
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
        (kind === 'text' ? text(value) : name(locale[value] ?? value)) === mark.value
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

function pageCursor(row, page, priorPage, priorDraw, engine, issue) {
  const inActiveSlot = ([, , , y]) => y < 100 === (page.style === 'top')
  const cursors = row.ink.filter(([kind]) => kind === 'cursor')
  const active = cursors.filter(inActiveSlot)
  const inactive = cursors.filter((mark) => !inActiveSlot(mark))
  const lastLine = row.ink.findLast((mark) => mark[0] === 'text' && inActiveSlot(mark))
  const retained =
    engine === 'game' &&
    inactive.length === 1 &&
    priorPage?.scene === page.scene &&
    page.style !== priorPage.style &&
    row.slots.some(
      ({ slot, lines }) =>
        slot === priorPage.style && text(lines.join('')) === text(priorPage.text),
    ) &&
    priorDraw?.ink.some((mark) => equal(mark, inactive[0]))
      ? inactive[0]
      : undefined
  if (active.length !== 1 || active[0][3] !== lastLine?.[3] || (inactive.length && !retained))
    issue('wrong-confirmation-cursor', { frame: row.id, cursors, lastLine }, row.id)
  return retained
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

function bindNativeDraws(frameRows, trace, engine, locale, issue) {
  const draws = trace.worldRenders
  const actors = new Map()
  for (const event of trace.events) {
    if (event.kind !== 'actor-render' || event.state.drawStatus !== 'drawn') continue
    for (let id = event.renderId; id <= event.throughRenderId; id++) {
      if (!actors.has(id)) actors.set(id, [])
      actors.get(id).push(event)
    }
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
          name(locale[slot.speaker] ?? slot.speaker),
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

function inspectPresentation(report, frameRows, groups, locale, ambiences, issue) {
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
        npcTracks.push({})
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
      name(locale[page.speaker] ?? page.speaker) !== group.speaker ||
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
    const prior = pages[index - 1]
    const priorDraw =
      prior &&
      frameRows.findLast(
        (row) =>
          row.atMs <= prior.atMs &&
          row.atMs >= prior.atMs - 140 &&
          fullyPaints(row, prior, groups[index - 1]),
      )
    const retainedCursor = pageCursor(restored, page, prior, priorDraw, engine, issue)
    return [
      {
        id,
        frame: restored.id,
        atMs: restored.atMs,
        confirmedAtMs: page.atMs,
        camera: restored.world?.camera ?? null,
        ink: drawnInk(restored, retainedCursor),
        ...(retainedCursor ? { retainedCursor } : {}),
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

function inspectSettlement(end, before, engine, verdict) {
  const inventory = (save) => (engine === 'game' ? save.gs.inventory : save.world.inventory)
  const count = (save) =>
    inventory(save).find(({ itemId }) => String(itemId) === TRAVEL_BUNDLE)?.count ?? 0
  assert.equal(
    count(end),
    count(before) + 1,
    'the terminal save does not contain the awarded bundle',
  )
  if (engine === 'game') {
    assert.deepEqual(end.gs.party, { x: 1392, y: 728, facing: INN_DEPARTURE_END.facing })
    assert.deepEqual([end.gs.wNumScene, end.gs.nightPalette, end.gs.wNumMusic], [3, false, 8])
    const objects = end.gs.allEventObjects
    assert.deepEqual(
      [30, 37, 38, 40, 56, 68].map((id) => objects[id].sState),
      [0, 2, 2, 0, 0, 0],
    )
    for (const id of [56, 68])
      assert.deepEqual([objects[id].x, objects[id].y, objects[id].facing], [1376, 1408, 'left'])
    assert.deepEqual(
      [objects[38].x, objects[38].y, objects[38].facing, objects[38].scriptedFrame],
      [1392, 744, 'up', 0],
    )
    assert.equal(objects[37].scriptedFrame, 1)
    assert.equal(end.gs.allEventObjects[38].triggerResume.ip, 3192)
    assert.deepEqual(
      [176, 84, 76].map((id) => end.gs.allEventObjects[id].triggerLabel),
      ['L_3254', 'L_3266', 'L_3271'],
    )
  } else {
    const { col, row, height } = end.position.pos ?? end.position
    assert.deepEqual({ col, row, height }, { col: 89, row: 2, height: 0 })
    assert.equal(end.position.facing, INN_DEPARTURE_END.facing)
    assert.deepEqual([end.world.ambience, end.world.audio.currentMusic], ['day', 'music.pal.008'])
    const { entityState, entityPos } = end.world.script
    assert.deepEqual(
      [
        entityState.s001.e30,
        entityState.s002.e37,
        entityState.s002.e38,
        entityState.s002.e40,
        entityState.s003.e56,
        entityState.s003.e68,
      ],
      [0, 2, 2, 0, 0, 0],
    )
    for (const actor of ['e56', 'e68'])
      assert.deepEqual(entityPos.s003[actor], { col: 131, row: 45, height: 0 })
    assert.deepEqual(entityPos.s002.e38, { col: 90, row: 3, height: 0 })
    if (end.sceneRuntime || !verdict) {
      for (const actor of ['e56', 'e68'])
        assert.equal(end.sceneRuntime.s003.entities[actor].facing, 'left')
      const { e37, e38 } = end.sceneRuntime.s002.entities
      assert.deepEqual(
        [e37.facing ?? 'down', e37.fixedFrame, e38.facing, e38.fixedFrame],
        ['down', 1, 'up', 0],
      )
      assert.equal(e38.motion.move, undefined)
    } else
      verdict('missing-native-terminal-runtime-poses', {
        actors: { s003: ['e56', 'e68'], s002: ['e37', 'e38'] },
        fields: ['facing', 'fixedFrame', 'motion'],
      })
    const bindings = end.world.script.behaviors.entities
    assert.equal(bindings.s002.e38.trigger.cursor.at.stage, 'legacy-002')
    assert.deepEqual(
      [
        bindings.s008.e176.trigger.selection.value,
        bindings.s004.e84.trigger.selection.value,
        bindings.s004.e76.trigger.selection.value,
      ],
      ['legacy-004', 'legacy-003', 'legacy-003'],
    )
  }
  return count(end) - count(before)
}

async function bound(reader, directory, reference) {
  const file = await reader(directory, reference)
  assert.equal(file.binding.status, 'verified')
  return file
}

async function inspect(path, engine, groups, locale, ambiences) {
  const directory = dirname(path)
  const { value: report } = await readEvidenceArtifact(directory, { path: basename(path) })
  assert.deepEqual(
    [
      report.engine,
      report.fragment,
      report.status,
      report.kind,
      report.case,
      report.checks.terminalRestore,
    ],
    [engine, '023', 'passed', report.profile, 'story', 'passed'],
  )
  assert(['verify', 'capture'].includes(report.profile))
  assert.equal(report.persistence.freshContext, true)
  assert.deepEqual(report.checkpointWorld, { ...INN_DEPARTURE_END, controlReturned: true })
  assert.deepEqual(report.errors, [])
  const definition = report.dependencies.definition
  assert.deepEqual(
    [definition.entry, definition.traceConfig, definition.packageName],
    ['scripts/e2e/inn-departure.mjs', 'scripts/e2e/inn-departure.config.mts', engine],
  )
  const [current, predecessor, presentation, freshPresentation, story, fresh, terminal] =
    await Promise.all([
      recordingDependencies(repoRoot, definition),
      readCheckpointInput(report.predecessor, engine, '022'),
      bound(readEvidenceArtifact, directory, report.presentation),
      bound(readEvidenceArtifact, directory, report.freshPresentation),
      ...report.contextTraces.map((ref) => bound(readLongEvidenceArtifact, directory, ref)),
      bound(readEvidenceArtifact, directory, report.checkpoint),
    ])
  assertDependencyClosure(report.dependencies, current)
  assert.deepEqual(report.hashes, report.dependencies.hashes)
  assert.equal(predecessor.artifacts[0].sha256, report.predecessor.reportSha256)
  verifyTempleRestore(engine, story.value, predecessor.payload)
  verifyTempleRestore(engine, fresh.value, terminal.value)
  if (engine === 'game') {
    const capture = story.value.saveCaptures.at(-1)
    const completion = story.value.saveCompletions.at(-1)
    assert.equal(completion.captureSeq, capture.seq)
    assert(capture.order < completion.order)
    assertBoatGameSaveCapture(terminal.value, capture.payload)
  }
  const restored = rows(freshPresentation.value, engine)
  for (const [marker, point] of [
    ['freshStart', INN_DEPARTURE_END],
    ['freshStep', spec.fresh.completion],
  ]) {
    const drawn = restored[report.markers[marker]?.frameId]
    const party = drawn?.world?.cast.find(({ id }) => id === 'party')
    assert.equal(drawn?.world?.scene, point.scene)
    assert.deepEqual(party?.position, worldPx(point.position))
    assert(!drawn.ink.length && !drawn.slots.length && !drawn.darkImage)
  }
  const sourceChanges = Object.entries(current.hashes)
    .filter(([name, hash]) => report.hashes[name] !== hash)
    .map(([file, hash]) => ({ engine, file, recorded: report.hashes[file], current: hash }))
  return inspectDepartureJourney({
    path,
    report,
    engine,
    groups,
    locale,
    ambiences,
    presentation: presentation.value,
    story: story.value,
    predecessor: predecessor.payload,
    terminal: terminal.value,
    fresh: fresh.value,
    sourceChanges,
  })
}

function inspectDepartureJourney({
  path,
  report,
  engine,
  groups,
  locale,
  ambiences,
  presentation,
  story,
  predecessor,
  terminal,
  fresh,
  sourceChanges,
}) {
  const problems = new Map()
  const issue = (kind, details, id = '') => {
    const key = `${kind}/${id}`
    if (!problems.has(key)) problems.set(key, { issue: kind, ...details })
  }
  const frameRows = rows(presentation, engine)
  const visual = inspectPresentation(report, frameRows, groups, locale, ambiences, issue)
  const hallDeparture = verifyHallDeparture(visual, frameRows, story, engine, issue)
  const auntRoomFade = assertInnDepartureAuntRoomFade(presentation, story, engine)
  const nativeDraws = bindNativeDraws(frameRows, story, engine, locale, issue)
  verifyConfirmations(report, story, issue)
  return {
    engine,
    report: path,
    revision: report.revision,
    profile: report.profile,
    predecessor: report.predecessor,
    route: verifyRoute(report, story, fresh),
    storyBounds: report.storyBounds,
    nativeDraws,
    hallDeparture,
    auntRoomFade,
    bundle: inspectSettlement(
      terminal,
      predecessor,
      engine,
      report.profile === 'continuous' ? issue : undefined,
    ),
    ...visual,
    findings: [...problems.values()],
    sourceChanges,
  }
}

// Game uses [0, 1, 0, 2] relative to the facing's standing frame. Its stored
// clock can start two beats apart, as observed in Game verify and capture.
export function otherInnHallStartingFoot(poses) {
  const standingFrame = { down: 0, left: 3, right: 9 }
  return poses.map((pose, index) => {
    const before = poses[index - 1]
    if (pose?.asset !== 2 || !before || equal(before.position, pose.position)) return pose
    const base = standingFrame[pose.facing]
    const foot = pose.frame - base
    if (foot !== 1 && foot !== 2) return pose
    return { ...pose, frame: base + (3 - foot) }
  })
}

async function readDepartureSources() {
  const read = async (path) => JSON.parse(await readFile(resolve(repoRoot, path)))
  const [events, locale, ambienceList] = await Promise.all([
    read('data/extracted/events/all.json'),
    read('projects/pal/content/locale.json'),
    read('projects/pal/content/ambiences.json'),
  ])
  const ambiences = new Map(ambienceList.map(({ id, tint }) => [id, tint]))
  const groups = sourceDialogueGroups(events.segments[0].commands, dialogueWindows)
  assert.equal(groups.length, 43, 'review the original dialogue windows')
  return { groups, locale, ambiences }
}

function inspectObservedInnDeparture(
  { report, trace, predecessor, terminal, files, presentation },
  source,
  profile,
) {
  assert.deepEqual(
    [report.fragment, report.profile, report.case, report.status, report.route.status],
    ['023', profile, 'story', 'passed', 'passed'],
  )
  assert.deepEqual(report.endWorld, { ...INN_DEPARTURE_END, controlReturned: true })
  assert.equal(presentation.engine, report.engine)
  if (profile === 'continuous-diagnostic') {
    assert.equal(report.engine, 'reforge')
    const restored = verifyTempleRestore('reforge', trace, predecessor)
    assert.deepEqual(report.checks.predecessorRestore, restored)
    assert(trace.inputs.every(({ order }) => order > restored.order))
  }
  return inspectDepartureJourney({
    path: files[0].path,
    report,
    engine: report.engine,
    ...source,
    presentation,
    story: trace,
    predecessor,
    terminal,
    sourceChanges: [],
  })
}

export async function compareContinuousInnDeparture(sides) {
  const source = await readDepartureSources()
  const [game, reforge] = sides.map((side) =>
    inspectObservedInnDeparture(side, source, 'continuous'),
  )
  return compareDepartureJourneys(game, reforge)
}

export async function compareInnDeparture(gameReport, reforgeReport) {
  const { groups, locale, ambiences } = await readDepartureSources()
  const [game, reforge] = await Promise.all([
    inspect(gameReport, 'game', groups, locale, ambiences),
    inspect(reforgeReport, 'reforge', groups, locale, ambiences),
  ])
  return compareDepartureJourneys(game, reforge)
}

export async function compareDiagnosticInnDeparture(gamePath, side) {
  const source = await readDepartureSources()
  const { groups, locale, ambiences } = source
  const [game, reforge] = await Promise.all([
    inspect(gamePath, 'game', groups, locale, ambiences),
    inspectObservedInnDeparture(side, source, 'continuous-diagnostic'),
  ])
  return compareDepartureJourneys(game, reforge, 'continuous-diagnostic')
}

function compareDepartureJourneys(game, reforge, profile = game.profile) {
  const diagnostic = profile === 'continuous-diagnostic'
  assert.deepEqual(
    [game.profile, reforge.profile],
    diagnostic ? ['verify', profile] : [profile, profile],
  )
  assert.equal(game.revision, reforge.revision)
  assert.deepEqual(diagnostic ? game.route.slice(0, -1) : game.route, reforge.route)
  const findings = [game, reforge].flatMap((side) =>
    side.findings.map((finding) => ({ engine: side.engine, ...finding })),
  )
  const presentationEquivalences = []
  const sourceChanges = [...game.sourceChanges, ...reforge.sourceChanges]
  function match(issue, id, game, reforge) {
    if (!equal(game, reforge)) findings.push({ issue, id, game, reforge })
  }
  for (const [index, left] of game.sequence.entries()) {
    const right = reforge.sequence[index]
    match(
      'first-visible-scene-and-camera',
      index,
      [left.visit, left.map, left.camera],
      right && [right.visit, right.map, right.camera],
    )
    match('first-visible-cast', index, left.cast, right?.cast)
    match('first-visible-occlusion', index, left.occlusion, right?.occlusion)
    const leftTracks = game.npcTracks[index]
    const rightTracks = reforge.npcTracks[index] ?? {}
    for (const id of new Set([...Object.keys(leftTracks), ...Object.keys(rightTracks)])) {
      match('visible-npc-track', `${index}/${id}`, leftTracks[id], rightTracks[id])
    }
  }
  const reforgePages = new Map(reforge.pages.map((page) => [page.id, page]))
  for (const left of game.pages) {
    const right = reforgePages.get(left.id)
    match('dialogue-draw-layout', left.id, left.ink, right?.ink)
    if (!blackCaptions.includes(left.id)) {
      match('dialogue-camera', left.id, left.camera, right?.camera)
      match('dialogue-visible-cast', left.id, left.cast, right?.cast)
      match('dialogue-occlusion', left.id, left.occlusion, right?.occlusion)
    }
  }
  for (const [phase, actors] of Object.entries(game.motion)) {
    for (const [actor, frames] of Object.entries(actors)) {
      const id = `${phase}/${actor}`
      const left = frames.map(({ pose }) => pose)
      const right = reforge.motion[phase]?.[actor]?.map(({ pose }) => pose)
      if (
        id === 'night-hall/party' &&
        !equal(left, right) &&
        equal(otherInnHallStartingFoot(left), right)
      ) {
        presentationEquivalences.push({ id, reason: 'opposite-native-starting-foot' })
      } else {
        match('scripted-visible-actor-track', id, left, right)
      }
    }
  }
  match('terminal-cast', '023', game.end.cast, reforge.end.cast)
  match('terminal-occlusion', '023', game.end.occlusion, reforge.end.occlusion)
  return {
    fragment: '023',
    case: 'story',
    kind: profile,
    status: findings.length || sourceChanges.length ? 'needs-review' : 'passed',
    recordings: [game, reforge],
    comparison: { findings, presentationEquivalences },
    sourceChanges,
  }
}
