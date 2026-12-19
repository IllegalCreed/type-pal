import assert from 'node:assert/strict'
import { dirname } from 'node:path'
import { isDeepStrictEqual as equal } from 'node:util'
import {
  assertBoatLeaderApproach,
  assertBoatLeaderDeparture,
  assertBoatMotion,
  assertBoatReport,
  assertBoatStoryEnd,
} from './boat-contract.mjs'
import { boatMotionEvidence } from './boat-motion-evidence.mjs'
import { summarizeBoatMotion } from './boat-observations.mjs'
import { assertBoatRiderPose } from './boat-rider-pose.mjs'
import { assertBoatRouteTerminal } from './boat-terminal-contract.mjs'
import { proveBoatVillageHandoff } from './boat-village-handoff.mjs'
import { canonicalPosition } from './coordinate-evidence.mjs'
import { assertErrandCollector } from './errand-contract.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { assertMealDialogue } from './meal-contract.mjs'
import { npcStoryBoundary } from './npc-story-scope.mjs'
import { assertDialogueCursors } from './rendered-dialogue-comparison.mjs'

function compositeFrames(presentation, engine) {
  assert.equal(presentation.engine, engine, 'boat presentation belongs to the wrong engine')
  assert.deepEqual(presentation.errors, [], 'boat presentation recorder errors')
  assert.equal(presentation.overflow, false, 'boat presentation recorder overflow')
  assert.deepEqual(
    [presentation.width, presentation.height],
    [64, 40],
    'boat presentation pixel shape differs',
  )
  const { frames, worlds, pixels } = presentation
  assertDialogueCursors(presentation)
  assert(frames.length > 0, 'boat composite recording is empty')
  const blackPixels = pixels.map((sample) => {
    const luma = Buffer.from(sample, 'base64')
    assert.equal(luma.length, 2560, 'boat composite pixel sample is incomplete')
    return luma.every((value) => value === 0)
  })
  return frames.map((frame, index) => {
    assert.equal(frame.id, index, 'boat composite frame is missing or repeated')
    assert(
      Number.isFinite(frame.atMs) && (!index || frame.atMs > frames[index - 1].atMs),
      'boat composite clock is not increasing',
    )
    const black = blackPixels[frame.pixels]
    assert.equal(typeof black, 'boolean', 'boat composite frame lacks actual pixels')
    // The recorder can be armed before either monitored scene is drawn.
    const world = worlds[frame.world]
    if (frame.painted || frame.world != null)
      assert(
        Number.isSafeInteger(frame.world) && Array.isArray(world?.cast),
        `boat composite frame ${index} lacks its recorded world`,
      )
    return { ...frame, world, black }
  })
}

export function assertBoatPresentation(presentation, engine, terminal) {
  const rows = compositeFrames(presentation, engine)
  const { position: lastVisible, draw: lastVisibleDraw } = terminal.steps.at(-2)
  const finalDraw = terminal.steps.at(-1).draw
  const arrival = rows.find(
    (row) =>
      row.atMs >= terminal.settlementAtMs &&
      row.world?.scene === 's014' &&
      row.painted &&
      !row.black,
  )
  assert(arrival, 'boat lacks a real first lit island composite')
  const departure = rows.filter(
    (row) => row.atMs >= lastVisibleDraw.atMs && row.atMs < arrival.atMs,
  )
  const sourceRows = departure.filter((row) => row.world?.scene === 's005' && !row.black)
  const footprint = (row) =>
    canonicalPosition(row.world?.cast.find((actor) => actor.id === 'e116')?.position)
  assert(
    sourceRows.some((row) => row.painted && equal(footprint(row), lastVisible)),
    'boat lost the primary last visible step',
  )
  assert(
    !sourceRows.some((row) => equal(footprint(row), terminal.position)),
    'boat exposed its hidden terminal step in a real composite',
  )
  const hidden = departure.filter((row) => row.atMs >= terminal.settlementAtMs)
  let curtain = null
  if (engine === 'reforge') {
    // The carrier commits before the motion slot settles. No paint in
    // between may reveal the old scene, even if it still holds step 71.
    const covered = departure.filter((row) => row.atMs >= terminal.fadeEnd?.atMs)
    curtain = covered.find(
      (row) =>
        row.atMs < terminal.steps.at(-1).atMs &&
        row.painted &&
        row.world?.scene === 's005' &&
        equal(footprint(row), lastVisible),
    )
    assert(
      curtain && covered.every((row) => row.black),
      'boat final move lacks a real opaque composite of the outgoing scene',
    )
    assert(hidden.length, 'boat lacks a composite after its final hidden step')
    if (finalDraw) {
      const composite = hidden.find((row) => row.atMs >= finalDraw.atMs && row.painted)
      assert(composite?.black, 'boat final native draw lacks a black composite')
    }
  } else {
    // L_1517 fades the held image after the last move. The first lit
    // composite following full black must belong to the island.
    const blackout = hidden.findIndex((row) => row.black)
    assert(blackout >= 0, 'boat primary handoff lacks a real blackout')
    assert(
      hidden.slice(blackout).every((row) => row.black),
      'boat revealed the harbor again after blackout',
    )
  }
  return {
    lastVisible,
    dark: hidden.filter((row) => row.black).map((row) => row.id),
    arrival: arrival.id,
    ...(curtain ? { curtain: curtain.id } : {}),
  }
}

function verifyRecordedMotion(raw, { engine, boatMotion }, recorded) {
  const { startOrder, endOrder } = boatMotion.interval
  const actual = boatMotionEvidence(raw, startOrder, endOrder)
  assert.deepEqual(recorded, actual, 'boat motion artifact differs from completed world draws')
  const normalized =
    engine === 'game'
      ? actual.map(({ position, e116, e117, facing }) => ({
          position: canonicalPosition(position),
          e116: canonicalPosition(e116),
          e117: canonicalPosition(e117),
          facing,
        }))
      : actual
  const verdict = assertBoatMotion(normalized)
  for (const [key, value] of Object.entries(verdict))
    assert.deepEqual(boatMotion[key], value, `boat ${key} receipt differs`)
  assert.deepEqual(boatMotion.final, actual.at(-1))
  return actual
}

function verifiedIslandState(engine, last, party, nativePosition) {
  assertBoatStoryEnd(last, engine)
  assert.deepEqual(last.position, party.position, 'boat final snapshots disagree')
  assert.equal(last.facing, party.facing, 'boat final facing disagrees')
  const end = nativePosition.pos
  assert.deepEqual(
    last.position,
    engine === 'game' ? [end.x, end.y] : [end.col, end.row, end.height],
  )
  assert.equal(nativePosition.facing, last.facing)
  return last
}

async function readIslandSave(directory, report, last) {
  const { engine, profile } = report
  const checkpoint =
    profile === 'continuous' || profile === 'continuous-diagnostic'
      ? undefined
      : await readEvidenceArtifact(directory, report.checkpoint)
  if (checkpoint)
    assert.equal(checkpoint.binding.status, 'verified', '006 checkpoint lacks byte binding')
  const saved = checkpoint ? checkpoint.value : report.world
  const storedPosition = checkpoint ? saved?.position?.pos : saved?.position
  const endpoint =
    engine === 'game'
      ? saved?.gs?.party && [
          saved.gs.wNumScene,
          saved.gs.party.facing,
          saved.gs.party.x,
          saved.gs.party.y,
        ]
      : storedPosition && [
          saved.position.sceneId,
          saved.position.facing,
          storedPosition.col,
          storedPosition.row,
          storedPosition.height,
        ]
  assert.deepEqual(
    endpoint,
    [engine === 'game' ? 15 : 's014', last.facing, ...last.position],
    '006 sealed world does not belong to the recorded island endpoint',
  )
  return { saved, checkpoint }
}

/** Recompute the specialized 006 proof from byte-bound raw; report flags are not the oracle. */
export async function checkBoatRecording(reportPath, report, raw, contract) {
  assertBoatReport(report)
  return checkBoatWindow(reportPath, report, raw, contract, report.endWorld)
}

export async function checkBoatWindow(reportPath, report, raw, contract, nativeEndWorld) {
  assertErrandCollector(raw, '006')
  const shown = assertMealDialogue(raw, report.engine, contract.dialogue)
  assert.deepEqual([...shown.keys()], report.core.rows)
  assert.equal(raw.final?.scene, 's014', 'boat collector did not finish on the island')
  assert.equal(raw.final.control, true, 'boat collector still holds control')
  assert.equal(raw.pages.at(-1)?.page, null, 'boat final dialogue remains open')
  const { startOrder, endOrder } = report.boatMotion.interval ?? {}
  assert(
    Number.isSafeInteger(startOrder) && Number.isSafeInteger(endOrder),
    'missing boat capture interval',
  )
  assert(
    startOrder >= report.storyScope.start.afterOrder && startOrder < endOrder,
    'boat interval outside story',
  )
  assert.equal(endOrder, report.storyScope.end.afterOrder, 'boat interval does not reach story end')
  assert.equal(
    npcStoryBoundary(raw).afterOrder,
    endOrder,
    'boat final state is outside story scope',
  )
  const route = report.route.legs.filter((leg) => leg.phase === 'island-arrival')
  assert.equal(route.length, 1, 'boat boarding route is missing or repeated')
  assert(
    startOrder <= route[0].startOrder && route[0].endOrder <= endOrder,
    'boat interval omitted boarding',
  )
  const directory = dirname(reportPath)
  const motion = await readEvidenceArtifact(directory, report.boatMotion.artifact)
  const states = await readEvidenceArtifact(directory, report.stateTrace)
  assert.equal(motion.binding.status, 'verified', 'boat motion lacks byte binding')
  assert.equal(states.binding.status, 'verified', 'boat state trace lacks byte binding')
  const actual = verifyRecordedMotion(raw, report, motion.value)
  assert.equal(report.stateTrace.samples, states.value.length)
  const last = verifiedIslandState(
    report.engine,
    states.value.at(-1)?.state,
    raw.final.actors.party,
    nativeEndWorld.position,
  )
  const leaderApproach = assertBoatLeaderApproach(raw, report)
  assert.deepEqual(report.leaderApproach, leaderApproach, 'boat leader approach receipt differs')
  const leaderDeparture = assertBoatLeaderDeparture(raw, report)
  assert.deepEqual(report.leaderDeparture, leaderDeparture, 'boat leader departure receipt differs')
  const leaderPosition = assertBoatLeaderHold(raw, report.engine)
  const terminal = assertBoatRouteTerminal(raw, report.engine, { startOrder, endOrder })
  assert(report.presentation?.path, '006 lacks actual composite departure/arrival evidence')
  const presentation = await readEvidenceArtifact(directory, report.presentation)
  assert.equal(presentation.binding.status, 'verified', 'boat presentation lacks byte binding')
  const composite = assertBoatPresentation(presentation.value, report.engine, terminal)
  const riderPose = assertBoatRiderPose(raw, report.engine, terminal)
  const sampledMotion = summarizeBoatMotion(actual)
  const { saved, checkpoint } = await readIslandSave(directory, report, last)
  const villageHandoff = await proveBoatVillageHandoff(raw, report, saved, contract)
  return {
    status: 'proved',
    observations: {
      rows: [...shown.keys()],
      arrivalScene: raw.final.scene,
      motion: {
        ...sampledMotion,
        steeringFacings: sampledMotion.facings,
        facings: riderPose.facings,
        riderPose,
        sampledEnd: sampledMotion.end,
        end: terminal.position,
        terminal,
        composite,
      },
      leaderPosition,
      leaderApproach,
      leaderDeparture,
      villageHandoff,
    },
    artifacts: [motion, states, presentation, ...(checkpoint ? [checkpoint] : [])].map(
      ({ path, sha256, byteLength }) => ({
        path,
        sha256,
        byteLength,
      }),
    ),
  }
}

/** Include every commit/draw from real dialogue open through its final close.
 * Page snapshots alone would miss an out-and-back movement while the page is unchanged.
 */
export function assertBoatLeaderHold(raw, engine) {
  const leaderPages = raw.pages.filter(
    (page) => page.scene === 's003' && page.page && page.actors?.e59?.visible,
  )
  assert(leaderPages.length, '苗人头领对话窗口缺失')
  const leaderPosition = canonicalPosition(leaderPages[0].actors.e59.position)
  for (const page of leaderPages) {
    assert.deepEqual(
      canonicalPosition(page.actors.e59.position),
      leaderPosition,
      '苗人头领对话期间移动',
    )
    assert.equal(page.actors.e59.facing, 'left', '苗人头领对话未面向主角')
  }
  const first = leaderPages[0],
    last = leaderPages.at(-1),
    causes = raw.causes.filter(
      (cause) => cause.scene === 's003' && cause.sceneVisit === first.sceneVisit,
    ),
    start = causes.find(
      (cause) =>
        cause.order < first.order &&
        (engine === 'game' ? cause.dialogue : cause.after)?.instance === first.page.instance,
    ),
    end = causes.find(
      (cause) =>
        cause.order > last.order &&
        (engine === 'game'
          ? cause.dialogue === null
          : cause.phase === 'dialogue' && cause.after === null),
    )
  assert(start && end, '苗人头领对白缺少真实开始/关闭证据')
  const commits = raw.events.filter(
    (event) =>
      event.kind === 'actor' &&
      event.sceneVisit === first.sceneVisit &&
      event.scene === 's003' &&
      event.id === 'e59',
  )
  const baseline = commits.findLast((event) => event.order <= start.order)
  assert(baseline, '苗人头领对白缺少实体起始状态')
  const relevant = [
    baseline,
    ...raw.events.filter(
      (event) =>
        ['actor', 'actor-render'].includes(event.kind) &&
        event.scene === 's003' &&
        event.sceneVisit === first.sceneVisit &&
        event.id === 'e59' &&
        (event.kind === 'actor-render' ? event.throughOrder : event.order) > start.order &&
        event.order < end.order,
    ),
  ]
  for (const event of relevant) {
    assert.deepEqual(
      canonicalPosition(event.state.position),
      leaderPosition,
      `苗人头领对白中途移动 order ${event.order}`,
    )
    assert.equal(event.state.facing, 'left', `苗人头领对白中途转身 order ${event.order}`)
  }
  return leaderPosition
}
