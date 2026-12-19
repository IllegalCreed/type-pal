import vm from 'node:vm'
import { canonicalScenes } from './entity-action-contract.mjs'
import { errandCausalObserverScript } from './errand-observer.mjs'
import { npcStoryBoundary } from './npc-story-scope.mjs'
import { storyInputPlan } from './story-input-plans.mjs'
import { completedWorldDraw } from './world-draw-test-fixture.mjs'

/** Feeds the collector at its adapter boundary. Both sides of the VM use
 * one logical clock for event ordering. Real-time pacing needs a recording. */
export function collectBoat(contract, { leaderDetour = false } = {}) {
  const listeners = new Map()
  let atMs = 0
  const clock = { now: () => ++atMs }
  const host = vm.createContext({
    structuredClone,
    performance: clock,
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
        atMs: clock.now(),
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

  function crossToIsland() {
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
    const boarding = npcStoryBoundary(host.__readErrandEvidence()).afterOrder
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
    return boarding
  }

  let startOrder, approach, departure, village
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
    if (row.id === 'dlg.1886') startOrder = crossToIsland()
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
    if (leaderDetour && row.id === 'dlg.380') {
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
    approach,
    departure,
    village,
    savedXianglan,
  }
}
