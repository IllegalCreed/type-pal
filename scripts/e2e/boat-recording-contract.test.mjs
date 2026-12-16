import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import vm from 'node:vm'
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
import { canonicalScenes } from './entity-action-contract.mjs'
import { errandCausalObserverScript } from './errand-observer.mjs'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'
import { verifyMountedRowerDraws } from './mounted-rower-contract.mjs'
import { npcStoryBoundary } from './npc-story-scope.mjs'
import { renderedPoseEvidence } from './npc-transition-contract.mjs'
import { storyInputPlan } from './story-input-plans.mjs'
import { completedWorldDraw } from './world-draw-test-fixture.mjs'

/** Drives the actual collector at its adapter boundary. This tests specialized
 * evidence consumption/binding, not execution of the full game's boat storyline.
 */
function collectBoat(contract, drift = false) {
  const listeners = new Map()
  const host = vm.createContext({
    structuredClone,
    performance,
    TextEncoder,
    AbortController,
    addEventListener: (type, listener) => listeners.set(type, listener),
  })
  vm.runInContext(errandCausalObserverScript(), host)
  const actor = (position, facing = 'up') => ({
    position,
    facing,
    frame: 0,
    visible: true,
    state: 2,
    behavior: {},
  })
  const state = {
    scene: 's002',
    control: false,
    money: 550,
    persistent: {},
    hooks: {},
    actors: { party: actor([0, 4, 0]) },
  }
  const point = (source) => {
    if (source === 'render:world') {
      state.renderEvidence = completedWorldDraw({
        actors: Object.fromEntries(
          Object.entries(state.actors).map(([id, value]) => [
            id,
            {
              position: value.position,
              facing: value.facing,
              frame: value.frame ?? 0,
              frameResourceId: 0,
              ...(id === 'e83' && {
                geometry: {
                  worldRect: [16 * (value.position[0] - value.position[1]) - 10, 1390, 20, 47],
                },
              }),
            },
          ]),
        ),
      })
    }
    if (source === 'render:world' && state.scene === 's004')
      state.renderEvidence.view.camera = { x: 1500, y: 1300 }
    host.__errandPoint(source, state)
  }
  const resume = {
    behavior: 'legacy-002',
    at: { kind: 'stage', stage: 'initial' },
    resume: { digest: 'a'.repeat(64), frames: [{ index: 17 }] },
  }
  const auto = { selection: { kind: 'use', value: resume.behavior }, cursor: resume }
  const target = { scene: 's004', entity: 'e83' }
  const fromVillage = contract.scenes.s004.entities.find(({ id }) => id === target.entity)
  const walk = fromVillage.behaviors.auto[resume.behavior].flow.stages[0].body[17]
  const motion = {
    to: walk.to,
    speed: walk.speed,
    slowRestPending: false,
    slowCadence: true,
  }
  const savedXianglan = {
    position: { sceneId: 's014', pos: { col: 74, row: 27, height: 0 }, facing: 'down' },
    world: {
      script: {
        entityPos: { s004: { e83: { col: 150.75, row: 44, height: 0 } } },
        behaviors: { entities: { s004: { e83: { auto } } } },
      },
    },
    sceneRuntime: {
      s004: {
        entities: {
          e83: {
            facing: 'right',
            motion: {
              gait: { phase: 43, source: 'auto', owner: 'e83' },
              move: { owner: 'e83', ...motion },
            },
          },
        },
        automatic: { e83: { cursor: resume } },
      },
    },
  }
  function recordVillageLeg(inputPlan, step, before = () => {}) {
    const startOrder = host.__readErrandDrive(-1).order
    state.actors.party.position = step.from
    point('commit:party.pos')
    before()
    listeners.get('keydown')({ key: step.key, repeat: false })
    state.actors.party.position = step.to
    point('commit:player.input')
    const mark = host
      .__readErrandEvidence()
      .events.findLast(
        ({ kind, id, source }) =>
          kind === 'actor' && id === 'party' && source === 'commit:player.input',
      )
    listeners.get('keyup')({ key: step.key, repeat: false })
    return {
      inputPlan,
      startOrder,
      endOrder: host.__readErrandDrive(-1).order,
      replay: { steps: [{ ...step, order: mark.order, source: mark.source }] },
    }
  }
  function recordVillage() {
    state.scene = 's004'
    state.actors.e83 = { ...actor([139.5, 38.5, 0], 'down'), sprite: 20 }
    point('commit:scene-ready')
    const entry = storyInputPlan('006', 'reforge', 's004/e94')
    const cue = recordVillageLeg(entry, entry.steps[0], () => point('render:world'))
    const exit = storyInputPlan('006', 'reforge', 's004/e95')
    const runner = {},
      signal = new AbortController().signal
    host.__openingCauseRun(runner, signal, { self: target, timing: 'auto', stage: 'initial' })
    host.__openingCauseStep(runner, {
      self: target,
      timing: 'auto',
      path: ['initial', 17],
      command: { kind: 'leaf', command: walk },
    })
    const slot = {
      ...motion,
      kind: 'move',
      source: 'auto',
      commandEpoch: 17,
      sceneSessionId: 's004:1',
      activationOwnerId: 'e83',
      activationEpoch: 7,
    }
    const input = {
      id: 'e83',
      sceneId: 's004',
      signal,
      to: walk.to,
      speed: walk.speed,
      slowCadence: true,
      activation: { ownerId: 'e83', epoch: 7 },
    }
    host.__openingCauseMotionSlot('registered', slot, input, {})
    state.actors.e83 = {
      ...actor([150.5, 44, 0], 'right'),
      sprite: 20,
      behavior: { auto },
      frame: 9,
      frameDebug: { gait: 42 },
    }
    point('commit:entity.pos')
    const ending = recordVillageLeg(exit, exit.steps.at(-1), () => {
      state.tick++
      state.actors.e83.position = [150.75, 44, 0]
      state.actors.e83.frame = 11
      state.actors.e83.frameDebug = { gait: 43, lastMovedWorldTick: state.tick }
      point('commit:meta.entity.pos')
      state.tick++
    })
    point('render:world')
    host.__openingCauseMotionSlot('cancelled', slot, input, { reason: 'aborted' })
    host.__openingCauseEnded(runner, { aborted: true })
    delete state.actors.e83
    return [cue, ending]
  }
  let startOrder, routeStart, approach, departure, village
  const rows = contract.dialogue.rows
  for (let index = 0; index < rows.length; index++) {
    const row = rows[index]
    if (row.id === 'dlg.366') {
      state.scene = 's003'
      state.actors.e59 = actor([137, 76, 0], 'left')
      state.actors.party = actor([132, 51, 0], 'down')
      state.tick = 0
      point('commit:scene-ready')
      state.tick = 1
      state.actors.e59.position = [137, 75.75, 0]
      point('commit:entity.pos')
      const inputPlan = storyInputPlan('006', 'reforge', 'miao-leader-approach')
      const startOrder = host.__readErrandDrive(-1).order
      for (const step of inputPlan.steps) {
        state.tick++
        if (state.tick % 2 === 1) {
          state.actors.e59.position[1] -= 0.25
          point('commit:entity.pos')
        }
        state.actors.party.position = step.to
        point('commit:player.input')
      }
      approach = {
        phase: 'miao-leader',
        inputPlan,
        startOrder,
        endOrder: host.__readErrandDrive(-1).order,
      }
      while (state.actors.e59.position[1] > 72.25) {
        state.tick += 2
        state.actors.e59.position[1] -= 0.25
        point('commit:entity.pos')
      }
    }
    if (row.id === 'dlg.533') {
      const inputPlan = storyInputPlan('006', 'reforge', 's003/e44')
      const [step] = inputPlan.steps
      state.actors.party.position = step.from
      point('commit:party.pos')
      const startOrder = host.__readErrandDrive(-1).order
      state.actors.e59.position[1] = 71.75
      point('commit:entity.pos')
      listeners.get('keydown')({ key: step.key, repeat: false })
      state.actors.party.position = step.to
      point('commit:player.input')
      const first = host
        .__readErrandEvidence()
        .events.findLast((event) => event.kind === 'actor' && event.id === 'party')
      listeners.get('keyup')({ key: step.key, repeat: false })
      departure = {
        inputPlan,
        startOrder,
        replay: { steps: [{ key: step.key, order: first.order }] },
      }
      delete state.actors.e59
      village = recordVillage()
      state.scene = 's005'
    }
    if (row.id === 'dlg.1886') {
      state.actors.party = actor([124, 48, 0])
      state.actors.e116 = actor([126, 52, 0], 'down')
      state.actors.e117 = actor([124, 54, 0])
      point('commit:entity.pos')
      const ambientRunner = {}
      const ambientSignal = new AbortController().signal
      const ambientSelf = { scene: 's005', entity: 'e117' }
      host.__openingCauseRun(ambientRunner, ambientSignal, {
        self: ambientSelf,
        timing: 'auto',
        stage: 'routine',
      })
      host.__openingCauseStep(ambientRunner, {
        self: ambientSelf,
        timing: 'auto',
        path: ['routine', 0],
        command: { kind: 'leaf', command: { kind: 'stepEntity', target: ambientSelf, dir: 'up' } },
      })
      const ambientSlot = {
        kind: 'step',
        source: 'auto',
        dir: 'up',
        speed: 'slow',
        commandEpoch: 1,
        sceneSessionId: 's005:1',
        activationOwnerId: 'e117',
        activationEpoch: 1,
      }
      const ambientInput = {
        id: 'e117',
        sceneId: 's005',
        signal: ambientSignal,
        dir: 'up',
        speed: 'slow',
        activation: { ownerId: 'e117', epoch: 1 },
      }
      host.__openingCauseMotionSlot('registered', ambientSlot, ambientInput, { resumed: null })
      startOrder = npcStoryBoundary(host.__readErrandEvidence()).afterOrder
      routeStart = startOrder
      host.__openingCauseMotionSlot('cancelled', ambientSlot, ambientInput, { reason: 'aborted' })
      host.__openingCauseEnded(ambientRunner, { aborted: true })
      const self = { scene: 's005', entity: 'e116' }
      const body = canonicalScenes.s005.entities.find((e) => e.id === 'e116').behaviors.trigger[
        'legacy-001'
      ].flow.stages[0].body
      const runner = {},
        signal = new AbortController().signal
      host.__openingCauseRun(runner, signal, { self, timing: 'interactive', stage: 'initial' })
      const command = (index) =>
        host.__openingCauseStep(runner, {
          self,
          timing: 'interactive',
          path: ['initial', index],
          command: { kind: 'leaf', command: body[index] },
        })
      command(4)
      state.actors.party.facing = 'down'
      state.actors.party.walking = false
      state.actors.party.sprite = 'li-xiaoyao'
      point('commit:setPartyFacing')
      host.__openingCauseLeafCompleted(runner)
      let mounted = false
      for (let index = 9; index < body.length; index++) {
        const ride = body[index]
        command(index)
        if (ride.kind === 'fade') {
          const driver = {},
            effect = {}
          host.__openingCausePresentationStart(driver, effect, signal, {
            kind: 'fade',
            from: 0,
            to: 1,
            ms: 600,
            start: 0,
          })
          host.__openingCausePresentationDraw(effect, {
            value: 0.5,
            now: 300,
            color: 'black',
            style: 'rgba(0,0,0,0.500)',
            alpha: 0.5,
          })
          host.__openingCausePresentationEnd(effect, { value: 1, error: null })
        }
        if (ride.kind === 'setEntityFrame') {
          state.actors.e117.frame = ride.frame
          point('commit:entity.frame')
        }
        if (ride.kind === 'mountParty') mounted = true
        if (ride.kind !== 'ride') {
          host.__openingCauseLeafCompleted(runner)
          continue
        }
        const slot = {
          kind: 'move',
          source: 'script',
          to: ride.to,
          speed: ride.speed,
          commandEpoch: index,
          sceneSessionId: 's005:1',
          slowRestPending: false,
          slowCadence: false,
          preserveFacing: true,
        }
        const input = {
          id: 'e116',
          sceneId: 's005',
          signal,
          to: ride.to,
          speed: ride.speed,
          slowCadence: false,
          preserveFacing: true,
        }
        host.__openingCauseMotionSlot('registered', slot, input, { resumed: null })
        if (index === 9) point('render:world')
        while (state.actors.e116.position[1] > ride.to.row) {
          for (const id of mounted ? ['party', 'e116', 'e117'] : ['party', 'e116']) {
            state.actors[id].position[1] -= 0.25
            point('commit:meta.entity.pos')
          }
          if (state.actors.e116.position[1] >= 34.25) point('render:world')
        }
        host.__openingCauseMotionSlot('committed', slot, input, {})
        host.__openingCauseMotionSlot('settled', slot, input, {})
        host.__openingCauseLeafCompleted(runner)
      }
      host.__openingCauseEnded(runner, { resolved: true })
      state.scene = 's014'
      state.actors.party = actor([74, 27, 0], 'down')
    }
    point('commit:entity.pos')
    const page = {
      phase: 'waiting-end-key',
      pageText: row.text,
      speaker: row.speaker,
      dialogueId: row.id,
      slot: 'bottom',
      cueIndex: 0,
      pageIndex: 0,
      pageStartedAtMs: index,
    }
    host.__openingCauseDialog('open', null, page)
    host.__errandRendered(page)
    if (drift && row.id === 'dlg.380') {
      for (const delta of [1, -1]) {
        state.actors.e59.position[0] += delta
        point('commit:entity.pos')
        point('render:world')
      }
    }
    host.__openingCauseDialog('advance', page, null)
    host.__errandRendered(null)
  }
  state.control = true
  point('commit:control')
  return {
    raw: host.__readErrandEvidence(),
    startOrder,
    routeStart,
    approach,
    departure,
    village,
    savedXianglan,
  }
}

function recordedComposites(terminal) {
  const old = (row) => ({ scene: 's005', cast: [{ id: 'e116', position: [126, row, 0] }] })
  return {
    engine: 'reforge',
    width: 64,
    height: 40,
    errors: [],
    overflow: false,
    worlds: [old(34.25), old(34), { scene: 's014', cast: [] }],
    pixels: [Buffer.alloc(2560, 88).toString('base64'), Buffer.alloc(2560).toString('base64')],
    frames: [
      { id: 0, atMs: terminal.steps.at(-2).draw.atMs, painted: true, world: 0, pixels: 0 },
      { id: 1, atMs: terminal.fadeEnd.atMs, painted: true, world: 0, pixels: 1 },
      { id: 2, atMs: terminal.settlementAtMs, painted: true, world: 1, pixels: 1 },
      { id: 3, atMs: terminal.settlementAtMs + 17, painted: true, world: 2, pixels: 0 },
    ],
  }
}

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
    { raw, startOrder, routeStart, approach, departure, village, savedXianglan } =
      collectBoat(contract)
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
      legs: [
        approach,
        departure,
        ...village,
        { phase: 'island-arrival', startOrder: routeStart, endOrder },
      ],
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
  const drift = collectBoat(contract, true).raw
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
