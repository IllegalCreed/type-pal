import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { isDeepStrictEqual as equal } from 'node:util'
import { assertActorRecording } from './actor-recording-contract.mjs'
import { assertBoatGameSaveCapture } from './boat-game-save-domain.mjs'
import { repoRoot } from './browser-journey.mjs'
import { committedRouteReceipt } from './committed-route.mjs'
import { continuousGrid } from './continuous-route.mjs'
import { verifyDialoguePresentation } from './dialogue-presentation-contract.mjs'
import { readCheckpointInput, readEvidenceArtifact } from './evidence-artifact.mjs'
import { assertDependencyClosure, recordingDependencies } from './evidence-dependencies.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { assertInputLedger } from './input-ledger.mjs'
import { readLongEvidenceArtifact } from './long-evidence.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import {
  aftermathLookPose,
  confirmedCue,
  inspectAftermathApproach,
  inspectAftermathLook,
  leaf,
  motionCadence,
} from './palace-farewell-aftermath.mjs'
import {
  bindDraws,
  drawingRows,
  ordinal,
  overlaps,
  properPartyAnchor,
  recordDrawResource,
  sourceTrack,
  verifyDrawResources,
  witness,
} from './palace-farewell-frames.mjs'
import {
  PALACE_AFTERMATH_END,
  PALACE_FAREWELL_END,
  PALACE_FAREWELL_ENTRY,
  PALACE_FAREWELL_FRESH,
  PALACE_FAREWELL_LEGS,
  PALACE_FAREWELL_START,
} from './palace-farewell-route.mjs'
import {
  compareRenderedDialogue,
  renderedLabel,
  sourceDialogueGroups,
} from './rendered-dialogue-comparison.mjs'
import { verifyLakeMotion } from './return-to-inn-lake.mjs'
import { requireSceneTransferCoverage } from './scene-handoff.mjs'
import {
  actorPose,
  compact,
  crew,
  foot as point,
  sprite as priorActor,
  vector as shape,
  caption as slotHasInk,
} from './story-world-frames.mjs'

const fragment = '020'
const scenes = ['s019', 's020', 's019']
const boot = { ...PALACE_FAREWELL_START, controlReturned: true }
const terminal = { ...PALACE_FAREWELL_END, controlReturned: true }
const windows = [
  ['aftermath', 's020', 4972, 4975],
  ['aftermath', 's020', 5004, 5012],
  ['last-wish', 's020', 4791, 4875],
  ['grave-farewell', 's019', 4918, 4947],
]
const legs = [...PALACE_FAREWELL_LEGS, PALACE_FAREWELL_FRESH]
const read = async (name) => JSON.parse(await readFile(resolve(repoRoot, name), 'utf8'))
const pin = ({ path, sha256, byteLength }) => ({ path, sha256, byteLength })
const text = (value) =>
  String(value ?? '')
    .replace(/\s/gu, '')
    .replace(/[∶：:]/gu, '：')
const speaker = (value) => text(value).replace(/：$/u, '') || null
const cursorInSlot = ([kind, _value, _x, y], slot) =>
  kind === 'cursor' && (slot === 'top' ? y < 100 : slot === 'bottom' && y >= 100)
function collector(engine) {
  const findings = new Map()
  return {
    findings,
    issue(issue, row, detail = {}) {
      const key = JSON.stringify([issue, row?.world?.scene, detail.id])
      if (!findings.has(key))
        findings.set(key, { engine, issue, frame: row?.id, atMs: row?.atMs, ...detail })
    },
  }
}

function outgoingFade(rows, revealIndex, id, issue) {
  const end = rows.findLastIndex((row, index) => index < revealIndex && row.image?.black)
  if (end < 0) return null
  let black = end
  while (black > 0 && rows[black - 1].image?.black) black--
  const start = rows.findLastIndex((row, index) => index < black && row.lit && !row.fading)
  if (start < 0) return null
  const reference = rows[start]
  const fading = rows.slice(start + 1, black).filter((row) => row.fading && row.image)
  const evidence = { start: reference.id, black: rows[black].id, frames: fading.length }
  const hasDialogue = reference.slots.some(slotHasInk)
  if (id === 'reframe-at-grave' && (!hasDialogue || !fading.length)) {
    issue('grave-dialogue-fade-was-not-observed', reference, { id, evidence })
    return evidence
  }
  if (!hasDialogue || !reference.backdrop || !fading.length) return evidence
  const foreground = [],
    background = []
  const image = reference.image.luma
  for (let index = 0; index < image.length; index++) {
    const delta = Math.abs(image[index] - reference.backdrop.luma[index])
    if (delta >= 24 && image[index] > 42) foreground.push(index)
    else if (delta <= 2 && image[index] > 30) background.push(index)
  }
  if (foreground.length < 4 || background.length < 20) {
    issue('unmeasurable-fade-composition', reference, {
      id,
      foreground: foreground.length,
      background: background.length,
    })
    return evidence
  }
  const sum = (luma, indices) => indices.reduce((total, index) => total + luma[index], 0)
  const fg = sum(image, foreground),
    bg = sum(image, background)
  const samples = fading
    .map((row) => ({
      row,
      inkFactor: sum(row.image.luma, foreground) / fg,
      worldFactor: sum(row.image.luma, background) / bg,
    }))
    .filter(({ worldFactor }) => worldFactor >= 0.12 && worldFactor <= 0.9)
  if (!samples.length) issue('missing-intermediate-composite-fade', reference, { id })
  const wrong = samples.find(
    ({ inkFactor, worldFactor }) => Math.abs(inkFactor - worldFactor) > 0.16,
  )
  if (wrong)
    issue('dialogue-and-world-faded-differently', wrong.row, {
      id,
      inkFactor: wrong.inkFactor,
      worldFactor: wrong.worldFactor,
    })
  return { ...evidence, samples: samples.length }
}

function graveReframeCast(row, engine) {
  const leader = priorActor(row, 'party'),
    follower = priorActor(row, 'party-member-1')
  const shapeOf = (actor) => [actor?.position, actor?.asset, actor?.frame, actor?.facing]
  return (
    equal(shapeOf(leader), [[1424, 376], 2, 6, engine === 'game' ? 'right' : 'up']) &&
    equal(shapeOf(follower), [[1408, 368], 3, 9, 'right'])
  )
}

export function inspectPalaceFarewellHandoffs(rows, issue, engine = 'game') {
  const transfers = requireSceneTransferCoverage(rows, scenes)
  if (transfers) issue(transfers.issue, null, transfers)
  const enter = rows.findIndex((row) => row.lit && row.world.scene === 's020')
  const returnAt = rows.findIndex(
    (row, index) => index > enter && row.lit && row.world.scene === 's019',
  )
  const graveBlack = rows.findIndex((row, index) => index > returnAt && row.image?.black)
  const reframe = rows.findIndex(
    (row, index) => index > graveBlack && row.lit && row.world.scene === 's019',
  )
  const boundaries = [
    ['enter-palace', enter, point(PALACE_FAREWELL_ENTRY.position), 'up', 77],
    // The original L_4913 and L_4925 place the two grave compositions.
    ['return-to-grave', returnAt, [1408, 352], 'right', 76],
    ['reframe-at-grave', reframe, [1424, 376], 'up', 76],
  ]
  if (enter < 1 || returnAt <= enter || graveBlack <= returnAt || reframe <= graveBlack)
    issue('missing-required-reveal', null, { enter, returnAt, graveBlack, reframe })
  return boundaries
    .filter(([, index]) => index > 0)
    .map(([id, index, position, facing, music]) => {
      const first = rows[index]
      const camera = [position[0] - 160, position[1] - 112]
      const leader = priorActor(first, 'party')
      if (
        !equal(first.world.camera, camera) ||
        !equal(leader?.position, position) ||
        (id === 'reframe-at-grave'
          ? !graveReframeCast(first, engine)
          : leader?.facing !== facing) ||
        ordinal(first.effects.music) !== music
      )
        issue('wrong-first-visible-composition', first, {
          id,
          expected: { camera, position, facing, music },
          actual: witness(first),
        })
      const later = rows.findIndex(
        (row, i) => i > index && row.lit && (!row.fading || row.world.scene !== first.world.scene),
      )
      const visible = rows.slice(index, later < 0 ? index + 1 : later + 1).filter((row) => row.lit)
      const source = rows.slice(0, index).findLast((row) => !row.image?.black && row.world)
      const black = rows.slice(0, index).findLast((row) => row.image?.black)
      if (!black || (source && black.id < source.id)) issue('missing-black-boundary', first, { id })
      for (const row of visible) {
        const view = witness(row)
        const start = witness(first)
        if (
          !equal(
            [view.scene, view.map, view.camera, view.music, view.cast],
            [start.scene, start.map, start.camera, start.music, start.cast],
          )
        )
          issue('visible-pose-changed-during-reveal', row, { id, expected: start, actual: view })
        if ((row.fading || row === first) && (row.slots.some(slotHasInk) || row.marks.length))
          issue('stale-dialogue-on-revealed-world', row, { id, actual: view })
      }
      return {
        id,
        source: witness(source),
        firstVisible: witness(first),
        black: witness(black),
        visibleFrames: visible.length,
        fadeOut: outgoingFade(rows, index, id, issue),
      }
    })
}

function inspectPages(rows, report, groups, locale, issue) {
  const { pages, engine } = report
  const survey = report.fragment.endsWith('-survey')
  const draws = rows
    .filter(({ world }) => world)
    .map(({ world, atMs, slots }) => ({ scene: world.scene, atMs, slots }))
  const raw = compareRenderedDialogue(draws, groups, locale)
  for (const finding of raw.findings)
    issue(
      finding.issue,
      rows.find((row) => row.atMs === finding.atMs),
      { id: finding.rows?.[0]?.id, finding },
    )
  if (pages.length !== groups.length)
    issue('wrong-page-count', null, { expected: groups.length, actual: pages.length })
  let last = -1
  return groups.flatMap((group, index) => {
    const { id, scene, slot, rows: lines, portrait, portraitLayout } = group
    const ids = lines.map((line) => line.id)
    const value = text(lines.map((line) => line.text).join(''))
    const page = pages[index]
    if (!page) return []
    const expectedSpeaker = group.speaker
    if (
      (!survey &&
        (page.id !== id || speaker(renderedLabel(locale, page.speaker)) !== expectedSpeaker)) ||
      page.scene !== scene ||
      page.style !== slot ||
      text(page.text) !== value ||
      ordinal(page.portrait ?? null) !== portrait ||
      (engine === 'game'
        ? (page.caller ?? page.ip) !== lines.at(-1).ip + 1
        : !equal(page.textIds, ids))
    )
      issue('wrong-confirmed-source-page', null, {
        id: ids[0],
        expected: { scene, slot, portrait, value },
        actual: page,
      })
    const isPage = (row, position) =>
      position > last &&
      row.lit &&
      row.world.scene === scene &&
      row.slots.some((draw) => draw.slot === slot && text(draw.lines.join('')) === value) &&
      (slot === 'center' || row.marks.some((mark) => cursorInSlot(mark, slot)))
    const at = survey
      ? rows.findIndex(isPage)
      : rows.findLastIndex(
          (row, position) =>
            row.atMs <= page.atMs &&
            row.atMs > (pages[index - 1]?.atMs ?? -1) &&
            isPage(row, position),
        )
    if (at < 0) {
      issue('missing-complete-actual-page', null, { id: ids[0] })
      return []
    }
    last = at
    const row = rows[at]
    const actual = row.slots.find(
      (draw) => draw.slot === slot && text(draw.lines.join('')) === value,
    )
    if (
      ordinal(actual.portrait) !== portrait ||
      actual.portraitLayout !== portraitLayout ||
      speaker(renderedLabel(locale, actual.speaker)) !== expectedSpeaker ||
      !equal(
        actual.lines.map(text),
        lines.map((line) => text(line.text)),
      ) ||
      (actual.ids && !equal(actual.ids, ids))
    )
      issue('wrong-rendered-page-rows-or-identity', row, { id: ids[0], expected: group, actual })
    const marks = row.marks.map(([kind, value, ...coordinates]) => [
      kind,
      kind === 'portrait' ? ordinal(value) : kind === 'cursor' ? null : text(value),
      ...coordinates.map(Math.round),
    ])
    const cursors = marks.filter(([kind]) => kind === 'cursor')
    if (
      cursors.length !== Number(slot !== 'center') ||
      cursors.some((mark) => !cursorInSlot(mark, slot))
    )
      issue('wrong-dialogue-confirmation-marker', row, { id: ids[0], cursors })
    return [
      {
        id,
        ids,
        frame: row.id,
        atMs: row.atMs,
        slot,
        marks: marks.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))),
        view: witness(row),
      },
    ]
  })
}

function verifyConfirmations(report, trace, issue) {
  const { pages, storyBounds } = report
  const inputs = trace.inputs.filter(
    ({ atMs, key }) =>
      key === 'Enter' && atMs >= storyBounds.startAtMs && atMs <= storyBounds.endAtMs,
  )
  if (inputs.length !== pages.length * 2)
    issue('wrong-number-of-native-dialogue-inputs', null, {
      actual: inputs.length,
      expected: pages.length * 2,
    })
  for (const [index, page] of pages.entries()) {
    const until = pages[index + 1]?.atMs ?? storyBounds.endAtMs
    const key = inputs.filter(({ atMs }) => atMs >= page.atMs && atMs < until)
    if (
      !equal(
        key.map(({ type }) => type),
        ['keydown', 'keyup'],
      ) ||
      key.some(({ repeat }) => repeat)
    )
      issue('wrong-native-page-confirmation', null, { id: `${page.id}/${index + 1}`, key })
  }
}

function inspectCauses(trace, engine, commands, issue) {
  const game = engine === 'game'
  const anchors = [
    ['enter-palace', 's019', 'e268', 4047],
    ['aftermath', 's020', 'e352', 4952],
    ['last-wish', 's020', 'e349', 4787],
    ['grave-farewell', 's019', null, 4917],
  ].map(([id, scene, actor, ip]) => {
    const matches = trace.causes.filter(
      (row) =>
        row.scene === scene &&
        (game
          ? row.phase === 'command' &&
            row.channel === 'trigger' &&
            row.ip === ip &&
            (!actor || row.actor === Number(actor.slice(1)))
          : row.phase === 'run-started' &&
            (actor
              ? row.author?.entity === actor && row.author?.channel === 'trigger'
              : row.author?.kind === 'scene-hook' &&
                row.author?.scene === scene &&
                row.author?.slot === 'onEnter' &&
                row.author?.hook === 'legacy-001')),
    )
    if (matches.length !== 1 || (game && !equal(matches[0]?.command, commands[ip])))
      issue('missing-or-wrong-native-story-caller', null, {
        id,
        scene,
        actor,
        ip,
        matches: matches.map(({ phase, order, atMs, author }) => ({ phase, order, atMs, author })),
      })
    const first = matches[0]
    return { id, scene, actor, ip, atMs: first?.atMs, order: first?.order, runId: first?.runId }
  })
  let previous = -1
  for (const anchor of anchors) {
    if (!(anchor.order > previous))
      issue('native-caller-out-of-order', null, { id: anchor.id, anchor })
    previous = anchor.order
  }
  return anchors
}

function inspectNativePresentationCues(trace, engine, commands, anchors, issue) {
  const game = engine === 'game'
  const cuts = [
    ['enter-palace', 's020', 4048],
    ['last-wish', 's019', 4910],
  ].map(([id, scene, ip]) => {
    const anchor = anchors.find((row) => row.id === id)
    const commandsInRun = trace.causes.filter(
      (row) =>
        row.runId === anchor.runId &&
        (game
          ? row.phase === 'command' && row.ip === ip && equal(row.command, commands[ip])
          : row.phase === 'leaf-completed' &&
            leaf(row)?.kind === 'loadScene' &&
            leaf(row).scene === scene),
    )
    if (commandsInRun.length !== 1)
      issue('missing-native-scene-transfer-command', null, { id, scene, ip })
    return { id, scene, atMs: commandsInRun[0]?.atMs, order: commandsInRun[0]?.order }
  })
  const activeRuns = new Set(anchors.flatMap(({ runId }) => (runId === undefined ? [] : [runId])))
  const played = new Map()
  for (const row of trace.causes) {
    if (!activeRuns.has(row.runId)) continue
    if (game && row.phase === 'command' && [0x43, 0x47, 0x77].includes(row.command?.opcode))
      played.set(`${row.runId}/${row.ip}`, {
        kind: row.command.opcode === 0x43 ? 'music' : 'other',
        asset: row.command.operands[0],
        atMs: row.atMs,
        order: row.order,
      })
    if (
      !game &&
      row.phase === 'leaf-completed' &&
      ['playMusic', 'playSound', 'stopMusic'].includes(leaf(row)?.kind)
    )
      played.set(row.order, {
        kind: leaf(row).kind === 'playMusic' ? 'music' : 'other',
        asset: ordinal(leaf(row).asset),
        atMs: row.atMs,
        order: row.order,
      })
  }
  const audio = [...played.values()]
  if (
    !equal(
      audio.map(({ kind, asset }) => [kind, asset]),
      [
        ['music', 33],
        ['music', 75],
        ['music', 76],
      ],
    )
  )
    issue('wrong-native-script-audio-cues', null, { actual: audio })
  return { cuts, audio }
}

function inspectGraveReframe(rows, pages, handoffs, trace, commands, engine, anchor, poses, issue) {
  const handoff = handoffs.find(({ id }) => id === 'reframe-at-grave')
  const reply = pages.find(({ ids }) => ids[0] === 'dlg.1834')
  if (!handoff || !reply) return null
  const id = handoff.id
  const first = rows.find(({ id }) => id === handoff.firstVisible.frame)
  const black = rows.find(({ id }) => id === handoff.fadeOut?.black)
  const inRun = trace.causes.filter(({ runId }) => runId === anchor.runId)
  const ips = [4927, 4928, 4936]
  assert.deepEqual(
    ips.map((ip) => [commands[ip].opcode, commands[ip].operands]),
    [
      [0x15, [2, 0, 0]],
      [0x15, [3, 0, 1]],
      [0x15, [1, 0, 0]],
    ],
  )
  const turns =
    engine === 'game'
      ? ips.map((ip) =>
          inRun.find(
            (row) =>
              row.phase === 'command' &&
              row.ip === ip &&
              equal(row.command, commands[ip]) &&
              !row.dialogue,
          ),
        )
      : ['up', 'right', 'left'].map((facing, index) =>
          inRun.find(
            (row) =>
              row.phase === 'command' &&
              leaf(row)?.kind === 'setPartyFacing' &&
              leaf(row).facing === facing &&
              leaf(row).member === (index === 1 ? 1 : undefined),
          ),
        )
  const visible = rows.filter((row) => row.id >= first.id && row.lit)
  const towardPartner = visible.find(
    (row) => row.id > reply.frame && priorActor(row, 'party')?.frame === 3,
  )
  const stable = visible.filter((row) => row.id < towardPartner?.id)
  const bad = stable.find((row) => !graveReframeCast(row, engine))
  const [leaderTurn, followerTurn, partnerTurn] = turns
  if (
    !leaderTurn ||
    !followerTurn ||
    !partnerTurn ||
    !(
      black?.atMs < leaderTurn.atMs &&
      leaderTurn.order < followerTurn.order &&
      followerTurn.atMs < first.atMs &&
      reply.atMs < partnerTurn.atMs &&
      partnerTurn.atMs <= towardPartner?.atMs
    ) ||
    bad ||
    !towardPartner ||
    towardPartner.slots.some(slotHasInk) ||
    towardPartner.marks.length ||
    !equal(
      [priorActor(towardPartner, 'party')?.position, priorActor(towardPartner, 'party')?.facing],
      [[1424, 376], 'left'],
    )
  ) {
    issue('wrong-grave-reframe-painted-cast-or-left-turn', bad ?? towardPartner ?? first, {
      id,
      first: witness(first),
      turn: witness(towardPartner),
      orders: turns.map((turn) => turn?.order),
    })
    return null
  }
  // Game's follower-facing opcode overwrites the shared heading after drawing frame 6 for the leader.
  for (const row of stable) {
    const leader = priorActor(row, 'party')
    poses.set(row.id, new Map([[leader.id, { ...actorPose(leader), facing: 'up' }]]))
  }
  return {
    first: witness(first),
    turn: witness(towardPartner),
    paintedHeading: 'up',
    sourceOrders: turns.map(({ order }) => order),
  }
}

const maskedSceneSetup = new Set([
  'setEntityState',
  'setMultiEntityState',
  'setEntityPos',
  'setEntityFacing',
  'setEntityFrame',
  'selectEntityBehavior',
  'setEntityTriggerActivation',
  'selectSceneHooks',
])

function inspectFrozenDialogueTails(
  rows,
  pages,
  handoffs,
  trace,
  commands,
  engine,
  anchors,
  issue,
) {
  const bounds = [
    ['return-to-grave', 'last-wish', 'dlg.1827', 4909, 4910],
    ['reframe-at-grave', 'grave-farewell', 'dlg.1831', 4924, 4925],
  ]
  const frozen = []
  const maskedOrders = new Set()
  for (const [id, caller, cue, fadeIp, nextIp] of bounds) {
    const handoff = handoffs.find((item) => item.id === id)
    const page = pages.find(({ ids }) => ids[0] === cue)
    if (!handoff || !page) continue
    const { fadeOut, firstVisible } = handoff
    const reference = rows.find(({ id }) => id === fadeOut?.start)
    const black = rows.find(({ id }) => id === fadeOut?.black)
    const tail = rows.filter((row) => row.id > reference?.id && row.id <= black?.id)
    const inRun = trace.causes.filter(
      ({ runId }) => runId === anchors.find(({ id }) => id === caller).runId,
    )
    const game = engine === 'game'
    assert.deepEqual([commands[fadeIp].opcode, commands[fadeIp].operands], [0x50, [0, 0, 0]])
    const fade = inRun.find(
      (row) =>
        row.phase === 'command' &&
        (game
          ? row.ip === fadeIp && equal(row.command, commands[fadeIp]) && !row.dialogue
          : row.atMs >= page.atMs && leaf(row)?.kind === 'fade' && leaf(row).dir === 'out'),
    )
    const next = inRun.find(
      (row) =>
        row.phase === 'command' &&
        row.order > fade?.order &&
        (game
          ? row.ip === nextIp && equal(row.command, commands[nextIp])
          : id === 'return-to-grave'
            ? leaf(row)?.kind === 'loadScene' && leaf(row).scene === 's019'
            : leaf(row)?.kind === 'teleportParty'),
    )
    const confirmation = inRun.find((row) => row.atMs >= page.atMs && confirmedCue(row, cue))
    const closed = inRun.find(
      (row) =>
        row.order > fade?.order &&
        row.phase === 'dialogue' &&
        row.source === 'close' &&
        row.occurrence?.id === confirmation?.occurrence?.id &&
        row.afterSlots?.length === 0,
    )
    const setup = inRun.filter(
      (row) =>
        row.phase === 'command' && row.order > confirmation?.order && row.order < fade?.order,
    )
    const composition = (row) => [row.world, row.dialogue, row.ink]
    const invalid = tail.find(
      (row) =>
        !row.effects?.held || row.painted || !equal(composition(row), composition(reference)),
    )
    if (
      !reference ||
      !black?.image?.black ||
      !fadeOut?.samples ||
      !tail.length ||
      invalid ||
      !reference.slots.some((slot) => slot.slot === page.slot && slotHasInk(slot)) ||
      !equal(reference.slots, page.view.slots) ||
      !(
        page.atMs <= reference.atMs &&
        reference.atMs <= fade?.atMs &&
        fade.atMs <= tail[0].atMs &&
        black.atMs <= next?.atMs &&
        next.atMs < firstVisible.atMs
      ) ||
      (!game &&
        (!confirmation ||
          !closed ||
          !(
            reference.atMs <= confirmation.atMs &&
            confirmation.order < fade.order &&
            closed.atMs <= black.atMs
          ) ||
          setup.some((row) => id !== 'return-to-grave' || !maskedSceneSetup.has(leaf(row)?.kind))))
    ) {
      issue('wrong-frozen-outgoing-dialogue', invalid ?? reference, {
        id,
        cue,
        fadeOut,
        confirmationOrder: confirmation?.order,
        fadeOrder: fade?.order,
        closeOrder: closed?.order,
        nextOrder: next?.order,
        setupOrders: setup.map(({ order }) => order),
      })
      continue
    }
    if (!game) for (const row of [...setup, fade]) maskedOrders.add(row.order)
    frozen.push({
      id,
      cue,
      sourceFrame: reference.id,
      firstHeldFrame: tail[0].id,
      blackFrame: black.id,
      confirmationOrder: confirmation?.order,
      fadeOrder: fade.order,
      closeOrder: closed?.order,
      nextOrder: next.order,
      setupOrders: setup.map(({ order }) => order),
    })
  }
  return { frozen, maskedOrders }
}

export function bindPalaceDoorFish(row, renders, fish, resources, sprite, engine) {
  const pass = renders.findLast((render) => render.atMs <= row.atMs)
  const { scene, camera } = row.world
  const [cx, cy] = camera
  const pose = priorActor(row, 'e331')
  const bodies = fish.filter(
    (candidate) =>
      pass &&
      candidate.scene === scene &&
      candidate.sceneVisit === pass.sceneVisit &&
      candidate.renderId <= pass.renderId &&
      candidate.throughRenderId >= pass.renderId,
  )
  const [body] = bodies
  const state = body?.state
  const position = state?.position && (engine === 'game' ? state.position : point(state.position))
  const proof = { pass: pass?.order, body: body?.order, position, state, pose }
  if (
    pass?.scene !== scene ||
    !equal([pass?.view?.camera?.x, pass?.view?.camera?.y], camera) ||
    bodies.length !== 1 ||
    state?.visible !== true ||
    !shape(position, 2)
  )
    return proof

  const [fx, fy] = position
  const rect = state.geometry?.worldRect
  if (!equal(rect, [fx - 6, fy - 2, 12, 9])) return proof
  const clipped = !overlaps(rect, [cx, cy, 320, 200])
  if (state.drawStatus === 'not-drawn') return { ...proof, valid: !pose && clipped }

  const { frame, facing, frameResourceId, drawOrder } = state
  const resource = resources.get(frameResourceId)
  if (
    state.drawStatus !== 'drawn' ||
    ordinal(state.resourceAssetId ?? state.assetId) !== sprite ||
    !Number.isInteger(frame) ||
    frame < 0 ||
    Math.floor(frame / 2) !== ['down', 'left', 'up', 'right'].indexOf(facing) ||
    !Number.isInteger(frameResourceId) ||
    frameResourceId > body.order ||
    !Number.isInteger(drawOrder) ||
    !equal([resource?.width, resource?.height], rect.slice(2))
  )
    return proof

  const submitted = { id: 'e331', asset: sprite, frame, facing, position, rect, frameResourceId }
  const valid = pose
    ? !clipped &&
      equal(actorPose(pose), actorPose(submitted)) &&
      pose.frameResourceId === frameResourceId &&
      pose.drawOrder === drawOrder
    : clipped
  return { ...proof, valid, submitted, resource }
}

function inspectPalaceOpening(
  rows,
  handoffs,
  predecessor,
  trace,
  source,
  engine,
  issue,
  observed,
  continuous,
) {
  const entry = handoffs.find(({ id }) => id === 'enter-palace')
  if (!entry?.fadeOut || !predecessor) return null
  const opening = rows.filter(
    (row) => row.lit && row.world.scene === 's019' && row.id <= entry.fadeOut.start,
  )
  const [col, gateRow] = boot.position
  const positions = [0, 1, 2].map((step) => point([col, gateRow - step]))
  const originalFollower = priorActor(predecessor, 'party-member-1')
  const steps = positions.map((position) => ({ position, draws: [] }))
  const visited = compact(opening.map((row) => priorActor(row, 'party')?.position))
  if (!originalFollower || !equal(visited, positions))
    issue('wrong-s019-palace-door-drawn-approach', opening[0], {
      id: 'enter-palace',
      expected: positions,
      actual: visited,
    })
  const fishTrace = {
    events: trace.events.filter(({ atMs }) => atMs <= opening.at(-1)?.atMs),
    causes: trace.causes.filter(({ atMs }) => atMs <= opening.at(-1)?.atMs),
  }
  const lake = verifyLakeMotion({
    trace: fishTrace,
    engine,
    commands: source.commands,
    ...source.lake,
  })
  for (const finding of lake.findings) {
    // The two-step approach crosses only a portion of each established 019 ambient loop.
    if (finding.issue !== 'missing-real-lake-cadence-and-draw')
      issue(finding.issue, opening[0], finding)
  }
  const fish = fishTrace.events.filter(
    ({ kind, id, scene }) => kind === 'actor-render' && id === 'e331' && scene === 's019',
  )
  const resources = new Map(trace.resources.map((resource) => [resource.order, resource]))
  const states = []
  for (const row of opening) {
    const lead = priorActor(row, 'party'),
      follower = priorActor(row, 'party-member-1')
    const step = positions.findIndex((position) => equal(position, lead?.position))
    if (step < 0) continue
    const [x, y] = positions[step]
    const followerFoot =
      (engine === 'game' || continuous) && originalFollower
        ? [originalFollower.position[0] + 16 * step, originalFollower.position[1] - 8 * step]
        : originalFollower?.position
    if (
      !equal(row.world.camera, [x - 160, y - 112]) ||
      lead.asset !== 3 ||
      lead.facing !== 'up' ||
      !(step === 1 ? [7, 8].includes(lead.frame) : lead.frame === 6) ||
      !equal(
        [follower?.asset, follower?.position, follower?.frame, follower?.facing],
        [2, followerFoot, lead.frame, 'up'],
      ) ||
      !properPartyAnchor(lead) ||
      !properPartyAnchor(follower)
    )
      issue('wrong-s019-palace-door-drawn-formation', row, {
        id: 'enter-palace',
        step,
        followerFoot,
        actual: witness(row),
      })
    const binding = bindPalaceDoorFish(
      row,
      trace.worldRenders,
      fish,
      resources,
      source.lake.objects[331].spriteNum,
      engine,
    )
    const { valid, pass, body, state, pose, position, submitted, resource } = binding
    if (!valid)
      issue('unbound-s019-palace-door-fish', row, {
        id: 'e331',
        pass,
        body,
        expected: state,
        actual: pose,
      })
    else if (!pose && submitted)
      recordDrawResource(row, submitted, resource, source.atlas, observed)
    const actors = row.cast
      .filter(({ id }) => !crew(id) && id !== 'e331')
      .map(actorPose)
      .sort((a, b) => a.id.localeCompare(b.id))
    const entry = {
      frame: row.id,
      pose: pose ? actorPose(pose) : null,
      position,
      pass,
      draw: body,
    }
    if (!equal([entry.pose, position], [states.at(-1)?.pose, states.at(-1)?.position]))
      states.push(entry)
    steps[step].draws.push({
      frame: row.id,
      leader: actorPose(lead),
      follower: follower && actorPose(follower),
      actors,
    })
  }
  const motion = lake.proof.find(({ id }) => id === 'e331')
  const visible = states.filter(({ pose }) => pose)
  if (
    !motion?.pairs ||
    !motion.draws ||
    visible.length === 0 ||
    (visible.length === 1 && !motion.moves)
  )
    issue('missing-s019-palace-door-fish-source-motion', opening[0], { id: 'e331', motion, states })
  return { predecessor: witness(predecessor), steps, fish: { ...motion, states } }
}

export function inspectLingerExit(rows, pages, report, commands, trace, poses, issue) {
  const marker = pages.find(({ ids }) => ids[0] === 'dlg.1847')
  const nextPage = pages.find(({ ids }) => ids[0] === 'dlg.1787')
  if (!marker || !nextPage) return []
  const until = report.markers?.aftermathControl?.atMs ?? nextPage.atMs
  const [actor, x, y] = commands[5015].operands
  const [, dx, unsignedDy] = commands[4949].operands
  assert.deepEqual([commands[5015].opcode, commands[4949].opcode, actor], [0x13, 0x6c, 343])
  assert.deepEqual([commands[5017].opcode, commands[5017].operands], [0x09, [8, 0, 0]])
  assert.deepEqual([commands[5018].opcode, commands[5018].operands], [0x15, [2, 0, 0]])
  const dy = unsignedDy - 0x10000
  const actorId = `e${actor - 1}`
  const interval = rows.filter((row) => row.lit && row.atMs > marker.atMs && row.atMs <= until)
  const changes = sourceTrack(interval, actorId)
  const movement = changes.filter(({ pose }) => pose)
  const points = compact(movement.map(({ pose }) => pose.position))
  const expected = Array.from({ length: 11 }, (_, index) => [x + dx * index, y + dy * index])
  if (!equal(points, expected)) {
    const wrong = movement.find(({ pose }, index) => !equal(pose.position, expected[index]))
    issue('wrong-linger-exit-trajectory', wrong?.row, { id: actorId, expected, actual: points })
  }
  const mixed = interval.find(
    (row) => priorActor(row, actorId) && (row.slots.some(slotHasInk) || row.marks.length),
  )
  if (mixed)
    issue('linger-exit-retained-previous-dialogue', mixed, { id: actorId, slots: mixed.slots })
  const steps = movement.filter(
    ({ pose }, index) => !index || !equal(pose.position, movement[index - 1].pose.position),
  )
  const gait = [6, 7, 6, 8]
  for (const [index, { pose, row }] of steps.entries()) {
    if (pose.asset !== 365 || pose.facing !== 'up' || pose.frame !== gait[index % gait.length])
      issue('wrong-linger-exit-painted-gait', row, {
        id: actorId,
        index,
        expectedFrame: gait[index % gait.length],
        actual: pose,
      })
  }
  // L_5018 turns the leader on the same draw as the eighth advance of e342.
  const turn = steps[commands[5017].operands[0]]?.row
  for (const row of interval.filter((row) => row.id >= steps[0]?.row.id)) {
    const lead = priorActor(row, 'party')
    const turning = row.id >= turn?.id
    const facing = turning || report.engine === 'game' ? 'up' : 'left'
    const frame = turning ? 6 : 3
    if (
      !lead ||
      !equal([lead.position, lead.asset, lead.frame, lead.facing], [[800, 1328], 2, frame, facing])
    ) {
      issue('leader-turn-and-linger-exit-drawn-on-different-steps', row, {
        id: actorId,
        turnFrame: turn?.id,
        expected: { frame, facing },
        actual: witness(row),
      })
      continue
    }
    if (!turning) poses.set(row.id, new Map([[lead.id, { ...actorPose(lead), facing: 'left' }]]))
  }
  const terminal = interval.at(-1)
  if (priorActor(terminal, actorId))
    issue('linger-exit-still-visible-at-control', terminal, { id: actorId })
  const timing = motionCadence(
    steps,
    trace,
    report.engine,
    actorId,
    'wrong-linger-exit-step-cadence',
    (index) => (index === 1 ? 48 : 30),
    issue,
  )
  return steps.map(({ row, pose }, index) => {
    const leader = priorActor(row, 'party')
    return {
      frame: row.id,
      atMs: row.atMs,
      pose,
      leader: leader ? actorPose(leader) : null,
      ...timing[index],
    }
  })
}

export function inspectFreePalaceWalk(rows, report, trace, approach, pages, poses, issue) {
  if (!report.markers) return []
  const { engine, markers, route } = report
  const firstWish = pages.find(({ ids }) => ids[0] === 'dlg.1787')
  const walks = [
    ['approach-aftermath', markers.palaceEntry.frameId, approach.boundary?.moved?.frame - 1, 3],
    ['approach-grandmother', markers.aftermathControl.frameId, firstWish?.frame, 2],
  ]
  return walks.flatMap(([id, start, until, asset]) => {
    const leg = route.legs.find(({ phase }) => phase === id)
    if (!leg || !Number.isFinite(until)) return []
    const ledger = fixedRoutePlan(
      engine,
      legs.find((leg) => leg.id === id),
    ).steps
    const worldPoint = (position) => (engine === 'game' ? position : point(position))
    const places = [worldPoint(ledger[0].from), ...ledger.map(({ to }) => worldPoint(to))]
    const relevant = rows.filter((row) => row.lit && row.id >= start && row.id <= until)
    const reach = relevant.find((row) => equal(priorActor(row, 'party')?.position, places.at(-1)))
    const during = relevant.filter((row) => row.id <= (asset === 3 ? until : reach?.id))
    const visited = compact(during.map((row) => priorActor(row, 'party')?.position))
    if (!equal(visited, places)) {
      issue('wrong-palace-walk-painted-input-route', during[0], {
        id,
        expected: places,
        actual: visited,
      })
      return []
    }
    const firstDraws = places.map((place) =>
      during.find((row) => equal(priorActor(row, 'party')?.position, place)),
    )
    const starts = []
    for (const [index, { key }] of ledger.entries())
      if (key !== ledger[index - 1]?.key) starts.push(index)
    const motion = []
    const neutral = []
    for (const [group, offset] of starts.entries()) {
      const nextGroup = starts[group + 1]
      const end = nextGroup ?? ledger.length
      const key = ledger[offset].key
      const facing = key === 'ArrowRight' ? 'right' : 'up'
      const base = facing === 'right' ? 9 : 6
      const cycle = [base, base + 1, base, base + 2]
      const first = firstDraws.slice(offset + 1, end + 1)
      const frames = first.map((row) => priorActor(row, 'party').frame)
      // Sustained input may begin on either leg of the same native four-step cycle.
      const phase = cycle.findIndex((_, start) =>
        frames.every((frame, i) => frame === cycle[(start + i) % 4]),
      )
      if (phase < 0)
        issue('wrong-palace-walk-painted-gait', first.at(-1), { id: `${id}/${key}`, cycle, frames })
      const events = trace.inputs.filter(
        (event) =>
          event.key === key && event.order >= leg.startOrder && event.order <= leg.endOrder,
      )
      const pressed = events.find(({ type }) => type === 'keydown')
      const released = events.find(({ type }) => type === 'keyup')
      for (const [index, row] of first.entries()) {
        const leader = priorActor(row, 'party')
        motion.push({ frame: row.id, pose: actorPose(leader) })
        const place = places[offset + index + 1]
        const after = firstDraws[offset + index + 2]?.id ?? during.at(-1).id + 1
        const projected = cycle[(index + (facing === 'right' ? 0 : 1)) % 4]
        for (const draw of during.filter(({ id }) => id >= row.id && id < after)) {
          const actor = priorActor(draw, 'party'),
            follower = priorActor(draw, 'party-member-1')
          const [x, y] = place
          const firstStep = offset + index + 1
          const expectedFollower = firstStep <= 2 ? [496, 1528] : [x - 48, y + 24]
          const settledAfterRelease =
            nextGroup !== undefined &&
            index + 1 === first.length &&
            released?.atMs <= draw.atMs &&
            actor.facing === facing &&
            actor.frame === base
          const pressedNext =
            nextGroup !== undefined &&
            index + 1 === first.length &&
            trace.inputs.find(
              (event) =>
                event.key === ledger[nextGroup].key &&
                event.type === 'keydown' &&
                event.order > released?.order &&
                event.order <= leg.endOrder &&
                event.atMs <= draw.atMs,
            )
          const awaitingTurnStep = pressedNext && actor.facing === 'up' && actor.frame === 6
          if (
            !equal(draw.world.camera, [x - 160, y - 112]) ||
            actor.asset !== asset ||
            !properPartyAnchor(actor) ||
            !(
              (actor.facing === facing && actor.frame === frames[index]) ||
              settledAfterRelease ||
              awaitingTurnStep
            ) ||
            (asset === 3
              ? !equal(
                  [follower?.asset, follower?.position, follower?.facing, follower?.frame],
                  [2, expectedFollower, 'up', actor.frame],
                ) || !properPartyAnchor(follower)
              : Boolean(follower))
          ) {
            issue('wrong-palace-walk-painted-actor', draw, {
              id: `${id}/${key}`,
              place,
              actual: witness(draw),
            })
            continue
          }
          if (settledAfterRelease || awaitingTurnStep)
            neutral.push({ view: witness(draw), inputOrder: pressedNext?.order ?? released.order })
          if (phase >= 0) {
            const result = new Map([[actor.id, { ...actorPose(actor), facing, frame: projected }]])
            if (follower) result.set(follower.id, { ...actorPose(follower), frame: projected })
            poses.set(draw.id, result)
          }
        }
      }
      if (group === 0 && facing === 'right') {
        for (const row of during.filter(({ id }) => id < first[0].id)) {
          const actor = priorActor(row, 'party')
          if (actor?.facing !== 'right') continue
          if (
            actor.frame !== 9 ||
            !(pressed?.atMs <= row.atMs) ||
            !equal(actor.position, places[0]) ||
            priorActor(row, 'party-member-1')
          ) {
            issue('wrong-palace-walk-anticipatory-turn', row, { id, actual: witness(row) })
            continue
          }
          poses.set(row.id, new Map([[actor.id, { ...actorPose(actor), facing: 'up', frame: 6 }]]))
          neutral.push({ view: witness(row), inputOrder: pressed.order })
        }
      }
    }
    return [{ id, motion, neutral }]
  })
}

function comparePresentations(game, reforge, issue) {
  if (game.opening && reforge.opening) {
    for (const [index, step] of game.opening.steps.entries()) {
      const other = reforge.opening.steps[index]
      const staticTrack = ({ draws }) => compact(draws.map(({ actors }) => actors))
      if (!equal(staticTrack(step), staticTrack(other)))
        issue('different-s019-palace-door-cast', null, {
          id: `enter-palace/${index}`,
          game: staticTrack(step),
          reforge: staticTrack(other),
        })
    }
    const lastFollower = (side) => side.opening.steps.at(-1).draws.at(-1)?.follower
    if (!equal(lastFollower(game), lastFollower(reforge)))
      issue('different-palace-door-settled-follower', null, {
        id: 'party-member-1',
        game: lastFollower(game),
        reforge: lastFollower(reforge),
      })
  }
  const milestones = [
    ...game.handoffs.map(({ id, firstVisible }) => ({ id, frame: firstVisible.frame })),
    ...game.pages.map(({ ids, frame }) => ({ id: ids[0], frame })),
    { id: 'terminal-control', frame: game.terminal?.frame },
  ]
    .filter(({ frame }) => frame !== undefined)
    .sort((left, right) => left.frame - right.frame)
  const reference = new Map([
    ...reforge.handoffs.map(({ id, firstVisible }) => [id, firstVisible.frame]),
    ...reforge.pages.map(({ ids, frame }) => [ids[0], frame]),
    ['terminal-control', reforge.terminal?.frame],
  ])
  const shots = (side, frame) => side.rows.find((row) => row.id === frame)
  let last = null
  for (const { id, frame } of milestones) {
    const other = reference.get(id)
    const left = shots(game, frame),
      right = shots(reforge, other)
    if (!left || !right) {
      issue('missing-paired-native-milestone', right, {
        id,
        game: witness(left),
        reforge: witness(right),
      })
      continue
    }
    const gameView = witness(left),
      reforgeView = witness(right)
    const projectedCast = (side, row, view) =>
      view.cast.map((pose) => side.observedPoses.get(row.id)?.get(pose.id) ?? pose)
    if (
      !equal(
        [
          gameView.scene,
          gameView.map,
          gameView.camera,
          projectedCast(game, left, gameView),
          gameView.music,
        ],
        [
          reforgeView.scene,
          reforgeView.map,
          reforgeView.camera,
          projectedCast(reforge, right, reforgeView),
          reforgeView.music,
        ],
      )
    )
      issue('different-painted-milestone', right, { id, game: gameView, reforge: reforgeView })
    else if (
      gameView.cast.every((pose, index) => equal(pose.rect, reforgeView.cast[index].rect)) &&
      !equal(gameView.occlusion, reforgeView.occlusion)
    )
      issue('different-painted-occlusion', right, {
        id,
        game: gameView.occlusion,
        reforge: reforgeView.occlusion,
      })
    if (last && other < last.other)
      issue('native-milestone-order-differs', right, { id, previous: last })
    if (last) {
      const slice = (side, from, to) =>
        side.rows.filter((row) => row.lit && row.id >= from && row.id <= to)
      const a = slice(game, last.frame, frame),
        b = slice(reforge, last.other, other)
      const cast = new Set([...a, ...b].flatMap((row) => row.cast.map((actor) => actor.id)))
      for (const actor of cast) {
        const expected = sourceTrack(a, actor, game.observedPoses),
          actual = sourceTrack(b, actor, reforge.observedPoses)
        const mismatch = expected.findIndex(({ pose }, index) => !equal(pose, actual[index]?.pose))
        const first = mismatch < 0 && actual.length > expected.length ? expected.length : mismatch
        if (first >= 0) {
          issue('different-painted-actor-path', actual[first]?.row ?? right, {
            id: `${last.id}/${id}/${actor}`,
            game: expected[first]
              ? {
                  pose: expected[first].pose,
                  frame: expected[first].row.id,
                  atMs: expected[first].row.atMs,
                }
              : null,
            reforge: actual[first]
              ? {
                  pose: actual[first].pose,
                  frame: actual[first].row.id,
                  atMs: actual[first].row.atMs,
                }
              : null,
            gamePoses: expected.length,
            reforgePoses: actual.length,
          })
        }
      }
    }
    last = { id, frame, other }
  }
  for (const page of game.pages) {
    const other = reforge.pages.find((row) => equal(row.ids, page.ids))
    if (other && !equal(page.marks, other.marks))
      issue('different-actual-dialogue-placement', shots(reforge, other.frame), {
        id: page.ids[0],
        game: page.marks,
        reforge: other.marks,
      })
  }
}

function verifyRoute(report, story, fresh) {
  const { engine, route } = report
  assert.equal(route.status, 'passed')
  assertInputLedger(report.actions, { requireReceipts: true })
  const expectedLegs = fresh ? legs : PALACE_FAREWELL_LEGS
  assert.deepEqual(
    route.legs.map((leg) => leg.inputPlan.id),
    expectedLegs.map(({ id }) => id),
  )
  return route.legs.map((leg, index) => {
    const { inputPlan, startOrder, endOrder, replay, scene } = leg
    const trace = expectedLegs[index] === PALACE_FAREWELL_FRESH ? fresh : story
    const expected = fixedRoutePlan(engine, expectedLegs[index])
    assert.equal(leg.phase, expectedLegs[index].id, 'unmatched palace route phase')
    assert.equal(scene, expectedLegs[index].scene)
    assert.deepEqual(inputPlan, expected)
    const { scene: dest, position, mode } = expected.completion
    const result = committedRouteReceipt({
      id: inputPlan.id,
      engine,
      trace,
      scene,
      startOrder,
      endOrder,
      ready: mode === 'ready',
      end: {
        scene: engine === 'game' ? Number(dest.slice(1)) + 1 : dest,
        position,
        dialog: mode === 'dialogue',
        runtime: { dialogue: mode === 'dialogue' },
      },
      inputCount: replay.steps.length,
    })
    assert.deepEqual(result, replay)
    assert.deepEqual(
      result.steps.map(({ order: _order, ...step }) => step),
      inputPlan.steps,
    )
    assert.deepEqual(result.completion, inputPlan.completion)
    return result
  })
}

function verifyStandingMarkers(rows, markers, expected, issue) {
  for (const [id, target] of Object.entries(expected)) {
    const marker = markers[id]
    const row = rows.find(({ id }) => id === marker?.frameId)
    const leader = priorActor(row, 'party')
    if (
      !row?.lit ||
      row.atMs !== marker.atMs ||
      row.world.scene !== target.scene ||
      !equal(marker.position, point(target.position)) ||
      marker.facing !== target.facing ||
      !equal(leader?.position, marker.position) ||
      leader.facing !== marker.facing ||
      row.slots.length ||
      row.marks.length
    )
      issue('native-standing-marker-mismatch', row, { id, marker, target })
  }
}

async function readBound(readArtifact, directory, reference) {
  const artifact = await readArtifact(directory, reference)
  assert.equal(artifact.binding.status, 'verified')
  return artifact
}

async function inspectRecording(path, engine, source) {
  const directory = dirname(path)
  const file = await readEvidenceArtifact(directory, { path: basename(path) })
  const report = file.value
  const survey =
    report.fragment === `${fragment}-survey` && Boolean(report.trace && !report.contextTraces)
  assert.deepEqual(
    [report.fragment, report.engine, report.status],
    [survey ? `${fragment}-survey` : fragment, engine, 'passed'],
  )
  assert.deepEqual(report.errors, [])
  assert(['verify', 'capture'].includes(report.profile))
  const { issue, findings } = collector(engine)
  if (survey) issue('survey-has-no-formal-terminal-save-or-restore', null)
  else {
    assert.deepEqual(
      [
        report.case,
        report.kind,
        report.checks.terminalSave,
        report.checks.terminalRestore,
        report.persistence.freshContext,
      ],
      ['story', report.profile, 'passed', 'passed', true],
    )
    assert.equal(report.contextTraces.length, 2)
    assert.deepEqual(report.checkpointWorld, terminal)
  }
  assert.deepEqual(report.hashes, report.dependencies.hashes)
  const definition = report.dependencies.definition
  if (!survey)
    assert.deepEqual(
      [definition.entry, definition.traceConfig, definition.packageName],
      ['scripts/e2e/palace-farewell.mjs', 'scripts/e2e/palace-farewell.config.mts', engine],
    )
  const current = await recordingDependencies(repoRoot, definition)
  try {
    assertDependencyClosure(report.dependencies, current)
  } catch (error) {
    if (!error.actual || !error.expected) throw error
    const changes = Object.entries(error.expected).flatMap(([role, expected]) => {
      if (!Array.isArray(expected)) return []
      const observed = error.actual[role] ?? []
      const missing = expected.filter((entry) => !observed.includes(entry))
      const extra = observed.filter((entry) => !expected.includes(entry))
      return missing.length || extra.length ? [{ role, missing, extra }] : []
    })
    issue('recorded-dependency-graph-differs', null, { changes })
  }
  const sourceChanges = Object.entries(report.hashes)
    .filter(([name, recorded]) => current.hashes[name] !== recorded)
    .map(([name, recorded]) => ({ engine, file: name, recorded, current: current.hashes[name] }))
  const [predecessor, presentation, story] = await Promise.all([
    readCheckpointInput(report.predecessor, engine, '019'),
    readBound(readEvidenceArtifact, directory, report.presentation),
    readBound(readLongEvidenceArtifact, directory, survey ? report.trace : report.contextTraces[0]),
  ])
  const [prior, priorSave] = predecessor.artifacts
  assert.equal(prior.sha256, report.predecessor.reportSha256)
  assert.equal(prior.value.profile, 'verify')
  assert.deepEqual(prior.value.checkpointWorld, boot)
  assert.equal(prior.value.checks.terminalRestore, 'passed')
  assert.equal(presentation.value.engine, engine)
  let restored
  if (survey && story.value.overflow) issue('incomplete-survey-causal-evidence', null)
  else {
    assertActorRecording(story.value, engine)
    restored = verifyTempleRestore(engine, story.value, predecessor.payload)
  }
  const oldPresentation = await readBound(
    readEvidenceArtifact,
    dirname(prior.path),
    prior.value.freshPresentation,
  )
  const originals = [file, prior, priorSave, oldPresentation, presentation, story]
  let freshContext
  if (!survey) {
    assert.deepEqual(restored, report.checks.predecessorRestore)
    const [save, fresh, freshPresentation] = await Promise.all([
      readBound(readEvidenceArtifact, directory, report.checkpoint),
      readBound(readLongEvidenceArtifact, directory, report.contextTraces[1]),
      readBound(readEvidenceArtifact, directory, report.freshPresentation),
    ])
    assert.equal(freshPresentation.value.engine, engine, 'wrong fresh presentation engine')
    verifyTempleRestore(engine, fresh.value, save.value)
    if (engine === 'game') {
      const capture = story.value.saveCaptures.at(-1)
      const acknowledgement = story.value.saveCompletions.at(-1)
      assert(capture && acknowledgement && capture.order < acknowledgement.order)
      assert.equal(acknowledgement.captureSeq, capture.seq)
      assertBoatGameSaveCapture(save.value, capture.payload)
    }
    originals.push(save, fresh, freshPresentation)
    freshContext = { trace: fresh.value, presentation: freshPresentation.value }
  }
  return inspectPalaceJourney({
    path,
    report,
    engine,
    source,
    presentation: presentation.value,
    trace: story.value,
    originalPresentation: oldPresentation.value,
    fresh: freshContext,
    survey,
    issue,
    findings,
    sourceChanges,
    originals,
  })
}

async function inspectPalaceJourney({
  path,
  report,
  engine,
  source,
  presentation,
  trace,
  originalPresentation,
  previousBounds,
  fresh,
  survey,
  issue,
  findings,
  sourceChanges,
  originals,
}) {
  const previous = drawingRows(originalPresentation, previousBounds ?? null)
  const original = previousBounds
    ? previous.findLast((row) => row.lit)
    : previous.find((row) => row.lit)
  const rows = drawingRows(presentation, report.storyBounds)
  const start = rows.find((row) => row.lit)
  if (
    !start ||
    !original ||
    !equal(start.world.camera, original.world.camera) ||
    !equal(
      start.cast.filter(({ id }) => crew(id)).map(actorPose),
      original.cast.filter(({ id }) => crew(id)).map(actorPose),
    )
  )
    issue('starting-frame-disagrees-with-native-predecessor', start, {
      expected: witness(original),
      actual: witness(start),
    })
  const observed = bindDraws(rows, trace, source.atlas, issue)
  const handoffs = inspectPalaceFarewellHandoffs(rows, issue, engine)
  const opening = inspectPalaceOpening(
    rows,
    handoffs,
    original,
    trace,
    source,
    engine,
    issue,
    observed,
    report.profile === 'continuous',
  )
  await verifyDrawResources(observed, issue)
  const pages = inspectPages(rows, report, source.pages, source.locale, issue)
  const cause = inspectCauses(trace, engine, source.commands, issue)
  const cues = inspectNativePresentationCues(trace, engine, source.commands, cause, issue)
  const approach = inspectAftermathApproach(
    rows,
    pages,
    source.commands,
    trace,
    engine,
    cause,
    cues,
    issue,
  )
  const look = inspectAftermathLook(
    rows,
    pages,
    source.commands,
    trace,
    engine,
    approach.poses,
    issue,
  )
  aftermathLookPose(rows, pages, source.commands, engine, approach.poses)
  const lingerExit = inspectLingerExit(
    rows,
    pages,
    report,
    source.commands,
    trace,
    approach.poses,
    issue,
  )
  const graveReframe = inspectGraveReframe(
    rows,
    pages,
    handoffs,
    trace,
    source.commands,
    engine,
    cause.find(({ id }) => id === 'grave-farewell'),
    approach.poses,
    issue,
  )
  const { frozen, maskedOrders } = inspectFrozenDialogueTails(
    rows,
    pages,
    handoffs,
    trace,
    source.commands,
    engine,
    cause,
    issue,
  )
  const freeWalk = inspectFreePalaceWalk(
    rows,
    report,
    trace,
    approach,
    pages,
    approach.poses,
    issue,
  )
  const music = compact(rows.map(({ effects }) => ordinal(effects?.music)))
  if (!equal(music, [77, 33, 75, 76])) issue('wrong-story-music-sequence', null, { music })
  const end = rows.findLast((row) => row.lit)
  const endLeader = priorActor(end, 'party')
  if (
    !end ||
    end.world.scene !== terminal.scene ||
    !equal(endLeader?.position, point(terminal.position)) ||
    endLeader.facing !== terminal.facing ||
    end.slots.length ||
    end.marks.length ||
    end.fading
  )
    issue('wrong-first-terminal-world', end, { expected: terminal, actual: witness(end) })
  let route = null
  if (!survey) {
    verifyConfirmations(report, trace, issue)
    try {
      verifyDialoguePresentation(
        trace.causes.filter(({ order }) => !maskedOrders.has(order)),
        trace.worldRenders,
        engine,
      )
    } catch (error) {
      issue('wrong-native-dialogue-slot-lifecycle', null, { detail: error.message })
    }
    verifyStandingMarkers(
      rows,
      report.markers,
      {
        start: boot,
        palaceEntry: PALACE_FAREWELL_ENTRY,
        aftermathControl: PALACE_AFTERMATH_END,
        end: terminal,
      },
      issue,
    )
    assert.deepEqual(report.storyBounds, {
      startAtMs: report.markers.start.atMs,
      endAtMs: report.markers.end.atMs,
    })
    route = verifyRoute(report, trace, fresh?.trace)
  }
  if (fresh) {
    const freshRows = drawingRows(fresh.presentation, null)
    verifyStandingMarkers(
      freshRows,
      report.markers,
      {
        freshStart: terminal,
        freshStep: { ...PALACE_FAREWELL_FRESH.completion, facing: 'left' },
      },
      issue,
    )
    const opening = freshRows.find((row) => row.lit)
    const stop = freshRows.findLast((row) => row.lit)
    if (
      !equal(priorActor(opening, 'party')?.position, point(terminal.position)) ||
      priorActor(opening, 'party')?.facing !== terminal.facing ||
      opening?.world.scene !== terminal.scene ||
      opening?.slots.length ||
      !equal(
        priorActor(stop, 'party')?.position,
        point(continuousGrid(route.at(-1).completion.position, engine)),
      ) ||
      stop?.slots.length
    )
      issue('wrong-fresh-control-render', opening, { first: witness(opening), last: witness(stop) })
    await verifyDrawResources(bindDraws(freshRows, fresh.trace, source.atlas, issue), issue)
  }
  const witnesses = [
    ...(opening?.steps.flatMap(({ draws }, step) =>
      draws[0] ? [{ id: `palace-door-${step}`, frame: draws[0].frame }] : [],
    ) ?? []),
    ...handoffs.flatMap(({ id, firstVisible, black }) => [
      { id, frame: firstVisible.frame },
      ...(black ? [{ id: `${id}-black`, frame: black.frame }] : []),
    ]),
    ...pages.map(({ ids, frame }) => ({ id: ids[0], frame })),
    ...approach.shots.map(({ index, frame }) => ({ id: `approach-aftermath-${index + 1}`, frame })),
    ...look.map(({ frame }, index) => ({ id: `aftermath-look-${index + 1}`, frame })),
    ...lingerExit.map(({ frame }, index) => ({ id: `linger-exit-${index + 1}`, frame })),
    ...freeWalk.flatMap(({ id, motion }) =>
      motion.map(({ frame }, index) => ({ id: `${id}-${index + 1}`, frame })),
    ),
    ...Object.entries(report.markers ?? {})
      .filter(([id]) => !id.startsWith('fresh'))
      .map(([id, { frameId }]) => ({ id, frame: frameId })),
  ]
  return {
    engine,
    report: path,
    profile: report.profile,
    revision: report.revision,
    predecessor: report.predecessor,
    rows,
    route,
    pages,
    witnesses,
    motion: { lingerExit, approach: approach.shots, look, freeWalk },
    approachBoundary: approach.boundary,
    graveReframe,
    frozenDialogueTails: frozen,
    observedPoses: approach.poses,
    handoffs,
    opening,
    cause,
    cues,
    initial: witness(start),
    terminal: witness(end),
    music,
    originals: originals.map(pin),
    sourceChanges,
    findings: [...findings.values()],
  }
}

async function readPalaceFarewellSources() {
  const [events, locale, authored, { eventObjects: objects }] = await Promise.all([
    read('data/extracted/events/all.json'),
    read('projects/pal/content/locale.json'),
    read('projects/pal/content/scenes/s019.json'),
    read('data/extracted/data/event-objects.json'),
  ])
  const commands = events.segments[0].commands
  assert.deepEqual([commands[4913].opcode, commands[4913].operands], [0x46, [44, 22, 0]])
  assert.deepEqual([commands[4925].opcode, commands[4925].operands], [0x46, [44, 23, 1]])
  const pages = windows.flatMap(([id, scene, first, last]) =>
    sourceDialogueGroups(commands, [{ scene, first, last }]).map((group) => ({ ...group, id })),
  )
  assert.equal(pages.length, 30, 'original playback path no longer supplies thirty pages')
  return { commands, pages, locale, lake: { authored, objects }, atlas: new Map() }
}

export async function comparePalaceFarewell(gamePath, reforgePath) {
  const source = await readPalaceFarewellSources()
  const game = await inspectRecording(resolve(gamePath), 'game', source)
  const reforge = await inspectRecording(resolve(reforgePath), 'reforge', source)
  return comparePalaceFarewellJourneys(game, reforge)
}

function inspectObservedPalaceFarewell(
  { report, presentation, trace, previousReport, previousPresentation, files, predecessor },
  source,
  profile,
) {
  assert.deepEqual(
    [report.fragment, report.profile, report.case, report.status, report.route.status],
    [fragment, profile, 'story', 'passed', 'passed'],
  )
  assert.deepEqual(report.endWorld, terminal)
  assert.deepEqual(previousReport.endWorld, boot)
  assert.equal(previousReport.fragment, '019')
  const { issue, findings } = collector(report.engine)
  assertActorRecording(trace, report.engine)
  if (profile === 'continuous-diagnostic') {
    assert.equal(report.engine, 'reforge')
    assert.deepEqual(
      report.checks.predecessorRestore,
      verifyTempleRestore('reforge', trace, predecessor),
    )
  }
  return inspectPalaceJourney({
    path: files[0].path,
    report,
    engine: report.engine,
    source,
    presentation,
    trace,
    originalPresentation: previousPresentation,
    previousBounds: profile === 'continuous' ? previousReport.storyBounds : undefined,
    survey: false,
    issue,
    findings,
    sourceChanges: [],
    originals: files,
  })
}

export async function compareContinuousPalaceFarewell(sides) {
  const source = await readPalaceFarewellSources()
  const [game, reforge] = await Promise.all(
    sides.map((side) => inspectObservedPalaceFarewell(side, source, 'continuous')),
  )
  return comparePalaceFarewellJourneys(game, reforge)
}

export async function compareDiagnosticPalaceFarewell(gamePath, side) {
  const source = await readPalaceFarewellSources()
  const [game, reforge] = await Promise.all([
    inspectRecording(resolve(gamePath), 'game', source),
    inspectObservedPalaceFarewell(side, source, 'continuous-diagnostic'),
  ])
  assert.equal(game.revision, reforge.revision)
  return comparePalaceFarewellJourneys(game, reforge, 'continuous-diagnostic')
}

function comparePalaceFarewellJourneys(game, reforge, profile = game.profile) {
  assert.deepEqual(
    [game.profile, reforge.profile],
    profile === 'continuous-diagnostic' ? ['verify', profile] : [profile, profile],
  )
  const cross = collector('both')
  comparePresentations(game, reforge, cross.issue)
  const findings = [...game.findings, ...reforge.findings, ...cross.findings.values()]
  const sourceChanges = [...game.sourceChanges, ...reforge.sourceChanges]
  const recordings = [game, reforge].map(({ rows: _rows, observedPoses: _poses, ...side }) => side)
  return {
    fragment,
    case: 'story',
    kind: profile,
    status: findings.length || sourceChanges.length ? 'needs-review' : 'passed',
    findings,
    sourceChanges,
    recordings,
    comparison: { findings },
  }
}
