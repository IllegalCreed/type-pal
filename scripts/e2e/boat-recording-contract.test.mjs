import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import vm from 'node:vm'
import { collectBoat } from './boat-collector-test-fixture.mjs'
import {
  assertBoatLeaderApproach,
  assertBoatLeaderDeparture,
  assertBoatMotion,
  assertBoatVillageDeparture,
  readBoatContract,
} from './boat-contract.mjs'
import { boatMotionEvidence } from './boat-motion-evidence.mjs'
import {
  assertBoatLeaderHold,
  assertBoatPresentation,
  checkBoatRecording,
} from './boat-recording-contract.mjs'
import { assertBoatRiderPose } from './boat-rider-pose.mjs'
import { assertBoatRouteTerminal } from './boat-terminal-contract.mjs'
import { errandCausalObserverScript } from './errand-observer.mjs'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'
import { verifyMountedRowerDraws } from './mounted-rower-contract.mjs'
import { npcStoryBoundary } from './npc-story-scope.mjs'
import { renderedPoseEvidence } from './npc-transition-contract.mjs'
import { completedWorldDraw } from './world-draw-test-fixture.mjs'

function boatComposites(engine, frames) {
  // The collector stores e116's painted feet in pixels on both engines.
  const harbor = (x, y) => ({ scene: 's005', cast: [{ id: 'e116', position: [x, y] }] })
  return {
    engine,
    width: 64,
    height: 40,
    errors: [],
    overflow: false,
    worlds: [harbor(1468, 1282), harbor(1472, 1280), { scene: 's014', cast: [] }],
    pixels: [Buffer.alloc(2560, 88).toString('base64'), Buffer.alloc(2560).toString('base64')],
    frames: frames.map(([atMs, painted, world, pixels], id) => ({
      id,
      atMs,
      painted,
      world,
      pixels,
    })),
  }
}

function recordedComposites(terminal) {
  return boatComposites('reforge', [
    [terminal.steps.at(-2).draw.atMs, true, 0, 0],
    [terminal.fadeEnd.atMs, true, 0, 1],
    [terminal.settlementAtMs, true, 1, 1],
    [terminal.settlementAtMs + 17, true, 2, 0],
  ])
}

// Condensed Game transition, in milliseconds from the last visible native draw.
function gameCrossing() {
  const terminal = {
    position: [126, 34],
    steps: [{ position: [126, 34.25], draw: { atMs: 0 } }, { atMs: 96 }],
    settlementAtMs: 96,
  }
  const composite = boatComposites('game', [
    [1, true, 0, 0],
    [97, false, 0, 0],
    [694, false, 0, 1],
    [710, false, 0, 1],
    [882, true, 2, 1],
    [895, true, 2, 0],
    [912, true, 2, 0],
  ])
  return { composite, check: () => assertBoatPresentation(composite, 'game', terminal) }
}

test('Game can fade the held boat after settlement but cannot relight it after blackout', () => {
  const { composite, check } = gameCrossing()
  assert.deepEqual(check().dark, [2, 3, 4])
  composite.frames[3].pixels = 0
  assert.throws(check, /boat revealed the harbor again after blackout/)
})

test('a later island paint cannot replace an unbound first lit world', () => {
  const { composite, check } = gameCrossing()
  assert.equal(check().arrival, 5)
  composite.frames[5].world = composite.worlds.length
  assert.throws(check, /boat composite frame 5 lacks its recorded world/)
})

test('Reforge keeps the curtain opaque between the last commit and slot settlement', () => {
  const terminal = {
    position: [126, 34],
    steps: [{ position: [126, 34.25], draw: { atMs: 0 } }, { atMs: 792 }],
    fadeEnd: { atMs: 691 },
    settlementAtMs: 803,
  }
  const composite = boatComposites('reforge', [
    [4, true, 0, 0],
    [708, true, 0, 1],
    // Insert one held paint inside the observed 11 ms gap.
    [797, false, 0, 1],
    [813, true, 1, 1],
    [939, true, 2, 0],
  ])
  const check = () => assertBoatPresentation(composite, 'reforge', terminal)
  assert.equal(check().curtain, 1)
  composite.frames[2].pixels = 0
  assert.throws(check, /boat final move lacks a real opaque composite/)
})

test('006 departure needs the original route and the actual ride and boarding completions', async (t) => {
  const { raw, startOrder } = collectBoat(await readBoatContract())
  assert.deepEqual(raw.errors, [])
  const endOrder = npcStoryBoundary(raw).afterOrder
  const terminal = assertBoatRouteTerminal(raw, 'reforge', { startOrder, endOrder })
  const first = raw.causes.find(
    (event) => event.phase === 'command' && event.occurrence?.command?.command?.kind === 'ride',
  )
  const wrongFirstLeg = structuredClone(raw)
  for (const event of wrongFirstLeg.causes) {
    if (event.occurrence?.id === first.occurrence.id) event.occurrence.command.command.to.row = 51.5
  }
  assert.throws(
    () => assertBoatRouteTerminal(wrongFirstLeg, 'reforge', { startOrder, endOrder }),
    /primary first stride/,
  )
  const missingFirstCompletion = {
    ...raw,
    causes: raw.causes.filter((event) => event.order !== terminal.legs[0].completion),
  }
  assert.throws(
    () => assertBoatRouteTerminal(missingFirstCompletion, 'reforge', { startOrder, endOrder }),
    /completed leaf/,
  )

  const mount = raw.causes.find(
    (event) =>
      event.phase === 'leaf-completed' && event.occurrence?.command?.command?.kind === 'mountParty',
  )
  const ride = raw.causes.find((event) => event.order === terminal.legs[0].completion)
  assert(mount && ride)
  for (const [label, receipt, change, reason] of [
    ['another boarding run', mount, { runId: mount.runId + 1 }, /unique boarding completion/],
    [
      'a draw in place of boarding',
      mount,
      { source: 'draw' },
      /boarding completion lacks its caller/,
    ],
    [
      'another ride runner',
      ride,
      { runnerId: ride.runnerId + 1 },
      /leaf-completed changed runnerId/,
    ],
  ]) {
    await t.test(label, () => {
      const causes = raw.causes.map((event) =>
        event === receipt ? { ...event, ...change } : event,
      )
      assert.throws(
        () => assertBoatRouteTerminal({ ...raw, causes }, 'reforge', { startOrder, endOrder }),
        reason,
      )
    })
  }
})

test('006 offline specialization rederives bound boat draws, rejects borrowed final state and checks motion between unchanged dialogue pages', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'pal-boat-proof-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const contract = await readBoatContract(),
    { raw, startOrder, approach, departure, village, savedXianglan } = collectBoat(contract)
  assert.deepEqual(raw.errors, [])
  const endOrder = npcStoryBoundary(raw).afterOrder,
    motion = boatMotionEvidence(raw, startOrder, endOrder)
  const terminal = assertBoatRouteTerminal(raw, 'reforge', { startOrder, endOrder })
  assert.equal(terminal.legs.length, 13)
  assert.equal(terminal.steps.filter((step) => step.draw).length, 71)
  const composite = recordedComposites(terminal)
  const last = {
    scene: 's014',
    position: [74, 27, 0],
    facing: 'down',
    runtime: {
      scriptRunning: false,
      dialogue: null,
      presentationBusy: false,
      menuActive: false,
      battleActive: false,
      fadeBlack: 0,
      ditherActive: false,
    },
  }
  const report = {
    fragment: '006',
    engine: 'reforge',
    kind: 'verify',
    status: 'passed',
    core: { status: 'passed', rows: contract.rows },
    route: {
      status: 'passed',
      legs: [approach, departure, ...village, { phase: 'island-arrival', startOrder, endOrder }],
    },
    checks: {
      room: 'passed',
      doctor: 'passed',
      boat: 'passed',
      island: 'passed',
      'island-arrival': 'passed',
    },
    storyScope: { start: { afterOrder: -1 }, end: { afterOrder: endOrder } },
    endWorld: {
      position: { sceneId: 's014', pos: { col: 74, row: 27, height: 0 }, facing: 'down' },
      arrivalDialogue: [],
      controlReturned: true,
    },
    boatMotion: {
      ...assertBoatMotion(motion),
      interval: { startOrder, endOrder },
      final: motion.at(-1),
      artifact: await writeEvidenceArtifact(directory, 'motion.json', motion),
    },
    stateTrace: {
      ...(await writeEvidenceArtifact(directory, 'states.json', [{ state: last }])),
      samples: 1,
    },
    presentation: await writeEvidenceArtifact(directory, 'presentation.json', composite),
    checkpoint: await writeEvidenceArtifact(directory, 'checkpoint.json', savedXianglan),
  }
  report.leaderApproach = assertBoatLeaderApproach(raw, report)
  report.leaderDeparture = assertBoatLeaderDeparture(raw, report)
  report.villageDeparture = assertBoatVillageDeparture(raw, report)
  const path = join(directory, 'report.json')
  const verified = await checkBoatRecording(path, report, raw, contract)
  assert.equal(verified.status, 'proved')
  const { sceneId, pos, facing } = savedXianglan.position
  const liveWorld = { ...savedXianglan, position: { sceneId, ...pos, facing } }
  const wrongRest = structuredClone(liveWorld)
  wrongRest.sceneRuntime.s004.entities.e83.motion.move.slowRestPending = true
  const detached = { ...report, profile: 'continuous', world: liveWorld }
  for (const profile of ['continuous', 'continuous-diagnostic']) {
    const sampled = { ...detached, profile, checkpoint: undefined }
    assert.deepEqual(
      (await checkBoatRecording(path, sampled, raw, contract)).observations.villageHandoff,
      verified.observations.villageHandoff,
    )
  }
  await assert.rejects(
    checkBoatRecording(path, { ...detached, world: wrongRest }, raw, contract),
    /saved slow-walk slot differs/,
  )
  const earlyInput = structuredClone(raw)
  earlyInput.events.find(({ order }) => order === report.leaderApproach.firstParty).tick--
  await assert.rejects(
    checkBoatRecording(path, report, earlyInput, contract),
    /approach is out of phase/,
  )
  const earlyDeparture = structuredClone(raw)
  earlyDeparture.events.find(
    ({ order }) => order === report.leaderDeparture.leader,
  ).state.position[1] = 72
  await assert.rejects(
    checkBoatRecording(path, report, earlyDeparture, contract),
    /inn departure did not begin at the shared leader patrol pose/,
  )
  assert(verifyMountedRowerDraws(raw, renderedPoseEvidence) > 71)
  const wrongStroke = structuredClone(raw)
  const oar = wrongStroke.events.find(
    (event) => event.kind === 'actor-render' && event.id === 'e117' && event.state.frame === 1,
  )
  assert(oar, 'rower fixture needs a visible drawn stroke')
  oar.state.frame = 0
  assert.throws(
    () => verifyMountedRowerDraws(wrongStroke, renderedPoseEvidence),
    /actual draw differs from latest/,
  )
  const oppositeDraw = structuredClone(raw)
  oppositeDraw.events.find(
    (event) =>
      event.kind === 'actor-render' &&
      event.id === 'party' &&
      event.sceneVisit === terminal.sceneVisit &&
      event.order > terminal.command,
  ).state.frame = 6
  assert.throws(
    () => assertBoatRiderPose(oppositeDraw, 'reforge', terminal),
    /opposite\/wrong pose/,
  )
  const noDraw = {
    ...raw,
    events: raw.events.filter((event) => !(event.kind === 'actor-render' && event.id === 'party')),
  }
  assert.throws(
    () => assertBoatRiderPose(noDraw, 'reforge', terminal),
    /missing\/repeated actual draw/,
  )
  const lateCurtain = structuredClone(composite)
  lateCurtain.frames[1].pixels = 0
  assert.throws(
    () => assertBoatPresentation(lateCurtain, 'reforge', terminal),
    /lacks a real opaque composite/,
  )
  const leaked = structuredClone(composite)
  leaked.frames[2].pixels = 0
  assert.throws(
    () => assertBoatPresentation(leaked, 'reforge', terminal),
    /exposed its hidden terminal step/,
  )
  leaked.frames[2].pixels = 3
  assert.throws(() => assertBoatPresentation(leaked, 'reforge', terminal), /lacks actual pixels/)
  const lateFinal = structuredClone(report)
  lateFinal.storyScope.end.afterOrder--
  lateFinal.boatMotion.interval.endOrder--
  await assert.rejects(checkBoatRecording(path, lateFinal, raw, contract), /final state is outside/)
  const altered = structuredClone(motion)
  altered[1].position[0]++
  const wrongMotion = structuredClone(report)
  wrongMotion.boatMotion.artifact = await writeEvidenceArtifact(
    directory,
    'wrong-motion.json',
    altered,
  )
  await assert.rejects(
    checkBoatRecording(path, wrongMotion, raw, contract),
    /differs from completed world draws/,
  )
  const drift = collectBoat(contract, { leaderDetour: true }).raw
  // All page snapshots are unchanged despite a real collector A→B→A in between.
  assert.deepEqual(
    drift.pages.filter((p) => p.actors?.e59).map((p) => p.actors.e59.position),
    raw.pages.filter((p) => p.actors?.e59).map((p) => p.actors.e59.position),
  )
  assert.throws(() => assertBoatLeaderHold(drift, 'reforge'), /对白中途移动/)
  const missingClose = structuredClone(raw)
  missingClose.causes = missingClose.causes.filter((c) => !(c.scene === 's003' && c.after === null))
  assert.throws(() => assertBoatLeaderHold(missingClose, 'reforge'), /真实开始\/关闭/)
})

test('006 hold checks a real compressed draw span that starts before dialogue', () => {
  const collect = (drawPosition) => {
    const host = vm.createContext({
      structuredClone,
      performance,
      TextEncoder,
      addEventListener() {},
    })
    vm.runInContext(errandCausalObserverScript(), host)
    const state = {
      scene: 's003',
      control: false,
      money: 550,
      persistent: {},
      hooks: {},
      actors: {
        e59: { position: [137, 76, 0], facing: 'left', visible: true, state: 2, behavior: {} },
      },
    }
    host.__errandPoint('commit:entity.pos', state)
    const draw = {
      ...state,
      renderEvidence: completedWorldDraw({
        actors: {
          e59: { ...state.actors.e59, position: drawPosition, frame: 0 },
        },
        atMs: 1,
      }),
    }
    host.__errandPoint('render:world', draw)
    // Restore the canonical snapshot without changing the completed draw span.
    host.__errandPoint('observe:causal', state)
    const page = {
      phase: 'waiting-end-key',
      pageText: '测试',
      speaker: '苗人头领',
      slot: 'bottom',
      dialogueId: 'dlg.366',
      cueIndex: 0,
      pageIndex: 0,
      pageStartedAtMs: 1,
    }
    host.__openingCauseDialog('open', null, page)
    host.__errandRendered(page)
    host.__errandPoint('render:world', draw)
    host.__openingCauseDialog('advance', page, null)
    host.__errandRendered(null)
    return host.__readErrandEvidence()
  }
  assert.deepEqual(assertBoatLeaderHold(collect([137, 76, 0]), 'reforge'), [137, 76])
  const wrong = collect([138, 76, 0])
  assert.deepEqual(wrong.errors, [])
  const start = wrong.causes.find((event) => event.phase === 'dialogue' && event.after)
  const span = wrong.events.find((event) => event.kind === 'actor-render')
  assert(span.order < start.order && span.throughOrder > start.order)
  assert.throws(() => assertBoatLeaderHold(wrong, 'reforge'), /对白中途移动/)
})
