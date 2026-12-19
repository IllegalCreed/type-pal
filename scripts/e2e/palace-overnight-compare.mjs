import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { assertBoatGameRestore, assertBoatGameSaveCapture } from './boat-game-save-domain.mjs'
import { bindPresentationRecording, recompareBoundStory } from './bound-story-comparison.mjs'
import { repoRoot, sha256 } from './browser-journey.mjs'
import { readCheckpointInput, readEvidenceArtifact } from './evidence-artifact.mjs'
import { assertConsecutiveRouteSteps, fixedRoutePlan } from './fixed-route-plan.mjs'
import { assertIslandGameTrace } from './island-game-observer.mjs'
import { readLongEvidenceArtifact } from './long-evidence.mjs'
import {
  blackoutNarrationIp,
  blackoutNarrationWindow,
  checkBlackoutNarrationColor,
} from './palace-overnight-color.mjs'
import {
  assertDialogueCursors,
  compareRenderedDialogue,
  sourceDialogueGroups,
} from './rendered-dialogue-comparison.mjs'
import { assertReforgeRestoreInput } from './restore-input-contract.mjs'
import { standingInputFinding } from './standing-input-comparison.mjs'
import { compositeSamples } from './story-world-frames.mjs'

const scene = 's020'
const map = 'map-009'
const audioOpcodes = { 0x43: 'playMusic', 0x47: 'playSound', 0x77: 'stopMusic' }
const normalize = (text) => text.replace(/\s/gu, '')
const rowsText = (rows) => normalize(rows.map(({ text }) => text).join(''))
const slotText = ({ lines }) => normalize(lines.join(''))
function drawChanges(rows, project) {
  const observations = rows.map((row) => ({ value: project(row), frame: row.id }))
  return observations.filter(
    (row, i) => !i || !isDeepStrictEqual(row.value, observations[i - 1].value),
  )
}

function verifyPalaceRestore(engine, trace, payload) {
  if (engine === 'game') {
    assertIslandGameTrace(trace, '011')
    assert.equal(trace.gameRestores.length, 1)
    const [restore] = trace.gameRestores
    assert.equal(restore.source, 'commit:loadGameFromSlot')
    return assertBoatGameRestore(payload, restore.payload)
  }
  assert.equal(trace.overflow, false)
  assert.deepEqual(trace.errors, [])
  return assertReforgeRestoreInput(trace, payload)
}

// Standalone 011 leaves the story at morning control. Its proof step belongs
// to a second context with its own event orders, never to the wedding trace.
function verifyPalaceCheckpoints(report, input, terminal, story, fresh) {
  const { engine } = report
  assert.equal(report.checks.terminalSave, 'passed', '011 terminal save failed')
  assert.deepEqual(verifyPalaceRestore(engine, story, input), report.checks.predecessorRestore)
  if (engine === 'game') {
    const save = story.saveCaptures.at(-1)
    const done = story.saveCompletions.at(-1)
    assert(
      save && done?.captureSeq === save.seq && done.order > save.order,
      '011 terminal save acknowledgement missing',
    )
    assert.deepEqual(report.checkpoint.captureProof, {
      inputOrder: save.order,
      acknowledgementOrder: done.order,
    })
    assertBoatGameSaveCapture(terminal, save.payload)
  }
  const restored = verifyPalaceRestore(engine, fresh, terminal)
  assert.deepEqual(report.persistence, { ...restored, freshContext: true })
  const [approach, leg, extra] = report.route.legs
  assert(
    approach?.phase === 'approach' && leg?.phase === 'fresh-morning-control' && !extra,
    '011 route legs differ',
  )
  const plan = fixedRoutePlan(engine, {
    id: 'morning-control',
    scene,
    start: [111, 78],
    holds: [['ArrowDown', 1]],
    completion: { scene, position: [111, 79], mode: 'ready' },
  })
  assert.deepEqual(leg.inputPlan, plan, '011 morning step plan differs')
  const { steps } = leg.replay
  const restoreOrder = engine === 'game' ? fresh.gameRestores[0].order : restored.order
  assert(
    steps.length === 1 &&
      restoreOrder < steps[0].order &&
      leg.startOrder < steps[0].order &&
      steps[0].order <= leg.endOrder,
    '011 morning step outside restored context',
  )
  assert.deepEqual(
    { ...leg.replay, steps: steps.map(({ order: _, ...step }) => step) },
    plan,
    '011 morning step differs',
  )
  assertConsecutiveRouteSteps(fresh, steps)
}

export async function readPalacePresentation(path, engine) {
  const directory = dirname(path)
  const journey = await readEvidenceArtifact(directory, { path: basename(path) })
  const report = journey.value
  assert.equal(report.engine, engine)
  assert.equal(report.fragment, '011')
  assert.equal(report.persistence.freshContext, true)
  assert.equal(report.contextTraces.length, 2)
  assert(report.presentation, `${engine} did not publish native presentation observations`)
  const [
    {
      artifacts: [predecessor, input],
    },
    presentation,
    terminal,
    ...traces
  ] = await Promise.all([
    readCheckpointInput(report.predecessor, engine, '010'),
    readEvidenceArtifact(directory, report.presentation),
    readEvidenceArtifact(directory, report.checkpoint),
    ...report.contextTraces.map((reference) =>
      engine === 'game'
        ? readEvidenceArtifact(directory, reference)
        : readLongEvidenceArtifact(directory, reference),
    ),
  ])
  assert.equal(predecessor.sha256, report.predecessor.reportSha256)
  const bound = [input, presentation, terminal, ...traces]
  for (const artifact of bound) assert.equal(artifact.binding.status, 'verified')
  assert.equal(presentation.value.engine, engine)
  verifyPalaceCheckpoints(report, input.value, terminal.value, traces[0].value, traces[1].value)
  return {
    report,
    presentation: presentation.value,
    trace: traces[0].value,
    fresh: traces[1].value,
    audio: observedAudio(engine, traces[0].value),
    originals: [journey, predecessor, ...bound].map(({ path, sha256, byteLength }) => ({
      path,
      sha256,
      byteLength,
    })),
  }
}

function assetOrdinal(value) {
  if (typeof value === 'number') return value
  const match = /\.(\d+)$/u.exec(value ?? '')
  return match ? Number(match[1]) : value
}

function observedAudio(engine, trace) {
  if (engine === 'game') {
    // A PAL command can be observed before and after its blocking dialogue clear.
    const commands = new Map(
      trace.events
        .filter(
          ({ kind, channel, actor, command }) =>
            kind === 'command' &&
            channel === 'trigger' &&
            actor === 348 &&
            audioOpcodes[command?.opcode],
        )
        .map((event) => [event.ip, event]),
    )
    return Array.from(commands.values(), ({ command, order, atMs }) => ({
      kind: audioOpcodes[command.opcode],
      asset: command.opcode === 0x77 ? null : command.operands[0],
      order,
      atMs,
    }))
  }
  return trace.causes.flatMap(({ phase, occurrence, order, atMs }) => {
    const command = occurrence?.command?.command
    if (
      phase !== 'leaf-completed' ||
      occurrence?.self?.entity !== 'e348' ||
      !Object.values(audioOpcodes).includes(command?.kind)
    )
      return []
    return [{ kind: command.kind, asset: assetOrdinal(command.asset) ?? null, order, atMs }]
  })
}

function castView(frame) {
  const view = frame.world
  if (!view || frame.intentionalMatte || frame.image?.black) return null
  const cast = view.cast.map(({ id, asset, frame: resourceFrame, position, facing, rect }) => {
    const isParty = id === 'party' || id.startsWith('party-member-') || id.startsWith('follower-')
    const [x, y, width, height] = rect
    // Game uses +4 for party blit. Reforge's existing asset contract uses +7.
    const blitY = frame.engine === 'reforge' && isParty ? y - 3 : y
    return {
      id,
      asset: assetOrdinal(asset),
      frame: id === 'e391' ? null : resourceFrame,
      position,
      facing,
      rect: [x, blitY, width, height],
    }
  })
  const [cameraX, cameraY] = view.camera
  const cover = view.cover.filter(({ rect: [x, y, width, height] }) =>
    cast.some(
      ({ rect: [left, top, spriteWidth, spriteHeight] }) =>
        left < cameraX + x + width &&
        left + spriteWidth > cameraX + x &&
        top < cameraY + y + height &&
        top + spriteHeight > cameraY + y,
    ),
  )
  return {
    scene: view.scene,
    map: view.map,
    camera: view.camera,
    ambience: view.ambience,
    cast,
    // Game can submit the same opaque tile from more than one sprite's scan.
    cover: [
      ...new Set(cover.map(({ tile, rect, depth }) => JSON.stringify([tile, ...rect, depth]))),
    ].sort(),
  }
}

function layoutInk(ink) {
  return ink
    .filter(([kind]) => kind !== 'cursor')
    .map(([kind, content, ...coords]) => ({
      kind,
      content:
        kind === 'portrait' ? assetOrdinal(content) : normalize(content).replace(/[∶：:]$/u, ''),
      coords:
        kind === 'portrait'
          ? [Math.round(coords[0]), Math.round(coords[1]), ...coords.slice(2)]
          : coords,
    }))
    .sort(
      (left, right) =>
        left.coords[1] - right.coords[1] ||
        left.coords[0] - right.coords[0] ||
        left.kind.localeCompare(right.kind),
    )
}

export function inspectPalacePresentation(archive, groups, locale) {
  const { frames, media, pixels, errors, width, height } = archive
  assert.deepEqual([width, height], [64, 40], 'invalid palace sample dimensions')
  assertDialogueCursors(archive)
  const issues = [...errors]
  const add = (issue, details = {}) => issues.push({ issue, ...details })
  if (archive.overflow) add('native-frame-overflow')
  if (!frames.length) add('missing-native-output')
  const palette = pixels.map((bytes) => {
    const data = Buffer.from(bytes, 'base64')
    assert.equal(data.length, width * height, 'invalid sampled image shape')
    return {
      black: data.every((value) => value <= 2),
      maximum: data.reduce((max, value) => Math.max(max, value), 0),
      textured: data.some((value) => value !== data[0]),
      luminance: data.reduce((sum, value) => sum + value, 0) / data.length,
    }
  })
  const blackoutText = rowsText(
    groups.find(({ rows }) => rows.some(({ ip }) => ip === blackoutNarrationIp)).rows,
  )
  const rows = frames.map((row, i) => {
    const previous = frames[i - 1]
    assert(row.id === i && Number.isFinite(row.atMs) && (!previous || row.atMs >= previous.atMs))
    const {
      world = null,
      slots,
      marks,
      image,
      backdropImage: backdrop,
    } = compositeSamples(row, archive, palette)
    const intentionalMatte =
      row.effects.blackHold &&
      !!backdrop?.black &&
      slots.every((slot) => slot.slot === 'center' && blackoutText.startsWith(slotText(slot)))
    return {
      ...row,
      engine: archive.engine,
      world,
      slots,
      ink: marks,
      image,
      backdrop,
      intentionalMatte,
    }
  })
  const firstWrongMap = rows.find(
    ({ world }) => world && (world.scene !== scene || world.map !== map),
  )
  if (firstWrongMap)
    add('wrong-native-map', { frame: firstWrongMap.id, actual: firstWrongMap.world })
  const missing = rows.find((row) => !row.image.black && !row.world && !row.intentionalMatte)
  if (missing) add('visible-frame-without-world-proof', { frame: missing.id, atMs: missing.atMs })
  const dialogue = rows.find((row) => row.painted && row.dialogue === null)
  if (dialogue) add('unobserved-dialogue-layer', { frame: dialogue.id, atMs: dialogue.atMs })
  const missingSprite = rows.find(
    (row) =>
      row.painted &&
      row.world.cast.some(
        ({ asset, frame, frameResourceId, facing, rect }) =>
          asset === undefined ||
          frame === null ||
          frameResourceId == null ||
          !facing ||
          rect.length !== 4 ||
          !rect.every(Number.isFinite),
      ),
  )
  if (missingSprite)
    add('unobserved-sprite-pose', { frame: missingSprite.id, view: castView(missingSprite) })
  const cueDraws = rows.map(({ atMs, id, slots }) => ({ scene, atMs, id, slots }))
  const cueProof = compareRenderedDialogue(cueDraws, groups, locale)
  const cues = (cueProof.checked ?? []).map((group) => {
    const expected = rowsText(group.rows)
    const start = rows.findIndex(({ atMs }) => atMs === group.firstComplete?.atMs)
    let end = start
    while (end >= 0 && rows[end]?.slots.some((slot) => slotText(slot) === expected)) end++
    // A retained slot can span the typing of the following cue. Coordinate
    // comparison uses each drawn hold of the same actual text composition.
    const sameText = ({ slots }) => isDeepStrictEqual(slots, rows[start].slots)
    const layoutDraws =
      start < 0
        ? []
        : drawChanges(rows.slice(start, end).filter(sameText), ({ ink }) => layoutInk(ink))
    return {
      ...group,
      start,
      end,
      layout: layoutDraws.map(({ value }) => value),
      layoutFrames: layoutDraws.map(({ frame }) => frame),
    }
  })
  issues.push(...cueProof.findings)
  for (const {
    start,
    end,
    rows: [cue],
  } of cues) {
    if (start < 0) continue
    if (!rows[start].ink.some(([kind]) => kind === 'text'))
      add('missing-native-dialogue-geometry', { cue: cue.id, frame: start })
    const blank = rows.slice(start, end).find(({ backdrop, world, effects, intentionalMatte }) => {
      if (intentionalMatte) return false
      if (effects.held && effects.paletteFade !== null && world) return false
      return !backdrop?.textured || backdrop.black || !world
    })
    if (blank)
      add('dialogue-background-missing', { cue: cue.id, frame: blank.id, atMs: blank.atMs })
  }
  const lastEvening = cues.find(({ rows }) => rows[0].ip === 4722)
  const overnight = cues.find(({ rows }) => rows[0].ip === blackoutNarrationIp)
  const nightFrames = rows
    .slice(lastEvening.start, overnight.start)
    .filter(
      ({ painted, world, effects, backdrop }) =>
        painted &&
        world.ambience === 'night' &&
        !effects.held &&
        !effects.blackHold &&
        backdrop?.textured,
    )
  const nightStart = nightFrames[0]
  const nightEnd = nightFrames.at(-1)
  const evening = nightStart && {
    firstFrame: nightStart.id,
    lastFrame: nightEnd.id,
    lengthMs: nightEnd.atMs - nightStart.atMs,
    initialLight: nightStart.backdrop.luminance,
    finalLight: nightEnd.backdrop.luminance,
  }
  if (!evening || evening.lengthMs < 2900 || evening.initialLight - evening.finalLight < 5)
    add('night-palette-ramp-missing', { actual: evening ?? null })
  const lingering = nightFrames.find((row) => row.slots.length || row.ink.length)
  if (lingering)
    add('evening-dialogue-left-on-palette-ramp', { frame: lingering.id, slots: lingering.slots })
  const obscured = (row) => row.image.black || row.intentionalMatte
  const reveals = rows.flatMap((row, i) => {
    if (!i || obscured(row) || !obscured(rows[i - 1])) return []
    let previous = i - 1
    while (previous >= 0 && obscured(rows[previous])) previous--
    return [
      {
        from: rows[previous]?.id ?? null,
        through: row.id,
        atMs: row.atMs,
        view: castView(row),
        effect: row.effects,
        blackForMs: row.atMs - (rows[previous + 1]?.atMs ?? row.atMs),
      },
    ]
  })
  const flameFrames = [
    ...new Set(
      rows.flatMap(
        ({ world }) =>
          world?.cast.filter(({ id }) => id === 'e391').map(({ frame }) => frame) ?? [],
      ),
    ),
  ].sort()
  if (!isDeepStrictEqual(flameFrames, [0, 1, 2, 3]))
    add('unproved-palace-flame-animation', { actual: flameFrames })
  const dawn = reveals[1]
  if (reveals.length !== 3) add('unaccounted-palace-reveal', { actual: reveals.length })
  else if (dawn.effect.dither === null || dawn.effect.dither <= 0)
    add('world-revealed-before-morning-dither', { frame: dawn.through, effect: dawn.effect })
  const end = rows.at(-1)
  if (!end?.painted || end?.slots.length || end?.image.black)
    add('morning-control-visible-output-missing', { last: end })
  if (media.length) {
    const gap = media.find(
      (row, i) =>
        !rows[row.native] ||
        !palette[row.pixels] ||
        (i > 0 &&
          (row.captureFrame !== media[i - 1].captureFrame + 1 || row.native < media[i - 1].native)),
    )
    if (gap) add('capture-submissions-out-of-order', { frame: gap.captureFrame })
  }
  return { issues, cues, rows, reveals, evening, mediaFrames: media.length }
}

function compareViews(game, reforge, label, extraGameFrame) {
  const expected = drawChanges(game, castView).filter(({ frame }) => frame !== extraGameFrame)
  const actual = drawChanges(reforge, castView)
  const difference = expected.findIndex(
    ({ value }, i) => !isDeepStrictEqual(value, actual[i]?.value),
  )
  if (difference < 0 && expected.length === actual.length) return null
  const at = difference < 0 ? expected.length : difference
  return {
    issue: 'different-drawn-world-sequence',
    cue: label,
    index: at,
    expectedViews: expected.length,
    actualViews: actual.length,
    game: expected[at]?.value ?? null,
    reforge: actual[at]?.value ?? null,
    gameFrame: expected[at]?.frame,
    reforgeFrame: actual[at]?.frame,
  }
}

const weddingCamera = [1024, 1024]
const xiaoyao = { scene, entity: 'e344' }
const startingXiaoyao = {
  id: 'e344',
  asset: 2,
  position: [1184, 1184],
  facing: 'right',
  frame: 9,
  rect: [1173, 1141, 22, 50],
}
const firstWeddingStep = {
  ...startingXiaoyao,
  position: [1188, 1182],
  facing: 'up',
  frame: 7,
  rect: [1177, 1139, 22, 50],
}
const witnessView = (frame) =>
  castView({ ...frame, intentionalMatte: false, image: { ...frame.image, black: false } })
const weddingPose = (row) => witnessView(row)?.cast.find(({ id }) => id === 'e344')

function weddingOpening(side, origin) {
  const window = side.rows.filter((row) => row.atMs >= origin)
  const first = window[0]
  const light = window.find((row) => row.image.maximum > 0)
  const move = window.find((row) => !isDeepStrictEqual(weddingPose(row), startingXiaoyao))
  assert(
    first && light && move,
    'missing prepared wedding world, actual first pixels or first step',
  )
  assert(first.id < move.id && first.id < light.id, 'first wedding draw must prepare the idle pose')
  assert.deepEqual(weddingPose(move), firstWeddingStep, 'wrong first wedding step pose')
  const early = window.filter(
    (row) => row.id <= Math.max(light.id, move.id, side.reveals[0].through),
  )
  const invariantView = (row) => {
    const view = witnessView(row)
    return view && { ...view, cast: view.cast.filter(({ id }) => id !== 'e344') }
  }
  const composition = invariantView(first)
  assert(
    isDeepStrictEqual(composition?.camera, weddingCamera) &&
      composition?.scene === scene &&
      composition?.map === map &&
      early.every(
        (row, i) =>
          row.painted &&
          !row.effects.held &&
          (!row.intentionalMatte || row.image.maximum === 0) &&
          !row.slots.length &&
          !row.ink.length &&
          isDeepStrictEqual(invariantView(row), composition) &&
          isDeepStrictEqual(
            weddingPose(row),
            row.id < move.id ? startingXiaoyao : firstWeddingStep,
          ) &&
          (!i ||
            (row.atMs - early[i - 1].atMs <= 36 &&
              row.image.maximum >= early[i - 1].image.maximum)),
      ),
    'unbound wedding pixels, camera, cast, cover or early setup',
  )
  return { first, light, move, composition, early }
}

function weddingSpriteResource(trace, row) {
  const actor = row.world.cast.find(({ id }) => id === 'e344')
  const resource = trace.resources.find(({ order }) => order === actor.frameResourceId)
  assert(
    resource?.kind === 'sprite-frame' &&
      resource.width === 22 &&
      resource.height === 50 &&
      resource.pixels.length === 1100 &&
      resource.opaque.length === 1100,
    'missing indexed resource for the actual e344 wedding draw',
  )
  return [resource.pixels, resource.opaque]
}

export function proveWeddingReveal(
  game,
  reforge,
  gameTrace,
  reforgeTrace,
  commands,
  originalActor,
) {
  const same = isDeepStrictEqual
  assert.deepEqual(
    [
      originalActor.id,
      originalActor.autoLabel,
      originalActor.x,
      originalActor.y,
      originalActor.spriteNum,
      originalActor.direction,
      originalActor.currentFrameNum,
      commands[5604].opcode,
      ...commands[5604].operands,
    ],
    [344, 'L_5604', 1184, 1184, 2, 3, 0, 0x11, 38, 73, 0],
    'original wedding setup or slow-step source changed',
  )
  const gameCall = (ip) =>
    gameTrace.events.filter(
      (event) =>
        event.kind === 'command' &&
        event.scene === scene &&
        event.channel === 'trigger' &&
        event.actor === 348 &&
        event.ip === ip &&
        same(event.command, commands[ip]),
    )
  const arms = gameCall(4616)
  const fades = gameCall(4621)
  const [arm] = arms
  const [fade] = fades
  assert(
    arms.length === 1 &&
      fades.length === 1 &&
      same(arm.command.operands, [344, 1, 0]) &&
      arm.command.opcode === 0x49 &&
      fade.command.opcode === 0x93 &&
      same(fade.command.operands, [1, 0, 0]) &&
      arm.order < fade.order &&
      arm.sceneVisit === fade.sceneVisit &&
      arm.tick === fade.tick &&
      Number.isInteger(fade.tick),
    'Game wedding reveal detached from its native trigger and auto activation',
  )
  const nativeGame = gameTrace.events.find(
    (draw) =>
      draw.kind === 'world-draw' &&
      draw.sceneVisit === fade.sceneVisit &&
      draw.scene === scene &&
      draw.cursor?.owner === 348 &&
      draw.cursor.ip === 4621 &&
      draw.order > fade.order &&
      draw.tick === fade.tick,
  )
  const g = weddingOpening(game, fade.atMs)
  const lateStep = fade.tick % 2 === 0
  const nominalStep = lateStep ? 200 : 100
  // SceneFade updates the NPC on the world tick. The palette and the final canvas
  // are sampled separately, so that tick can still be the last fully black draw.
  const lastBlackStep =
    g.move.id + 1 === g.light.id &&
    g.move.backdrop?.maximum === 0 &&
    g.move.image.maximum === 0 &&
    same(weddingPose(g.light), firstWeddingStep)
  assert(
    nativeGame &&
      g.first.atMs >= nativeGame.atMs &&
      g.early.every((row) => row.atMs <= nativeGame.throughAtMs && row.effects.caller === 4621) &&
      same([nativeGame.camera.x, nativeGame.camera.y], weddingCamera) &&
      g.first.atMs - fade.atMs <= 36 &&
      Math.abs(g.light.atMs - fade.atMs - 100) <= 36 &&
      Math.abs(g.move.atMs - fade.atMs - nominalStep) <= 36 &&
      g.light.id === game.reveals[0].through &&
      g.light.backdrop?.maximum === g.light.image.maximum &&
      g.light.image.maximum <= 255 >> 6 &&
      (lateStep ? g.light.id < g.move.id : g.light.id === g.move.id || lastBlackStep),
    'Game first visible pose contradicts the original slow-step tick parity',
  )

  const root = reforgeTrace.causes.find(
    (row) =>
      row.phase === 'run-started' &&
      row.author?.scene === scene &&
      row.author.entity === 'e348' &&
      row.author.channel === 'trigger' &&
      row.author.behavior === 'default',
  )
  const owns = (row) => root && row.runId === root.runId && row.sceneVisit === root.sceneVisit
  const matchingCues = reforgeTrace.causes.filter(
    (row) =>
      owns(row) &&
      row.phase === 'command' &&
      row.occurrence?.command?.kind === 'sceneTimeline' &&
      row.occurrence.path.length === 2 &&
      row.occurrence.path[0] === 'initial' &&
      same(
        row.occurrence.command.cues.slice(0, 2).map(({ track, atMs }) => [track, atMs]),
        [
          ['xiaoyao', 100],
          ['reveal', 100],
        ],
      ),
  )
  assert.equal(matchingCues.length, 1, 'expected one foreground wedding timeline')
  const [cue] = matchingCues
  const [stepCue, fadeCue] = cue.occurrence.command.cues
  const startStep = reforgeTrace.causes.find(
    (row) =>
      owns(row) &&
      row.phase === 'leaf-completed' &&
      same(row.occurrence?.path, [
        ...cue.occurrence.path,
        'tracks',
        'xiaoyao',
        'cues',
        0,
        'body',
        1,
      ]),
  )
  const expected = [
    { kind: 'setEntityFacing', facing: 'up', target: xiaoyao },
    { kind: 'nudgeEntity', dx: 4, dy: -2, target: xiaoyao },
    { kind: 'animEntity', target: xiaoyao },
  ]
  assert(
    startStep &&
      cue.order > root.order &&
      startStep.order > cue.order &&
      stepCue?.atMs === 100 &&
      fadeCue?.atMs === 100 &&
      same(
        stepCue.body.map(({ command }) => command),
        expected,
      ) &&
      same(
        fadeCue.body.map(({ command }) => command),
        [{ kind: 'fade', dir: 'in', ms: 6300 }],
      ) &&
      same(startStep.occurrence.command.command, expected[1]) &&
      startStep.clock.now >= cue.clock.now + 100 &&
      startStep.clock.now <= cue.clock.now + 135 &&
      !reforgeTrace.causes.some(
        (row) =>
          row.phase === 'run-started' &&
          row.sceneVisit === root.sceneVisit &&
          row.author?.entity === 'e344' &&
          row.author.channel === 'auto',
      ),
    'Reforge wedding first step detached from the same foreground cue as the fade',
  )
  const r = weddingOpening(reforge, cue.atMs)
  const draw = (row) => reforgeTrace.worldRenders.findLast((event) => event.atMs <= row.atMs)
  const nativeStep = draw(r.move)
  const nativeLight = draw(r.light)
  const comparablyVisible = reforge.rows[reforge.reveals[0].through]
  assert(
    r.move.id < r.light.id &&
      r.light.id <= comparablyVisible.id &&
      r.move.image.maximum === 0 &&
      r.move.effects.paletteFade === 1 &&
      r.light.effects.paletteFade > 0 &&
      r.light.effects.paletteFade < 1 &&
      nativeStep?.order > startStep.order &&
      same(nativeStep.causalFrame, startStep.clock) &&
      nativeLight?.causalFrame?.frameId === nativeStep.causalFrame.frameId + 1 &&
      r.early
        .map(draw)
        .every(
          (event) =>
            event?.scene === scene &&
            event.sceneVisit === root.sceneVisit &&
            same([event.view.camera.x, event.view.camera.y], weddingCamera),
        ) &&
      same(g.composition, r.composition),
    'wedding reveal not bound to its first actual frame and complete paired composition',
  )
  const originalFrames = {
    9: weddingSpriteResource(gameTrace, g.first),
    7: weddingSpriteResource(gameTrace, g.move),
  }
  for (const [opening, trace] of [
    [g, gameTrace],
    [r, reforgeTrace],
  ])
    assert(
      opening.early.every((row) =>
        same(weddingSpriteResource(trace, row), originalFrames[weddingPose(row).frame]),
      ),
      'wrong actual e344 sprite resource on the first wedding beats',
    )
  return {
    gameFade: fade.order,
    gameTick: fade.tick,
    gameFirstLight: g.light.id,
    gameFirstStep: g.move.id,
    reforgeCue: cue.order,
    reforgeStep: startStep.order,
    reforgeFirstLight: r.light.id,
    extraGameFrame: lateStep ? g.light.id : null,
  }
}

export function comparePalaceWorld(game, reforge, begins = [0, 0], wedding) {
  const issues = []
  if (game.reveals.length !== reforge.reveals.length)
    issues.push({
      issue: 'different-number-of-visible-reveals',
      game: game.reveals,
      reforge: reforge.reveals,
    })
  else
    for (const [index, before] of game.reveals.entries()) {
      const after = reforge.reveals[index]
      const nativeWeddingPrefix =
        index === 0 &&
        wedding?.extraGameFrame === before.through &&
        wedding.gameFirstLight === before.through
      if (!nativeWeddingPrefix && !isDeepStrictEqual(before.view, after.view))
        issues.push({ issue: 'different-first-visible-frame', index, game: before, reforge: after })
    }

  // Between successive matching lines, compare the actual order of world states.
  // Render cadence may repeat a pose. Repeating frames does not hide an extra pose.
  let gameStart = game.rows.findIndex(({ atMs }) => atMs >= begins[0])
  let reforgeStart = reforge.rows.findIndex(({ atMs }) => atMs >= begins[1])
  assert(gameStart >= 0 && reforgeStart >= 0, 'native trigger must precede the first complete page')
  for (const [index, expected] of game.cues.entries()) {
    const actual = reforge.cues[index]
    const cue = expected.rows[0].id
    if (expected.start >= 0 && actual?.start >= 0) {
      if (!isDeepStrictEqual(expected.layout, actual.layout)) {
        const firstDifferent = expected.layout.findIndex(
          (draw, i) => !isDeepStrictEqual(draw, actual.layout[i]),
        )
        const at = firstDifferent < 0 ? expected.layout.length : firstDifferent
        issues.push({
          issue: 'different-actual-dialogue-layout',
          cue,
          game: expected.layout,
          reforge: actual.layout,
          gameFrame: expected.layoutFrames[at],
          reforgeFrame: actual.layoutFrames[at],
        })
      }
      const difference = compareViews(
        game.rows.slice(gameStart, expected.start + 1),
        reforge.rows.slice(reforgeStart, actual.start + 1),
        cue,
        cue === 'dlg.1728' ? wedding?.extraGameFrame : undefined,
      )
      if (difference) issues.push(difference)
      gameStart = expected.start
      reforgeStart = actual.start
    }
  }
  const ending = compareViews(
    game.rows.slice(gameStart),
    reforge.rows.slice(reforgeStart),
    'morning-control',
  )
  if (ending) issues.push(ending)
  return issues
}

function routePositions({ route: { legs }, engine }) {
  const pixel = ([x, y]) => (engine === 'game' ? [x, y] : [16 * (x - y), 8 * (x + y)])
  return legs.map(({ replay }) => ({
    id: replay.id,
    moves: replay.steps.map(({ key, from, to }) => [key, pixel(from), pixel(to)]),
    end: {
      scene: replay.completion.scene,
      where: pixel(replay.completion.position),
      mode: replay.completion.mode,
    },
  }))
}

const weddingSources = [
  'data/extracted/events/all.json',
  'data/extracted/data/scene/20.json',
  'projects/pal/content/locale.json',
]
const blackoutPalette = 'data/extracted/data/palette/0.json'

function readWeddingSources() {
  return Promise.all(
    weddingSources.map((path) => readFile(resolve(repoRoot, path), 'utf8').then(JSON.parse)),
  )
}

function readPalaceRecordings(gamePath, reforgePath) {
  return Promise.all([
    readPalacePresentation(gamePath, 'game'),
    readPalacePresentation(reforgePath, 'reforge'),
  ])
}

export async function comparePalaceOvernight(gamePath, reforgePath) {
  const [source, recordings] = await Promise.all([
    readWeddingSources(),
    readPalaceRecordings(gamePath, reforgePath),
  ])
  return comparePalaceJourneys(source, ...recordings)
}

export async function recomparePalaceOvernight(gamePath, reforgePath) {
  const recordings = await readPalaceRecordings(gamePath, reforgePath)
  const capture = recordings.every(({ report }) => report.profile === 'capture')
  return recompareBoundStory({
    root: repoRoot,
    fragment: '011',
    verifierModule: import.meta.url,
    recordings: recordings.map(bindPresentationRecording),
    semanticPaths: [...weddingSources, ...(capture ? [blackoutPalette] : [])],
    scope: '011 native palace arrival, wedding, overnight and terminal restore observations.',
    compare: async () => comparePalaceJourneys(await readWeddingSources(), ...recordings),
  })
}

function observedPalaceSide({ report, presentation, trace, files }, profile) {
  assert.equal(report.profile, profile)
  assert.equal(report.fragment, '011')
  assert.equal(report.endWorld.controlReturned, true)
  assert.equal(presentation.engine, report.engine)
  return {
    report,
    presentation,
    trace,
    originals: files,
    audio: observedAudio(report.engine, trace),
  }
}

async function compareObservedPalacePair(sides, profile) {
  assert.deepEqual(
    sides.map(({ report }) => report.engine),
    ['game', 'reforge'],
  )
  const [game, reforge] = sides.map((side) => observedPalaceSide(side, profile))
  return comparePalaceJourneys(await readWeddingSources(), game, reforge)
}

export function compareContinuousPalaceOvernight(sides) {
  return compareObservedPalacePair(sides, 'continuous')
}

export function compareDiagnosticPalacePair(sides) {
  return compareObservedPalacePair(sides, 'continuous-diagnostic')
}

export async function compareDiagnosticPalaceOvernight(gamePath, side) {
  const [sources, game] = await Promise.all([
    readWeddingSources(),
    readPalacePresentation(gamePath, 'game'),
  ])
  assert.equal(side.report.engine, 'reforge')
  const [approach, restoreWalk, extra] = game.report.route.legs
  assert(
    approach.phase === 'approach' &&
      restoreWalk?.phase === 'fresh-morning-control' &&
      restoreWalk.replay.id === 'morning-control' &&
      !extra,
    'Game 011 has an unclassified route leg',
  )
  const [step, extraStep] = restoreWalk.replay.steps
  const [restore, extraRestore] = game.fresh.gameRestores
  const move = game.fresh.events.find(
    (row) => row.order === step?.order && row.id === 'party' && row.scene === step.scene,
  )
  assert(
    step &&
      !extraStep &&
      restore &&
      !extraRestore &&
      restore.order < step.order &&
      move?.source === step.source &&
      move.kind === 'actor',
    'Game morning control step is not in its fresh restore trace',
  )
  assert.deepEqual([move.before.position, move.state.position], [step.from, step.to])
  const story = {
    ...game,
    report: { ...game.report, route: { ...game.report.route, legs: [approach] } },
  }
  return comparePalaceJourneys(sources, story, observedPalaceSide(side, 'continuous-diagnostic'))
}

async function comparePalaceJourneys([original, originalScene, locale], game, reforge) {
  assert.equal(
    game.report.revision,
    reforge.report.revision,
    '011 sides need the same candidate base',
  )
  const groups = sourceDialogueGroups(original.segments[0].commands, [
    { scene, first: 4415, last: 4777, initialSlot: 'top' },
  ])
  const sides = [
    inspectPalacePresentation(game.presentation, groups, {}),
    inspectPalacePresentation(reforge.presentation, groups, locale),
  ]
  let wedding
  let weddingFinding
  try {
    wedding = proveWeddingReveal(
      sides[0],
      sides[1],
      game.trace,
      reforge.trace,
      original.segments[0].commands,
      originalScene.eventObjects.find(({ id }) => id === 344),
    )
  } catch (error) {
    weddingFinding = { issue: 'wedding-reveal-without-native-phase-proof', reason: error.message }
  }
  const findings = [
    ...(weddingFinding ? [weddingFinding] : []),
    ...sides[0].issues.map((issue) => ({ engine: 'game', ...issue })),
    ...sides[1].issues.map((issue) => ({ engine: 'reforge', ...issue })),
    ...comparePalaceWorld(
      ...sides,
      [game.report, reforge.report].map(({ storyBounds }) => storyBounds?.startAtMs ?? 0),
      wedding,
    ),
  ]
  for (const { report, trace } of [game, reforge]) {
    const approach = report.route.legs.find(({ phase }) => phase === 'approach')
    const gait = standingInputFinding(approach, trace.inputs, report.approachGait, 0)
    if (gait) findings.push({ engine: report.engine, ...gait })
    if (
      report.status !== 'passed' ||
      report.route.status !== 'passed' ||
      (!['continuous', 'continuous-diagnostic'].includes(report.profile) &&
        report.checks.terminalRestore !== 'passed')
    ) {
      findings.push({
        issue: 'native-journey-not-passed',
        engine: report.engine,
        status: report.status,
      })
    }
  }
  if (!isDeepStrictEqual(routePositions(game.report), routePositions(reforge.report))) {
    findings.push({
      issue: 'different-committed-route',
      game: routePositions(game.report),
      reforge: routePositions(reforge.report),
    })
  }
  const audioCues = ({ audio }) => audio.map(({ kind, asset }) => [kind, asset])
  if (!game.audio.length || !isDeepStrictEqual(audioCues(game), audioCues(reforge)))
    findings.push({
      issue: 'different-scripted-audio-cues',
      game: game.audio,
      reforge: reforge.audio,
    })
  const recordings = [game, reforge].map(({ report, originals, audio }, index) => ({
    engine: report.engine,
    originals,
    frames: sides[index].rows.length,
    mediaFrames: sides[index].mediaFrames,
    reveals: sides[index].reveals,
    evening: sides[index].evening,
    audio,
    cues: sides[index].cues,
  }))
  if (
    !findings.length &&
    [game.report, reforge.report].every(({ profile }) => profile === 'capture')
  ) {
    const palettePath = blackoutPalette
    const bytes = await readFile(resolve(repoRoot, palettePath))
    const expected = JSON.parse(bytes).colors[0x2d]
    await Promise.all(
      [game, reforge].map(async ({ report, presentation }, index) => {
        const video = resolve(
          dirname(recordings[index].originals[0].path),
          basename(report.media.video.path),
        )
        assert.equal(sha256(await readFile(video)), report.media.video.sha256)
        const window = blackoutNarrationWindow(
          sides[index].cues,
          presentation,
          report.media.browser.startedAt,
        )
        const color = await checkBlackoutNarrationColor(video, window, expected)
        recordings[index].blackoutNarration = {
          window,
          color,
          palette: { path: palettePath, sha256: sha256(bytes) },
        }
      }),
    )
    for (const side of recordings) {
      const { color } = side.blackoutNarration
      if (color.status !== 'passed')
        findings.push({ issue: color.status, engine: side.engine, color })
    }
  }
  return {
    status: findings.length ? 'needs-review' : 'passed',
    source: { scene, script: [4415, 4777], dialogueGroups: groups.length },
    recordings,
    wedding,
    findings,
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const [game, reforge, output] = process.argv.slice(2).map((name) => resolve(name))
  assert(
    game && reforge && output,
    'usage: palace-overnight-compare GAME_REPORT REFORGE_REPORT OUTPUT',
  )
  const result = await comparePalaceOvernight(game, reforge)
  await writeFile(output, `${JSON.stringify(result, null, 2)}\n`, { flag: 'wx' })
  console.log(`011 ${result.status} with ${result.findings.length} findings`)
  if (result.status !== 'passed') process.exitCode = 1
}
