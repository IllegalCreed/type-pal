import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { isDeepStrictEqual as equal } from 'node:util'
import { assertActorRecording } from './actor-recording-contract.mjs'
import { assertBoatGameSaveCapture } from './boat-game-save-domain.mjs'
import { repoRoot } from './browser-journey.mjs'
import { committedRouteReceipt } from './committed-route.mjs'
import { readCarriedActionBase } from './continuous-action-origin.mjs'
import { verifyDialoguePresentation } from './dialogue-presentation-contract.mjs'
import { readCheckpointInput, readEvidenceArtifact } from './evidence-artifact.mjs'
import { assertDependencyClosure, recordingDependencies } from './evidence-dependencies.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import {
  INN_DOOR_RETURN_END,
  INN_DOOR_RETURN_FRESH,
  INN_DOOR_RETURN_LEGS,
  INN_DOOR_RETURN_SCENES,
  INN_DOOR_RETURN_START,
} from './inn-door-return-route.mjs'
import { assertInputLedger } from './input-ledger.mjs'
import { readLongEvidenceArtifact } from './long-evidence.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { renderedPoseEvidence } from './npc-transition-contract.mjs'
import { inspectOrdinaryPlayerStride, inspectStoryWalkCycle } from './ordinary-player-stride.mjs'
import { proveReforgeEventCull } from './reforge-viewport-evidence.mjs'
import { compareRenderedDialogue, sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { verifyLakeMotion } from './return-to-inn-lake.mjs'
import { firstWrongSceneView, requireSceneTransferCoverage } from './scene-handoff.mjs'
import { readWorldSpritePose } from './world-dialogue-review.mjs'

const fragment = '021'
const dockedBoat = { id: 'e203', scene: 's014', page: 'dlg.1854' }
const returnBoat = { id: 'e116', scene: 's005', originalId: 116 }
const grass = {
  scene: 's015',
  id: 'e206',
  team: 'team-16',
  contact: [117, 73],
  seed: 1907,
  nFighters: 2,
  enemy: 499,
  resume: 41180,
  cooldown: 100,
}
const maps = {
  s019: 'map-008',
  s016: 'map-119',
  s018: 'map-025',
  s015: 'map-007',
  s014: 'map-003',
  s005: 'map-002',
  s004: 'map-001',
}
const dialogues = [
  {
    id: 'return-ferry',
    scene: 's014',
    actor: 'e201',
    behavior: 'legacy-003',
    first: 5045,
    last: 5056,
  },
  {
    id: 'wang-warning',
    scene: 's004',
    actor: 'e76',
    behavior: 'legacy-004',
    first: 3390,
    last: 3423,
  },
]
const read = async (name) => JSON.parse(await readFile(resolve(repoRoot, name), 'utf8'))
const foot = ([col, row]) => [16 * (col - row), 8 * (col + row)]
const cameraAt = ([x, y]) => [x - 160, y - 112]
const asset = (value) => (typeof value === 'string' ? Number(value.split(/[.-]/u).at(-1)) : value)
const fields = ({ path, sha256, byteLength }) => ({ path, sha256, byteLength })
const compact = (values) => values.filter((value, index) => !equal(value, values[index - 1]))
const actor = (row, id = 'party') => row?.cast.find((body) => body.id === id)
const crew = (row) => row.cast.filter(({ id }) => id === 'party' || id === 'party-member-1')
const sameText = (left, right) =>
  String(left ?? '').replace(/\s/gu, '') === String(right ?? '').replace(/\s/gu, '')
const shown = (slot) => slot.lines.some(Boolean) || slot.speaker != null || slot.portrait != null
const hasInk = (row) => row.slots.some(shown) || row.marks.length > 0
const directions = new Set(['up', 'left', 'down', 'right'])
const vec = (value, size) =>
  Array.isArray(value) && value.length === size && value.every(Number.isFinite)
const nativeCommand = (event) => event.occurrence?.command?.command

function findingsFor(engine) {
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

function drawingRows(recording, bounds, issue) {
  const { engine, frames, worlds, dialogues, ink, pixels, width, height } = recording
  assert.deepEqual([width, height, recording.overflow, recording.errors], [64, 40, false, []])
  assert(frames.length, 'no native pixel submissions')
  const images = pixels.map((encoded) => {
    const luma = Buffer.from(encoded, 'base64')
    assert.equal(luma.length, width * height)
    return { luma, black: luma.every((value) => value <= 7) }
  })
  assert(
    frames.every(
      ({ id, atMs }, index) =>
        id === index && Number.isFinite(atMs) && (!index || atMs >= frames[index - 1].atMs),
    ),
    'noncontiguous native render sequence',
  )
  const from = bounds ? frames.findLastIndex(({ atMs }) => atMs <= bounds.startAtMs) : 0
  assert(from >= 0, 'no frame at the native start')
  return frames
    .slice(from)
    .filter(({ atMs }) => !bounds || atMs <= bounds.endAtMs)
    .map((raw) => {
      const { effects } = raw
      const world = worlds[raw.world]
      const image = images[raw.pixels]
      const backdrop = images[raw.backdrop]
      const slots = dialogues[raw.dialogue] ?? []
      const marks = ink[raw.ink] ?? []
      const cast = (world?.cast ?? []).map(({ asset: sprite, rect, ...pose }) => ({
        ...pose,
        asset: asset(sprite),
        rect:
          engine === 'reforge' && /^(party|party-member-1)$/u.test(pose.id) && vec(rect, 4)
            ? [rect[0], rect[1] - 3, rect[2], rect[3]]
            : rect,
      }))
      const row = { ...raw, world, cast, image, backdrop, slots, marks }
      row.fading =
        effects?.held ||
        effects?.blackHold ||
        (engine === 'game' ? effects?.paletteFade != null : effects?.paletteFade > 0)
      row.lit = Boolean(
        raw.painted && world && image && !image.black && !backdrop?.black && !effects?.battle,
      )
      if (
        !effects ||
        !image ||
        (raw.painted && !world && !effects.battle) ||
        (raw.world !== null && !world) ||
        (raw.dialogue !== null && !dialogues[raw.dialogue]) ||
        (raw.ink !== null && !ink[raw.ink]) ||
        (raw.backdrop !== null && !backdrop)
      )
        issue('unbound-canvas-frame', row)
      return row
    })
}

function pose({ id, asset, frame, position, facing, rect }) {
  return { id, asset, frame, position, facing, rect }
}

function overlaps([x, y, w, h], [bx, by, bw, bh]) {
  return x < bx + bw && x + w > bx && y < by + bh && y + h > by
}

function witness(row) {
  if (!row) return null
  const { world, cast } = row
  const [cx, cy] = world?.camera ?? []
  const occlusion = (world?.cover ?? []).filter(
    ({ rect }) =>
      vec(rect, 4) &&
      cast.some((body) => {
        const [x, y, w, h] = rect
        return vec(body.rect, 4) && overlaps([cx + x, cy + y, w, h], body.rect)
      }),
  )
  return {
    frame: row.id,
    atMs: row.atMs,
    scene: world?.scene,
    map: world?.map,
    camera: world?.camera,
    cast: cast.map(pose).sort((a, b) => a.id.localeCompare(b.id)),
    music: asset(row.effects?.music),
    slots: row.slots,
    occlusion: [
      ...new Set(occlusion.map(({ tile, rect, depth }) => JSON.stringify([tile, rect, depth]))),
    ].sort(),
  }
}

async function verifyDraws(rows, trace, atlas, issue) {
  const resources = new Map(trace.resources.map((resource) => [resource.order, resource]))
  const seen = new Set()
  for (const [index, row] of rows.entries()) {
    const { world, cast } = row
    if (row.effects?.battle && world && hasInk(row))
      issue('world-dialogue-painted-during-battle', row)
    if (row.cinematic) issue('unrequested-video-layer', row)
    if (!row.painted || !world) continue
    const previous = rows[index - 1],
      following = rows[index + 1]
    // Game submits the new map into the old black palette before starting its fade-in.
    // The one staging paint must sit between the held prior black and the new map fade.
    const blackLoadPaint =
      previous?.image.black &&
      previous.effects.held &&
      previous.world?.scene !== world.scene &&
      following?.world?.scene === world.scene &&
      following.effects.paletteFade === 'in' &&
      following.image.black &&
      equal(world.camera, following.world.camera) &&
      !hasInk(row)
    if (row.image?.black && !row.fading && !row.effects.battle && !blackLoadPaint)
      issue('unexpected-black-world-draw-on-return', row)
    if (row.backdrop?.black && !row.fading && hasInk(row))
      issue('black-backdrop-under-return-dialogue', row)
    const leader = actor(row)
    const ids = new Set(cast.map(({ id }) => id))
    if (ids.size !== cast.length) issue('duplicate-painted-actor', row)
    if (
      world.map !== maps[world.scene] ||
      !vec(world.camera, 2) ||
      (row.lit &&
        (!leader || !vec(leader.position, 2) || !equal(cameraAt(leader.position), world.camera)))
    )
      issue('wrong-world-camera-or-leader-foot', row, { actual: witness(row) })
    if (
      !Array.isArray(world.cover) ||
      world.cover.some(({ rect, depth }) => !vec(rect, 4) || !Number.isFinite(depth))
    )
      issue('missing-foreground-tile-evidence', row)
    if (row.slots.some(shown) && (!row.backdrop || !row.marks.length))
      issue('missing-dialogue-composited-background-or-paint', row)
    for (const body of cast) {
      const resource = resources.get(body.frameResourceId)
      if (
        !Number.isInteger(body.asset) ||
        !Number.isInteger(body.frame) ||
        body.frame < 0 ||
        !directions.has(body.facing) ||
        !vec(body.position, 2) ||
        !vec(body.rect, 4) ||
        !Number.isInteger(body.drawOrder) ||
        !resource ||
        !equal(body.rect.slice(2), [resource.width, resource.height])
      ) {
        issue('unbound-native-actor-pose', row, { id: body.id, actual: pose(body) })
        continue
      }
      const key = `${body.asset}/${body.frame}`
      const bound = `${key}/${body.frameResourceId}`
      if (seen.has(bound)) continue
      seen.add(bound)
      if (!atlas.has(key))
        atlas.set(
          key,
          readWorldSpritePose(body.asset, body.frame).catch(() => null),
        )
      const expected = await atlas.get(key)
      if (
        !expected ||
        resource.width !== expected.width ||
        resource.height !== expected.height ||
        !equal(resource.pixels, [...expected.pixels]) ||
        !equal(resource.opaque, [...expected.opaque])
      )
        issue('wrong-native-sprite-frame-resource', row, { id: body.id, actual: pose(body) })
    }
  }
}

/** Check the first nonblack reveal, including a preceding distinct paint that settles a frame later. */
export function inspectInnDoorReturnHandoffs(rows, visits, issue) {
  const traversal = requireSceneTransferCoverage(
    rows,
    visits.map(({ scene }) => scene),
  )
  if (traversal) issue(traversal.issue, rows[0], traversal)
  let start = -1
  const next = (row, index) =>
    index > start && (row.lit || (!row.image?.black && row.painted && !row.effects?.battle))
  return visits.flatMap(({ scene, position }, index) => {
    const painted = rows.findIndex(
      (row, i) => i > start && row.painted && row.world?.scene === scene,
    )
    const first = rows.findIndex((row, i) => i >= painted && next(row, i))
    if (painted < 0 || first < 0 || first < painted) {
      issue('missing-rendered-scene-visit', null, { id: scene })
      return []
    }
    const stop = rows.findIndex(
      (row, i) => i >= first && row.lit && !row.fading && row.world.scene === scene,
    )
    if (stop < 0) {
      issue('missing-settled-scene-reveal', rows[first], { id: scene })
      return []
    }
    const visible = rows.slice(first, stop + 1).filter((row) => !row.image.black)
    const composition = { scene, map: maps[scene], camera: cameraAt(position), position }
    const wrong = firstWrongSceneView(
      visible.map((row) => ({
        id: row.id,
        atMs: row.atMs,
        world: {
          scene: row.world?.scene,
          map: row.world?.map,
          camera: row.world?.camera,
          position: actor(row)?.position,
        },
      })),
      composition,
    )
    if (wrong)
      issue(
        wrong.issue,
        visible.find(({ id }) => id === wrong.id),
        { id: scene, expected: wrong.expected, actual: wrong.world },
      )
    const inherited = visible.find((row) => hasInk(row))
    if (inherited) issue('stale-dialogue-on-first-visible-arrival', inherited, { id: scene })
    const premature = rows
      .slice(painted + 1, first)
      .find((row) => !row.image.black && row.world && row.world.scene !== scene && !row.fading)
    if (premature)
      issue('departed-world-returned-between-load-and-reveal', premature, { id: scene })
    const previous = index && rows.slice(start, painted).findLast((row) => row.lit && !row.fading)
    const transition = previous ? rows.slice(rows.indexOf(previous) + 1, first) : []
    const black = transition.findLast((row) => row.image.black)
    const firstBlack = transition.find((row) => row.image.black)
    if (index && (!previous || !firstBlack))
      issue('missing-native-black-between-return-scenes', rows[first], {
        id: scene,
        source: witness(previous || undefined),
      })
    const leak = transition.find((row) => row.id > firstBlack?.id && !row.image.black)
    if (leak)
      issue('nonblack-frame-after-mask-before-target', leak, { id: scene, actual: witness(leak) })
    start = stop
    return [
      {
        id: scene,
        source: witness(previous || undefined),
        firstVisible: witness(rows[first]),
        settled: witness(rows[stop]),
        black: witness(black),
        firstBlack: witness(firstBlack),
      },
    ]
  })
}

async function bound(reader, directory, reference) {
  const result = await reader(directory, reference)
  assert.equal(result.binding.status, 'verified')
  return result
}

function verifyRoute(report, story, fresh) {
  const { route, engine } = report
  assert.equal(route.status, 'passed')
  assertInputLedger(report.actions, { requireReceipts: true })
  const legs = fresh ? [...INN_DOOR_RETURN_LEGS, INN_DOOR_RETURN_FRESH] : INN_DOOR_RETURN_LEGS
  assert.deepEqual(
    route.legs.map(({ inputPlan }) => inputPlan.id),
    legs.map(({ id }) => id),
  )
  return route.legs.map(({ inputPlan, startOrder, endOrder, replay, scene }, index) => {
    const leg = legs[index],
      plan = fixedRoutePlan(engine, leg)
    const { scene: target, position, mode } = plan.completion
    assert.deepEqual(inputPlan, plan)
    assert.equal(scene, leg.scene)
    const committed = committedRouteReceipt({
      id: leg.id,
      engine,
      trace: leg === INN_DOOR_RETURN_FRESH ? fresh : story,
      scene,
      startOrder,
      endOrder,
      ready: mode === 'ready',
      end: {
        scene: engine === 'game' ? Number(target.slice(1)) + 1 : target,
        position,
        dialog: mode === 'dialogue',
        runtime: { dialogue: mode === 'dialogue' },
      },
      inputCount: replay.steps.length,
    })
    assert.deepEqual(committed, replay)
    assert.deepEqual(
      committed.steps.map(({ order: _order, ...step }) => step),
      plan.steps,
    )
    assert.deepEqual(committed.completion, plan.completion)
    return committed
  })
}

function inspectNativeCalls(trace, rows, report, commands, issue) {
  const { engine, markers } = report
  const game = engine === 'game'
  return dialogues.map(({ id, scene, actor: owner, behavior, first }) => {
    const matches = trace.causes.filter(
      (event) =>
        event.scene === scene &&
        (game
          ? event.phase === 'command' &&
            event.channel === 'trigger' &&
            event.actor === Number(owner.slice(1)) &&
            event.ip === first &&
            equal(event.command, commands[first])
          : event.phase === 'run-started' &&
            event.author?.entity === owner &&
            event.author?.channel === 'trigger' &&
            event.author?.behavior === behavior),
    )
    const event = matches[0]
    if (matches.length !== 1)
      issue('different-native-return-dialogue-caller', null, {
        id,
        scene,
        owner,
        first,
        behavior,
        orders: matches.map(({ order }) => order),
      })
    if (!event) return { id }
    const marker = markers[`${id}-before`]
    const approach = rows.find(({ id }) => id === marker?.frameId)
    const inputs = trace.inputs.filter(
      (input) =>
        input.key === 'Enter' &&
        input.type === 'keydown' &&
        input.order < event.order &&
        input.atMs >= approach?.atMs,
    )
    const [input] = inputs
    const launch = rows.findLast(
      (row) => row.atMs <= event.atMs && row.lit && row.world.scene === scene,
    )
    const stance = approach && crew(approach)
    if (
      inputs.length !== 1 ||
      !approach?.lit ||
      approach.world.scene !== scene ||
      approach.atMs !== marker.atMs ||
      hasInk(approach) ||
      !equal(actor(approach)?.position, marker.position) ||
      actor(approach)?.facing !== (id === 'return-ferry' ? 'down' : 'up') ||
      stance.length !== 2 ||
      stance.some(
        ({ frame, facing }) => frame !== ['down', 'left', 'up', 'right'].indexOf(facing) * 3,
      ) ||
      !launch ||
      input.atMs > event.atMs ||
      !actor(launch, owner) ||
      (id === 'wang-warning' &&
        (!equal(actor(launch, owner)?.position, [1360, 952]) ||
          !equal(actor(launch)?.position, foot(INN_DOOR_RETURN_END.position))))
    )
      issue('return-dialogue-lacks-real-manual-approach', launch, {
        id,
        inputs,
        approach: witness(approach),
        owner,
        actual: witness(launch),
      })
    return {
      id,
      scene,
      owner,
      ip: first,
      order: event.order,
      runId: event.runId,
      atMs: event.atMs,
      input,
      approach: witness(approach),
      launch: witness(launch),
    }
  })
}

function inspectWangProgression(engine, before, after, trace, pages, call, issue) {
  const game = engine === 'game'
  const trigger = (save) => {
    if (game) {
      const object = save.gs.allEventObjects.find(({ id }) => id === 76)
      return {
        position: [object.x, object.y],
        selection: object.triggerLabel,
        range: object.triggerMode,
        cursor: object.triggerResume ?? null,
      }
    }
    const state = save.world.script.behaviors.entities.s004.e76
    const pos = save.world.script.entityPos.s004.e76
    return {
      position: foot([pos.col, pos.row]),
      selection: state.trigger.selection.value,
      range: state.triggerActivation.value.range,
      cursor: state.trigger.cursor ?? null,
    }
  }
  const prior = trigger(before),
    terminal = trigger(after)
  const first = pages.find(({ id }) => id === 'wang-warning')
  const target = { scene: 's004', entity: 'e76' }
  const ownCommands = trace.causes.filter(
    (event) => event.runId === call.runId && event.phase === 'command',
  )
  const foregroundPose = ownCommands.filter((event) => {
    const leaf = nativeCommand(event)
    return (
      equal(leaf?.target, target) &&
      ['takeEntity', 'faceEntityToParty', 'setEntityFrame'].includes(leaf.kind)
    )
  })
  const update = game
    ? trace.causes.find(({ order }) => order === call.order)
    : trace.causes.find(
        (event) =>
          event.runId === call.runId &&
          event.phase === 'command' &&
          nativeCommand(event)?.kind === 'setEntityTriggerActivation' &&
          equal(nativeCommand(event).target, target) &&
          equal(nativeCommand(event).selection, {
            kind: 'use',
            value: { on: 'interact', range: 2 },
          }),
      )
  const selection = game ? 'L_3390' : 'legacy-004'
  if (
    !update ||
    !(call.atMs <= update.atMs && update.atMs <= first?.atMs) ||
    !equal([prior.position, prior.selection, prior.range], [[1360, 952], selection, 3]) ||
    !equal([terminal.position, terminal.selection, terminal.range], [[1360, 952], selection, 2]) ||
    (game && terminal.cursor?.ip !== 3424)
  )
    issue('wang-warning-did-not-commit-native-trigger-progression', null, {
      id: 'e76',
      prior,
      terminal,
      update,
    })
  if (
    !game &&
    (!equal(
      foregroundPose.map(nativeCommand).map(({ kind }) => kind),
      ['takeEntity', 'faceEntityToParty', 'setEntityFrame'],
    ) ||
      nativeCommand(foregroundPose.at(-1))?.frame !== 0 ||
      !(update?.order < foregroundPose[0]?.order && foregroundPose.at(-1).atMs <= first?.atMs))
  )
    issue('wang-foreground-frame-is-not-committed-before-speaking', null, {
      id: 'e76',
      actual: foregroundPose,
    })
  return {
    prior,
    terminal,
    activationOrder: update?.order,
    activationAtMs: update?.atMs,
    poseOrders: foregroundPose.map(({ order }) => order),
  }
}

const cursorInSlot = ([kind, _text, _x, y], slot) =>
  kind === 'cursor' && (slot === 'top' ? y < 100 : y >= 100)
const normalizedInk = ([kind, value, ...geometry], locale) => [
  kind,
  kind === 'cursor'
    ? null
    : kind === 'portrait'
      ? asset(value)
      : typeof value === 'string'
        ? (locale[value] ?? value).replace(/[∶：:]/gu, '：').replace(/\s/gu, '')
        : value,
  ...geometry,
]

function portraitAtCenter([, value, x, y, width, height], group, engine) {
  const [cx, cy] = group.slot === 'top' ? [48, 55] : [270, 144]
  const half = engine === 'game' ? (size) => Math.floor(size / 2) : (size) => size / 2
  return asset(value) === group.portrait && x === cx - half(width) && y === cy - half(height)
}

const orderedInk = (marks) =>
  marks.toSorted((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))

function paintedPortraitsMatch(portraits, groups, engine) {
  return (
    portraits.length === groups.length &&
    groups.every(
      (group) => portraits.filter((mark) => portraitAtCenter(mark, group, engine)).length === 1,
    )
  )
}

function dialogueInk(mark, locale) {
  const [kind, value, x, y, ...size] = normalizedInk(mark, locale)
  // Integer-centered and half-pixel-centered draws use the same logical portrait center.
  return [
    kind,
    value,
    kind === 'portrait' ? Math.ceil(x) : x,
    kind === 'portrait' ? Math.ceil(y) : y,
    ...size,
  ]
}

export function inspectReturnConfirmation(inputs, shownAtMs, consumedByAtMs, nextPageAtMs) {
  const within = inputs.filter(
    ({ key, atMs }) => key === 'Enter' && atMs >= shownAtMs && atMs < consumedByAtMs,
  )
  const [down] = within
  // The native command can execute during keyboard.down, before the driver's keyboard.up.
  const up = down && inputs.find(({ order }) => order > down.order)
  const verified =
    down?.type === 'keydown' &&
    !down.repeat &&
    up?.type === 'keyup' &&
    up.key === down.key &&
    !up.repeat &&
    up.atMs >= down.atMs &&
    up.atMs < nextPageAtMs &&
    equal(within, up.atMs < consumedByAtMs ? [down, up] : [down])
  return { verified, down, up, within }
}

function inspectPages(rows, report, trace, source, callers, issue) {
  const { engine, pages, storyBounds } = report
  const { pages: groups, locale, commands } = source
  const actual = compareRenderedDialogue(
    rows
      .filter(({ world, effects }) => world && !effects.battle)
      .map(({ world, slots, atMs }) => ({ scene: world.scene, slots, atMs })),
    groups,
    locale,
  )
  for (const finding of actual.findings)
    issue(
      finding.issue,
      rows.find(({ atMs }) => atMs === finding.atMs),
      { id: finding.rows?.[0]?.id, finding },
    )
  if (pages.length !== groups.length)
    issue('wrong-return-dialogue-page-count', null, {
      expected: groups.length,
      actual: pages.length,
    })
  return groups.flatMap((group, index) => {
    const page = pages[index]
    if (!page) return []
    const { id, scene, slot, rows: lines, portrait } = group
    const ids = lines.map(({ id }) => id)
    const text = lines.map(({ text }) => text).join('')
    const caller = callers.find((call) => call.id === id)
    if (
      page.id !== id ||
      page.scene !== scene ||
      page.style !== slot ||
      asset(page.portrait ?? null) !== portrait ||
      !sameText(page.text, text) ||
      (engine === 'game'
        ? (page.caller ?? page.ip) !== lines.at(-1).ip + 1
        : !equal(page.textIds, ids))
    )
      issue('wrong-return-confirmed-source-page', null, {
        id: ids[0],
        expected: group,
        actual: page,
      })
    const row = rows.findLast(
      (draw) =>
        draw.lit &&
        draw.world.scene === scene &&
        draw.atMs <= page.atMs &&
        draw.atMs >= Math.max(caller?.atMs ?? 0, pages[index - 1]?.atMs ?? 0) &&
        draw.marks.some((mark) => cursorInSlot(mark, slot)) &&
        draw.slots.some((s) => s.slot === slot && sameText(s.lines.join(''), text)),
    )
    if (!row) {
      issue('missing-return-page-actual-frame', null, { id: ids[0] })
      return []
    }
    const drawn = row.slots.find((s) => s.slot === slot && sameText(s.lines.join(''), text))
    const renderedSpeaker =
      (locale[drawn.speaker] ?? drawn.speaker)?.replace(/[∶：:]$/u, '') ?? null
    if (
      renderedSpeaker !== group.speaker ||
      drawn.portraitLayout !== group.portraitLayout ||
      !equal(
        drawn.lines.map((line) => line.replace(/\s/gu, '')),
        lines.map(({ text }) => text.replace(/\s/gu, '')),
      )
    )
      issue('wrong-return-rendered-page-content', row, {
        id: ids[0],
        expected: group,
        actual: drawn,
      })
    const until =
      index === 0
        ? (trace.causes.find(
            (event) =>
              event.order > caller?.order &&
              event.runId === caller?.runId &&
              event.phase === 'command' &&
              (engine === 'game' ? event.ip === 5053 : nativeCommand(event)?.kind === 'loadScene'),
          )?.atMs ?? pages[index + 1]?.atMs)
        : pages[index + 1]?.atMs
    const nextPageAtMs = pages[index + 1]?.atMs ?? storyBounds.endAtMs
    const confirmation = inspectReturnConfirmation(
      trace.inputs,
      page.atMs,
      until ?? nextPageAtMs,
      nextPageAtMs,
    )
    if (!confirmation.verified)
      issue('return-page-confirmation-not-consumed-once', row, { id: ids[0], confirmation })
    const previous = groups[index - 1]
    const retained =
      previous?.id === id &&
      previous.slot !== slot &&
      !commands.slice(previous.rows.at(-1).ip + 1, lines[0].ip).some(({ opcode }) => opcode === 5)
    const visible = retained ? [previous, group] : [group]
    const expectedText = visible.flatMap(({ slot, portraitLayout, speaker, rows }) => {
      const [x, y] =
        slot === 'top' ? [portraitLayout ? 96 : 44, 26] : [portraitLayout ? 20 : 44, 126]
      return [
        ...(speaker ? [['title', `${speaker}：`, slot === 'top' ? 80 : 4, y - 18]] : []),
        ...rows.map(({ text }, index) => ['text', text.replace(/\s/gu, ''), x, y + 18 * index]),
      ]
    })
    const textInk = row.marks
      .filter(([kind]) => ['text', 'title'].includes(kind))
      .map((mark) => normalizedInk(mark, locale))
    const portraits = row.marks.filter(([kind]) => kind === 'portrait')
    const expectedPortraits = visible.filter(({ portrait }) => portrait !== null)
    const paintedCursor = row.marks.filter((mark) => cursorInSlot(mark, slot))
    const inactive = row.marks.filter((mark) => mark[0] === 'cursor' && !cursorInSlot(mark, slot))
    const priorDraw = rows.findLast((draw) => draw.atMs <= pages[index - 1]?.atMs && draw.lit)
    const keptCursor =
      engine === 'game' &&
      retained &&
      inactive.length === 1 &&
      priorDraw?.marks.some((mark) => equal(mark, inactive[0])) &&
      trace.inputs.filter(
        ({ key, type, atMs, repeat }) =>
          key === 'Enter' &&
          type === 'keydown' &&
          !repeat &&
          atMs >= pages[index - 1].atMs &&
          atMs < page.atMs,
      ).length === 1
        ? inactive[0]
        : null
    if (
      !equal(orderedInk(textInk), orderedInk(expectedText)) ||
      !paintedPortraitsMatch(portraits, expectedPortraits, engine) ||
      paintedCursor.length !== 1 ||
      paintedCursor[0][3] !== expectedText.at(-1)[3] ||
      (inactive.length && !keptCursor)
    )
      issue('wrong-native-painted-return-dialogue', row, {
        id: ids[0],
        marks: row.marks,
        expectedText,
        expectedPortraits,
      })
    return [
      {
        id,
        ids,
        slot,
        frame: row.id,
        atMs: row.atMs,
        confirmedAtMs: confirmation.down?.atMs,
        rawMarks: row.marks,
        keptCursor,
        marks: orderedInk(
          row.marks.filter((mark) => mark !== keptCursor).map((mark) => dialogueInk(mark, locale)),
        ),
        view: witness(row),
      },
    ]
  })
}

function worldDialogueCauses(causes, rows, ferry, encounters) {
  const first = rows.find(({ effects }) => effects.battle)
  const last = rows.findLast(({ effects }) => effects.battle)
  const otherDrawOrders = new Set([
    ...(ferry?.frozenRemoteOrders ?? []),
    ...encounters.flatMap(({ dialogueDrawOrders }) => dialogueDrawOrders),
  ])
  // The shared world checker requires an actual world draw for each dialogue receipt.
  // Native battle slots can precede the next world draw while pointing to its prior render ID.
  return causes.filter((event) => {
    if (otherDrawOrders.has(event.order)) return false
    if (
      event.engine !== 'reforge' ||
      event.scene !== grass.scene ||
      event.runId != null ||
      !(event.atMs >= first?.atMs && event.atMs <= last?.atMs)
    )
      return true
    if (event.phase === 'dialogue-presentation')
      return (
        !event.slots.length ||
        event.slots.some(
          ({ dialogueId, owner }) =>
            dialogueId !== '__battle' || owner?.kind !== 'battle-choreography',
        )
      )
    if (event.phase !== 'dialogue') return true
    const slots = [...event.beforeSlots, ...event.afterSlots]
    return !slots.length || slots.some(({ dialogueId }) => dialogueId !== '__battle')
  })
}

function inspectFerryHandoff(rows, pages, handoffs, trace, engine, commands, caller, issue) {
  const page = pages.find(({ id }) => id === 'return-ferry')
  const cut = handoffs.find(({ id }) => id === 's005')
  if (!page || !cut || !caller.runId) return null
  const game = engine === 'game'
  const inRun = trace.causes.filter(({ runId }) => runId === caller.runId)
  const command = (ip, match) =>
    inRun.find(
      (event) =>
        event.phase === 'command' &&
        (game
          ? event.ip === ip && equal(event.command, commands[ip])
          : match(nativeCommand(event))),
    )
  const load = command(5053, (leaf) => leaf?.kind === 'loadScene' && leaf.scene === 's005')
  const select = command(
    null,
    (leaf) =>
      leaf?.kind === 'selectSceneHooks' &&
      leaf.scene === 's005' &&
      equal(leaf.selection.onEnter, { kind: 'use', value: 'return-with-linger' }),
  )
  const hooks = game
    ? []
    : trace.causes.filter(
        (event) =>
          event.phase === 'run-started' &&
          event.author?.kind === 'scene-hook' &&
          event.author.scene === 's005' &&
          event.author.slot === 'onEnter' &&
          event.author.hook === 'return-with-linger',
      )
  const [hook] = hooks
  const hookCommands = !hook
    ? []
    : trace.causes.filter((event) => event.runId === hook.runId && event.phase === 'command')
  const music = game
    ? command(5055)
    : hookCommands.find(
        (event) =>
          nativeCommand(event)?.kind === 'playMusic' &&
          asset(nativeCommand(event).asset) === 49 &&
          equal(event.occurrence.path.slice(0, 3), ['initial', 'entry', 'prepare']),
      )
  const disarm = hookCommands.find(
    (event) =>
      nativeCommand(event)?.kind === 'selectSceneHooks' &&
      nativeCommand(event).scene === 's005' &&
      nativeCommand(event).selection.onEnter?.kind === 'inherit',
  )
  const firstNewTrack = rows.find((row) => asset(row.effects.music) === 49)
  if (
    !load ||
    !music ||
    !(page.confirmedAtMs <= load.atMs && load.order < music.order) ||
    !firstNewTrack?.image.black ||
    music.atMs > firstNewTrack.atMs ||
    firstNewTrack.atMs >= cut.firstVisible.atMs ||
    cut.firstVisible.music !== 49 ||
    (!game &&
      (hooks.length !== 1 ||
        !select ||
        !disarm ||
        !(
          select.order < load.order &&
          load.order < hook.order &&
          hook.order < music.order &&
          music.order < disarm.order &&
          disarm.atMs >= cut.firstVisible.atMs
        )))
  )
    issue('wrong-native-ferry-destination-or-music-cue', firstNewTrack, {
      id: page.id,
      loadOrder: load?.order,
      musicOrder: music?.order,
      hook: hook?.author,
      disarmedOrder: disarm?.order,
      firstVisible: cut.firstVisible,
    })
  const reference = rows.findLast(
    (row) =>
      row.id >= page.frame &&
      row.id < cut.firstVisible.frame &&
      row.lit &&
      !row.fading &&
      row.slots.some((slot) => slot.portrait === 39),
  )
  const sequence = rows.filter((row) => row.id > reference?.id && row.id < cut.firstVisible.frame)
  const black = sequence.find((row) => row.image.black)
  if (!reference?.backdrop || !black) {
    issue('missing-visible-ferry-dialogue-fade-to-black', reference, { id: page.id })
    return null
  }
  const tail = sequence.filter((row) => row.id <= black.id)
  const earlyPixels = sequence.find((row) => row.id > black.id && !row.image.black)
  if (earlyPixels)
    issue('ferry-leaked-pixels-after-black-before-s005-reveal', earlyPixels, { id: page.id })
  const redraw = tail.find(
    (row) =>
      row.painted ||
      !row.effects.held ||
      row.world?.scene !== 's014' ||
      !equal(row.world.camera, reference.world.camera) ||
      !equal(row.marks, reference.marks),
  )
  if (redraw) issue('ferry-source-composition-repainted-during-fade', redraw, { id: page.id })
  // L5047–L5051 stage the other shore while the last Zhang Si page is frozen.
  // Admit only the same ceremony's off-map preparation if the real source never redraws.
  const remote = (leaf) =>
    leaf?.target?.scene === 's005' &&
    ((leaf.kind === 'setEntityPos' && ['e116', 'e123'].includes(leaf.target.entity)) ||
      (leaf.kind === 'setEntityState' && leaf.target.entity === 'e123') ||
      (leaf.kind === 'selectEntityBehavior' &&
        leaf.channel === 'auto' &&
        leaf.target.entity === 'e116'))
  const frozenRemoteOrders =
    game || redraw
      ? []
      : inRun
          .filter(
            (event) =>
              event.phase === 'command' &&
              event.scene === 's014' &&
              event.atMs >= page.confirmedAtMs &&
              event.order < load?.order &&
              remote(nativeCommand(event)) &&
              sequence.find((row) => row.atMs >= event.atMs)?.effects.held,
          )
          .map(({ order }) => order)
  const ink = [],
    background = []
  for (let index = 0; index < reference.image.luma.length; index++) {
    const value = reference.image.luma[index]
    const delta = Math.abs(value - reference.backdrop.luma[index])
    if (value > 42 && delta >= 24) ink.push(index)
    else if (value > 30 && delta <= 2) background.push(index)
  }
  const sum = (row, positions) =>
    positions.reduce((total, index) => total + row.image.luma[index], 0)
  const samples = sequence
    .filter((row) => row.id < black.id && row.fading)
    .map((row) => ({
      row,
      world: sum(row, background) / sum(reference, background),
      dialogue: sum(row, ink) / sum(reference, ink),
    }))
    .filter(({ world }) => world >= 0.12 && world <= 0.9)
  const wrong = samples.find(({ world, dialogue }) => Math.abs(world - dialogue) > 0.16)
  if (ink.length < 4 || background.length < 20 || !samples.length || wrong)
    issue('ferry-dialogue-and-scene-did-not-fade-together', wrong?.row ?? reference, {
      id: page.id,
      inkPixels: ink.length,
      backgroundPixels: background.length,
      samples: samples.length,
      difference: wrong && [wrong.world, wrong.dialogue],
    })
  return {
    source: witness(reference),
    black: witness(black),
    firstVisible: cut.firstVisible,
    firstMusic: witness(firstNewTrack),
    samples: samples.length,
    loadOrder: load?.order,
    musicOrder: music?.order,
    entryHook: hook?.author,
    entryHookOrder: hook?.order,
    disarmedOrder: disarm?.order,
    frozenRemoteOrders,
  }
}

function dockedBoatSource(original, coast, sprites, commands) {
  const owner = coast.entities.find(({ id }) => id === `e${original.id}`)
  const binding = owner.pages.find(({ id }) => id === owner.initialPage).animation
  assert.deepEqual(
    [original.spriteNum, original.autoLabel, original.nSpriteFrames],
    [196, 'L_36140', 0],
  )
  assert.deepEqual(binding, {
    sprite: 'sprite-196',
    action: 'pal-auto-v1-08679dac4d0551b2',
    loop: true,
  })
  const { x, y } = original
  assert.deepEqual(foot([owner.pos.col, owner.pos.row]), [x, y])
  const { steps, loopFrom } = sprites.find(({ id }) => id === binding.sprite).poses[binding.action]
  assert.deepEqual(
    [steps, loopFrom],
    [
      [
        { frame: 0, durationMs: 1300 },
        { frame: 1, durationMs: 1000 },
        { frame: 0, durationMs: 100 },
      ],
      0,
    ],
  )
  assert.deepEqual(
    commands.slice(36140, 36145).map(({ opcode, operands }) => [opcode, operands]),
    [
      [9, [6, 0, 0]],
      [9, [6, 0, 0]],
      [20, [1, 0, 0]],
      [9, [9, 0, 0]],
      [20, [0, 0, 0]],
    ],
  )
  assert.deepEqual([commands[36145].reset, commands[36145].resetTo], [true, 36140])
  return {
    position: [x, y],
    asset: 196,
    facing: 'down',
    rect: [x - 70, y - 76, 141, 83],
    binding,
    steps,
    periods: { '0/1': steps[0].durationMs + steps[2].durationMs, '1/0': steps[1].durationMs },
  }
}

export function inspectDockedBoatDraws(rows, changes, source, engine, issue, nativeCulls) {
  const { id } = dockedBoat
  const { asset: sprite, position, facing, rect } = source
  const opportunities = rows.filter((row) => row.lit && row.world?.scene === dockedBoat.scene)
  const intersects = (row) => overlaps(rect, [...row.world.camera, 320, 200])
  const inViewport = (row) => {
    // The original NPC cull uses +11 while its actual sprite anchor uses +7.
    const cullY = position[1] - row.world.camera[1] + 11 - rect[3]
    return (
      intersects(row) &&
      (engine === 'game' ? cullY >= -rect[3] && cullY < 200 : !nativeCulls?.has(row.id))
    )
  }
  const stages = opportunities.filter((row) => actor(row, id) || inViewport(row))
  const incorrect = stages.find((row) => {
    const ship = actor(row, id)
    const frame = changes.findLast(({ atMs }) => atMs <= row.atMs)?.state.frame
    return (
      !ship ||
      !inViewport(row) ||
      !equal(
        [ship.asset, ship.position, ship.facing, ship.rect, ship.frame],
        [sprite, position, facing, rect, frame],
      )
    )
  })
  if (!stages.length || incorrect)
    issue('unbound-visible-docked-boat-pose', incorrect, {
      id,
      actual: witness(incorrect),
      inView: stages.length,
    })
  return {
    verified: Boolean(stages.length && !incorrect),
    clipped: opportunities
      .filter((row) => intersects(row) && !inViewport(row))
      .map(({ id, world }) => ({
        frame: id,
        camera: world.camera,
        ...(nativeCulls?.get(id) ? { nativeCull: nativeCulls.get(id) } : {}),
      })),
    frames: stages
      .filter(
        (row, index) => !index || actor(row, id)?.frame !== actor(stages[index - 1], id)?.frame,
      )
      .map((row) => ({
        frame: row.id,
        atMs: row.atMs,
        pose: actor(row, id) && pose(actor(row, id)),
      })),
  }
}

function boatPaintAt(passes, row, clocks) {
  let pass
  if (clocks) {
    // rAF's timestamp can precede the previous canvas sample. Bind the real
    // callback entry instead. The world tap itself may finish after the sample.
    const tick = clocks.findLast((event) => event.atMs <= row.atMs)
    if (!tick) return
    const matched = passes.filter((draw) => draw.causalFrame?.frameId === tick.clock.frameId)
    if (matched.length !== 1) return
    pass = matched[0]
    if (
      !equal(pass.causalFrame, tick.clock) ||
      !(tick.order < pass.order && tick.atMs <= pass.atMs) ||
      passes.some((draw) => draw.order > pass.order && draw.atMs <= row.atMs)
    )
      return
  } else pass = passes.findLast((draw) => draw.atMs <= row.atMs)
  return pass && Math.abs(row.atMs - pass.atMs) <= 45 ? pass : undefined
}

async function dockedBoatCullReceipts(rows, trace, changes, source, atlas) {
  const { id, scene } = dockedBoat
  const culls = new Map()
  const poses = new Map(
    renderedPoseEvidence(trace, id, scene)
      .filter(({ viewportCull }) => viewportCull)
      .map((pose) => [pose.renderId, pose]),
  )
  if (!poses.size) return culls
  const resources = new Map(trace.resources.map((resource) => [resource.order, resource]))
  const checked = new Map()
  for (const row of rows) {
    if (
      !row.lit ||
      row.world?.scene !== scene ||
      !overlaps(source.rect, [...row.world.camera, 320, 200])
    )
      continue
    const pass = trace.worldRenders.findLast(({ atMs }) => atMs <= row.atMs)
    const pose = poses.get(pass?.renderId)
    if (
      !pose ||
      row.atMs - pass.atMs > 45 ||
      !equal([pass.view.camera.x, pass.view.camera.y], row.world.camera)
    )
      continue
    const { viewportCull: selected } = pose
    const frame = changes.findLast(({ atMs }) => atMs <= pass.atMs)?.state.frame
    if (
      !Number.isInteger(frame) ||
      !proveReforgeEventCull(pose, pass, frame) ||
      selected.assetId !== source.binding.sprite ||
      selected.resourceAssetId !== `sprite.pal.${String(source.asset).padStart(3, '0')}` ||
      !equal(
        [foot(selected.position), selected.facing, selected.geometry.worldRect],
        [source.position, source.facing, source.rect],
      )
    )
      continue

    const key = `${source.asset}/${frame}`
    const resourceId = selected.selectedFrameResourceId
    const bound = `${key}/${resourceId}`
    if (!checked.has(bound)) {
      if (!atlas.has(key))
        atlas.set(
          key,
          readWorldSpritePose(source.asset, frame).catch(() => null),
        )
      const expected = await atlas.get(key)
      const resource = resources.get(resourceId)
      checked.set(
        bound,
        expected &&
          resource?.width === expected.width &&
          resource.height === expected.height &&
          equal(resource.pixels, [...expected.pixels]) &&
          equal(resource.opaque, [...expected.opaque]),
      )
    }
    if (checked.get(bound))
      culls.set(row.id, { renderId: pass.renderId, order: pose.order, resourceId, frame })
  }
  return culls
}

async function inspectDockedBoat(rows, trace, ferry, page, engine, commands, source, atlas, issue) {
  const { id, scene } = dockedBoat
  if (!ferry?.source || !page) return null
  const game = engine === 'game'
  const visits = new Set(
    trace.worldRenders.filter((row) => row.scene === scene).map(({ sceneVisit }) => sceneVisit),
  )
  const within = (row) =>
    row.scene === scene && visits.has(row.sceneVisit) && row.atMs <= ferry.source.atMs
  const causes = trace.causes.filter(within)
  const model = trace.events.filter(
    (row) => within(row) && row.kind === 'actor' && row.id === id && row.state.frame != null,
  )
  const changes = model.filter((row, i) => !i || row.state.frame !== model[i - 1].state.frame)
  const wrongModel = model.find(
    ({ state }) =>
      state.visible !== true ||
      state.facing !== source.facing ||
      state.sprite !== source.asset ||
      !equal(game ? state.position : foot(state.position), source.position) ||
      ![0, 1].includes(state.frame),
  )
  const ticks = new Map(
    causes
      .filter(({ phase }) => phase === 'auto-batch-start')
      .map(({ tick }, index) => [tick, index]),
  )
  const selected = causes.filter(
    ({ phase, entity, slot }) => phase === 'action-selected' && entity === id && slot === 'base',
  )
  const track = selected[0]?.trackId
  const active =
    game ||
    (selected.length === 1 &&
      causes.some(
        ({ phase, entity, trackId, paused, inputs }) =>
          phase === 'action-gate' &&
          entity === id &&
          trackId === track &&
          paused === false &&
          inputs.source === 'automatic' &&
          inputs.owner === null &&
          !inputs.held &&
          !inputs.fixed &&
          !inputs.explicit,
      ))
  const cadence = changes.slice(1).map((row, index) => {
    const from = changes[index]
    const target = row.state.frame
    const cause = causes.findLast((event) => {
      if (event.order >= row.order || row.atMs - event.atMs > 45) return false
      if (game)
        return (
          event.phase === 'command' &&
          event.channel === 'auto' &&
          event.actor === 203 &&
          event.ip === (target === 1 ? 36142 : 36144) &&
          equal(event.command, commands[event.ip])
        )
      return (
        event.phase === 'action-advance-end' &&
        event.entity === id &&
        event.trackId === track &&
        event.failed === false &&
        event.state.source === 'automatic' &&
        event.state.owner === null &&
        equal(event.state.binding, source.binding) &&
        source.steps[event.state.stepIndex]?.frame === target &&
        row.state.frameDebug?.action === target &&
        row.state.frameDebug.override == null
      )
    })
    return {
      frame: target,
      from: from.state.frame,
      atMs: row.atMs,
      order: row.order,
      cause: cause?.order,
      elapsedMs: game ? (ticks.get(row.tick) - ticks.get(from.tick)) * 100 : row.atMs - from.atMs,
      expectedMs: source.periods[`${from.state.frame}/${target}`],
    }
  })
  if (
    visits.size !== 1 ||
    wrongModel ||
    !active ||
    cadence.length < 3 ||
    cadence.some(
      ({ cause, elapsedMs, expectedMs }, index) =>
        !cause || expectedMs == null || (index > 0 && !(Math.abs(elapsedMs - expectedMs) <= 45)),
    )
  ) {
    issue('unproved-docked-boat-native-cycle', null, { id, wrongModel, track, cadence })
    return null
  }
  const sourceRows = rows.filter(({ id }) => id <= ferry.source.frame)
  const nativeCulls = game
    ? null
    : await dockedBoatCullReceipts(sourceRows, trace, changes, source, atlas)
  const drawn = inspectDockedBoatDraws(sourceRows, changes, source, engine, issue, nativeCulls)
  const pageRow = rows.find(({ id }) => id === page.frame)
  const frozenSource = rows.find(({ id }) => id === ferry.source.frame)
  const expected = actor(frozenSource, id)
  const fadeRows = rows.filter(({ id }) => id > ferry.source.frame && id <= ferry.black.frame)
  const wrongFade = fadeRows.find((row) => !row.effects.held || !equal(actor(row, id), expected))
  if (!expected || !actor(pageRow, id) || !fadeRows.length || wrongFade)
    issue('docked-boat-repainted-or-missing-during-ferry-fade', wrongFade ?? pageRow, {
      id,
      frozen: witness(frozenSource),
    })
  if (!drawn.verified || !expected || !actor(pageRow, id) || !fadeRows.length || wrongFade)
    return null
  return {
    id,
    source: game ? 'L_36140–L_36145' : source.binding.action,
    cadence,
    drawn: drawn.frames,
    clipped: drawn.clipped,
    page: { frame: pageRow.id, pose: pose(actor(pageRow, id)) },
    held: { from: fadeRows[0].id, to: fadeRows.at(-1).id, pose: pose(expected) },
  }
}

/** Bind the moored boat to its own saved phase until the target world has fully appeared. */
export function inspectReturnBoatReveal(
  rows,
  trace,
  predecessor,
  handoff,
  source,
  engine,
  issue,
  precedingTraces,
) {
  if (!handoff?.firstVisible || !handoff.settled) return null
  const { id, scene, originalId } = returnBoat
  const game = engine === 'game'
  const { position, asset: sprite, facing, rect, binding, steps } = source
  const materialized = trace.events.find(
    (e) =>
      e.scene === scene &&
      e.kind === 'actor' &&
      e.id === id &&
      e.source === (game ? 'commit:scene-materialized' : 'commit:scene-materialization'),
  )
  const inVisit = (e) => e.scene === scene && e.sceneVisit === materialized?.sceneVisit
  const boatDraws = trace.events.filter(
    (e) => inVisit(e) && e.kind === 'actor-render' && e.id === id,
  )
  const passes = trace.worldRenders.filter(inVisit)
  const clocks = game ? null : trace.causes.filter((e) => inVisit(e) && e.phase === 'clock')
  const samples = rows
    .filter(
      (row) =>
        row.world?.scene === scene &&
        row.id <= handoff.settled.frame &&
        row.painted &&
        !row.effects.held,
    )
    .map((row) => {
      const pass = boatPaintAt(passes, row, clocks)
      const drawn = boatDraws.find(
        (e) => e.renderId <= pass?.renderId && pass?.renderId <= e.throughRenderId,
      )
      return { row, body: actor(row, id), pass, drawn }
    })
  const settled = samples.find(({ row }) => row.id === handoff.settled.frame)
  const track =
    !game &&
    trace.causes.findLast(
      (e) =>
        e.phase === 'action-track' &&
        e.order < materialized?.order &&
        e.origin?.kind === 'restored' &&
        e.origin.entity === id &&
        e.origin.slot === 'base' &&
        e.origin.preparation?.scene === scene,
    )
  const handoffState = precedingTraces && readCarriedActionBase(precedingTraces, trace, track)
  const saved = game
    ? predecessor.gs.allEventObjects.find(({ id }) => id === originalId)
    : precedingTraces
      ? handoffState?.base
      : predecessor.sceneRuntime[scene]?.actions.find(({ entity }) => entity === id)?.base
  const frame = game ? saved?.scriptedFrame : steps[saved?.stepIndex]?.frame
  const wrongDraw = samples.find(({ body, drawn, row, pass }, index) => {
    const native = drawn?.state
    return (
      !body ||
      !native ||
      (!game && index > 0 && pass.order <= samples[index - 1].pass.order) ||
      !equal([pass.view.camera.x, pass.view.camera.y], row.world.camera) ||
      !equal(
        [body.asset, body.frame, body.position, body.facing, body.rect],
        [sprite, frame, position, facing, rect],
      ) ||
      native.drawStatus !== 'drawn' ||
      native.frame !== frame ||
      native.facing !== facing ||
      !equal(native.geometry?.worldRect, rect) ||
      native.frameResourceId !== body.frameResourceId
    )
  })
  let clock
  if (game) {
    const resume = trace.causes.find(
      (e) => inVisit(e) && e.phase === 'auto-step' && e.actor === originalId,
    )
    if (
      resume?.order > settled?.pass?.order &&
      equal(
        [resume.before?.ip, resume.before?.idle, resume.before?.frame],
        [saved?.autoCursor?.ip, saved?.autoCursor?.idleFrameCount, frame],
      )
    )
      clock = { resumed: resume.order, saved: resume.before }
  } else {
    const gates = trace.causes.filter(
      (e) => inVisit(e) && e.phase === 'action-gate' && track && e.trackId === track.trackId,
    )
    const hold = gates[0]
    const resume = gates.find((gate) => gate.paused === false)
    const advance = trace.causes.find(
      (e) => inVisit(e) && e.phase === 'action-advance-end' && track && e.trackId === track.trackId,
    )
    if (
      track &&
      equal(track.origin.input, saved) &&
      equal(track.definition.steps, steps) &&
      equal(track.state.binding, binding) &&
      track.state.stepIndex === saved?.stepIndex &&
      track.state.elapsedInStepMs === saved?.elapsedInStepMs &&
      hold?.order < samples[0]?.pass?.order &&
      hold.paused === true &&
      hold.inputs?.source === 'automatic' &&
      hold.inputs.owner === null &&
      hold.inputs?.entryHeld === true &&
      resume?.order > settled?.pass?.order &&
      resume.inputs?.entryHeld === false &&
      advance?.order > resume.order &&
      advance.failed === false
    )
      clock = {
        track: track.trackId,
        held: hold.order,
        resumed: resume.order,
        saved,
        ...(handoffState && { handoff: handoffState }),
      }
  }
  if (
    ![0, 1].includes(frame) ||
    materialized?.state.frame !== frame ||
    !samples.some(({ row }) => row.id === handoff.firstVisible.frame) ||
    !settled ||
    wrongDraw ||
    !clock
  ) {
    issue('unproved-return-boat-phase-through-reveal', wrongDraw?.row ?? samples[0]?.row, {
      id,
      savedFrame: frame,
      expectedPhase: saved,
      drawnFrame: wrongDraw?.body?.frame,
      materialized: materialized?.order,
      clock,
    })
    return null
  }
  return {
    id,
    firstVisible: handoff.firstVisible.frame,
    settled: handoff.settled.frame,
    frame,
    draws: samples.length,
    clock,
  }
}

export function inspectInnDoorReturnVillage(rows, pages, source, issue) {
  const { xiulanRect } = source
  const visible = rows.filter(
    (row) =>
      row.lit &&
      row.world.scene === 's004' &&
      (actor(row, 'e84') || overlaps(xiulanRect, [...row.world.camera, 320, 200])),
  )
  const xiulan = source.objects[84]
  assert.deepEqual(source.commands[4896].operands, [85, 0, 0])
  const incorrect = visible.find((row) => {
    const body = actor(row, 'e84')
    return !equal(body && [body.asset, body.position, body.facing, body.frame, body.rect], [
      xiulan.spriteNum,
      [1376, 944],
      'down',
      0,
      xiulanRect,
    ])
  })
  if (!visible.length || incorrect)
    issue('wrong-xiulan-native-facing-or-frame', incorrect ?? visible[0], {
      id: 'e84',
      actual: witness(incorrect),
      first: witness(visible[0]),
    })
  const standingWang = (row) => {
    const wang = actor(row, 'e76')
    return (
      wang?.asset === source.objects[76].spriteNum &&
      equal([wang.position, wang.facing, wang.frame], [[1360, 952], 'down', 0])
    )
  }
  const misposedWang = rows.find(
    (row) => row.lit && row.world.scene === 's004' && hasInk(row) && !standingWang(row),
  )
  if (misposedWang)
    issue('wrong-wang-first-visible-speaking-pose', misposedWang, {
      id: 'e76',
      actual: witness(misposedWang),
    })
  for (const page of pages.filter(({ id }) => id === 'wang-warning')) {
    const row = rows.find(({ id }) => id === page.frame)
    if (!actor(row, 'e84') || !standingWang(row))
      issue('missing-or-misplaced-return-dialogue-actor', row, {
        id: page.ids[0],
        actual: witness(row),
      })
  }
  return witness(visible[0])
}

/** The first clear frame and the declared control frame must expose the same clean approach. */
export function inspectInnDoorReturnClearance(rows, finalPage, marker, target, releaseAtMs, issue) {
  const terminal = rows.find(({ id }) => id === marker?.frameId)
  const source = rows.find(({ id }) => id === finalPage?.frame)
  if (!source || !terminal || !Number.isFinite(finalPage?.confirmedAtMs)) {
    issue('missing-native-final-warning-or-control', terminal, { id: 'wang-warning' })
    return null
  }
  const after = rows.filter(
    (row) =>
      row.id > source.id && row.atMs >= finalPage.confirmedAtMs && row.id <= terminal.id && row.lit,
  )
  const firstClean = after.find((row) => !hasInk(row))
  const retained = after.find(
    (row) => (row.id >= firstClean?.id || row.atMs >= releaseAtMs) && hasInk(row),
  )
  const leader = actor(terminal)
  const expected = foot(target.position)
  if (
    !terminal.lit ||
    terminal.fading ||
    terminal.atMs !== marker.atMs ||
    terminal.world?.scene !== target.scene ||
    !equal(leader?.position, expected) ||
    leader.facing !== target.facing ||
    !equal(terminal.world.camera, cameraAt(expected)) ||
    marker.facing !== target.facing ||
    !equal(marker.position, expected) ||
    hasInk(terminal) ||
    !firstClean ||
    retained
  )
    issue('dialogue-not-clean-at-inn-door-control', retained ?? terminal, {
      id: 'wang-warning',
      firstClean: witness(firstClean),
      terminal: witness(terminal),
    })
  return { firstClear: witness(firstClean), terminal: witness(terminal) }
}

function grassDialogue(rows, paints, pages, groups, inputs, engine, flight, offscreen, issue) {
  if (pages.length !== groups.length)
    issue('wrong-grass-battle-page-count', rows[0], {
      id: grass.id,
      actual: pages.length,
      expected: groups.length,
    })
  return groups.flatMap((group, index) => {
    const page = pages[index],
      previous = pages[index - 1]
    const ids = group.rows.map(({ id }) => id)
    const lines = group.rows.map(({ text }) => text)
    const text = lines.join('')
    const retained = index % 2 ? [[groups[index - 1].slot, groups[index - 1].portrait]] : []
    if (!page) return []
    const box = paints.findLast(
      (paint) =>
        paint.atMs <= page.atMs &&
        paint.atMs >= (previous?.atMs ?? 0) &&
        sameText(paint.box?.text, text) &&
        paint.box.style === group.slot &&
        asset(paint.box.portrait) === group.portrait,
    )
    const row = rows.findLast((row) => row.atMs <= page.atMs && !row.image.black)
    const press = inputs.filter(
      ({ atMs, type, key, repeat }) =>
        atMs >= page.atMs &&
        atMs < (pages[index + 1]?.atMs ?? Infinity) &&
        type === 'keydown' &&
        key === 'Enter' &&
        !repeat,
    )
    if (
      !box ||
      !row ||
      !sameText(page.text, text) ||
      page.style !== group.slot ||
      asset(page.portrait) !== group.portrait ||
      page.speaker != null ||
      (engine === 'reforge' && !equal(page.textIds, ids)) ||
      !equal(
        box.retained.map(([slot, portrait]) => [slot, asset(portrait)]),
        retained,
      ) ||
      press.length !== 1 ||
      (index < 2 ? !(page.atMs < flight?.atMs) : !(page.atMs > offscreen?.atMs))
    )
      issue('wrong-grass-native-battle-dialogue', row, {
        id: ids[0],
        page,
        retained,
        expected: group,
        press,
      })
    const visible = retained.length ? [groups[index - 1], group] : [group]
    const expectedText = visible.flatMap(({ slot, portraitLayout, rows }) => {
      const [x, top] =
        slot === 'top' ? [portraitLayout ? 96 : 44, 26] : [portraitLayout ? 20 : 44, 126]
      return rows.map(({ text }, index) => ['text', text.replace(/\s/gu, ''), x, top + index * 18])
    })
    const marks = row?.marks ?? []
    const actualText = marks
      .filter(([kind]) => kind === 'text')
      .map((mark) => normalizedInk(mark, {}))
    const portraits = marks.filter(([kind]) => kind === 'portrait')
    const expectedPortraits = visible.filter(({ portrait }) => portrait != null)
    const [active, inactive] = [true, false].map((value) =>
      marks.filter((mark) => mark[0] === 'cursor' && cursorInSlot(mark, group.slot) === value),
    )
    const previousRow = rows.findLast((row) => row.atMs <= previous?.atMs && !row.image.black)
    const keptCursor =
      engine === 'game' &&
      retained.length &&
      inactive.length === 1 &&
      previousRow?.marks.some((mark) => equal(mark, inactive[0])) &&
      inputs.filter(
        ({ atMs, key, type, repeat }) =>
          atMs >= previous.atMs &&
          atMs < page.atMs &&
          key === 'Enter' &&
          type === 'keydown' &&
          !repeat,
      ).length === 1
        ? inactive[0]
        : null
    const portraitGeometry = paintedPortraitsMatch(portraits, expectedPortraits, engine)
    if (
      !equal(orderedInk(actualText), orderedInk(expectedText)) ||
      !portraitGeometry ||
      active.length !== 1 ||
      active[0][3] !== expectedText.at(-1)[3] ||
      (inactive.length && !keptCursor)
    )
      issue('wrong-grass-battle-dialogue-paint', row, {
        id: ids[0],
        marks,
        expectedText,
        expectedPortraits,
      })
    if (!row) return []
    return [
      {
        id: page.id,
        ids,
        frame: row.id,
        atMs: row.atMs,
        slot: group.slot,
        portrait: group.portrait,
        marks,
        retained,
        keptCursor,
        placement: orderedInk(
          marks.filter((mark) => mark !== keptCursor).map((mark) => dialogueInk(mark, {})),
        ),
        confirmedAtMs: press[0]?.atMs,
      },
    ]
  })
}

/** Qualify the two actually painted fighters and their original shared, leftward 10 ms steps. */
export function inspectGrassFlight(paints, sound, engine, idle, issue) {
  const movers = paints.filter(({ fighters }) => fighters.length)
  const initial = movers[0]?.fighters.toSorted((a, b) => a.slot - b.slot) ?? []
  const framePose = ({ slot, x, y, firstWidth }) => [slot, x, y, firstWidth]
  const body = (draw) => draw.fighters.map(framePose).toSorted((a, b) => a[0] - b[0])
  const bad = movers.find(
    ({ fighters }) =>
      fighters.length !== grass.nFighters ||
      new Set(fighters.map(({ slot }) => slot)).size !== grass.nFighters ||
      fighters.some(({ slot, id, x, y, firstWidth, frame }) => {
        const original = initial[slot]
        return (
          !original ||
          original.slot !== slot ||
          (engine === 'game' && id !== grass.enemy) ||
          !Number.isFinite(x) ||
          y !== original.y ||
          firstWidth !== original.firstWidth ||
          firstWidth <= 0 ||
          !Number.isInteger(frame) ||
          frame < idle.start ||
          frame >= idle.start + idle.count
        )
      }),
  )
  if (bad || initial.length !== grass.nFighters)
    issue('wrong-number-or-pose-of-grass-fighters', null, { id: grass.id, actual: bad ?? initial })
  const [first] = initial
  const motion = movers
    .filter(
      ({ atMs, fighters }) =>
        atMs >= sound?.atMs - 20 && fighters.some(({ slot, x }) => x !== initial[slot]?.x),
    )
    .filter((paint, index, all) => !index || !equal(body(paint), body(all[index - 1])))
  const stride = (paint) => first?.x - paint.fighters.find(({ slot }) => slot === first.slot)?.x
  const last = motion.at(-1)
  const total = Math.max(...initial.map(({ x, firstWidth }) => Math.ceil((x + firstWidth) / 5) * 5))
  const wrong = motion.find((paint, index) => {
    const distance = stride(paint)
    return (
      !Number.isFinite(distance) ||
      distance <= (index ? stride(motion[index - 1]) : 0) ||
      distance % 5 !== 0 ||
      paint.fighters.some(({ slot, x }) => initial[slot]?.x - x !== distance)
    )
  })
  const absentDuringFlight = paints.find(
    (paint) => paint.atMs >= motion[0]?.atMs && paint.atMs <= last?.atMs && !paint.fighters.length,
  )
  if (!last || stride(last) !== total || wrong || absentDuringFlight)
    issue('wrong-synchronized-two-fighter-flight', null, {
      id: grass.id,
      total,
      wrong,
      absentDuringFlight,
      last,
    })
  const travelMs = last?.atMs - motion[0]?.atMs
  const sourceTravelMs = (total - stride(motion[0] ?? { fighters: [] })) * 2
  if (!(Math.abs(travelMs - sourceTravelMs) <= 45))
    issue('wrong-grass-flight-cadence', null, { id: grass.id, travelMs, sourceTravelMs })
  return {
    initial,
    first: motion[0],
    last,
    travelMs,
    sourceTravelMs,
    movement: motion.map((draw) => ({ atMs: draw.atMs, poses: body(draw) })),
  }
}

function gameBattleDialogueOrders(trace, menus, battleRows, start, final, issue) {
  const during = ({ atMs }) => atMs >= start?.atMs && atMs <= final?.atMs
  const frames = battleRows.filter(during)
  const overlays = trace.causes.filter(
    (event) =>
      event.engine === 'game' &&
      event.phase === 'dialogue-presentation' &&
      event.scene === grass.scene &&
      during(event),
  )
  const worldPasses = new Map(trace.worldRenders.map((frame) => [frame.renderId, frame]))
  const drawnSlots = (slots) =>
    slots
      .filter(([, text, speaker, portrait]) => text || speaker || portrait !== null)
      .sort(([a], [b]) => a.localeCompare(b))
  const wrong = overlays.findIndex((event, index) => {
    const menu = menus[index]
    const frame = frames[index]
    const world = worldPasses.get(event.renderId)
    return (
      event.source !== 'draw' ||
      !(menu?.atMs <= event.atMs && event.atMs <= frame?.atMs) ||
      (index > 0 && !(frames[index - 1]?.atMs < menu?.atMs)) ||
      !(world?.atMs < start.atMs && world.order < event.order) ||
      world.scene !== event.scene ||
      world.sceneVisit !== event.sceneVisit ||
      !equal(
        drawnSlots(
          event.slots.map(({ slot, visibleText, speaker, portraitIcon }) => [
            slot,
            visibleText,
            speaker ?? null,
            portraitIcon ?? null,
          ]),
        ),
        drawnSlots(
          frame.slots.map(({ slot, lines, speaker, portrait }) => [
            slot,
            lines.filter(Boolean).join('\n'),
            speaker ?? null,
            portrait ?? null,
          ]),
        ),
      )
    )
  })
  if (
    !overlays.length ||
    overlays.length !== menus.length ||
    overlays.length !== frames.length ||
    wrong >= 0
  ) {
    issue('unbound-native-game-battle-dialogue-draw', frames[wrong], {
      id: grass.id,
      menus: menus.length,
      overlays: overlays.length,
      frames: frames.length,
      wrongOrder: overlays[wrong]?.order,
    })
    return []
  }
  return overlays.map(({ order }) => order)
}

export function inspectGameFlightHide(trace, encounter, endAt, command) {
  const hide = trace.causes.find(
    (event) =>
      event.atMs >= endAt &&
      event.phase === 'command' &&
      event.scene === grass.scene &&
      event.actor === 206 &&
      event.ip === grass.resume &&
      equal(event.command, command),
  )
  if (!hide) return null
  const sampleAt = encounter.after.sampledAtMs ?? encounter.readyAtMs
  if (!Number.isFinite(sampleAt) || sampleAt > encounter.readyAtMs) return null
  const commit = trace.events.find(
    (event) =>
      event.kind === 'actor' &&
      event.id === grass.id &&
      event.source === 'commit:applyRawOpcode' &&
      event.scene === grass.scene &&
      event.sceneVisit === hide.sceneVisit &&
      event.tick === hide.tick &&
      event.order > hide.order &&
      event.atMs <= sampleAt,
  )
  if (!commit || !(commit.before?.state > 0) || commit.state?.state !== -commit.before.state)
    return null
  // This tap follows the actual Game trigger scan, which advances each vanished object once.
  const scans = trace.causes.filter(
    (event) =>
      event.phase === 'auto-explore-triggered' &&
      event.scene === grass.scene &&
      event.sceneVisit === hide.sceneVisit &&
      event.order > commit.order &&
      event.atMs <= sampleAt,
  )
  const ticks = scans.map(({ tick }) => tick)
  if (
    ticks.some((tick, index) => !Number.isInteger(tick) || tick <= (ticks[index - 1] ?? hide.tick))
  )
    return null
  return {
    hide: hide.order,
    commit: commit.order,
    ticks,
    expected: Math.max(0, grass.cooldown - ticks.length),
  }
}

function inspectEncounters(rows, report, raw, trace, source, issue) {
  const game = report.engine === 'game'
  const starts = rows.filter((row, i) => row.effects.battle && !rows[i - 1]?.effects.battle)
  if (starts.length !== 1 || report.encounters.length !== 1) {
    issue('unbound-return-world-encounter', starts[0], {
      id: grass.id,
      actual: starts.map(({ id }) => id),
      recorded: report.encounters,
    })
    return []
  }
  const [encounter] = report.encounters,
    [entry] = starts
  const { commands, idle } = source
  assert.deepEqual(
    [raw.engine, raw.seed, raw.overflow, raw.errors],
    [report.engine, grass.seed, false, []],
  )
  assert(
    raw.events.every(
      ({ atMs, order }, index, all) =>
        Number.isFinite(atMs) &&
        Number.isInteger(order) &&
        (!index || (atMs >= all[index - 1].atMs && order > all[index - 1].order)),
    ),
    'grass encounter evidence clock is not monotonic',
  )
  const kind = (name) => raw.events.filter((event) => event.kind === name)
  const one = (name) => {
    const events = kind(name)
    if (events.length !== 1)
      issue('missing-or-repeated-grass-native-event', entry, { id: `${grass.id}/${name}`, events })
    return events[0]
  }
  const contact = one('contact'),
    start = one('battle-start'),
    final = one('finalize')
  const expected = [
    grass.scene,
    grass.id,
    grass.contact,
    game ? 16 : grass.team,
    10,
    game ? 'terminated' : 'enemyFled',
  ]
  if (
    !equal(
      [
        contact?.scene,
        contact?.owner,
        contact?.position.slice(0, 2),
        start?.team,
        game ? start?.field : one('field')?.field,
        final?.outcome,
      ],
      expected,
    ) ||
    !equal(
      [
        encounter.scene,
        encounter.owner,
        encounter.team,
        encounter.position,
        encounter.startAtMs,
        encounter.endAtMs,
        encounter.outcome,
      ],
      [grass.scene, grass.id, grass.team, grass.contact, start?.atMs, final?.atMs, final?.outcome],
    ) ||
    !(
      contact?.atMs <= start?.atMs &&
      start.atMs < final?.atMs &&
      final.atMs <= encounter.readyAtMs
    ) ||
    (game
      ? start?.boss !== false || !equal([final?.owner, final?.resume], [206, grass.resume])
      : !equal(final?.rewards, { exp: 0, cash: 0 }))
  )
    issue('wrong-native-grass-encounter-or-result', entry, {
      id: grass.id,
      contact,
      start,
      final,
      encounter,
      expected,
    })
  const after = encounter.after,
    before = encounter.before
  if (
    before?.hidden !== false ||
    after?.hidden !== true ||
    !equal(
      before?.party.map(([role]) => role),
      ['li-xiaoyao', game ? '1' : 'zhao-linger'],
    ) ||
    !equal([before?.party, before?.items, before?.cash], [after?.party, after?.items, after?.cash])
  )
    issue('grass-flight-changed-party-or-reward-state', entry, { id: grass.id, before, after })
  if (game) {
    const hide = inspectGameFlightHide(trace, encounter, final?.atMs, commands[grass.resume])
    if (!hide || after?.cooldown !== hide.expected)
      issue('missing-original-grass-hide-after-flight', entry, {
        id: grass.id,
        hide,
        cooldown: after?.cooldown,
      })
  } else {
    const commit = one('world-flee-commit')
    if (
      !equal(commit?.state, { phase: 'despawned', remainingTicks: grass.cooldown }) ||
      !(commit.atMs >= start?.atMs && commit.atMs <= encounter.readyAtMs)
    )
      issue('missing-native-grass-hide-commit', entry, { id: grass.id, commit })
  }
  const battleRows = rows.filter((row) => row.effects.battle)
  const during = ({ atMs }) => atMs >= start?.atMs && atMs <= final?.atMs
  const paints = kind('paint').filter((row) => row.battle && during(row))
  const menus = kind('battle-ui').filter(during)
  const dialogueDrawOrders =
    game && report.profile === 'continuous'
      ? gameBattleDialogueOrders(trace, menus, battleRows, start, final, issue)
      : []
  const selector = menus.find(
    (row) =>
      row.selecting !== false || (game ? !['hidden', 'wait'].includes(row.menu) : row.menu != null),
  )
  if (!menus.length || selector || paints.some(({ menu }) => menu != null))
    issue('grass-escape-menu-is-missing-or-selectable', entry, {
      id: grass.id,
      checked: menus.length,
      selector,
    })
  const inputs = trace.inputs.filter(during)
  if (inputs.some(({ type, key, repeat }) => type === 'keydown' && (repeat || key !== 'Enter')))
    issue('unapproved-input-during-grass-flight', entry, { id: grass.id, inputs })
  const sounds = kind('sound').filter(({ id }) => id === 45)
  const [sound] = sounds
  if (sounds.length !== 1 || sound.context !== 'running' || !(sound.duration > 0))
    issue('missing-or-repeated-grass-flight-sound', entry, { id: grass.id, sounds })
  const flight = inspectGrassFlight(paints, sound, report.engine, idle, issue)
  const nearby = battleRows
    .filter((row) => Math.abs(row.atMs - flight.first?.atMs) <= 30)
    .toSorted(
      (a, b) => Math.abs(a.atMs - flight.first.atMs) - Math.abs(b.atMs - flight.first.atMs),
    )[0]
  if (!nearby || hasInk(nearby) || flight.first.box || flight.first.retained.length)
    issue('old-dialogue-on-first-grass-flight-frame', nearby, {
      id: grass.id,
      firstFlight: flight.first,
    })
  const roll = one('rng')
  const value = game ? roll?.value : Math.floor(roll?.value * 100) + 1
  const followup = value < commands[40971].operands[0]
  // The original runner resolves control flow as it queues the battle dialogue and escape cue.
  // Reforge runs that condition after awaiting the flight. Only the native result goes on screen.
  const rollInOrder = game
    ? roll?.atMs >= start?.atMs && roll.atMs <= paints.find(({ box }) => box)?.atMs
    : roll?.atMs >= flight.last?.atMs && roll.atMs <= final?.atMs
  if (
    roll?.method !== (game ? 'rangeInclusive' : 'next') ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > 100 ||
    !rollInOrder
  )
    issue('grass-escape-branch-does-not-match-native-roll', entry, { id: grass.id, roll, value })
  const holdEnd = followup
    ? paints.find((paint) => paint.atMs > flight.last?.atMs && paint.box)
    : final
  const holdMs = holdEnd?.atMs - flight.last?.atMs
  if (!(holdMs >= 420 && holdMs <= 620))
    issue('wrong-grass-flight-offscreen-hold', nearby, { id: grass.id, holdMs })
  const groups = sourceDialogueGroups(commands, [
    { scene: grass.scene, first: 40965, last: 40969, initialSlot: 'bottom' },
    ...(followup ? [{ scene: grass.scene, first: 40972, last: 40978, initialSlot: 'bottom' }] : []),
  ])
  const pages = grassDialogue(
    battleRows,
    paints,
    encounter.pages,
    groups,
    inputs,
    report.engine,
    sound,
    flight.last,
    issue,
  )
  const firstBattle = battleRows.find(
    (row) => !row.effects.battleEntry && !row.image.black && row.atMs >= paints[0]?.atMs - 20,
  )
  const returned = rows.find((row) => row.lit && row.atMs >= final?.atMs)
  if (
    !firstBattle ||
    !returned ||
    returned.world.scene !== grass.scene ||
    hasInk(returned) ||
    !equal(actor(returned)?.position, foot(grass.contact)) ||
    actor(returned, grass.id)
  )
    issue('wrong-first-world-frame-following-grass-flight', returned, {
      id: grass.id,
      actual: witness(returned),
      firstBattle: firstBattle?.id,
    })
  const onscreenUntil = rows.find(
    (row) =>
      row.id > returned?.id &&
      row.lit &&
      row.world.scene === grass.scene &&
      !equal(actor(row)?.position, foot(grass.contact)),
  )
  const leaked = rows.find(
    (row) =>
      row.id >= returned?.id &&
      row.id < onscreenUntil?.id &&
      row.lit &&
      (hasInk(row) || actor(row, grass.id)),
  )
  if (leaked || !onscreenUntil)
    issue('grass-actor-or-dialogue-returns-before-player-moves', leaked, { id: grass.id })
  return [
    {
      id: grass.id,
      position: encounter.position,
      firstBattleFrame: firstBattle?.id,
      firstFlightFrame: nearby?.id,
      firstReturn: witness(returned),
      resumedMovement: witness(onscreenUntil),
      dialogueDrawOrders,
      evidence: {
        contact,
        start,
        final,
        followup,
        roll: { value, atMs: roll?.atMs, phase: game ? 'battle-queue-assembly' : 'after-flight' },
        holdMs,
        sound,
        menuDraws: menus.length,
      },
      flight: {
        initial: flight.initial,
        travelMs: flight.travelMs,
        sourceTravelMs: flight.sourceTravelMs,
        movement: flight.movement,
      },
      pages,
    },
  ]
}

function verifyOpeningLake(rows, trace, source, engine, issue) {
  const start = rows.find((row) => row.lit && row.world.scene === 's019')
  const end = rows.find((row) => row.lit && row.world.scene !== 's019')
  const early = (row) => row.atMs < end?.atMs
  const observed = {
    ...trace,
    causes: trace.causes.filter(early),
    events: trace.events.filter(early),
  }
  const motion = verifyLakeMotion({
    trace: observed,
    engine,
    commands: source.commands,
    ...source.lake,
  })
  for (const finding of motion.findings)
    issue(finding.issue, start, { ...finding, id: finding.id ?? finding.entry })
  return motion.proof
}

function inspectDepartureFormation(rows, engine, issue, continuous) {
  const [key, count] = INN_DOOR_RETURN_LEGS[0].holds[0]
  assert.equal(key, 'ArrowLeft')
  const [x, y] = foot(INN_DOOR_RETURN_START.position)
  const firstDraws = Array.from({ length: count + 1 }, (_, index) =>
    rows.find(
      (row) =>
        row.lit &&
        row.world.scene === INN_DOOR_RETURN_START.scene &&
        equal(actor(row)?.position, [x - 16 * index, y - 8 * index]),
    ),
  )
  // The first two moves consume the 020 trail. A Reforge reload seeds a new trail.
  const inherited =
    engine === 'game' || continuous
      ? [
          [1408, 368, 'right'],
          [1408, 368, 'right'],
          [1440, 384, 'right'],
        ]
      : [
          [1440, 384, 'left'],
          [1440, 384, 'left'],
          [1440, 384, 'left'],
        ]
  for (const [index, row] of firstDraws.entries()) {
    const leader = actor(row),
      follower = actor(row, 'party-member-1')
    const expected = inherited[index] ?? [x - 16 * index + 48, y - 8 * index + 24, 'left']
    if (
      !row ||
      leader?.asset !== 2 ||
      leader.facing !== 'left' ||
      follower?.asset !== 3 ||
      !equal([...follower.position, follower.facing], expected) ||
      Math.floor(follower.frame / 3) !== (follower.facing === 'right' ? 3 : 1)
    )
      issue('wrong-drawn-graveyard-departure-formation', row, {
        id: 'party-member-1',
        step: index,
        expected,
        actual: witness(row),
      })
  }
  return firstDraws.map(witness)
}

function arrivalPoints() {
  const expected = new Map([
    [INN_DOOR_RETURN_START.scene, INN_DOOR_RETURN_START.position],
    ['s005', [119, 50]],
  ])
  for (const { scene, completion } of INN_DOOR_RETURN_LEGS)
    if (completion.scene !== scene) expected.set(completion.scene, completion.position)
  return INN_DOOR_RETURN_SCENES.map((scene) => {
    assert(expected.has(scene), `uncharted 021 entry ${scene}`)
    return { scene, position: foot(expected.get(scene)) }
  })
}

function verifyStanding(rows, marker, target, id, issue) {
  const row = rows.find(({ id }) => id === marker?.frameId)
  const lead = actor(row),
    expected = foot(target.position)
  if (
    !row?.lit ||
    row.fading ||
    row.atMs !== marker.atMs ||
    row.world.scene !== target.scene ||
    !equal(lead?.position, expected) ||
    !equal(marker.position, expected) ||
    (target.facing && lead.facing !== target.facing) ||
    lead.facing !== marker.facing ||
    hasInk(row)
  )
    issue('wrong-inn-return-standing-control', row, { id, marker, target, actual: witness(row) })
  return witness(row)
}

async function inspectRecording(reportPath, engine, source) {
  const directory = dirname(reportPath)
  const file = await readEvidenceArtifact(directory, { path: basename(reportPath) })
  const report = file.value
  const { checks, contextTraces, storyBounds, markers } = report
  assert.deepEqual(
    [report.fragment, report.engine, report.case, report.status, report.errors],
    [fragment, engine, 'story', 'passed', []],
  )
  assert(['verify', 'capture'].includes(report.profile))
  assert.equal(report.kind, report.profile)
  assert.deepEqual(
    [checks.terminalSave, checks.terminalRestore, report.persistence.freshContext],
    ['passed', 'passed', true],
  )
  assert.equal(contextTraces.length, 2)
  assert.deepEqual(report.checkpointWorld, { ...INN_DOOR_RETURN_END, controlReturned: true })
  assert.deepEqual(storyBounds, { startAtMs: markers.start.atMs, endAtMs: markers.end.atMs })
  assert.deepEqual(report.hashes, report.dependencies.hashes)
  assert.deepEqual(
    [report.dependencies.definition.entry, report.dependencies.definition.packageName],
    ['scripts/e2e/inn-door-return.mjs', engine],
  )
  const { findings, issue } = findingsFor(engine)
  const current = await recordingDependencies(repoRoot, report.dependencies.definition)
  try {
    assertDependencyClosure(report.dependencies, current)
  } catch (error) {
    if (!error.actual || !error.expected) throw error
    const changes = Object.entries(error.expected).flatMap(([role, expected]) => {
      if (!Array.isArray(expected)) return []
      const actual = error.actual[role] ?? []
      const missing = expected.filter((entry) => !actual.includes(entry)),
        extra = actual.filter((entry) => !expected.includes(entry))
      return missing.length || extra.length ? [{ role, missing, extra }] : []
    })
    issue('return-dependency-graph-differs', null, { changes })
  }
  const sourceChanges = Object.entries(report.hashes)
    .filter(([file, hash]) => current.hashes[file] !== hash)
    .map(([file, recorded]) => ({ engine, file, recorded, current: current.hashes[file] }))
  const [predecessor, presentation, story, save, fresh, freshPresentation, escapeTrace] =
    await Promise.all([
      readCheckpointInput(report.predecessor, engine, '020'),
      bound(readEvidenceArtifact, directory, report.presentation),
      bound(readLongEvidenceArtifact, directory, contextTraces[0]),
      bound(readEvidenceArtifact, directory, report.checkpoint),
      bound(readLongEvidenceArtifact, directory, contextTraces[1]),
      bound(readEvidenceArtifact, directory, report.freshPresentation),
      bound(readEvidenceArtifact, directory, report.escapeTrace),
    ])
  const [prior, priorSave] = predecessor.artifacts
  assert.equal(prior.sha256, report.predecessor.reportSha256)
  assert.equal(prior.value.profile, 'verify')
  assert.equal(prior.value.checks.terminalRestore, 'passed')
  assert.deepEqual(prior.value.checkpointWorld, { ...INN_DOOR_RETURN_START, controlReturned: true })
  assert.deepEqual([presentation.value.engine, freshPresentation.value.engine], [engine, engine])
  assertActorRecording(story.value, engine)
  assertActorRecording(fresh.value, engine)
  assert.deepEqual(
    verifyTempleRestore(engine, story.value, predecessor.payload),
    checks.predecessorRestore,
  )
  verifyTempleRestore(engine, fresh.value, save.value)
  if (engine === 'game') {
    const capture = story.value.saveCaptures.at(-1),
      completed = story.value.saveCompletions.at(-1)
    assert(capture && completed && capture.order < completed.order)
    assert.equal(completed.captureSeq, capture.seq)
    assertBoatGameSaveCapture(save.value, capture.payload)
  }

  const priorPresentation = await bound(
    readEvidenceArtifact,
    dirname(prior.path),
    prior.value.freshPresentation,
  )
  return inspectDoorReturnJourney({
    reportPath,
    report,
    engine,
    source,
    presentation: presentation.value,
    predecessor: predecessor.payload,
    terminal: save.value,
    story: story.value,
    priorPresentation: priorPresentation.value,
    escape: escapeTrace.value,
    fresh: { trace: fresh.value, presentation: freshPresentation.value },
    findings,
    issue,
    sourceChanges,
    originals: [
      file,
      prior,
      priorSave,
      priorPresentation,
      presentation,
      story,
      save,
      fresh,
      freshPresentation,
      escapeTrace,
    ],
  })
}

async function inspectDoorReturnJourney({
  reportPath,
  report,
  engine,
  source,
  presentation,
  predecessor,
  terminal,
  story,
  priorPresentation,
  previousBounds,
  escape: escapeEvidence,
  fresh,
  findings,
  issue,
  sourceChanges,
  originals,
  precedingTraces,
}) {
  const { storyBounds, markers } = report
  assert.deepEqual(storyBounds, { startAtMs: markers.start.atMs, endAtMs: markers.end.atMs })
  const route = verifyRoute(report, story, fresh?.trace)
  const previous = drawingRows(priorPresentation, previousBounds ?? null, issue)
  const origin = previousBounds
    ? previous.findLast((row) => row.lit)
    : previous.find((row) => row.lit)
  const rows = drawingRows(presentation, storyBounds, issue)
  const first = rows.find((row) => row.lit)
  if (
    !origin ||
    !first ||
    !equal(first.world.camera, origin.world.camera) ||
    asset(first.effects.music) !== asset(origin.effects.music) ||
    !equal(crew(first).map(pose), crew(origin).map(pose))
  )
    issue('starting-formation-differs-from-native-020-readback', first, {
      expected: witness(origin),
      actual: witness(first),
    })
  const initial = verifyStanding(rows, markers.start, INN_DOOR_RETURN_START, 'start', issue)
  const departure = inspectDepartureFormation(rows, engine, issue, report.profile === 'continuous')
  await verifyDraws(rows, story, source.atlas, issue)
  const stride = inspectOrdinaryPlayerStride(report, story, presentation)
  for (const { issue: kind, ...detail } of inspectStoryWalkCycle(report, story, presentation)
    .findings)
    issue(
      kind,
      rows.find(({ id }) => id === detail.paint),
      { id: detail.phase, ...detail },
    )
  for (const { issue: kind, ...detail } of stride.findings) {
    const row = rows.find(({ id }) => id === detail.paints?.[0]?.frame)
    issue(kind, row, detail)
  }
  let restoredEvidence
  if (fresh) {
    const restored = drawingRows(fresh.presentation, null, issue)
    const readback = verifyStanding(
      restored,
      markers.freshStart,
      INN_DOOR_RETURN_END,
      'fresh-start',
      issue,
    )
    const travel = verifyStanding(
      restored,
      markers.freshStep,
      { ...INN_DOOR_RETURN_FRESH.completion, facing: 'down' },
      'fresh-step',
      issue,
    )
    await verifyDraws(restored, fresh.trace, source.atlas, issue)
    restoredEvidence = { readback, travel }
  }
  const handoffs = inspectInnDoorReturnHandoffs(rows, arrivalPoints(), issue)
  const calls = inspectNativeCalls(story, rows, report, source.commands, issue)
  const pages = inspectPages(rows, report, story, source, calls, issue)
  const wangProgression = inspectWangProgression(
    engine,
    predecessor,
    terminal,
    story,
    pages,
    calls.find(({ id }) => id === 'wang-warning'),
    issue,
  )
  const ferry = inspectFerryHandoff(
    rows,
    pages,
    handoffs,
    story,
    engine,
    source.commands,
    calls[0],
    issue,
  )
  const ambientBoat = await inspectDockedBoat(
    rows,
    story,
    ferry,
    pages.find(({ ids }) => ids[0] === dockedBoat.page),
    engine,
    source.commands,
    source.dockedBoat,
    source.atlas,
    issue,
  )
  const arrivalBoat = inspectReturnBoatReveal(
    rows,
    story,
    predecessor,
    handoffs.find(({ id }) => id === returnBoat.scene),
    source.returnBoat,
    engine,
    issue,
    precedingTraces,
  )
  const encounters = inspectEncounters(rows, report, escapeEvidence, story, source, issue)
  try {
    verifyDialoguePresentation(
      worldDialogueCauses(story.causes, rows, ferry, encounters),
      story.worldRenders,
      engine,
    )
  } catch (error) {
    issue('wrong-native-return-dialogue-slot-lifecycle', null, { detail: error.message })
  }
  const xiulan = inspectInnDoorReturnVillage(rows, pages, source, issue)
  const finalPage = pages.findLast(({ id }) => id === 'wang-warning')
  const warningRun = calls.find(({ id }) => id === 'wang-warning')?.runId
  const exit = story.causes.find(
    (event) =>
      event.runId === warningRun &&
      event.atMs >= finalPage?.confirmedAtMs &&
      (engine === 'game'
        ? event.phase === 'command' &&
          event.ip === 3423 &&
          equal(event.command, source.commands[3423]) &&
          !event.dialogue
        : event.phase === 'run-ended'),
  )
  const clearance = inspectInnDoorReturnClearance(
    rows,
    finalPage,
    markers.end,
    INN_DOOR_RETURN_END,
    exit?.atMs,
    issue,
  )
  if (!exit || exit.atMs > clearance?.terminal.atMs)
    issue(
      'warning-did-not-end-before-world-control',
      rows.find(({ id }) => id === markers.end.frameId),
      { id: 'wang-warning', runId: warningRun, exitOrder: exit?.order },
    )
  const firstClean = clearance?.firstClear
  const wangOnRelease = firstClean?.cast.find(({ id }) => id === 'e76')
  if (
    !equal(wangOnRelease && [wangOnRelease.position, wangOnRelease.facing, wangOnRelease.frame], [
      [1360, 952],
      'down',
      0,
    ])
  )
    issue(
      'wrong-wang-pose-at-first-clean-release',
      rows.find(({ id }) => id === firstClean?.frame),
      {
        id: 'e76',
        actual: wangOnRelease,
      },
    )
  const lake = verifyOpeningLake(rows, story, source, engine, issue)
  const music = compact(rows.filter((row) => row.lit).map((row) => asset(row.effects.music)))
  const witnesses = [
    ...handoffs.flatMap(({ id, firstVisible, black }) => [
      { id, frame: firstVisible.frame },
      ...(black ? [{ id: `${id}-black`, frame: black.frame }] : []),
    ]),
    ...pages.map(({ ids, frame }) => ({ id: ids[0], frame })),
    ...encounters
      .flatMap((battle) => [
        { id: 'grass-battle', frame: battle.firstBattleFrame },
        ...battle.pages.map(({ ids, frame }) => ({ id: ids[0], frame })),
        { id: 'grass-flight', frame: battle.firstFlightFrame },
        { id: 'grass-first-world', frame: battle.firstReturn?.frame },
      ])
      .filter(({ frame }) => Number.isInteger(frame)),
    ...(xiulan ? [{ id: 'xiulan-first-visible', frame: xiulan.frame }] : []),
    ...(clearance?.firstClear
      ? [{ id: 'wang-warning-first-clear', frame: clearance.firstClear.frame }]
      : []),
    { id: 'inn-door-control', frame: markers.end.frameId },
  ]
  return {
    engine,
    profile: report.profile,
    revision: report.revision,
    report: reportPath,
    predecessor: report.predecessor,
    rows,
    route,
    pages,
    handoffs,
    calls,
    wangProgression,
    ferry,
    ambientBoat,
    arrivalBoat,
    witnesses,
    initial,
    departure,
    terminal: clearance?.terminal,
    clearance,
    warningExit: exit && { runId: exit.runId, order: exit.order, atMs: exit.atMs },
    xiulan,
    lake,
    music,
    encounters,
    ...restoredEvidence,
    originals: originals.map(fields),
    sourceChanges,
    findings: [...findings.values()],
  }
}

function comparePresentations(game, reforge, issue) {
  const verifiedAmbientBoat = game.ambientBoat && reforge.ambientBoat
  const boatGeometry = (body) => (body?.id === dockedBoat.id ? { ...body, frame: null } : body)
  const milestone = (side) => [
    ...side.handoffs.map(({ id, firstVisible }) => ({ id, view: firstVisible })),
    ...side.pages.map(({ ids, view }) => ({ id: ids[0], view })),
    { id: 'inn-door-control', view: side.clearance?.firstClear },
  ]
  const right = new Map(milestone(reforge).map(({ id, view }) => [id, view]))
  const observedLake = (side, id) =>
    side.lake.some((fish) => fish.id === id && fish.pairs && fish.draws && fish.moves)
  const bodyTrack = (view, other, anchor) => {
    if (anchor === dockedBoat.page && verifiedAmbientBoat)
      return [view.cast.map(boatGeometry), other.cast.map(boatGeometry)]
    if (anchor === returnBoat.scene && game.arrivalBoat && reforge.arrivalBoat) {
      const geometry = ({ cast }) =>
        cast.map((body) => (body.id === returnBoat.id ? { ...body, frame: null } : body))
      return [geometry(view), geometry(other)]
    }
    const omitted = new Set()
    if (anchor === INN_DOOR_RETURN_START.scene) {
      // Each originally restored companion was verified against its own 020 fresh recording.
      omitted.add('party-member-1')
      for (const { id } of [...view.cast, ...other.cast])
        if (observedLake(game, id) && observedLake(reforge, id)) omitted.add(id)
    }
    return [
      view.cast.filter(({ id }) => !omitted.has(id)),
      other.cast.filter(({ id }) => !omitted.has(id)),
    ]
  }
  const frame = (id) => reforge.rows.find((row) => row.id === id)
  let previous
  for (const { id, view } of milestone(game)
    .filter(({ view }) => view)
    .sort((a, b) => a.view.frame - b.view.frame)) {
    const other = right.get(id)
    if (!other) {
      issue('unpaired-return-milestone', null, { id, game: view })
      continue
    }
    const [a, b] = bodyTrack(view, other, id)
    if (!equal([view.scene, view.map, view.camera, a], [other.scene, other.map, other.camera, b]))
      issue('different-return-milestone-world-or-cast', frame(other.frame), {
        id,
        game: view,
        reforge: other,
      })
    else if (id !== INN_DOOR_RETURN_START.scene && !equal(view.occlusion, other.occlusion))
      issue('different-return-milestone-foreground-occlusion', frame(other.frame), {
        id,
        game: view.occlusion,
        reforge: other.occlusion,
      })
    if (previous && other.frame < previous.frame)
      issue('return-milestone-order-differs', frame(other.frame), { id, previous })
    previous = other
  }
  for (const page of game.pages) {
    const other = reforge.pages.find(({ ids }) => equal(ids, page.ids))
    if (other && !equal(page.marks, other.marks))
      issue('different-actual-return-dialogue-placement', frame(other.frame), {
        id: page.ids[0],
        game: page.marks,
        reforge: other.marks,
      })
  }
  const [battle] = game.encounters,
    [otherBattle] = reforge.encounters
  if (battle && otherBattle) {
    const origins = (encounter) =>
      encounter.flight.initial.map(({ slot, x, y, firstWidth }) => [slot, x, y, firstWidth])
    const sound = (encounter) => [encounter.evidence.sound?.id, encounter.evidence.sound?.duration]
    for (const [id, left, right] of [
      ['fight-field-and-foes', origins(battle), origins(otherBattle)],
      ['fight-branch', battle.evidence.roll.value, otherBattle.evidence.roll.value],
      ['fight-sound', sound(battle), sound(otherBattle)],
      [
        'fight-page-order',
        battle.pages.map(({ ids }) => ids),
        otherBattle.pages.map(({ ids }) => ids),
      ],
    ]) {
      if (!equal(left, right))
        issue('different-native-grass-battle', frame(otherBattle.firstBattleFrame), {
          id,
          game: left,
          reforge: right,
        })
    }
    for (const page of battle.pages) {
      const other = otherBattle.pages.find(({ ids }) => equal(ids, page.ids))
      if (!other || !equal(page.placement, other.placement))
        issue('different-grass-battle-dialogue-paint', frame(other?.frame), {
          id: page.ids[0],
          game: page.marks,
          reforge: other?.marks,
        })
    }
  }
  for (const { id, scene } of dialogues) {
    const frames = (side) => {
      const start = side.calls.find((call) => call.id === id)?.approach?.frame
      const end =
        id === 'return-ferry' ? side.ferry?.source?.frame : side.clearance?.firstClear?.frame
      return side.rows.filter(
        (row) => row.lit && row.world.scene === scene && row.id >= start && row.id <= end,
      )
    }
    const left = frames(game),
      right = frames(reforge)
    const track = (rows, name) =>
      rows
        .map((row) => {
          const displayed = actor(row, name)
          const body = displayed ? pose(displayed) : null
          return {
            row,
            pose: id === 'return-ferry' && verifiedAmbientBoat ? boatGeometry(body) : body,
          }
        })
        .filter((entry, index, all) => !index || !equal(entry.pose, all[index - 1].pose))
    if (!left.length || !right.length) continue
    const ids = new Set([...left, ...right].flatMap((row) => row.cast.map((body) => body.id)))
    for (const name of ids) {
      const a = track(left, name),
        b = track(right, name)
      const index = Array.from({ length: Math.max(a.length, b.length) }, (_, index) => index).find(
        (index) => !equal(a[index]?.pose, b[index]?.pose),
      )
      if (index === undefined) continue
      issue('different-return-dialogue-actor-sequence', b[index]?.row ?? right.at(-1), {
        id: `${id}/${name}`,
        game: a[index]?.pose,
        reforge: b[index]?.pose,
        gameFrame: a[index]?.row.id,
        reforgeFrame: b[index]?.row.id,
      })
    }
  }
  if (!equal(game.music, reforge.music))
    issue('different-return-music-sequence', null, { game: game.music, reforge: reforge.music })
}

function reviewedDifferences(game, reforge) {
  const follower = (side) =>
    side.departure.slice(0, 4).map((view) => ({
      frame: view?.frame,
      pose: view?.cast.find(({ id }) => id === 'party-member-1'),
    }))
  const [left, right] = [follower(game), follower(reforge)]
  const nativePages = (side) => [...side.pages, ...side.encounters.flatMap(({ pages }) => pages)]
  const cursors = nativePages(game).flatMap((page) => {
    if (!page.keptCursor) return []
    const other = nativePages(reforge).find(({ ids }) => equal(ids, page.ids))
    return [
      {
        id: page.ids[0],
        aspect: 'already-confirmed-old-slot-cursor',
        game: { frame: page.frame, ink: page.keptCursor },
        reforge: { frame: other?.frame },
      },
    ]
  })
  const gameRoll = game.encounters[0]?.evidence.roll,
    reforgeRoll = reforge.encounters[0]?.evidence.roll
  const [gameBoat, reforgeBoat] = [game.ambientBoat, reforge.ambientBoat]
  return [
    ...(!equal(
      left.map(({ pose }) => pose),
      right.map(({ pose }) => pose),
    )
      ? [
          {
            id: 's019/party-member-1',
            aspect:
              game.profile === 'continuous'
                ? 'continuous-020-follower-gait-through-third-step'
                : 'native-020-restore-formation-until-third-step',
            game: left,
            reforge: right,
          },
        ]
      : []),
    ...cursors,
    ...(game.arrivalBoat &&
    reforge.arrivalBoat &&
    game.arrivalBoat.frame !== reforge.arrivalBoat.frame
      ? [
          {
            id: 's005/e116',
            aspect: 'moored-boat-saved-phase-through-entry-reveal',
            game: game.arrivalBoat,
            reforge: reforge.arrivalBoat,
          },
        ]
      : []),
    ...(gameBoat &&
    reforgeBoat &&
    !equal(
      gameBoat.drawn.map(({ pose }) => pose),
      reforgeBoat.drawn.map(({ pose }) => pose),
    )
      ? [
          {
            id: 's014/e203',
            aspect: 'docked-boat-native-ambient-phase-until-ferry-fade',
            game: gameBoat,
            reforge: reforgeBoat,
          },
        ]
      : []),
    ...(gameRoll && reforgeRoll
      ? [
          {
            id: grass.id,
            aspect: 'native-flight-branch-rng-timing',
            game: gameRoll,
            reforge: reforgeRoll,
          },
        ]
      : []),
  ]
}

async function readInnDoorReturnSources() {
  const [
    events,
    locale,
    { eventObjects: objects },
    authored,
    battleSprites,
    enemyTeams,
    coast,
    wharf,
    sprites,
  ] = await Promise.all([
    read('data/extracted/events/all.json'),
    read('projects/pal/content/locale.json'),
    read('data/extracted/data/event-objects.json'),
    read('projects/pal/content/scenes/s019.json'),
    read('projects/pal/content/battle-sprites.json'),
    read('projects/pal/content/enemy-teams.json'),
    read('projects/pal/content/scenes/s014.json'),
    read('projects/pal/content/scenes/s005.json'),
    read('projects/pal/content/sprites.json'),
  ])
  const commands = events.segments.find(({ name }) => name === 'all').commands
  assert.deepEqual([commands[4898].opcode, commands[4898].operands], [0x25, [77, 3390, 0]])
  assert.deepEqual([commands[4899].opcode, commands[4899].operands], [0x13, [77, 1360, 952]])
  assert.deepEqual([commands[3390].opcode, commands[3390].operands], [0x40, [65535, 2, 0]])
  assert.deepEqual([commands[3423].op, commands[3423].advance], ['end', true])
  assert.deepEqual(enemyTeams.find(({ id }) => id === grass.team)?.slots, [
    'enemy-499',
    'enemy-499',
  ])
  assert.deepEqual([commands[40963].opcode, commands[40963].operands], [121, [37, 40965, 0]])
  assert.deepEqual([commands[40970].opcode, commands[40970].operands], [105, [1, 0, 0]])
  assert.deepEqual([commands[40971].opcode, commands[40971].operands], [6, [30, 0, 0]])
  assert.deepEqual([commands[41179].opcode, commands[41179].operands], [7, [16, 41075, 41073]])
  assert.deepEqual(
    [commands[grass.resume].opcode, commands[grass.resume].operands],
    [82, [grass.cooldown, 0, 0]],
  )
  const idle = battleSprites.find(({ id }) => id === 'enemy-battle-100').profile.idle
  const xiulanFrame = await readWorldSpritePose(objects[84].spriteNum, 0)
  const xiulanRect = [
    1376 - Math.floor(xiulanFrame.width / 2),
    951 - xiulanFrame.height,
    xiulanFrame.width,
    xiulanFrame.height,
  ]
  const pages = dialogues.flatMap(({ id, ...window }) =>
    sourceDialogueGroups(commands, [window]).map((group) => ({ ...group, id })),
  )
  assert.deepEqual(
    dialogues.map(({ id }) => pages.filter((page) => page.id === id).length),
    [1, 7],
  )
  return {
    commands,
    locale,
    objects,
    pages,
    idle,
    xiulanRect,
    dockedBoat: dockedBoatSource(objects[203], coast, sprites, commands),
    returnBoat: dockedBoatSource(objects[returnBoat.originalId], wharf, sprites, commands),
    lake: { authored, objects },
    atlas: new Map(),
  }
}

export async function compareInnDoorReturn(gamePath, reforgePath) {
  const source = await readInnDoorReturnSources()
  const game = await inspectRecording(resolve(gamePath), 'game', source)
  const reforge = await inspectRecording(resolve(reforgePath), 'reforge', source)
  return compareDoorReturnJourneys(game, reforge)
}

function inspectObservedInnDoorReturn(
  {
    report,
    trace,
    predecessor,
    terminal,
    files,
    presentation,
    escapeTrace,
    previousReport,
    previousPresentation,
    precedingTraces = [],
  },
  source,
  profile,
) {
  assert.deepEqual(
    [report.fragment, report.profile, report.case, report.status, report.route.status],
    [fragment, profile, 'story', 'passed', 'passed'],
  )
  assert.deepEqual(report.endWorld, { ...INN_DOOR_RETURN_END, controlReturned: true })
  assert.deepEqual(previousReport.endWorld, { ...INN_DOOR_RETURN_START, controlReturned: true })
  assert.equal(previousReport.fragment, '020')
  assert.equal(presentation.engine, report.engine)
  const { findings, issue } = findingsFor(report.engine)
  assertActorRecording(trace, report.engine)
  const continuous = profile === 'continuous'
  if (!continuous) {
    assert.equal(report.engine, 'reforge')
    assert.deepEqual(
      report.checks.predecessorRestore,
      verifyTempleRestore('reforge', trace, predecessor),
    )
  }
  return inspectDoorReturnJourney({
    reportPath: files[0].path,
    report,
    engine: report.engine,
    source,
    presentation,
    predecessor,
    terminal,
    story: trace,
    priorPresentation: previousPresentation,
    previousBounds: continuous ? previousReport.storyBounds : undefined,
    escape: escapeTrace,
    findings,
    issue,
    sourceChanges: [],
    originals: files,
    precedingTraces: continuous ? precedingTraces : undefined,
  })
}

export async function compareContinuousInnDoorReturn(sides) {
  const source = await readInnDoorReturnSources()
  const [game, reforge] = await Promise.all(
    sides.map((side) => inspectObservedInnDoorReturn(side, source, 'continuous')),
  )
  return compareDoorReturnJourneys(game, reforge)
}

export async function compareDiagnosticInnDoorReturn(gamePath, side) {
  const source = await readInnDoorReturnSources()
  const [game, reforge] = await Promise.all([
    inspectRecording(resolve(gamePath), 'game', source),
    inspectObservedInnDoorReturn(side, source, 'continuous-diagnostic'),
  ])
  assert.equal(game.revision, reforge.revision)
  return compareDoorReturnJourneys(game, reforge, 'continuous-diagnostic')
}

function compareDoorReturnJourneys(game, reforge, profile = game.profile) {
  assert.deepEqual(
    [game.profile, reforge.profile],
    profile === 'continuous-diagnostic' ? ['verify', profile] : [profile, profile],
  )
  const comparison = findingsFor('both')
  comparePresentations(game, reforge, comparison.issue)
  const findings = [...game.findings, ...reforge.findings, ...comparison.findings.values()]
  const sourceChanges = [...game.sourceChanges, ...reforge.sourceChanges]
  return {
    fragment,
    case: 'story',
    kind: profile,
    status: findings.length || sourceChanges.length ? 'needs-review' : 'passed',
    recordings: [game, reforge].map(({ rows: _rows, ...side }) => side),
    findings,
    sourceChanges,
    comparison: { findings, reviewedDifferences: reviewedDifferences(game, reforge) },
  }
}
