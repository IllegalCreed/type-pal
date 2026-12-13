import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { isDeepStrictEqual as equal } from 'node:util'
import { assertBoatGameSaveCapture } from './boat-game-save-domain.mjs'
import { boatMotionEvidence } from './boat-motion-evidence.mjs'
import { boatRideSamples, summarizeBoatMotion } from './boat-observations.mjs'
import {
  assertBoatRouteTerminal,
  sourceBoatFrames,
  sourceRowerWord,
} from './boat-terminal-contract.mjs'
import { repoRoot } from './browser-journey.mjs'
import { committedRouteReceipt } from './committed-route.mjs'
import { continuousGrid } from './continuous-route.mjs'
import { readCheckpointInput, readEvidenceArtifact } from './evidence-artifact.mjs'
import { assertDependencyClosure, recordingDependencies } from './evidence-dependencies.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { gameNpcRequestedFrame } from './game-pose-semantics.mjs'
import { assertInputLedger } from './input-ledger.mjs'
import {
  ISLAND_RETURN_END,
  ISLAND_RETURN_FRESH,
  ISLAND_RETURN_LEGS,
  ISLAND_RETURN_SCENES,
  ISLAND_RETURN_START,
} from './island-return-route.mjs'
import { readLongEvidenceArtifact } from './long-evidence.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { renderedPoseEvidence } from './npc-transition-contract.mjs'
import {
  indexWaitReceipts,
  verifyOpeningWaitReceipt,
  verifyReforgeWorldPaintInterval,
} from './opening-hold-intent.mjs'
import { inspectStoryWalkCycle } from './ordinary-player-stride.mjs'
import { proveReforgeEventCull } from './reforge-viewport-evidence.mjs'
import { compareRenderedDialogue, sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { verifyLakeMotion } from './return-to-inn-lake.mjs'
import { verifyRuntimeHandoffs } from './runtime-handoff-contract.mjs'
import { requireSceneTransferCoverage } from './scene-handoff.mjs'
import { checkSpriteResources } from './sprite-resource-contract.mjs'
import { readWorldSpritePose } from './world-dialogue-review.mjs'

const sceneNumber = (scene) => Number(scene.slice(1)) + 1
const foot = ([col, row]) => [16 * (col - row), 8 * (col + row)]
const cameraAt = ([x, y]) => [x - 160, y - 112]
const asset = (value) => (typeof value === 'string' ? Number(value.split('.').at(-1)) : value)
const text = (value) =>
  String(value ?? '')
    .replace(/\s/gu, '')
    .replace(/[∶：:]/gu, '：')
const read = async (path) => JSON.parse(await readFile(resolve(repoRoot, path), 'utf8'))
const originalCommand = (event) => event.occurrence?.command?.command
const follower = (row) => row.cast.find(({ id }) => id === 'party-member-1')
const compact = (values) => values.filter((value, index) => !equal(value, values[index - 1]))
const clocks = (points) => points.every(({ atMs }, i) => !i || atMs >= points[i - 1].atMs)
const aboard = ['party', 'party-member-1', 'e116', 'e117']
const orderedParty = ['zhao-linger', 'li-xiaoyao']
const rightGait = [9, 10, 9, 11]

const triggerSpecs = [
  ['bedroom', 's001', 'e3', 59, 'legacy-002', 60, 's003', [143, 45]],
  ['stairs', 's003', 'e47', 35682, 'default', null, 's003', [131, 52]],
  ['aunt', 's003', 'e56', 2624, 'legacy-002'],
  ['inn-exit', 's003', 'e44', 1649, 'default', 1650, 's004', [95, 17]],
  ['wang-xiaohu', 's004', 'e76', 3223, 'legacy-002'],
  ['pier', 's004', 'e95', 1388, 'legacy-001', 1389, 's005', [111, 95]],
  ['zhang', 's005', 'e123', 2664, 'legacy-004'],
  ['second-voyage', 's005', 'e116', 1509, 'legacy-001', 1520, 's014', [74, 27]],
  ['island-entrance', 's014', 'e202', 4031, 'default', 4032, 's015', [117, 91]],
  ['open-maze', 's015', 'e204', 4211, 'enter-s018', 4212, 's018', [90, 54]],
  ['peach-grove', 's018', 'e265', 5190, 'default', 5190, 's016', [61, 42]],
  ['palace-exterior', 's016', 'e211', 5194, 'default', 5194, 's019', [77, 59]],
]

function verifyRoute(report, traces) {
  const { engine, route } = report
  const specs =
    traces.length === 2 ? [...ISLAND_RETURN_LEGS, ISLAND_RETURN_FRESH] : ISLAND_RETURN_LEGS
  assert.equal(route.legs.length, specs.length)
  return route.legs.map(({ inputPlan, replay, startOrder, endOrder, context }, index) => {
    const spec = specs[index]
    const fresh = spec === ISLAND_RETURN_FRESH
    assert.equal(context, fresh ? 'terminal-restore' : 'story')
    assert.deepEqual(inputPlan, fixedRoutePlan(engine, spec))
    assert(Number.isInteger(startOrder) && Number.isInteger(endOrder) && endOrder > startOrder)
    const completion = inputPlan.completion
    const game = engine === 'game'
    const dialogue = completion.mode === 'dialogue'
    const actual = committedRouteReceipt({
      id: spec.id,
      engine,
      trace: traces[Number(fresh)],
      scene: spec.scene,
      startOrder,
      endOrder,
      end: {
        scene: game ? sceneNumber(completion.scene) : completion.scene,
        position: completion.position,
        ...(dialogue && (game ? { dialog: true } : { runtime: { dialogue: true } })),
      },
      ready: !dialogue,
      inputCount: route.inputs.filter(({ routeId }) => routeId === spec.id).length,
    })
    assert.deepEqual(actual, replay)
    assert.deepEqual(
      actual.steps.map(({ order: _order, ...step }) => step),
      inputPlan.steps,
    )
    assert.deepEqual(actual.completion, completion)
    return {
      id: spec.id,
      scene: spec.scene,
      from: spec.start,
      to: spec.completion,
      steps: actual.steps.map(({ key, to }) => [key, continuousGrid(to, engine)]),
    }
  })
}

function checkCause(trace, engine, commands) {
  const game = engine === 'game'
  const anchors = new Map()
  for (const [id, from, owner, ip, behavior, shiftIp, to, position] of triggerSpecs) {
    const matches = trace.causes.filter(
      (row) =>
        row.scene === from &&
        (game
          ? row.phase === 'command' &&
            row.channel === 'trigger' &&
            row.actor === Number(owner.slice(1)) &&
            row.ip === ip
          : row.phase === 'run-started' &&
            row.author?.kind === 'entity-behavior' &&
            row.author.channel === 'trigger' &&
            row.author.entity === owner &&
            row.author.behavior === behavior),
    )
    // A transfer or an immediately consumed return can dispatch its same instruction twice.
    assert(
      matches.length && matches.every((row) => row.runId === matches[0].runId),
      `${engine}: missing or repeated ${from}/${owner}/${ip}`,
    )
    const call = matches[0]
    assert(!anchors.size || call.order > [...anchors.values()].at(-1).call.order)
    if (game) assert.deepEqual(call.command, commands[ip])
    if (!game && id === 'peach-grove') assert.equal(call.stage, 'after-checkpoint')
    let shift
    if (shiftIp) {
      shift = trace.causes.find(
        (row) =>
          row.runId === call.runId &&
          row.order >= call.order &&
          row.phase === 'command' &&
          (game
            ? row.ip === shiftIp && equal(row.command, commands[shiftIp])
            : originalCommand(row)?.kind === 'loadScene' && originalCommand(row).scene === to),
      )
      assert(shift, `${engine}: missing actual scene transfer for ${id}`)
      assert.equal(commands[shiftIp].sceneId, sceneNumber(to))
    }
    anchors.set(id, { id, from, owner, to, position, call, shift })
  }
  const partyChange = trace.causes.find(
    (row) =>
      row.scene === 's014' &&
      row.phase === 'command' &&
      row.order > anchors.get('second-voyage').shift.order &&
      row.order < anchors.get('island-entrance').call.order &&
      (game
        ? row.ip === 5132 && equal(row.command, commands[5132])
        : originalCommand(row)?.kind === 'setParty' &&
          equal(originalCommand(row).members, orderedParty)),
  )
  assert.deepEqual(commands[5132].operands, [2, 1, 0])
  assert(partyChange, 'missing native party change when landing on Fairy Island')
  const musicCommand = commands[5134]
  assert.deepEqual([musicCommand.opcode, musicCommand.operands], [67, [70, 0, 0]])
  const landingMusic = trace.causes.find(
    (row) =>
      row.scene === 's014' &&
      row.phase === 'command' &&
      row.runId === partyChange.runId &&
      row.order > partyChange.order &&
      (game
        ? row.ip === 5134 && equal(row.command, musicCommand)
        : equal(originalCommand(row), { kind: 'playMusic', asset: 'music.pal.070' })),
  )
  return { anchors, partyChange, landingMusic }
}

/** The final source landing may paint before resource work claims the departure.
 * Once claimed, the source cast holds until this same command materializes the pier.
 */
export function inspectIslandPierDeparture(trace, { from, to, shift }) {
  const gap = { issue: 'missing-pier-departure-freeze-evidence' }
  const occurrence = shift?.occurrence?.id
  if (!Number.isInteger(occurrence) || originalCommand(shift)?.transition?.kind !== 'source')
    return gap
  const own = trace.causes.filter(
    (row) =>
      row.runId === shift.runId && row.occurrence?.id === occurrence && row.order > shift.order,
  )
  const starts = own.filter(({ phase }) => phase === 'work-io-start')
  const [start] = starts
  const ends = own.filter(({ phase }) => phase === 'work-io-end')
  const [end] = ends
  const inSource = (row) => row.scene === from && row.sceneVisit === shift.sceneVisit
  const completed = own.find(({ phase }) => phase === 'leaf-completed')
  if (
    starts.length !== 1 ||
    ends.length !== 1 ||
    !Number.isInteger(start.workId) ||
    end.workId !== start.workId ||
    start.aborted !== false ||
    end.aborted !== false ||
    !inSource(start) ||
    !inSource(end) ||
    !(start.order < end.order && end.order < completed?.order) ||
    completed.scene !== to ||
    completed.sceneVisit === shift.sceneVisit
  )
    return gap
  const arrival = trace.events.find(
    (row) =>
      row.kind === 'scene' &&
      row.scene === to &&
      row.sceneVisit === completed.sceneVisit &&
      row.order > end.order &&
      row.order < completed.order,
  )
  const fromDraw = trace.worldRenders.findLast((row) => inSource(row) && row.order < start.order)
  const toDraw =
    arrival &&
    trace.worldRenders.find(
      (row) =>
        row.scene === to &&
        row.sceneVisit === arrival.sceneVisit &&
        row.order > arrival.order &&
        row.order < completed.order,
    )
  if (!fromDraw || !toDraw) return gap
  const sourceDraws = trace.worldRenders.filter(
    (row) => inSource(row) && row.order > start.order && row.order < arrival.order,
  )
  const npc = (row) => /^e\d+$/u.test(row.id)
  const sourcePasses = trace.events.filter(
    (row) => row.kind === 'actor-render' && inSource(row) && npc(row),
  )
  const castAt = (draw) =>
    sourcePasses
      .filter((row) => row.renderId <= draw.renderId && draw.renderId <= row.throughRenderId)
      .map(({ id }) => id)
      .sort()
  const cast = castAt(fromDraw)
  if (!cast.length || sourceDraws.some((draw) => !equal(castAt(draw), cast))) return gap
  const pose = ({ position, facing, frameRendered, visible, sprite }) => ({
    position,
    facing,
    frame: frameRendered,
    visible,
    sprite,
  })
  const changes = trace.events.flatMap((row) => {
    if (
      !(row.order > start.order && row.order < arrival.order) ||
      row.kind !== 'actor' ||
      !inSource(row) ||
      !npc(row) ||
      !row.before ||
      !(row.before.visible || row.state.visible)
    )
      return []
    const previous = pose(row.before)
    const current = pose(row.state)
    return equal(previous, current)
      ? []
      : [{ id: row.id, order: row.order, renderId: row.renderId, previous, current }]
  })
  return {
    issue: changes.length ? 'source-cast-advanced-during-pier-departure' : null,
    claim: shift.order,
    work: [start.order, end.order],
    materialized: arrival.order,
    renders: [fromDraw.order, toDraw.order],
    sourceRepaints: sourceDraws.length,
    cast: cast.length,
    changes,
  }
}

function visibleRows(presentation, bounds) {
  assert.deepEqual(
    [presentation.width, presentation.height, presentation.overflow],
    [64, 40, false],
  )
  assert.deepEqual(presentation.errors, [])
  assert(clocks(presentation.frames))
  const luma = presentation.pixels.map((sample) => {
    const pixels = Buffer.from(sample, 'base64')
    assert.equal(pixels.length, 2560)
    return {
      black: pixels.every((value) => value <= 7),
      zero: pixels.every((value) => value === 0),
      lit: pixels.filter((value) => value >= 15).length / pixels.length,
    }
  })
  const first = bounds
    ? presentation.frames.findLastIndex(({ atMs }) => atMs <= bounds.startAtMs)
    : 0
  assert(first >= 0, 'no native frame at the story start')
  return presentation.frames
    .slice(first)
    .filter(({ atMs }) => !bounds || atMs <= bounds.endAtMs)
    .map((frame) => {
      const world = presentation.worlds[frame.world]
      const cast =
        world?.cast.map(({ asset: raw, rect, ...pose }) => ({
          ...pose,
          sprite: asset(raw),
          rect:
            presentation.engine === 'reforge' && ['party', 'party-member-1'].includes(pose.id)
              ? [rect[0], rect[1] - 3, rect[2], rect[3]]
              : rect,
        })) ?? []
      assert(luma[frame.pixels], 'missing native canvas sample')
      return {
        ...frame,
        world,
        cast,
        leader: cast.find(({ id }) => id === 'party'),
        slots: presentation.dialogues[frame.dialogue] ?? [],
        marks: (presentation.ink[frame.ink] ?? []).map(([kind, value, ...coordinates]) => [
          kind,
          kind === 'portrait' ? asset(value) : kind === 'cursor' ? null : text(value),
          ...coordinates.map(Math.round),
        ]),
        light: luma[frame.pixels],
        backdropLight: luma[frame.backdrop],
        fading:
          frame.effects.held ||
          frame.effects.blackHold ||
          (presentation.engine === 'game'
            ? frame.effects.paletteFade != null
            : frame.effects.paletteFade > 0),
      }
    })
}

const poseKey = ({ id, sprite, position, facing, frame, rect }) => ({
  id,
  sprite,
  position,
  facing,
  frame,
  rect,
})
const atFrame = (row) =>
  row && {
    frame: row.id,
    atMs: row.atMs,
    scene: row.world?.scene,
    position: row.leader?.position,
    camera: row.world?.camera,
    cast: row.cast.map(poseKey),
  }
const isLitWorld = (row) => row.painted && !row.light.black && !row.effects.battle
const hasInk = (row) =>
  row.marks.length > 0 ||
  row.slots.some((slot) => slot.lines.length || slot.speaker || slot.portrait)

async function checkDraws(rows, trace, resources, maps, issue) {
  const actual = new Map(trace.resources.map((resource) => [resource.order, resource]))
  const atlases = new Map()
  const keys = new Set()
  for (const row of rows.filter(isLitWorld)) {
    const { world, leader } = row
    if (
      !leader ||
      world?.map !== maps.get(world?.scene) ||
      !equal(world.camera, cameraAt(leader.position))
    ) {
      issue('wrong-world-map-or-camera', row, { expected: maps.get(world?.scene) })
      continue
    }
    const island = ISLAND_RETURN_SCENES.indexOf(world.scene) >= ISLAND_RETURN_SCENES.indexOf('s014')
    if (
      leader.sprite !== (island ? 3 : 2) ||
      (follower(row) && follower(row).sprite !== (island ? 2 : 3))
    )
      issue('wrong-ordered-party-sprite', row, { cast: row.cast.map(poseKey) })
    const ids = row.cast.map(({ id }) => id)
    if (new Set(ids).size !== ids.length) issue('duplicate-painted-actor', row, { ids })
    for (const pose of row.cast) {
      const key = `${pose.sprite}/${pose.frame}/${pose.frameResourceId}`
      const source = actual.get(pose.frameResourceId)
      if (
        !Number.isInteger(pose.frame) ||
        pose.frame < 0 ||
        !source ||
        !['up', 'down', 'left', 'right'].includes(pose.facing) ||
        !pose.position.every(Number.isFinite) ||
        !pose.rect.every(Number.isFinite) ||
        !equal(pose.rect.slice(2), [source?.width, source?.height])
      ) {
        issue('invalid-actor-frame-or-resource', row, { id: pose.id, pose: poseKey(pose) })
        continue
      }
      if (keys.has(key)) continue
      keys.add(key)
      if (pose.id === 'party-member-1') {
        const index = `${pose.sprite}/${pose.frame}`
        if (!atlases.has(index))
          atlases.set(index, await readWorldSpritePose(pose.sprite, pose.frame))
        const frame = atlases.get(index)
        if (!equal(source.pixels, [...frame.pixels]) || !equal(source.opaque, [...frame.opaque]))
          issue('wrong-actual-follower-pixels', row, { id: pose.id, pose: poseKey(pose) })
      } else if (
        pose.frame >= resources.frameCounts[`sprite.pal.${String(pose.sprite).padStart(3, '0')}`]
      )
        issue('wrong-drawn-frame-index', row, { id: pose.id, pose: poseKey(pose) })
    }
  }
  return { resourceBindings: keys.size }
}

function inspectHandoffs(rows, anchors, issue) {
  const cuts = [...anchors.values()].filter(({ shift }) => shift)
  return cuts.map(({ id, from, to, position, call }, index) => {
    const next = cuts[index + 1]?.call.atMs ?? Infinity
    const start = rows.findIndex(({ atMs }) => atMs >= call.atMs)
    const painted = rows.findIndex(
      (row, i) => i >= start && row.atMs < next && row.painted && row.world?.scene === to,
    )
    const blackout = rows.findIndex((row, i) => i >= start && i <= painted && row.light.black)
    const first = rows.findIndex((row, i) => i > blackout && row.atMs < next && !row.light.black)
    const settled = rows.findIndex(
      (row, i) => i >= first && row.atMs < next && isLitWorld(row) && !row.fading,
    )
    if (start < 0 || painted < start || blackout < start || first <= blackout || settled < first) {
      issue('missing-transfer-blackout-or-reveal', rows[start], {
        id,
        to,
        painted,
        blackout,
        first,
        settled,
      })
      return { id }
    }
    const source = rows.slice(Math.max(0, start - 4), blackout).findLast(isLitWorld)
    if (source?.world?.scene !== from) issue('wrong-world-before-transfer', source, { id, from })
    const unexpected = rows
      .slice(first, settled + 1)
      .find(
        (row) =>
          !row.light.black &&
          (row.world?.scene !== to ||
            !equal(row.leader?.position, foot(position)) ||
            !equal(row.world?.camera, cameraAt(foot(position))) ||
            hasInk(row)),
      )
    if (unexpected)
      issue('wrong-first-visible-world', unexpected, {
        id,
        to,
        position,
        actual: atFrame(unexpected),
      })
    return {
      id,
      source: atFrame(source ?? rows[start]),
      firstVisible: atFrame(rows[first]),
      settled: atFrame(rows[settled]),
      blackout: rows[blackout].id,
    }
  })
}

function inspectStoryPages(rows, report, commands, locale, issue) {
  const groups = sourceDialogueGroups(commands, [
    { scene: 's003', first: 2624, last: 2659, initialSlot: 'top' },
    { scene: 's004', first: 3223, last: 3240, initialSlot: 'top' },
    { scene: 's005', first: 2668, last: 2718, initialSlot: 'top' },
  ])
  const pages = report.pages.filter(({ id }) => id !== 'grass-flee')
  const rendered = compareRenderedDialogue(
    rows
      .filter((row) => !row.effects.battle)
      .map((row) => ({
        scene: row.world?.scene,
        atMs: row.atMs,
        slots: row.slots,
      })),
    groups,
    locale,
  )
  for (const finding of rendered.findings) issue(finding.issue, null, { finding })
  if (pages.length !== groups.length)
    issue('missing-recorded-story-pages', null, { expected: groups.length, actual: pages.length })
  return groups.map((group, index) => {
    const ids = group.rows.map(({ id }) => id)
    const content = text(group.rows.map(({ text: line }) => line).join(''))
    const observed = pages[index]
    const [pageId, owner] = {
      s003: ['aunt', 56],
      s004: ['wang-xiaohu', 76],
      s005: ['zhang', 123],
    }[group.scene]
    const row = rows.findLast(
      (frame) =>
        isLitWorld(frame) &&
        frame.world.scene === group.scene &&
        frame.atMs > (pages[index - 1]?.atMs ?? 0) &&
        frame.atMs <= observed?.atMs &&
        frame.slots.some((slot) => text(slot.lines.join('')) === content),
    )
    if (
      !row ||
      observed?.id !== pageId ||
      observed.scene !== group.scene ||
      text(observed.text) !== content ||
      (report.engine === 'game'
        ? observed.owner !== owner || observed.caller !== group.rows.at(-1).ip + 1
        : !equal(observed.textIds, ids))
    ) {
      issue('unbound-story-dialogue-page', row, { id: ids[0], observed })
      return { ids }
    }
    const ink = row.marks
      .filter(([kind]) => kind !== 'cursor')
      .toSorted((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
    if (
      !ink.length ||
      !row.marks.some(([kind]) => kind === 'cursor') ||
      !row.backdropLight ||
      row.backdropLight.lit < 0.08
    )
      issue('missing-story-page-ink-cursor-or-backdrop', row, { id: ids[0] })
    const speaker = ids[0] === 'dlg.971' ? 'e117' : `e${owner}`
    if (!row.cast.some(({ id }) => id === speaker) || !follower(row))
      issue('missing-dialogue-performer', row, { id: ids[0], speaker })
    return { ids, ...atFrame(row), ink, slot: group.slot }
  })
}

function inspectScriptedMotion(rows, trace, engine, anchors, commands, issue) {
  const game = engine === 'game'
  const stages = [
    { id: 'stairs', actor: 'party', scene: 's003', from: [122, 49], first: 35683, last: 35708 },
    { id: 'zhang', actor: 'e123', scene: 's005', from: [122, 50], first: 2693, last: 2709 },
  ]
  return stages.map(({ id, actor, scene, from, first, last }) => {
    const stairs = id === 'stairs'
    const source = commands.slice(first, last).flatMap(({ opcode, operands }, index) => {
      if (stairs && opcode === 110) return [{ ip: first + index, delta: operands.slice(0, 2) }]
      if (!stairs && [11, 14].includes(opcode))
        return [{ ip: first + index, delta: [opcode === 14 ? 4 : -4, 2] }]
      return []
    })
    assert.equal(source.length, stairs ? 12 : 8)
    const { call } = anchors.get(id)
    const run = trace.causes.filter(
      ({ order, runId }) => order >= call.order && runId === call.runId,
    )
    const effects = run.filter((row) => {
      if (game) return row.phase === 'command' && source.some(({ ip }) => ip === row.ip)
      const command = originalCommand(row)
      return (
        row.phase === 'leaf-completed' &&
        (stairs
          ? command?.kind === 'nudgeParty'
          : command?.kind === 'stepEntity' && command.target.entity === actor)
      )
    })
    const steps = game ? effects.filter((row, index) => row.ip !== effects[index - 1]?.ip) : effects
    const actual = steps.map((row) => {
      if (game) {
        assert.deepEqual(row.command, commands[row.ip])
        return source.find(({ ip }) => ip === row.ip).delta
      }
      const command = originalCommand(row)
      return stairs
        ? [command.dx, command.dy]
        : [command.dir === 'right' ? 4 : command.dir === 'down' ? -4 : 0, 2]
    })
    assert.deepEqual(
      actual,
      source.map(({ delta }) => delta),
      `unexpected ${id} native movement`,
    )
    const through = game
      ? run.find((row) => row.phase === 'command' && row.ip === last)?.atMs
      : run.find((row) => row.phase === 'run-ended')?.atMs
    assert(Number.isFinite(through), `missing end of ${id} motion`)
    const firstStep = steps[0]
    const dispatchedAt = game
      ? firstStep.atMs
      : run.find(
          (row) => row.phase === 'command' && row.occurrence?.id === firstStep.occurrence?.id,
        )?.atMs
    assert(Number.isFinite(dispatchedAt), `missing start of ${id} motion`)
    const start = foot(from)
    const frames = rows.filter(
      (row) =>
        isLitWorld(row) &&
        row.world.scene === scene &&
        row.atMs >= dispatchedAt &&
        row.atMs <= through,
    )
    const expectedPositions = []
    let position = start
    let previous, previousClock, previousDraw
    const beats = []
    const draws = !game ? new Map(trace.worldRenders.map((row) => [row.order, row])) : undefined
    for (const { delta, ip } of source) {
      position = position.map((coordinate, axis) => coordinate + delta[axis])
      expectedPositions.push(position)
      const row = frames.find(
        ({ cast, atMs }) =>
          (!previous || atMs > previous.atMs) &&
          cast.some(({ id, position: foot }) => id === actor && equal(foot, position)),
      )
      if (!row) {
        issue('missing-native-scripted-step-draw', previous, { id: actor, stage: id, ip, position })
        break
      }
      if (hasInk(row) || (stairs && !follower(row)))
        issue('wrong-scripted-motion-cast-or-dialogue-clear', row, { id: actor, stage: id, ip })
      const native = draws && nativeActorFrame(trace, atFrame(row), actor, engine)
      const draw = draws?.get(native?.pass)
      const clock = draws ? draw?.causalFrame?.now : row.atMs
      const elapsed = clock - previousClock
      const wallMs = previous && row.atMs - previous.atMs
      let timingError
      if (draws) {
        const move = steps[beats.length]
        const dispatch = run.find(
          (event) => event.phase === 'command' && event.occurrence?.id === move?.occurrence?.id,
        )
        const commit = trace.events.find(
          (event) =>
            event.kind === 'actor' &&
            event.id === actor &&
            event.scene === scene &&
            event.sceneVisit === dispatch?.sceneVisit &&
            event.source === (stairs ? 'commit:nudgeParty' : 'commit:e.pos') &&
            event.order > dispatch.order &&
            event.order < move.order &&
            equal(foot(event.state.position), position),
        )
        const firstDraw = trace.worldRenders.find((pass) => pass.order > commit?.order)
        if (!commit || firstDraw !== draw || row.atMs - draw?.atMs > 35)
          timingError = 'scripted pose missed its first actual draw'
        else if (!stairs && previousDraw && Math.abs(draw.atMs - previousDraw.atMs - 100) > 28)
          timingError = 'actor paints outside the scripted step interval'
        else if (previous && !(Math.abs(wallMs - 100) <= 28)) {
          try {
            verifyReforgeWorldPaintInterval(trace, previousDraw, draw)
          } catch (error) {
            timingError = error.message
          }
        }
      }
      if (timingError || !Number.isFinite(clock) || (previous && !(Math.abs(elapsed - 100) <= 28)))
        issue('wrong-native-scripted-motion-cadence', row, {
          id: actor,
          stage: id,
          ip,
          previous: previous?.id,
          elapsed,
          wallMs,
          nativePass: native?.pass,
          timingError,
        })
      previousClock = clock
      previousDraw = draw
      const performers = stairs ? ['party', 'party-member-1'] : [actor]
      beats.push({
        frame: row.id,
        atMs: row.atMs,
        ip,
        poses: performers
          .map((name) => row.cast.find(({ id }) => name === id))
          .filter(Boolean)
          .map(poseKey),
      })
      previous = row
    }
    const paintedPositions = compact(
      frames.flatMap(({ cast }) =>
        cast.filter(({ id }) => id === actor).map(({ position }) => position),
      ),
    )
    if (equal(paintedPositions[0], start)) paintedPositions.shift()
    if (!equal(paintedPositions, expectedPositions))
      issue('wrong-native-scripted-footpoints', frames[0], {
        id: actor,
        stage: id,
        expected: expectedPositions,
        actual: paintedPositions,
      })
    const contact =
      stairs &&
      rows.findLast(
        (row) =>
          row.atMs < beats[0]?.atMs &&
          isLitWorld(row) &&
          row.world.scene === scene &&
          equal(row.leader?.position, start),
      )
    const gait =
      contact &&
      rightGait.some(
        (frame, phase) =>
          contact.leader.frame === frame &&
          beats.length === 12 &&
          beats.every(({ poses: [leader, follower] }, i) => {
            const expected = rightGait[(phase + i + 1) % rightGait.length]
            return (
              leader?.facing === 'right' &&
              leader.frame === expected &&
              (i
                ? follower?.facing === 'right' && follower.frame === expected
                : follower?.facing === 'down' && follower.frame === expected - 9)
            )
          }),
      )
    if (stairs && !gait)
      issue('wrong-stair-gait-from-contact', contact, {
        id: actor,
        contact: atFrame(contact),
        beats,
      })
    return { id, beats, ...(gait && { gaitContact: atFrame(contact) }) }
  })
}

function inspectConfirmations(pages, trace, issue) {
  pages.forEach((page, index) => {
    const next = pages[index + 1]?.atMs ?? Infinity
    const key = trace.inputs.find(
      (row) => row.atMs >= page.atMs && row.atMs < next && row.type === 'keydown',
    )
    if (key?.key !== 'Enter' || key.repeat)
      issue('missing-real-page-confirmation', null, { id: page.key, page: page.id, key })
  })
}

function townEntryPatrol(handoff, trace, save, engine, previousCache) {
  const first = handoff?.firstVisible
  const npc = first?.cast.find(({ id }) => id === 'e93')
  if (!npc || npc.sprite !== 47) return null
  const game = engine === 'game'
  const cached = previousCache?.stored.saved ?? save.sceneRuntime?.s004
  const entity = game ? save.gs.allEventObjects.find(({ id }) => id === 93) : cached?.entities?.e93
  const rfPosition = !game && save.world.script.entityPos.s004?.e93
  const origin = game
    ? [entity?.x, entity?.y]
    : rfPosition && foot([rfPosition.col, rfPosition.row])
  const phase = game
    ? entity?.scriptedFrame
    : (entity?.fixedFrame ??
      (entity?.motion?.explicitAnimation ?? entity?.motion?.walkPhase ?? 0) % 2)
  if (
    !entity ||
    !Number.isInteger(phase) ||
    !equal(origin, npc.position) ||
    entity.facing !== npc.facing ||
    npc.frame !== gameNpcRequestedFrame(2, phase, npc.facing)
  )
    return null
  const pass = trace.worldRenders.findLast(
    ({ scene, atMs }) => scene === 's004' && atMs <= first.atMs,
  )
  if (!pass || !equal(first.camera, [pass.view.camera.x, pass.view.camera.y])) return null
  const draw = trace.events.findLast(
    (row) =>
      row.sceneVisit === pass.sceneVisit &&
      row.scene === 's004' &&
      row.id === 'e93' &&
      row.kind === 'actor-render' &&
      row.renderId <= pass.renderId &&
      (row.throughRenderId ?? row.renderId) >= pass.renderId,
  )
  if (
    !draw ||
    draw.state.drawStatus !== 'drawn' ||
    !equal(draw.state.geometry?.worldRect, npc.rect) ||
    npc.frame !== draw.state.frame ||
    npc.facing !== draw.state.facing ||
    !equal(origin, game ? draw.state.position : foot(draw.state.position))
  )
    return null
  const cause = trace.causes.find(
    (row) =>
      row.scene === 's004' &&
      row.sceneVisit === pass.sceneVisit &&
      (game
        ? row.phase === 'auto-before' && row.actor === 93
        : row.phase === 'run-started' &&
          row.author?.entity === 'e93' &&
          row.author.channel === 'auto' &&
          row.author.behavior === 'default'),
  )
  const cursor = game ? entity.autoCursor : cached?.automatic?.e93?.cursor
  if (!cause || !cursor) return null
  if (game) {
    if (
      entity.autoLabel !== 'L_36311' ||
      !equal([cause.before?.ip, cause.before?.idle], [cursor.ip, cursor.idleFrameCount]) ||
      !equal(
        [cause.before?.position, cause.before?.facing, cause.before?.frame],
        [origin, entity.facing, phase],
      )
    )
      return null
  } else if (
    cursor.at?.stage !== 'patrol' ||
    !cursor.resume ||
    cause.stage !== 'patrol' ||
    !equal(cause.resume, cursor.resume)
  )
    return null
  return { pose: npc, cursor, drawOrder: draw.order, resumedAtOrder: cause.order }
}

function nativeActorFrame(trace, view, id, engine, frameResourceId) {
  if (!view) return null
  const sameWorld = ({ scene, view: native }) =>
    scene === view.scene && equal([native.camera.x, native.camera.y], view.camera)
  const draw =
    trace.worldRenders.findLast(
      (row) => row.atMs <= view.atMs && view.atMs - row.atMs <= 35 && sameWorld(row),
    ) ??
    (frameResourceId != null &&
      trace.worldRenders.find(
        (row) => row.atMs >= view.atMs && row.atMs - view.atMs <= 20 && sameWorld(row),
      ))
  if (!draw) return null
  const body = trace.events.find(
    (row) =>
      row.kind === 'actor-render' &&
      row.id === id &&
      row.sceneVisit === draw.sceneVisit &&
      row.renderId <= draw.renderId &&
      row.throughRenderId >= draw.renderId,
  )
  if (!body) return null
  const { state } = body
  if (!state.position) return null
  const nativeRect = state.geometry?.worldRect
  const rect =
    engine === 'reforge' && id === 'party' && nativeRect
      ? [nativeRect[0], nativeRect[1] - 3, nativeRect[2], nativeRect[3]]
      : nativeRect
  const pose = view.cast.find((actor) => actor.id === id)
  const position = engine === 'game' ? state.position : foot(state.position)
  if (!pose) {
    return state.drawStatus === 'not-drawn' && state.visible
      ? { pose: null, position, pass: draw.order, draw: body.order }
      : null
  }
  if (
    state.drawStatus !== 'drawn' ||
    (frameResourceId != null && state.frameResourceId !== frameResourceId) ||
    !equal(
      [position, state.frame, state.facing, asset(state.resourceAssetId ?? state.assetId), rect],
      [pose.position, pose.frame, pose.facing, pose.sprite, pose.rect],
    )
  )
    return null
  return { pose, pass: draw.order, draw: body.order }
}

function verifyTownAmbientRestore(trace, predecessor, worldDraw, rendered, events, previousCache) {
  assert(worldDraw && rendered?.pose, 'town restore lacks a native reveal')
  const { scene, sceneVisit } = worldDraw
  const id = rendered.pose.id
  const saved = previousCache?.stored.saved ?? predecessor.sceneRuntime?.[scene]
  const priorPose = saved?.entities[id]
  const priorAutomatic = saved?.automatic[id]
  assert(priorPose && priorAutomatic?.cursor.resume, 'town pose or cursor not saved by 018')

  const handoffs = previousCache
    ? verifyRuntimeHandoffs(
        {
          causes: trace.causes.filter(
            (row) =>
              row.scene === scene &&
              row.sceneVisit === sceneVisit &&
              (/^runtime-(projection-|wait-)/u.test(row.phase) ||
                /^wait-/u.test(row.phase) ||
                row.phase === 'motion-slot-committed' ||
                row.phase === 'cadence' ||
                row.phase === 'clock'),
          ),
        },
        { previousCache },
      )
    : verifyRuntimeHandoffs(trace)
  const projections = handoffs.projections.filter(
    (row) => row.scene === scene && row.sceneVisit === sceneVisit && row.endOrder < worldDraw.order,
  )
  assert.equal(projections.length, 1, 'town pose has no unique actual projection')
  const [projection] = projections
  const snapshot = handoffs.snapshots.find(({ snapshotId }) => snapshotId === projection.snapshotId)
  assert.equal(
    snapshot?.phase,
    previousCache ? 'runtime-stored' : 'runtime-loaded',
    'town projection did not come from the native predecessor',
  )
  assert.deepEqual(snapshot.saved.entities[id], priorPose, 'town projected a different saved pose')
  assert.deepEqual(
    snapshot.saved.automatic[id],
    priorAutomatic,
    'town projected a different saved wait or cursor',
  )
  const poseOrder = projection.poseReceipts?.find(({ entity }) => entity === id)?.order
  const ready = events.find((row) => row.source === 'commit:scene-ready')
  assert(
    ready && poseOrder < ready.order && ready.order < worldDraw.order,
    'town pose was not ready before the reveal',
  )
  assert.deepEqual(
    [ready.state.frame, ready.state.frameDebug?.override, ready.state.facing],
    [priorPose.fixedFrame, priorPose.fixedFrame, priorPose.facing],
    'town ready pose does not equal the saved phase',
  )

  const causes = trace.causes
  const runs = causes.filter(
    (row) =>
      row.scene === scene &&
      row.sceneVisit === sceneVisit &&
      row.phase === 'run-started' &&
      row.author?.entity === id &&
      row.author.channel === 'auto' &&
      row.author.behavior === 'default',
  )
  assert.equal(runs.length, 1, 'town restore lacks its actual automatic invocation')
  const [run] = runs
  assert(run.order > worldDraw.order, 'town automatic phase advanced before the first reveal')
  assert.deepEqual(
    run.resume,
    priorAutomatic.cursor.resume,
    'town resumed a different saved cursor',
  )
  const setter = causes.find((event) => {
    const command = originalCommand(event)
    return (
      event.runId === run.runId &&
      event.phase === 'command' &&
      command?.kind === 'setEntityFrame' &&
      equal(command.target, { scene, entity: id }) &&
      command.frame !== priorPose.fixedFrame
    )
  })
  assert(setter, 'town resumed without its first changed frame command')

  const consumed = handoffs.consumed.filter(
    (event) => event.origin?.snapshotId === projection.snapshotId && event.entity === id,
  )
  assert.equal(
    consumed.length,
    priorAutomatic.wait ? 1 : 0,
    'town saved wait consumption is incomplete',
  )
  const [remainder] = consumed
  const timers = causes.filter(
    (event) =>
      event.runId === run.runId && event.phase === 'wait-start' && event.order < setter.order,
  )
  if (remainder) {
    assert(
      remainder.runId === run.runId && remainder.order < setter.order,
      'town consumed the wait on another invocation',
    )
    if (remainder.waitId !== null)
      assert(
        timers.some(({ waitId }) => waitId === remainder.waitId),
        'town remainder has no actual timer',
      )
  }
  const waits = timers.map((timer) => {
    const receipt = verifyOpeningWaitReceipt(timer, causes, trace.worldRenders, undefined, handoffs)
    return { start: timer.order, end: receipt.end.order, ms: timer.ms }
  })
  const passes = trace.worldRenders.filter(
    (row) => row.scene === scene && row.sceneVisit === sceneVisit,
  )
  const byId = new Map(
    renderedPoseEvidence(trace, id, scene)
      .filter((row) => row.sceneVisit === sceneVisit)
      .map((row) => [row.renderId, row]),
  )
  const seed = passes.filter((row) => row.order < setter.order)
  assert(seed.includes(worldDraw), 'town restore lacks its initial native world paint')
  assert(
    seed
      .filter(({ order }) => order > run.order)
      .every(({ order }) => waits.some((wait) => wait.start < order && order < wait.end)),
    'town painted an unexplained frame after the saved phase resumed',
  )
  for (const pass of seed) {
    const pose = byId.get(pass.renderId)
    assert(
      pass.order > projection.endOrder && pose?.visible,
      'town world was drawn before its saved pose was ready',
    )
    assert.deepEqual(
      [foot(pose.position), pose.facing, pose.geometry?.worldRect],
      [rendered.pose.position, priorPose.facing, rendered.pose.rect],
      'town pose shifted before the first automatic change',
    )
    assert(
      pose.drawStatus === 'drawn'
        ? pose.frame === priorPose.fixedFrame &&
            asset(pose.resourceAssetId ?? pose.assetId) === rendered.pose.sprite
        : proveReforgeEventCull(pose, pass, priorPose.fixedFrame),
      'town published a different initial frame before automatic motion',
    )
  }
  const completion = causes.find(
    (event) =>
      event.phase === 'leaf-completed' &&
      event.runId === setter.runId &&
      event.occurrence?.id === setter.occurrence.id,
  )
  const next = passes.find((pass) => pass.order > setter.order)
  const nextPose = byId.get(next?.renderId)
  assert(
    completion && nextPose?.visible && completion.order < next.order,
    'town change lacks its next native paint',
  )
  assert.deepEqual(
    [foot(nextPose.position), nextPose.facing],
    [rendered.pose.position, priorPose.facing],
    'town shifted when its restored phase advanced',
  )
  const nextFrame = originalCommand(setter).frame
  assert(
    nextPose.drawStatus === 'drawn'
      ? nextPose.frame === nextFrame
      : proveReforgeEventCull(nextPose, next, nextFrame),
    'town first automatic frame did not appear on the next native paint',
  )
  return {
    ready: ready.order,
    projected: poseOrder,
    snapshot: snapshot.order,
    resumed: run.order,
    remainingMs: remainder?.remainingMs ?? null,
    waits,
    firstDraw: seed[0].order,
    firstChangedDraw: next.order,
    setter: setter.order,
    activeMs: setter.clock.now - run.clock.now,
  }
}

function proveTownFrameInterval(previous, next, expectedMs, trace, waitIndex) {
  assert(previous?.runId && previous.runId === next?.runId, 'town frame changed invocation')
  const timers = waitIndex
    .through(previous.order, next.order)
    .filter((event) => event.phase === 'wait-start' && event.runId === previous.runId)
  assert(timers.length, 'town frame interval lacks its authored wait')
  assert.equal(
    timers.reduce((sum, timer) => sum + timer.ms, 0),
    expectedMs,
  )
  const waits = timers.map((timer) => {
    const receipt = verifyOpeningWaitReceipt(
      timer,
      trace.causes,
      trace.worldRenders,
      undefined,
      undefined,
      { waitIndex },
    )
    assert(receipt.end.order < next.order, 'town frame changed before its wait settled')
    return timer.waitId
  })
  const first = waitIndex.nextDraw(previous.order)
  const last = waitIndex.nextDraw(next.order)
  assert.equal(
    first?.causalFrame.frameId,
    previous.clock.frameId,
    'town first pose missed its draw',
  )
  assert.equal(last?.causalFrame.frameId, next.clock.frameId, 'town next pose missed its draw')
  const activeMs = next.clock.now - previous.clock.now
  return { activeMs, waits, first, last }
}

function inspectRevealAmbient(
  rows,
  trace,
  handoff,
  engine,
  source,
  issue,
  predecessor,
  previousCache,
) {
  const game = engine === 'game'
  const { id: actor, entity, original, periods } = source.ambient[handoff.id]
  const first = handoff.firstVisible
  const canvas = rows.find(({ id }) => id === first?.frame)
  const resource = canvas?.cast.find(({ id }) => id === actor)?.frameResourceId
  const rendered = resource != null && nativeActorFrame(trace, first, actor, engine, resource)
  const worldDraw = trace.worldRenders.find(({ order }) => order === rendered?.pass)
  const entry = Number(original.autoLabel.slice(2))
  const paintedSprite = Number(entity.sprite.split('-').at(-1))
  const withinVisit = (row) =>
    row.scene === first?.scene && row.sceneVisit === worldDraw?.sceneVisit
  const events = trace.events.filter(
    (row) =>
      withinVisit(row) && row.kind === 'actor' && row.id === actor && row.state.frame != null,
  )
  const townRestore = !game && actor === 'e86'
  let restore, restoreError
  if (townRestore) {
    try {
      restore = verifyTownAmbientRestore(
        trace,
        predecessor,
        worldDraw,
        rendered,
        events,
        previousCache,
      )
    } catch (error) {
      restoreError = error.message
    }
  }
  // Before the verified ready commit the entity model is still being assembled.
  const observed = restore ? events.filter(({ order }) => order >= restore.ready) : events
  const changes = observed.filter(
    (row, index) => row.state.frame !== observed[index - 1]?.state.frame,
  )
  const causes = trace.causes.filter(withinVisit)
  const ticks = new Map()
  if (game)
    for (const row of causes)
      if (row.phase === 'auto-batch-start' && !ticks.has(row.tick)) ticks.set(row.tick, ticks.size)
  const binding = (row) => {
    if (!game && actor === 'e203')
      return row.state.frameDebug?.action === row.state.frame &&
        row.state.frameDebug.override == null
        ? row.order
        : null
    return causes.findLast((cause) => {
      if (cause.order >= row.order || cause.phase !== 'command' || row.atMs - cause.atMs > 40)
        return false
      const cmd = originalCommand(cause)
      return game
        ? cause.channel === 'auto' &&
            cause.actor === original.id &&
            source.commands[cause.ip]?.opcode === 20 &&
            source.commands[cause.ip].operands[0] === row.state.frame &&
            equal(cause.command, source.commands[cause.ip])
        : cmd?.kind === 'setEntityFrame' &&
            cmd.frame === row.state.frame &&
            equal(cmd.target, { scene: first.scene, entity: actor }) &&
            causes.some(
              ({ phase, author, runId }) =>
                phase === 'run-started' &&
                runId === cause.runId &&
                author?.channel === 'auto' &&
                author.entity === actor &&
                author.behavior === 'default',
            )
    })?.order
  }
  const expectedPosition = [original.x, original.y]
  const bindings = changes.map(binding)
  const byOrder = new Map(causes.map((event) => [event.order, event]))
  const timerIndex = townRestore && indexWaitReceipts(trace.causes, trace.worldRenders)
  const cadence = changes.slice(1).map((row, index) => {
    const previous = changes[index]
    const frame = row.state.frame
    const from = previous.state.frame
    const expectedMs = periods.get(`${from}/${frame}`)
    const wallMs = row.atMs - previous.atMs
    const cause = bindings[index + 1]
    const base = { from, frame, order: row.order, cause, wallMs, expectedMs }
    if (game) return { ...base, activeMs: (ticks.get(row.tick) - ticks.get(previous.tick)) * 100 }
    if (!townRestore) return { ...base, activeMs: wallMs }
    if (index === 0) return { ...base, activeMs: restore?.activeMs }
    try {
      const { activeMs, waits, first, last } = proveTownFrameInterval(
        byOrder.get(bindings[index]),
        byOrder.get(cause),
        expectedMs,
        trace,
        timerIndex,
      )
      const delivery =
        Math.abs(wallMs - expectedMs) > 45
          ? verifyReforgeWorldPaintInterval(trace, first, last)
          : undefined
      return { ...base, activeMs, waits, delivery }
    } catch (error) {
      return { ...base, timingError: error.message }
    }
  })
  const frames = new Set([...periods.keys()].flatMap((edge) => edge.split('/').map(Number)))
  const proof =
    rendered?.pose &&
    worldDraw &&
    equal(
      [rendered.pose.position, rendered.pose.facing, rendered.pose.sprite],
      [expectedPosition, 'down', paintedSprite],
    ) &&
    frames.has(rendered.pose.frame) &&
    events.every(
      ({ state }) =>
        state.visible &&
        state.facing === 'down' &&
        state.sprite === paintedSprite &&
        equal(game ? state.position : foot(state.position), expectedPosition),
    ) &&
    cadence.length >= 3 &&
    (!townRestore || restore?.setter === cadence[0].cause) &&
    cadence.every(
      ({ expectedMs, activeMs, cause }, index) =>
        Number.isInteger(expectedMs) && cause && (!index || Math.abs(activeMs - expectedMs) <= 45),
    )
  if (!proof) {
    issue('unproved-ambient-pose-or-cadence-at-scene-reveal', null, {
      id: actor,
      scene: first?.scene,
      rendered,
      cadence,
      ...(restoreError ? { restoreError } : {}),
    })
    return null
  }
  return { actor, rendered, source: entry, cadence, ...(restore ? { restore } : {}) }
}

function inspectVessel(rows, trace, engine, anchors, source, issue) {
  const { commands, boatIdle, boatOrigin } = source
  const game = engine === 'game'
  const board = anchors.get('second-voyage')
  const terminal = assertBoatRouteTerminal(trace, engine, {
    startOrder: board.call.order - 1,
    endOrder: board.shift.order,
  })
  const outro = trace.causes.find(
    (event) =>
      event.runId === board.call.runId &&
      event.order < board.shift.order &&
      event.phase === 'command' &&
      (game
        ? event.ip === 1517 && equal(event.command, commands[1517])
        : originalCommand(event)?.kind === 'fade' && originalCommand(event).dir === 'out'),
  )
  assert(outro, 'the actual voyage lost its source-scene fade')
  const samples = boatMotionEvidence(trace, board.call.order, outro.order)
  const ride = boatRideSamples(samples)
  const native = new Map(trace.worldRenders.map((row) => [row.order, row]))
  const windows = [native.get(ride[0].order)?.atMs, native.get(ride.at(-1).order)?.atMs]
  assert(windows.every(Number.isFinite), 'the boat ride is detached from native world submissions')
  const draws = rows.filter(
    (row) =>
      row.world?.scene === 's005' &&
      !row.light.zero &&
      !row.effects.battle &&
      (row.painted || row.effects.held) &&
      row.atMs >= windows[0] &&
      row.atMs <= board.shift.atMs,
  )
  const poses = compact(
    draws.map((row) => {
      const cast = aboard.map((id) => row.cast.find((pose) => pose.id === id))
      if (cast.some((actor) => !actor) || hasInk(row))
        issue('missing-rider-rower-carrier-or-cleared-deck', row, {
          id: 'e116',
          drawn: cast.map((pose) => pose?.id),
        })
      return cast.map((pose) => pose && poseKey(pose))
    }),
  )
  const changes = draws.filter(
    (row, index) =>
      index === 0 ||
      !equal(
        row.cast.find(({ id }) => id === 'e116')?.position,
        draws[index - 1].cast.find(({ id }) => id === 'e116')?.position,
      ),
  )
  const observed = changes.map((row) => row.cast.find(({ id }) => id === 'e116')?.position)
  const actual = ride.map(({ e116 }) => continuousGrid(e116, engine))
  const summary = summarizeBoatMotion(samples)
  const row = boatOrigin[1]
  const expected = terminal.steps.slice(0, -1).map(({ position }) => position)
  if (
    !equal(summary.start, boatOrigin) ||
    !equal(actual, expected) ||
    !equal(observed, expected.map(foot))
  )
    issue('missing-or-wrong-painted-voyage-steps', draws[0], {
      id: 'e116',
      origin: summary.start,
      expectedOrigin: boatOrigin,
      actual,
      observed,
      expected,
    })
  const wrongClock = changes.find((beat, index) => {
    if (!index) return false
    const elapsed = beat.atMs - changes[index - 1].atMs
    return elapsed < 55 || elapsed > 165
  })
  if (wrongClock) issue('wrong-original-voyage-motion-cadence', wrongClock, { id: 'e116' })

  const relative = (a, b) => a?.position.map((coordinate, axis) => coordinate - b?.position[axis])
  const wrongSeat = draws.find((row) => {
    const [leader, member, boat, rower] = aboard.map((id) =>
      row.cast.find((pose) => pose.id === id),
    )
    return !equal(
      [
        leader?.sprite,
        member?.sprite,
        leader?.frame,
        member?.frame,
        relative(leader, boat),
        relative(member, leader),
        relative(rower, boat),
        row.cast.filter(({ id }) => aboard.includes(id)).map(({ id }) => id),
      ],
      [2, 3, 0, 0, [32, -48], [-24, 12], [-68, 2], ['e116', 'party', 'party-member-1', 'e117']],
    )
  })
  if (wrongSeat)
    issue('wrong-painted-mount-formation', wrongSeat, { id: 'e116', actual: atFrame(wrongSeat) })

  assert.deepEqual(
    commands.slice(36140, 36145).map(({ opcode, operands }) => [opcode, operands[0]]),
    [
      [9, 6],
      [9, 6],
      [20, 1],
      [9, 9],
      [20, 0],
    ],
  )
  const paddle = sourceRowerWord().flatMap(({ opcode }, i) => (opcode === 108 ? [i] : []))
  assert.deepEqual(paddle, [0, 4])
  const rowerFrames = sourceBoatFrames()
  const wrongPaddle = draws.find((draw) => {
    const ship = draw.cast.find(({ id }) => id === 'e116')
    if (!ship) return true
    const step = (row - continuousGrid(ship.position, 'game')[1]) * 4
    const frame = rowerFrames[step - 1]
    return (
      !Number.isInteger(step) ||
      step < 1 ||
      step > expected.length ||
      draw.cast.find(({ id }) => id === 'e117')?.frame !== frame
    )
  })
  if (wrongPaddle)
    issue('wrong-painted-rower-phase-at-carrier-step', wrongPaddle, {
      id: 'e117',
      actual: atFrame(wrongPaddle),
    })
  let hiddenTerminal
  if (!game) {
    const { fadeEnd: covered, settlement: settled, settlementAtMs } = terminal
    const arrival = rows.find(
      (row) => row.atMs >= board.shift.atMs && row.painted && row.world?.scene === 's014',
    )
    const firstBlack = rows.find(
      (row) =>
        row.atMs >= outro.atMs &&
        row.atMs <= settlementAtMs &&
        row.id < arrival?.id &&
        row.light.zero,
    )
    const protection = rows.filter((row) => row.id >= firstBlack?.id && row.id < arrival?.id)
    const exposed = protection.find((row) => !row.light.zero)
    if (
      !covered ||
      !settled ||
      !arrival ||
      !firstBlack ||
      !(outro.order < covered.order && covered.order < settled && settled < board.shift.order) ||
      exposed
    )
      issue('unproved-black-screen-at-voyage-terminal', exposed, {
        id: 'e116',
        fadeCompleted: covered?.order,
        settled,
        first: protection[0]?.id,
        last: protection.at(-1)?.id,
        arrival: arrival?.id,
      })
    else
      hiddenTerminal = {
        fadeCompleted: covered.order,
        settled,
        black: [protection[0].id, protection.at(-1).id],
        arrival: arrival.id,
      }
  }
  const phases = [
    [
      'e116',
      196,
      [boatIdle.steps[0].durationMs + boatIdle.steps[2].durationMs, boatIdle.steps[1].durationMs],
    ],
    ['e117', 197, [(16 - paddle[1]) * 100, paddle[1] * 100]],
  ].map(([id, sprite, durations]) => {
    const transitions = draws.flatMap((row, index) => {
      const pose = row.cast.find((actor) => actor.id === id)
      const previous = draws[index - 1]?.cast.find((actor) => actor.id === id)
      return pose && pose.frame !== previous?.frame ? [{ row, pose }] : []
    })
    const actual = transitions.map(({ row, pose }, index) => ({
      frame: pose.frame,
      atMs: row.atMs,
      durationMs: transitions[index + 1]?.row.atMs - row.atMs,
      native: nativeActorFrame(trace, atFrame(row), id, engine),
    }))
    const invalid = actual.some(
      ({ native, frame, durationMs }, index) =>
        !native ||
        native.pose?.sprite !== sprite ||
        ![0, 1].includes(frame) ||
        (index > 0 && index < actual.length - 1 && Math.abs(durationMs - durations[frame]) > 160),
    )
    if (actual.length < 4 || invalid)
      issue('lost-or-wrong-painted-vessel-animation', transitions[0]?.row, {
        id,
        actual,
        durations,
      })
    return { id, sourceDurationsMs: durations, actual }
  })
  return {
    terminal,
    hiddenTerminal,
    motion: summary,
    phases,
    poses,
    frames: changes.map(atFrame),
  }
}

function inspectEscape(rows, report, raw, commands, idle, story, issue) {
  const game = report.engine === 'game'
  assert.equal(raw.engine, report.engine)
  assert.equal(raw.overflow, false)
  assert.deepEqual(raw.errors, [])
  assert(clocks(raw.events))
  const of = (kind) => raw.events.filter((row) => row.kind === kind)
  const one = (kind) => {
    const rows = of(kind)
    assert.equal(rows.length, 1, `019 needs one native enemy escape ${kind}`)
    return rows[0]
  }
  assert.equal(report.encounters.length, 1)
  const [encounter] = report.encounters
  const contact = one('contact')
  const start = one('battle-start')
  const final = one('finalize')
  assert.deepEqual(
    [
      contact.scene,
      contact.owner,
      contact.position.slice(0, 2),
      start.team,
      game ? start.field : one('field').field,
      final.outcome,
    ],
    [
      's015',
      'e207',
      encounter.position,
      game ? 15 : 'team-15',
      10,
      game ? 'terminated' : 'enemyFled',
    ],
  )
  assert(contact.atMs <= start.atMs && start.atMs < final.atMs && final.atMs <= encounter.readyAtMs)
  assert.deepEqual(
    [
      encounter.scene,
      encounter.owner,
      encounter.team,
      encounter.startAtMs,
      encounter.endAtMs,
      encounter.outcome,
    ],
    ['s015', 'e207', 'team-15', start.atMs, final.atMs, final.outcome],
  )
  assert.deepEqual(
    encounter.before.party.map(([role]) => role),
    game ? ['1', 'li-xiaoyao'] : orderedParty,
  )
  assert.deepEqual(
    [encounter.after.party, encounter.after.items, encounter.after.cash],
    [encounter.before.party, encounter.before.items, encounter.before.cash],
  )
  assert.equal(encounter.before.hidden, false)
  if (game) {
    assert.equal(start.boss, false)
    assert.deepEqual([final.owner, final.resume], [207, 41176])
    assert.deepEqual(commands[41175].operands, [15, 41075, 41073])
  } else assert.deepEqual(final.rewards, { exp: 0, cash: 0 })
  assert.deepEqual(commands[40963].operands, [37, 40965, 0])
  assert.equal(commands[40970].opcode, 105)
  const returned = rows.find(
    (row) => row.atMs >= final.atMs && isLitWorld(row) && row.world.scene === 's015',
  )
  if (
    !returned ||
    !equal(returned.leader?.position, foot(encounter.position)) ||
    hasInk(returned) ||
    returned.cast.some(({ id }) => id === 'e207') ||
    !encounter.after.hidden
  )
    issue('wrong-enemy-escape-world-continuation', returned, { id: 'e207', after: encounter.after })
  if (game) {
    const hide = story.causes.find(
      (row) =>
        row.atMs >= final.atMs &&
        row.phase === 'command' &&
        row.scene === 's015' &&
        row.actor === 207 &&
        row.ip === 41176 &&
        equal(row.command, commands[41176]),
    )
    if (!hide || encounter.after.cooldown !== commands[41176].operands[0])
      issue('missing-original-hostile-hide', returned, {
        id: 'e207',
        cooldown: encounter.after.cooldown,
      })
  } else {
    const commits = of('world-flee-commit')
    if (
      commits.length !== 1 ||
      !equal(commits[0].state, {
        phase: 'despawned',
        remainingTicks: commands[41176].operands[0],
      }) ||
      commits[0].atMs < start.atMs ||
      commits[0].atMs > encounter.readyAtMs
    )
      issue('missing-native-hostile-flight-hide-commit', returned, { id: 'e207', commits })
  }
  const battle = of('paint').filter(
    (row) => row.battle && row.atMs >= start.atMs && row.atMs <= final.atMs,
  )
  const menus = of('battle-ui').filter(({ atMs }) => atMs >= start.atMs && atMs <= final.atMs)
  const unexpectedMenu = menus.find(
    (row) =>
      row.selecting !== false ||
      (game ? !['hidden', 'wait'].includes(row.menu) : row.menu !== null),
  )
  const paintedMenu = battle.find((row) => row.menu != null)
  if (!menus.length || unexpectedMenu || paintedMenu)
    issue('unchecked-or-visible-menu-during-enemy-escape', null, {
      id: 'e207',
      checked: menus.length,
      unexpectedMenu,
      paintedMenu,
    })
  const flight = of('sound').filter(({ id }) => id === 45)
  if (flight.length !== 1 || flight[0].context !== 'running')
    issue('missing-or-repeated-enemy-escape-audio', returned, { id: 'e207', flight })
  const actors = compact(
    battle
      .filter((row) => row.atMs >= (flight[0]?.atMs ?? Infinity))
      .flatMap(({ fighters }) =>
        fighters.filter(({ slot }) => slot === 0).map(({ x, y, firstWidth }) => [x, y, firstWidth]),
      ),
  )
  const startingFighter = battle.find((row) => row.fighters?.length)?.fighters[0]
  const origin = startingFighter && {
    slot: startingFighter.slot,
    x: startingFighter.x,
    y: startingFighter.y,
    frame: startingFighter.frame,
    firstWidth: startingFighter.firstWidth,
  }
  const idleFrames = [
    ...new Set(battle.flatMap(({ fighters }) => fighters.map(({ frame }) => frame))),
  ]
  if (
    !idleFrames.length ||
    battle.some(
      ({ fighters }) =>
        fighters.length > 1 ||
        fighters.some(
          ({ slot, id, frame }) =>
            slot !== 0 ||
            (game && id !== 499) ||
            !Number.isInteger(frame) ||
            frame < idle.start ||
            frame >= idle.start + idle.count,
        ),
    )
  )
    issue('wrong-native-enemy-idle-sprite', returned, { id: 'e207', idle, idleFrames })
  const distinct = actors.filter(([x], index) => x !== actors[index - 1]?.[0])
  if (
    !origin ||
    (game && startingFighter.id !== 499) ||
    !distinct.length ||
    distinct.at(-1)[0] + origin.firstWidth > 0 ||
    distinct.some(([x, y, width], index) => {
      const previous = distinct[index - 1]?.[0] ?? origin.x
      return (
        y !== origin.y || width !== origin.firstWidth || x > previous || (previous - x) % 5 !== 0
      )
    })
  )
    issue('wrong-real-enemy-flight-path', returned, { id: 'e207', origin, poses: distinct })
  const inputPages = report.pages.filter(({ id }) => id === 'grass-flee')
  const roll = one('rng')
  assert(start.atMs < roll.atMs && roll.atMs < final.atMs)
  assert.equal(roll.method, game ? 'rangeInclusive' : 'next')
  const chance = commands[40971]
  assert.deepEqual([chance.opcode, chance.operands], [6, [30, 0, 0]])
  const nativeRoll = game ? roll.value : Math.floor(roll.value * 100) + 1
  assert(Number.isInteger(nativeRoll) && nativeRoll >= 1 && nativeRoll <= 100)
  const followup = nativeRoll < chance.operands[0]
  const lastMove = battle.find(
    (row) => row.atMs >= flight[0]?.atMs && row.fighters?.[0]?.x === distinct.at(-1)?.[0],
  )
  const firstMove = battle.find(
    (row) => row.atMs >= flight[0]?.atMs - 20 && row.fighters?.[0]?.x < origin?.x,
  )
  const firstFlightCanvas = rows
    .filter((row) => row.effects.battle && Math.abs(row.atMs - firstMove?.atMs) <= 30)
    .toSorted((a, b) => Math.abs(a.atMs - firstMove.atMs) - Math.abs(b.atMs - firstMove.atMs))[0]
  if (
    !firstMove ||
    firstMove.box ||
    firstMove.retained.length ||
    !firstFlightCanvas ||
    hasInk(firstFlightCanvas)
  )
    issue('dialogue-still-drawn-on-first-enemy-flight-frame', firstFlightCanvas, {
      id: 'e207',
      firstMove,
    })
  const nextBeat = followup ? battle.find((row) => row.atMs > lastMove?.atMs && row.box) : final
  const travelMs = lastMove?.atMs - firstMove?.atMs
  const holdMs = nextBeat?.atMs - lastMove?.atMs
  // The reference moves 5 px every 10 ms and pauses 500 ms after the last step.
  const originalTravelMs = (Math.ceil((origin?.x + origin?.firstWidth) / 5) - 1) * 10
  if (!(Math.abs(travelMs - originalTravelMs) <= 45 && holdMs >= 420 && holdMs <= 620))
    issue('wrong-native-flight-or-offscreen-hold-cadence', null, {
      id: 'e207',
      travelMs,
      originalTravelMs,
      holdMs,
    })
  const extraCombatInputs = story.inputs.filter(
    ({ atMs, type, key, repeat }) =>
      atMs >= start.atMs && atMs <= final.atMs && type === 'keydown' && !repeat && key !== 'Enter',
  )
  if (extraCombatInputs.length)
    issue('unexpected-player-input-during-enemy-escape', null, {
      id: 'e207',
      inputs: extraCombatInputs,
    })
  const groups = sourceDialogueGroups(commands, [
    { scene: 's015', first: 40965, last: 40969, initialSlot: 'bottom' },
    ...(followup ? [{ scene: 's015', first: 40972, last: 40978, initialSlot: 'bottom' }] : []),
  ])
  if (inputPages.length !== groups.length)
    issue('wrong-battle-dialogue-page-count', null, {
      id: 'e207',
      expected: groups.length,
      actual: inputPages.length,
    })
  const pages = groups.map((group, index) => {
    const ids = group.rows.map(({ id }) => id)
    const content = text(group.rows.map(({ text: line }) => line).join(''))
    const page = inputPages[index]
    const retained = index === 1 ? [['bottom', 18]] : index === 3 ? [['bottom', 3]] : []
    const box = battle.findLast(
      (row) =>
        row.atMs <= page?.atMs &&
        text(row.box?.text) === content &&
        row.box.style === group.slot &&
        (asset(row.box.portrait) ?? null) === group.portrait,
    )
    const draw = rows.findLast(
      (row) => row.atMs <= page?.atMs && row.effects.battle && !row.light.black,
    )
    const actuallyDrawn = draw?.marks ?? []
    const groupsOnScreen = retained.length ? [groups[index - 1], group] : [group]
    const expectedText = groupsOnScreen.flatMap(({ slot, portrait, rows }) => {
      const [x, y] = slot === 'top' ? [portrait ? 96 : 44, 26] : [portrait ? 20 : 44, 126]
      return rows.map(({ text: line }, i) => ['text', text(line), x, y + 18 * i])
    })
    const expectedPortraits = groupsOnScreen.filter(({ portrait }) => portrait != null)
    const portraits = actuallyDrawn.filter(([kind]) => kind === 'portrait')
    const cursors = actuallyDrawn.filter(([kind]) => kind === 'cursor')
    const cursorY = expectedText.at(-1)[3]
    const activeCursors = cursors.filter(([, , , y]) => y === cursorY)
    const otherCursors = cursors.filter(([, , , y]) => y !== cursorY)
    const previous = retained.length ? inputPages[index - 1] : null
    const previousDraw =
      previous &&
      rows.findLast((row) => row.atMs <= previous.atMs && row.effects.battle && !row.light.black)
    const verifiedPress =
      previous &&
      story.inputs.filter(
        ({ atMs, type, key, repeat }) =>
          atMs >= previous.atMs &&
          atMs < page?.atMs &&
          type === 'keydown' &&
          key === 'Enter' &&
          !repeat,
      )
    // Game keeps the exact prior cursor bitmap with the retained slot after its confirmation.
    // Reforge intentionally draws the active wait cursor only. Do not exempt any other mark.
    const retainedCursor =
      game &&
      otherCursors.length === 1 &&
      verifiedPress?.length === 1 &&
      previousDraw?.marks.some((mark) => equal(mark, otherCursors[0]))
        ? otherCursors[0]
        : null
    if (
      !equal(
        actuallyDrawn.filter(([kind]) => kind === 'text'),
        expectedText,
      ) ||
      portraits.length !== expectedPortraits.length ||
      portraits.some(([, value, x, y, width, height], i) => {
        const { portrait, slot } = expectedPortraits[i]
        const [centerX, centerY] = slot === 'top' ? [48, 55] : [270, 144]
        return (
          value !== portrait ||
          x !== centerX - Math.floor(width / 2) ||
          y !== centerY - Math.floor(height / 2)
        )
      }) ||
      activeCursors.length !== 1 ||
      (otherCursors.length && !retainedCursor)
    )
      issue('wrong-drawn-battle-dialogue-ink', draw, {
        id: ids[0],
        expectedText,
        expectedPortraits: expectedPortraits.map(({ slot, portrait }) => [slot, portrait]),
        actual: actuallyDrawn,
      })
    if (
      !box ||
      !draw ||
      text(page?.text) !== content ||
      page.style !== group.slot ||
      (asset(page.portrait) ?? null) !== group.portrait ||
      (!game && !equal(page.textIds, ids)) ||
      !equal(
        box?.retained.map(([slot, portrait]) => [slot, asset(portrait)]),
        retained,
      ) ||
      (index < 2 ? page.atMs >= flight[0]?.atMs : page.atMs <= lastMove?.atMs)
    )
      issue('wrong-native-battle-dialogue', draw, {
        id: ids[0],
        expected: { content, slot: group.slot, portrait: group.portrait, retained },
        page,
      })
    return {
      ids,
      ...atFrame(draw),
      slot: group.slot,
      portrait: group.portrait,
      retained,
      ink: actuallyDrawn,
      activeInk: actuallyDrawn.filter((mark) => mark !== retainedCursor),
      retainedCursor: retainedCursor && {
        ink: retainedCursor,
        confirmedAtMs: verifiedPress[0].atMs,
      },
      nativeAtMs: box?.atMs,
    }
  })
  const pre = rows.findLast((row) => row.atMs < start.atMs && isLitWorld(row))
  const firstBattle = rows.find(
    (row) =>
      row.atMs >= start.atMs && !row.effects.battleEntry && row.effects.battle && !row.light.black,
  )
  if (!pre || !firstBattle || !returned)
    issue('missing-painted-battle-boundaries', firstBattle, { id: 'e207' })
  const relevantFrames = [
    firstBattle,
    firstFlightCanvas,
    rows.find((row) => row.atMs >= lastMove?.atMs && row.effects.battle && !row.light.black),
  ].filter(Boolean)
  return {
    id: 'green-leaf-enemy-escape',
    position: encounter.position,
    source: atFrame(pre),
    firstBattle: atFrame(firstBattle),
    returned: atFrame(returned),
    pages,
    followup,
    roll: { value: nativeRoll, atMs: roll.atMs },
    cadence: { travelMs, originalTravelMs, holdMs, menuDrawsChecked: menus.length },
    origin,
    idleFrames,
    flight: distinct,
    audio: flight.map(({ id, context, duration }) => ({ id, context, duration })),
    critical: relevantFrames.map(atFrame),
  }
}

function verifyTerminal(report, story, fresh, save, presentation, issue) {
  const game = report.engine === 'game'
  if (fresh) {
    assert.deepEqual(report.persistence, {
      ...verifyTempleRestore(report.engine, fresh, save),
      freshContext: true,
    })
  }
  assert.deepEqual(fresh ? report.checkpointWorld : report.endWorld, {
    ...ISLAND_RETURN_END,
    controlReturned: true,
  })
  const actual = game ? save.gs.party : save.position
  if (game) {
    if (fresh) {
      const capture = story.saveCaptures.at(-1)
      const done = story.saveCompletions.at(-1)
      assert(capture && done?.captureSeq === capture.seq && done.order > capture.order)
      assertBoatGameSaveCapture(save, capture.payload)
    }
    assert.deepEqual(
      [save.gs.wNumScene, [actual.x, actual.y], actual.facing, save.gs.partyMembers],
      [
        sceneNumber(ISLAND_RETURN_END.scene),
        foot(ISLAND_RETURN_END.position),
        ISLAND_RETURN_END.facing,
        [1, 0],
      ],
    )
  } else
    assert.deepEqual(
      [
        actual.sceneId,
        [(actual.pos ?? actual).col, (actual.pos ?? actual).row],
        actual.facing,
        save.world.party.map(({ template }) => template),
      ],
      [ISLAND_RETURN_END.scene, ISLAND_RETURN_END.position, ISLAND_RETURN_END.facing, orderedParty],
    )
  if (!fresh) return null
  const frames = visibleRows(presentation)
  const settled = frames.filter((row) => isLitWorld(row) && !row.fading)
  const actualViews = [settled[0], settled.at(-1)]
  const expected = [ISLAND_RETURN_END.position, ISLAND_RETURN_FRESH.completion.position]
  for (const [index, row] of actualViews.entries())
    if (
      !row ||
      row.world.scene !== ISLAND_RETURN_END.scene ||
      !equal(row.leader?.position, foot(expected[index])) ||
      row.leader?.sprite !== 3 ||
      follower(row)?.sprite !== 2 ||
      hasInk(row)
    )
      issue('wrong-native-gate-reload-or-control', row, { expected: expected[index], id: 'fresh' })
  const views = actualViews.map(atFrame)
  const followerPoses = actualViews
    .map((row) => row && follower(row))
    .map((pose) => pose && poseKey(pose))
  // Game restores its frozen offset and preceding steps. Reforge restore seeds its native formation
  // from the saved leader location and facing. The reverse test step consumes these different histories.
  const [col, gateRow] = ISLAND_RETURN_END.position
  const frozen = game ? save.gs.followerFrozenOffset?.[1] : null
  const trail = game ? save.gs.trail?.[0] : null
  const restored =
    game && frozen && trail
      ? [
          [save.gs.party.x + frozen.dx, save.gs.party.y + frozen.dy],
          [trail.x - 16, trail.y + 8],
        ]
      : [foot([col, gateRow + 1]), foot([col, gateRow + 1])]
  const formationProved =
    (!game || (frozen?.dir === 'up' && trail?.dir === 'up')) &&
    followerPoses.every((pose, i) =>
      equal([pose?.position, pose?.sprite, pose?.frame, pose?.facing], [restored[i], 2, 6, 'up']),
    )
  if (!formationProved)
    issue('wrong-native-reloaded-follower-formation', actualViews[0], {
      id: 'party-member-1',
      restored,
      actual: followerPoses,
    })
  return {
    views,
    formation: formationProved
      ? {
          domain: game ? 'frozen-offset-and-trail' : 'saved-leader-directed-formation',
          followerPoses,
        }
      : null,
  }
}

function restoredFishAnimation(trace, engine, source, fish) {
  const game = engine === 'game'
  const { id, entry } = fish
  const original = source.lake.objects[Number(id.slice(1))]
  const [animate, repeat] = source.commands.slice(entry, entry + 2)
  assert.deepEqual([animate.opcode, repeat.opcode, repeat.operands], [135, 6, [10, entry, 0]])
  const flow = source.lake.authored.entities.find((entity) => entity.id === id).behaviors.auto
    .default.flow
  const stage = flow.stages.find(({ id }) => id === flow.initial)
  const animation = { kind: 'animEntity', target: { scene: 's019', entity: id } }
  assert.deepEqual(stage.body[0].body[0].body[0], animation)
  const actions = trace.causes.filter(
    (row) =>
      row.scene === 's019' &&
      (game
        ? row.phase === 'command' &&
          row.channel === 'auto' &&
          row.actor === original.id &&
          row.ip === entry &&
          equal(row.command, animate)
        : row.phase === 'leaf-completed' &&
          equal(row.occurrence?.path, [stage.id, 0, 'body', 0, 'body', 0]) &&
          equal(originalCommand(row), animation)),
  )
  const draws = trace.events.filter(
    (row) =>
      row.kind === 'actor-render' &&
      row.scene === 's019' &&
      row.id === id &&
      row.state.drawStatus === 'drawn',
  )
  if (
    draws.some(
      ({ state }) =>
        !state.visible ||
        state.facing !== 'down' ||
        ![0, 1].includes(state.frame) ||
        !equal(game ? state.position : foot(state.position), [original.x, original.y]),
    )
  )
    return null
  const changes = draws.flatMap((row, index) => {
    const previous = draws[index - 1]
    if (
      !previous ||
      previous.sceneVisit !== row.sceneVisit ||
      previous.state.frame === row.state.frame
    )
      return []
    const dispatched = actions.findLast(
      (action) =>
        action.sceneVisit === row.sceneVisit &&
        action.tick === row.tick &&
        action.order < row.order,
    )
    return [{ draw: row.order, atMs: row.atMs, frame: row.state.frame, action: dispatched?.order }]
  })
  return changes.length >= 2 && changes.every(({ action }) => Number.isInteger(action))
    ? { entry, origin: [original.x, original.y], changes }
    : null
}

function inspectLake(trace, engine, source, views, throughMs, fresh, issue) {
  assert(Number.isFinite(throughMs), 'missing end of the rendered lake observation')
  const beforeEnd = ({ atMs }) => atMs <= throughMs
  const visibleTrace = {
    ...trace,
    events: trace.events.filter(beforeEnd),
    causes: trace.causes.filter(beforeEnd),
    worldRenders: trace.worldRenders.filter(beforeEnd),
  }
  const motion = verifyLakeMotion({
    trace: visibleTrace,
    engine,
    commands: source.commands,
    ...source.lake,
  })
  for (const finding of motion.findings) {
    // The separate fresh-context check only makes one reverse step, so it need not expose all
    // four complete source trajectories. Every executed movement is still checked.
    if (fresh && finding.issue === 'missing-real-lake-cadence-and-draw') continue
    issue(finding.issue, null, { ...finding, id: finding.id ?? finding.entry })
  }
  const e331 = motion.proof.find(({ id }) => id === 'e331')
  const stationaryAnimation =
    fresh && e331 && e331.moves === 0
      ? restoredFishAnimation(visibleTrace, engine, source, e331)
      : null
  const phases = views.map((view) => {
    const proof = nativeActorFrame(visibleTrace, view, 'e331', engine)
    const [x, y] = proof?.position ?? []
    const [cameraX, cameraY] = view?.camera ?? []
    const outside =
      x + 6 <= cameraX || x - 6 >= cameraX + 320 || y + 7 <= cameraY || y - 2 >= cameraY + 200
    const compatiblePose = proof?.pose
      ? proof.pose.sprite === source.lake.objects[331].spriteNum &&
        Math.floor(proof.pose.frame / 2) ===
          ['down', 'left', 'up', 'right'].indexOf(proof.pose.facing)
      : outside
    if (
      !proof ||
      !compatiblePose ||
      !e331?.pairs ||
      !e331?.draws ||
      (!e331.moves && !stationaryAnimation)
    ) {
      issue('unbound-visible-lake-fish', null, { id: 'e331', view, e331 })
      return null
    }
    return {
      ...proof,
      source: e331.entry,
      nativeMoves: e331.moves,
      nativeCadence: e331.consecutive,
      ...(stationaryAnimation && { stationaryAnimation }),
    }
  })
  return { proof: motion.proof, phases }
}

function inspectOpening(rows, initial, previous, save, route, engine, issue, continuous) {
  const game = engine === 'game'
  const opening = atFrame(initial)
  const priorMember = continuous && previous?.cast.find(({ id }) => id === 'party-member-1')
  const expectedHeading = game
    ? (save.gs.trail[2]?.dir ?? save.gs.trail[1]?.dir)
    : (priorMember?.facing ?? 'right')
  const frozen = game ? save.gs.followerFrozenOffset?.[1] : null
  const restoredStep = game ? save.gs.trail[1] : null
  const [col, row] = ISLAND_RETURN_START.position
  const seeded = foot([col - 1, row])
  const origin = game
    ? frozen
      ? [save.gs.party.x + frozen.dx, save.gs.party.y + frozen.dy]
      : [restoredStep?.x, restoredStep?.y]
    : (priorMember?.position ?? seeded)
  const inherited =
    opening &&
    previous &&
    ['scene', 'position', 'camera', 'cast'].every((field) =>
      equal(previous[field], opening[field]),
    ) &&
    equal(
      [follower(initial)?.position, follower(initial)?.facing, follower(initial)?.frame],
      [origin, expectedHeading, ['down', 'left', 'up', 'right'].indexOf(expectedHeading) * 3],
    )
  if (!inherited)
    issue(
      continuous
        ? 'different-opening-pose-from-018-last-draw'
        : 'different-opening-pose-from-verified-018-native-reload',
      initial,
      {
        id: 's001',
        previous,
        actual: opening,
        expectedMember: { origin, facing: expectedHeading },
      },
    )

  const firstScene = rows.filter(
    (frame) => isLitWorld(frame) && !frame.fading && frame.world.scene === 's001',
  )
  const steps = route.steps.map(([key, position]) => {
    const positionInWorld = foot(position)
    const draws = firstScene.filter((frame) => equal(frame.leader?.position, positionInWorld))
    const poses = draws.map(follower)
    const pose = poses[0]
    if (
      !pose ||
      poses.some(
        (actor) =>
          !actor ||
          actor.sprite !== 3 ||
          !equal(actor.position, pose.position) ||
          actor.facing !== pose.facing,
      )
    )
      issue('missing-or-inconsistent-walking-follower-at-opening', draws[0], {
        id: 'party-member-1',
        position,
      })
    return { key, position, frame: draws[0]?.id, member: pose && poseKey(pose) }
  })
  const early = steps.slice(0, 2).map(({ member }) => [member?.position, member?.facing])
  const expectedEarly =
    game || continuous
      ? [
          [foot(steps[0].position), 'left'],
          [seeded, 'left'],
        ]
      : [
          [seeded, 'right'],
          [seeded, 'right'],
        ]
  if (!equal(early, expectedEarly))
    issue('different-inherited-follower-transition-through-first-inputs', initial, {
      id: 'party-member-1',
      actual: early,
      expected: expectedEarly,
    })
  return { inherited: Boolean(inherited), previous, steps }
}

async function readSide(path, engine, source) {
  const directory = dirname(path)
  const reportFile = await readEvidenceArtifact(directory, { path: basename(path) })
  const report = reportFile.value
  assert.deepEqual(
    [
      report.fragment,
      report.engine,
      report.case,
      report.status,
      report.route.status,
      report.checks.terminalSave,
      report.checks.terminalRestore,
    ],
    ['019', engine, 'story', 'passed', 'passed', 'passed', 'passed'],
  )
  assert(['verify', 'capture'].includes(report.profile) && report.profile === report.kind)
  assert.deepEqual(report.errors, [])
  assertInputLedger(report.actions, { requireReceipts: true })
  assert.deepEqual(report.hashes, report.dependencies.hashes)
  const definition = report.dependencies.definition
  assert.deepEqual(
    [definition.entry, definition.traceConfig, definition.packageName],
    ['scripts/e2e/island-return.mjs', 'scripts/e2e/island-return.config.mts', engine],
  )
  const current = await recordingDependencies(repoRoot, definition)
  assertDependencyClosure(report.dependencies, current)
  const sourceChanges = Object.entries(report.hashes)
    .filter(([file, hash]) => current.hashes[file] !== hash)
    .map(([file, recorded]) => ({ engine, file, recorded, current: current.hashes[file] }))
  assert.equal(report.contextTraces.length, 2)
  const [prior, presentation, freshPresentation, terminal, escapeTrace, story, fresh] =
    await Promise.all([
      readCheckpointInput(report.predecessor, engine, '018'),
      ...[report.presentation, report.freshPresentation, report.checkpoint, report.escapeTrace].map(
        (reference) => readEvidenceArtifact(directory, reference),
      ),
      ...report.contextTraces.map((reference) => readLongEvidenceArtifact(directory, reference)),
    ])
  const [previousReport, previousSave] = prior.artifacts
  assert.equal(previousReport.sha256, report.predecessor.reportSha256)
  assert.deepEqual(previousReport.value.checkpointWorld, {
    ...ISLAND_RETURN_START,
    controlReturned: true,
  })
  assert.deepEqual(
    [
      previousReport.value.kind,
      previousReport.value.profile,
      previousReport.value.case,
      previousReport.value.checks.terminalRestore,
    ],
    ['verify', 'verify', 'story', 'passed'],
  )
  const previousDirectory = dirname(previousReport.path)
  const [previousFresh, previousFreshPresentation] = await Promise.all([
    readLongEvidenceArtifact(previousDirectory, previousReport.value.contextTraces[1]),
    readEvidenceArtifact(previousDirectory, previousReport.value.freshPresentation),
  ])
  const originals = [
    previousSave,
    previousFresh,
    previousFreshPresentation,
    presentation,
    freshPresentation,
    terminal,
    escapeTrace,
    story,
    fresh,
  ]
  assert(originals.every(({ binding }) => binding.status === 'verified'))
  verifyTempleRestore(engine, previousFresh.value, prior.payload)
  assert.deepEqual(
    report.checks.predecessorRestore,
    verifyTempleRestore(engine, story.value, prior.payload),
  )
  assert.equal(presentation.value.engine, engine)
  assert.equal(freshPresentation.value.engine, engine)
  return inspectIslandJourney({
    path,
    report,
    engine,
    source,
    presentation: presentation.value,
    trace: story.value,
    predecessor: prior.payload,
    terminal: terminal.value,
    escapeTrace: escapeTrace.value,
    previousPresentation: previousFreshPresentation.value,
    priorWitness: previousFreshPresentation.path,
    fresh: { trace: fresh.value, presentation: freshPresentation.value },
    originals: [reportFile, previousReport, ...originals],
    sourceChanges,
  })
}

async function inspectIslandJourney({
  path,
  report,
  engine,
  source,
  presentation,
  trace,
  predecessor,
  terminal,
  escapeTrace,
  previousPresentation,
  priorWitness,
  previousBounds,
  previousCache,
  fresh,
  originals,
  sourceChanges,
}) {
  const route = verifyRoute(report, fresh ? [trace, fresh.trace] : [trace])
  const findings = new Map()
  const issue = (issue, row, detail = {}) => {
    const identity = JSON.stringify([
      issue,
      row?.world?.scene,
      detail.id ?? detail.finding?.rows?.[0]?.id,
    ])
    if (!findings.has(identity))
      findings.set(identity, {
        engine,
        issue,
        scene: row?.world?.scene,
        frame: row?.id,
        atMs: row?.atMs,
        ...detail,
      })
  }
  const rows = visibleRows(presentation, report.storyBounds)
  const drawn = rows.filter((row) => isLitWorld(row) && !row.fading)
  for (const { issue: kind, ...finding } of inspectStoryWalkCycle(report, trace, presentation)
    .findings)
    issue(
      kind,
      rows.find(({ id }) => id === finding.paint),
      { id: finding.phase, ...finding },
    )
  const initial = drawn[0]
  const end = drawn.at(-1)
  const previousRows = visibleRows(previousPresentation, previousBounds)
  const stood = (row) => isLitWorld(row) && !row.fading
  const previousView = atFrame(
    previousBounds ? previousRows.findLast(stood) : previousRows.find(stood),
  )
  const initialView = atFrame(initial)
  const opening = inspectOpening(
    rows,
    initial,
    previousView,
    predecessor,
    route[0],
    engine,
    issue,
    report.profile === 'continuous',
  )
  for (const [row, point] of [
    [initial, ISLAND_RETURN_START],
    [end, ISLAND_RETURN_END],
  ])
    if (
      !row ||
      row.world.scene !== point.scene ||
      !equal(row.leader?.position, foot(point.position)) ||
      row.leader?.facing !== point.facing ||
      !follower(row) ||
      hasInk(row)
    )
      issue('wrong-story-start-or-stop', row, { id: point.scene, point, actual: atFrame(row) })
  const coverage = requireSceneTransferCoverage(rows, ISLAND_RETURN_SCENES)
  if (coverage) issue(coverage.issue, null, coverage)
  const { anchors, partyChange, landingMusic } = checkCause(trace, engine, source.commands)
  const handoffs = inspectHandoffs(rows, anchors, issue)
  const pierDeparture =
    engine === 'reforge' ? inspectIslandPierDeparture(trace, anchors.get('pier')) : undefined
  if (pierDeparture?.issue) {
    const { issue: failure, ...witness } = pierDeparture
    issue(failure, null, { id: 'pier', ...witness })
  }
  const revealAmbient = Object.fromEntries(
    handoffs
      .filter(({ id }) => source.ambient[id])
      .map((handoff) => [
        handoff.id,
        inspectRevealAmbient(
          rows,
          trace,
          handoff,
          engine,
          source,
          issue,
          predecessor,
          previousCache,
        ),
      ]),
  )
  const townPatrol = townEntryPatrol(
    handoffs.find(({ id }) => id === 'inn-exit'),
    trace,
    predecessor,
    engine,
    previousCache,
  )
  const landing = handoffs.find(({ id }) => id === 'second-voyage')?.firstVisible
  if (
    !landing ||
    !equal(
      landing.cast
        .filter(({ id }) => ['party', 'party-member-1'].includes(id))
        .map(({ id, sprite }) => [id, sprite])
        .toSorted(),
      [
        ['party', 3],
        ['party-member-1', 2],
      ].toSorted(),
    )
  )
    issue('first-island-frame-lost-leader-switch', null, { id: 'second-voyage', actual: landing })
  if (!landingMusic || !(landingMusic.atMs <= landing?.atMs))
    issue('landing-music-not-set-before-first-visible-frame', null, {
      id: 'second-voyage',
      landing: landing?.atMs,
      music: landingMusic?.atMs,
    })
  const pages = inspectStoryPages(rows, report, source.commands, source.locale, issue).map(
    (page) => {
      const boat = page.cast?.find(({ id }) => id === 'e116')
      return boat ? { ...page, ambientBoat: nativeActorFrame(trace, page, 'e116', engine) } : page
    },
  )
  inspectConfirmations(report.pages, trace, issue)
  const motion = inspectScriptedMotion(rows, trace, engine, anchors, source.commands, issue)
  const vessel = inspectVessel(rows, trace, engine, anchors, source, issue)
  const fight = inspectEscape(
    rows,
    report,
    escapeTrace,
    source.commands,
    source.enemyIdle,
    trace,
    issue,
  )
  const resources = await checkSpriteResources(trace, engine, repoRoot)
  assert.equal(resources.status, 'proved', JSON.stringify(resources.witness))
  const drawings = await checkDraws(rows, trace, resources, source.maps, issue)
  const terminalReplay = verifyTerminal(
    report,
    trace,
    fresh?.trace,
    terminal,
    fresh?.presentation,
    issue,
  )
  // The archived trace continues through the native save dialog. Ambient motion
  // after the recorder stopped is save evidence, rather than a frame in this story.
  let storyLakeEnd = report.storyBounds.endAtMs
  if (report.profile === 'capture') {
    const { startedAt, durationMs } = report.media.browser
    storyLakeEnd = Math.min(startedAt + durationMs, presentation.media.at(-1)?.atMs)
    assert(storyLakeEnd >= report.storyBounds.endAtMs, 'missing recorded palace-gate tail')
  }
  const storyLake = inspectLake(trace, engine, source, [atFrame(end)], storyLakeEnd, false, issue)
  const freshLake =
    fresh &&
    inspectLake(
      fresh.trace,
      engine,
      source,
      terminalReplay.views,
      fresh.presentation.frames.at(-1)?.atMs,
      true,
      issue,
    )
  return {
    engine,
    report: path,
    profile: report.profile,
    revision: report.revision,
    predecessor: report.predecessor,
    route,
    initial: initialView,
    opening: { ...opening, witness: priorWitness },
    terminal: atFrame(end),
    partyChange: { order: partyChange.order, atMs: partyChange.atMs },
    landingMusic: landingMusic && { order: landingMusic.order, atMs: landingMusic.atMs },
    handoffs,
    revealAmbient,
    pierDeparture,
    townPatrol,
    pages,
    motion,
    vessel,
    fight,
    resources,
    drawings,
    ...(fresh && { freshViews: terminalReplay.views, freshFormation: terminalReplay.formation }),
    lake: { story: storyLake, ...(fresh && { fresh: freshLake }) },
    findings: [...findings.values()],
    sourceChanges,
    originals: originals.map(({ path, sha256, byteLength }) => ({
      path,
      sha256,
      byteLength,
    })),
  }
}

async function readIslandSources() {
  const [events, locale, lake, town, coast, { eventObjects }, sprites, battleSprites, ...scenes] =
    await Promise.all([
      read('data/extracted/events/all.json'),
      read('projects/pal/content/locale.json'),
      read('projects/pal/content/scenes/s019.json'),
      read('projects/pal/content/scenes/s004.json'),
      read('projects/pal/content/scenes/s014.json'),
      read('data/extracted/data/event-objects.json'),
      read('projects/pal/content/sprites.json'),
      read('projects/pal/content/battle-sprites.json'),
      ...ISLAND_RETURN_SCENES.map((id) =>
        read(`data/extracted/data/scene/${Number(id.slice(1))}.json`),
      ),
    ])
  const commands = events.segments.find(({ name }) => name === 'all').commands
  const boatIdle = sprites.find(({ id }) => id === 'sprite-196').poses[
    'pal-auto-v1-08679dac4d0551b2'
  ]
  const townWorker = town.entities.find(({ id }) => id === 'e86')
  const shoreBoat = coast.entities.find(({ id }) => id === 'e203')
  assert.equal(townWorker.behaviors.auto.default.flow.initial, 'initial')
  assert.deepEqual(
    commands
      .slice(36675, 36690)
      .flatMap(({ opcode, operands }) => (opcode === 20 ? [operands[0]] : [])),
    [0, 1, 2, 3, 4, 5, 6],
  )
  assert.deepEqual(commands[36689].operands, [5, 0, 0])
  assert.deepEqual(shoreBoat.pages[0].animation, {
    sprite: 'sprite-196',
    action: 'pal-auto-v1-08679dac4d0551b2',
    loop: true,
  })
  return {
    commands,
    locale,
    lake: { authored: lake, objects: eventObjects },
    boatOrigin: continuousGrid([eventObjects[116].x, eventObjects[116].y], 'game'),
    boatIdle,
    ambient: {
      'inn-exit': {
        id: 'e86',
        entity: townWorker,
        original: eventObjects[86],
        periods: new Map([
          ['0/1', 200],
          ['1/0', 200],
          ['1/2', 300],
          ['2/3', 200],
          ['3/4', 200],
          ['4/5', 200],
          ['5/6', 200],
          ['6/0', 700],
        ]),
      },
      'second-voyage': {
        id: 'e203',
        entity: shoreBoat,
        original: eventObjects[203],
        periods: new Map([
          ['0/1', boatIdle.steps[2].durationMs + boatIdle.steps[0].durationMs],
          ['1/0', boatIdle.steps[1].durationMs],
        ]),
      },
    },
    enemyIdle: battleSprites.find(({ id }) => id === 'enemy-battle-100').profile.idle,
    maps: new Map(
      ISLAND_RETURN_SCENES.map((id, i) => [id, `map-${String(scenes[i].mapNum).padStart(3, '0')}`]),
    ),
  }
}

export async function compareIslandReturn(gameReport, reforgeReport) {
  const source = await readIslandSources()
  const recordings = await Promise.all([
    readSide(resolve(gameReport), 'game', source),
    readSide(resolve(reforgeReport), 'reforge', source),
  ])
  return compareIslandJourneys(recordings)
}

function observedIslandReturn(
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
    restoredOpening,
  },
  source,
  profile,
) {
  const continuous = profile === 'continuous'
  assert.deepEqual(
    [report.fragment, report.profile, report.case, report.status, report.route.status],
    ['019', profile, 'story', 'passed', 'passed'],
  )
  assert.equal(report.endWorld.controlReturned, true)
  assert.equal(previousReport.endWorld.controlReturned, true)
  assert.equal(previousReport.fragment, '018')
  assert.equal(presentation.engine, report.engine)
  assertInputLedger(report.actions, { requireReceipts: true })
  const prior = precedingTraces.at(-1)
  const stored =
    continuous &&
    report.engine === 'reforge' &&
    prior?.causes.findLast(
      (event) =>
        event.phase === 'runtime-stored' && event.scene === 's004' && event.destination === 'cache',
    )
  const captured =
    stored &&
    prior.causes.find(
      (event) => event.phase === 'runtime-captured' && event.snapshotId === stored.snapshotId,
    )
  return inspectIslandJourney({
    path: files[0].path,
    report,
    engine: report.engine,
    source,
    presentation,
    trace,
    predecessor,
    terminal,
    escapeTrace,
    previousPresentation,
    previousBounds: continuous ? previousReport.storyBounds : undefined,
    priorWitness: continuous ? previousReport.presentation.path : restoredOpening.path,
    previousCache: stored && captured ? { captured, stored } : undefined,
    originals: files,
    sourceChanges: [],
  })
}

export async function compareContinuousIslandReturn(sides) {
  const source = await readIslandSources()
  const recordings = await Promise.all(
    sides.map((side) => observedIslandReturn(side, source, 'continuous')),
  )
  return compareIslandJourneys(recordings)
}

export async function compareDiagnosticIslandReturn(gamePath, reforge) {
  const source = await readIslandSources()
  const recordings = await Promise.all([
    readSide(resolve(gamePath), 'game', source),
    observedIslandReturn(reforge, source, 'continuous-diagnostic'),
  ])
  return compareIslandJourneys(recordings, { storyOnly: true })
}

function compareIslandJourneys(recordings, { storyOnly = false } = {}) {
  const [game, reforge] = recordings
  if (storyOnly)
    assert.deepEqual([game.profile, reforge.profile], ['verify', 'continuous-diagnostic'])
  else assert.equal(game.profile, reforge.profile)
  assert.equal(game.revision, reforge.revision)
  const findings = recordings.flatMap((side) => side.findings)
  const reviewedDifferences = []
  const match = (issue, id, game, reforge) => {
    if (!equal(game, reforge)) findings.push({ issue, id, game, reforge })
  }
  for (const field of ['scene', 'position', 'camera'])
    match(
      `different-story-opening-${field}`,
      's001',
      game.initial?.[field],
      reforge.initial?.[field],
    )
  const openingPose = (side) => side.initial?.cast.find(({ id }) => id === 'party-member-1')
  if (
    game.profile !== 'continuous' &&
    game.opening.inherited &&
    reforge.opening.inherited &&
    !equal(openingPose(game), openingPose(reforge))
  ) {
    const outsideMember = (side) => side.initial.cast.filter(({ id }) => id !== 'party-member-1')
    match('different-story-opening-cast', 's001', outsideMember(game), outsideMember(reforge))
    const formation = (side) => ({
      member: openingPose(side),
      inheritedFrom: side.opening.witness,
      firstSteps: side.opening.steps.slice(0, 3),
    })
    reviewedDifferences.push({
      id: 's001/party-member-1',
      aspect: 'opening-formation-matches-each-verified-018-fresh-restore',
      game: formation(game),
      reforge: formation(reforge),
    })
  } else match('different-story-opening-cast', 's001', game.initial?.cast, reforge.initial?.cast)
  const movingFollower = (side) =>
    side.opening.steps
      .slice(2)
      .map(({ position, member }) => [position, member?.position, member?.facing, member?.sprite])
  match(
    'different-moving-follower-after-opening-formation-settles',
    's001',
    movingFollower(game),
    movingFollower(reforge),
  )
  match(
    'different-committed-route',
    '019',
    storyOnly ? game.route.slice(0, -1) : game.route,
    reforge.route,
  )
  for (const [index, cut] of game.handoffs.entries()) {
    const other = reforge.handoffs[index]
    for (const field of ['scene', 'position', 'camera'])
      match(
        `different-scene-reveal-${field}`,
        cut.id,
        cut.firstVisible?.[field],
        other.firstVisible?.[field],
      )
    const a = cut.firstVisible?.cast
    const b = other.firstVisible?.cast
    let inheritedPatrol = false
    if (
      cut.id === 'inn-exit' &&
      game.townPatrol &&
      reforge.townPatrol &&
      !equal(game.townPatrol.pose, reforge.townPatrol.pose)
    ) {
      inheritedPatrol = true
      reviewedDifferences.push({
        id: 's004/e93',
        aspect: 'actual-reveal-matches-each-018-saved-patrol-phase',
        game: game.townPatrol,
        reforge: reforge.townPatrol,
      })
    }
    const left = game.revealAmbient[cut.id]
    const right = reforge.revealAmbient[cut.id]
    const phaseDifference = left && right && left.rendered.pose.frame !== right.rendered.pose.frame
    if (phaseDifference)
      reviewedDifferences.push({
        id: `${cut.firstVisible.scene}/${left.actor}`,
        aspect: 'native-ambient-pose-and-cadence-at-scene-reveal',
        game: left,
        reforge: right,
      })
    const comparable = (cast) =>
      cast
        ?.filter(({ id }) => !inheritedPatrol || id !== 'e93')
        .map((pose) =>
          phaseDifference && pose.id === left.actor ? { ...pose, frame: null } : pose,
        )
    match('different-scene-reveal-cast', cut.id, comparable(a), comparable(b))
  }
  for (const [index, page] of game.pages.entries()) {
    const other = reforge.pages[index]
    for (const field of ['scene', 'position', 'camera', 'ink'])
      match(`different-dialogue-${field}`, page.ids[0], page[field], other[field])
    const a = page.ambientBoat
    const b = other.ambientBoat
    if (
      a?.pose?.sprite === 196 &&
      b?.pose?.sprite === 196 &&
      [0, 1].includes(a.pose.frame) &&
      [0, 1].includes(b.pose.frame) &&
      a.pose.frame !== b.pose.frame
    ) {
      const castWithoutBoatFrame = (cast) =>
        cast.map((pose) => (pose.id === 'e116' ? { ...pose, frame: null } : pose))
      match(
        'different-dialogue-cast',
        page.ids[0],
        castWithoutBoatFrame(page.cast),
        castWithoutBoatFrame(other.cast),
      )
      reviewedDifferences.push({
        id: 's005/e116',
        aspect: 'actual-ambient-boat-phase-during-dialogue',
        page: page.ids[0],
        game: a,
        reforge: b,
      })
    } else match('different-dialogue-cast', page.ids[0], page.cast, other.cast)
  }
  for (const [index, stage] of game.motion.entries()) {
    const other = reforge.motion[index]
    const left = stage.beats.map(({ poses }) => poses)
    const right = other.beats.map(({ poses }) => poses)
    if (stage.gaitContact && other.gaitContact && !equal(left, right)) {
      const ground = (beats) =>
        beats.map((poses) =>
          poses.map(({ id, sprite, position, facing }) => ({ id, sprite, position, facing })),
        )
      match('different-scripted-motion', stage.id, ground(left), ground(right))
      reviewedDifferences.push({
        id: 's003/e47',
        aspect: 'actual-stair-gait-continues-the-contact-step-phase',
        game: stage,
        reforge: other,
      })
    } else match('different-scripted-motion', stage.id, left, right)
  }
  for (const field of ['partyOffsets', 'rowerOffsets', 'facings'])
    match('different-boat-motion', field, game.vessel.motion[field], reforge.vessel.motion[field])
  match(
    'different-boat-terminal',
    'e116',
    game.vessel.terminal.position,
    reforge.vessel.terminal.position,
  )
  const hull = (side) => side.vessel.phases.find(({ id }) => id === 'e116')
  if (
    !equal(
      hull(game).actual.map(({ frame }) => frame),
      hull(reforge).actual.map(({ frame }) => frame),
    )
  )
    reviewedDifferences.push({
      id: 's005/e116',
      aspect: 'native-hull-ambient-phase-on-the-same-verified-voyage',
      game: hull(game),
      reforge: hull(reforge),
    })
  match('different-native-encounter-point', 'e207', game.fight.position, reforge.fight.position)
  match('different-native-escape-branch', 'e207', game.fight.roll.value, reforge.fight.roll.value)
  const fighterFoot = (origin) => origin && [origin.slot, origin.x, origin.y, origin.firstWidth]
  match(
    'different-fleeing-fighter',
    'e207',
    fighterFoot(game.fight.origin),
    fighterFoot(reforge.fight.origin),
  )
  if (game.fight.origin?.frame !== reforge.fight.origin?.frame)
    reviewedDifferences.push({
      id: 's015/e207',
      aspect: 'native-enemy-idle-frame-at-same-battle-position',
      game: { origin: game.fight.origin, observed: game.fight.idleFrames },
      reforge: { origin: reforge.fight.origin, observed: reforge.fight.idleFrames },
    })
  match('different-escape-audio', 'e207', game.fight.audio, reforge.fight.audio)
  for (const [index, page] of game.fight.pages.entries()) {
    const other = reforge.fight.pages[index]
    match(
      'different-battle-dialogue',
      page.ids[0],
      [page.ids, page.slot, page.portrait, page.activeInk],
      other && [other.ids, other.slot, other.portrait, other.activeInk],
    )
    if (page.retainedCursor)
      reviewedDifferences.push({
        id: page.ids[0],
        aspect: 'game-confirmed-retained-slot-keeps-its-last-cursor',
        game: { frame: page.frame, retainedCursor: page.retainedCursor, ink: page.ink },
        reforge: { frame: other?.frame, ink: other?.ink },
      })
  }
  if (
    game.freshFormation &&
    reforge.freshFormation &&
    !equal(game.freshFormation.followerPoses, reforge.freshFormation.followerPoses)
  )
    reviewedDifferences.push({
      id: 's019/party-member-1',
      aspect: 'native-fresh-reload-formation-and-independent-control-step',
      game: game.freshFormation,
      reforge: reforge.freshFormation,
    })
  const endpoints = [['palace-gate', game.terminal, reforge.terminal]]
  if (!storyOnly && game.freshViews)
    endpoints.push(
      ['fresh-palace-gate', game.freshViews[0], reforge.freshViews[0]],
      ['fresh-control-step', game.freshViews[1], reforge.freshViews[1]],
    )
  for (const [index, [id, a, b]] of endpoints.entries()) {
    for (const field of ['scene', 'position', 'camera'])
      match(`different-stop-${field}`, id, a?.[field], b?.[field])
    const independent = new Set()
    const fishPhase = (side) =>
      index ? side.lake.fresh.phases[index - 1] : side.lake.story.phases[0]
    const [left, right] = [fishPhase(game), fishPhase(reforge)]
    if (left && right && !equal(left.pose, right.pose)) {
      independent.add('e331')
      reviewedDifferences.push({
        id: 's019/e331',
        aspect: 'native-lake-trajectory-and-drawn-phase',
        boundary: id,
        game: left,
        reforge: right,
      })
    }
    if (index && game.freshFormation && reforge.freshFormation) independent.add('party-member-1')
    const remaining = (view) => view?.cast.filter(({ id }) => !independent.has(id))
    match('different-stop-cast', id, remaining(a), remaining(b))
  }
  const sourceChanges = recordings.flatMap((side) => side.sourceChanges)
  return {
    fragment: '019',
    case: 'story',
    kind: 'archived-recording-recomparison',
    status: findings.length || sourceChanges.length ? 'needs-review' : 'passed',
    recordings,
    comparison: { findings, reviewedDifferences },
    sourceChanges,
  }
}
