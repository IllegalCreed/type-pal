import assert from 'node:assert/strict'
import {
  automaticLanguageGraphs,
  verifyAutomaticLanguageReceipts,
} from './automatic-language-receipts.mjs'
import { verifySourceExitStepTimers } from './automatic-step-continuation.mjs'
import { verifyCapturedAmbientCycle } from './captured-ambient-cycle.mjs'
import { closedAutomaticCertificates } from './closed-automatic-cycle.mjs'
import { verifyOpeningDialogue } from './dialogue-execution.mjs'
import { canonicalScenes, verifyEntityActionTimelines } from './entity-action-contract.mjs'
import { verifyGameAutoBatches, verifyGameAutoCycles } from './game-auto-contract.mjs'
import { verifyInnGamePresentation } from './inn-presentation-intent.mjs'
import { verifyInterruptedMiaoRoute } from './interrupted-route-contract.mjs'
import { verifyMotionSlotLifetimes } from './motion-slot-contract.mjs'
import { verifyMountedRower } from './mounted-rower-contract.mjs'
import { pageCycleProgressCertificates } from './page-cycle-progress.mjs'
import { verifyReportingRoute } from './reporting-route-contract.mjs'
import { verifyRestoredAutomaticActivations } from './restored-automatic-cycle.mjs'
import { verifyRuntimeHandoffs } from './runtime-handoff-contract.mjs'
import { authoredTerminalCursor } from './script-terminal-intent.mjs'
import { indexWaitReceipts, verifyOpeningWaitReceipt } from './script-wait-receipt.mjs'
import { verifyStaticSourceExitTouch } from './source-exit-touch.mjs'
import { stationaryAutomaticCertificates } from './stationary-automatic-cycle.mjs'
import { verifyStoryHolds, verifyStoryWorkIO } from './story-hold-schedule.mjs'
import { verifyStoryMotion, verifyStoryPartyMotion } from './story-motion-contract.mjs'
import { verifyStoryPoses } from './story-pose-contract.mjs'
import { verifyTouchTurnWait } from './visible-touch-turn.mjs'
import { verifyOpeningDrawClocks } from './world-paint-clock.mjs'

export { verifyStoryHolds, verifyStoryWorkIO }

const leaf = (event) => event.occurrence?.command?.command
const within = (trace, event) =>
  event.order > trace.renderScope.afterOrder && event.order <= trace.renderScope.throughOrder

/** Keep the real prefix for origin proofs. Scope only the obligations/draws, not the
 * evidence that established a loaded scene, automatic activation or saved timer. */
export function storyProofPrefix(scoped, raw) {
  const events = raw
    ? (raw.events ?? [
        ...(raw.actors ?? []),
        ...(raw.lifecycle ?? []),
        ...(raw.renders ?? []),
        ...(raw.controls ?? []),
      ])
    : [...(scoped.initialEvents ?? []), ...scoped.events.filter((event) => !event.storyBaseline)]
  return {
    ...scoped,
    ...(raw ? { restoreCommits: raw.restoreCommits } : {}),
    events: events
      .filter((event) => event.order <= scoped.renderScope.throughOrder)
      .sort((a, b) => a.order - b.order),
    causes: (raw?.causes ?? [...(scoped.initialCauses ?? []), ...scoped.causes]).filter(
      (event) => event.order <= scoped.renderScope.throughOrder,
    ),
    initialCauses: [],
    pages: (raw?.pages ?? scoped.pages).filter(
      (event) => event.order <= scoped.renderScope.throughOrder,
    ),
  }
}

/** Union actual writers, addressed targets, mounted riders and installed page actions.
 * Merely naming an off-scene entity does not claim that its scene was rendered. */
export function storyParticipants(trace, initial) {
  const visited = new Set(
    trace.worldRenders.filter((event) => within(trace, event)).map((event) => event.scene),
  )
  const result = new Map(initial.map((actor) => [`${actor.scene}/${actor.entity}`, actor]))
  const add = (actor) => {
    if (
      actor?.entity &&
      visited.has(actor.scene) &&
      canonicalScenes[actor.scene]?.entities.some((e) => e.id === actor.entity)
    )
      result.set(`${actor.scene}/${actor.entity}`, actor)
  }
  for (const event of trace.causes.filter((e) => e.phase === 'command')) {
    add(event.occurrence.self)
    add(leaf(event)?.target)
    for (const rider of leaf(event)?.riders ?? []) add(rider.target)
  }
  for (const scene of visited)
    for (const entity of canonicalScenes[scene]?.entities ?? [])
      if (entity.pages?.some((page) => page.animation)) add({ scene, entity: entity.id })
  return [...result.values()].filter((actor) => visited.has(actor.scene))
}

/** Restored-cycle proof is limited to a fresh saved leaf. A resumedOneShot
 * represents a step that committed before capture and belongs to the separate
 * continuation contract; it must not be borrowed as an uncommitted retry. */
export function isRestoredAutomaticCandidate(binding) {
  return binding.runs.slice(1).every((run) => {
    const first = run.leaves[0]
    return first && !(first.slot && typeof first.slot === 'object' && first.slot.resumedOneShot)
  })
}

export function verifyStoryWaits(trace, handoffs, renders, slots, frameCounts) {
  const events = trace.causes,
    results = [],
    stepTimers = [],
    sourceExits = new Map()
  let waitIndex
  for (const start of events.filter((event) => event.phase === 'wait-start')) {
    const command = start.occurrence?.command?.command
    // The fade owns its declared duration. A second gameplay wait is an un-authored pause.
    assert.notEqual(command?.kind, 'loadScene', 'un-authored scene-load gameplay wait')
    waitIndex ??= indexWaitReceipts(events, trace.worldRenders)
    if (start.engine === 'reforge' && command?.kind === 'stepEntity') {
      stepTimers.push(start)
      continue
    }
    const ends = waitIndex.endings.get(start.waitId) ?? []
    assert(ends.length <= 1, `wait ${start.waitId}: duplicate settlement`)
    const [end] = ends
    if (end?.reason === 'deadline') {
      const run = waitIndex.starts.get(start.runId)
      const author = run?.author,
        scene = canonicalScenes[author?.scene]
      const flow =
        author?.kind === 'entity-behavior'
          ? scene?.entities.find((entity) => entity.id === author.entity)?.behaviors?.[
              author.channel
            ]?.[author.behavior]?.flow
          : author?.kind === 'scene-hook'
            ? scene?.hooks?.[author.slot]?.variants?.[author.hook]?.flow
            : undefined
      const stage = flow?.stages.find((stage) => stage.id === start.occurrence.path[0])
      const terminalCursor = stage ? authoredTerminalCursor(stage) : undefined
      let receipt, touchLandingPaint
      if (
        start.engine === 'reforge' &&
        ['faceEntityToParty', 'setEntityFacing'].includes(command?.kind)
      ) {
        const owner = (event) =>
          event.runId === start.runId && event.occurrence?.id === start.occurrence.id
        const commands = events.filter((event) => event.phase === 'command' && owner(event))
        const timers = events.filter((event) => event.phase === 'wait-start' && owner(event))
        assert.equal(commands.length, 1, 'interaction timer lacks a unique dispatch')
        assert.equal(timers.length, 1, 'interaction held without its unique native timer')
        const proof = verifyTouchTurnWait(trace, commands[0], start, renders, {
          terminalCursor,
          handoffs,
          waitIndex,
        })
        receipt = proof.receipt
        touchLandingPaint = proof.paintOrders[0]
      } else
        receipt = verifyOpeningWaitReceipt(
          start,
          events,
          trace.worldRenders,
          terminalCursor,
          handoffs,
          {
            requirePresented: false,
            allowFadePaintGate: true,
            actorEvents: trace.events,
            waitIndex,
          },
        )
      const source = receipt.sourceExit
      const sourceTouch = source?.preparation.touch
      const newTouch = sourceTouch && !sourceExits.has(source.preparation.io.order)
      if (newTouch) sourceExits.set(source.preparation.io.order, source)
      results.push({
        start: start.order,
        end: end.order,
        waitId: start.waitId,
        runId: start.runId,
        occurrence: start.occurrence.id,
        ms: start.ms,
        next: receipt.resumed.order,
        reason: 'deadline',
        ...(newTouch ? { sourceTouch } : {}),
        ...(receipt.fadePaint ? { fadePaint: receipt.fadePaint } : {}),
        ...(touchLandingPaint === undefined ? {} : { touchLandingPaint }),
      })
      continue
    }
    assert.equal(
      start.engine,
      'reforge',
      'unfinished source wait requires separate source contract',
    )
    assert.equal(start.occurrence.timing, 'auto', 'unfinished foreground wait')
    if (end) {
      assert.equal(end.reason, 'abort', 'unclassified wait termination')
      assert(
        end.runId === start.runId &&
          end.activityId === start.activityId &&
          end.occurrence?.id === start.occurrence.id,
        'timer abort owner differs from registration',
      )
      assert(
        events.some(
          (e) =>
            e.phase === 'auto-aborted' &&
            e.activationId === start.activityId &&
            e.order > start.order &&
            e.order <= end.order,
        ),
        'timer abort lacks actual automatic owner cancellation',
      )
    }
    let deadline = start.deadline,
      paused = false
    for (const event of waitIndex.through(start.order, end ? end.order - 1 : Infinity)) {
      if (event.waitId === start.waitId && event.phase === 'wait-pause') paused = true
      if (event.waitId === start.waitId && event.phase === 'wait-resume') {
        paused = false
        deadline = event.deadline
      }
      if (event.phase === 'clock' && !event.frozen && !paused)
        assert(event.now < deadline, 'unfinished wait missed eligible deadline')
    }
    results.push({
      start: start.order,
      end: end?.order ?? Infinity,
      waitId: start.waitId,
      runId: start.runId,
      occurrence: start.occurrence.id,
      ms: start.ms,
      reason: end ? 'cancelled' : 'recording-prefix',
    })
  }
  if (stepTimers.length)
    results.push(
      ...verifySourceExitStepTimers(
        trace,
        stepTimers,
        waitIndex,
        slots ?? verifyMotionSlotLifetimes(events),
        sourceExits,
        renders,
        frameCounts,
      ),
    )
  return results.sort((a, b) => a.start - b.start)
}

// The source exit holds gameplay motion even though the world tick advances.
// Count only beats established by a timer receipt or a verified static touch.
export function reservedMotionBeats(waits, sourceTouches) {
  return [
    ...waits.flatMap(({ sourceTouch }) => sourceTouch?.worldBeats ?? []),
    ...sourceTouches.flatMap(({ hold }) => hold.map(({ order }) => order)),
  ]
}

export function compareStoryPresentationIntent(
  game,
  reforge,
  participants,
  {
    renders,
    moves,
    states,
    position,
    frameCounts,
    terminalSpecifications,
    capturedAncestors,
    staticSourceExits = [],
  },
) {
  const result = { status: 'needs-review', errors: [] }
  const history = reforge.precedingRuntime?.causes
  const runtime = history ? { ...reforge, causes: [...history, ...reforge.causes] } : reforge
  const check = (name, fn, requires = []) => {
    const missing = requires.filter((field) => !Object.hasOwn(result, field))
    if (missing.length) {
      result.errors.push(`${name}: blocked by ${missing.join(', ')}`)
      return
    }
    try {
      result[name] = fn()
    } catch (error) {
      result.errors.push(`${name}: ${error.message}`)
    }
  }
  check('drawClocks', () => {
    for (const trace of [game, reforge])
      verifyOpeningDrawClocks(
        trace.causes,
        trace.worldRenders.filter((draw) => within(trace, draw)),
      )
    return true
  })
  check('handoffs', () => verifyRuntimeHandoffs(runtime))
  check('actions', () =>
    verifyEntityActionTimelines({
      ...reforge,
      runtimeHistory: history,
      worldRenders: reforge.worldRenders.filter(
        (event) => event.order <= reforge.renderScope.throughOrder,
      ),
    }),
  )
  check('slots', () => verifyMotionSlotLifetimes(reforge.causes, history))
  check('partyMotion', () => verifyStoryPartyMotion(reforge))
  check('workIO', () => verifyStoryWorkIO(reforge))
  check('waits', () =>
    verifyStoryWaits(reforge, result.handoffs, renders, result.slots, frameCounts),
  )
  check('sourceTouches', () =>
    staticSourceExits.map((touch) => verifyStaticSourceExitTouch(reforge, touch)),
  )
  check(
    'motion',
    () =>
      verifyStoryMotion(
        reforge,
        result.slots,
        participants,
        moves,
        result.handoffs,
        history,
        reservedMotionBeats(result.waits ?? [], result.sourceTouches),
      ),
    ['slots', 'handoffs', 'sourceTouches'],
  )
  check('dialogues', () =>
    verifyOpeningDialogue(
      reforge.causes,
      reforge.worldRenders,
      reforge.pages.filter((event) => event.page),
      terminalSpecifications,
      reforge.events,
    ),
  )
  check('gameBatches', () => verifyGameAutoBatches(game))
  check('gameCycles', () => verifyGameAutoCycles(game, participants, result.gameBatches), [
    'gameBatches',
  ])
  check('gamePresentation', () =>
    [...new Set(participants.map((actor) => actor.scene))].flatMap((scene) =>
      verifyInnGamePresentation(game, renders, states, position, {
        scene,
        actors: participants.filter((actor) => actor.scene === scene).map((actor) => actor.entity),
      }),
    ),
  )
  check(
    'presentation',
    () =>
      verifyStoryPoses(
        reforge,
        participants,
        result.motion,
        result.handoffs,
        result.actions,
        frameCounts,
        renders,
        states,
        reforge.precedingRuntime,
      ),
    ['motion', 'handoffs', 'actions'],
  )
  check('holdSchedule', () => {
    if (!result.waits || !result.dialogues || !result.motion || !result.partyMotion)
      return { status: 'deferred', reason: 'story hold prerequisites are unresolved' }
    return verifyStoryHolds(reforge, participants, result, frameCounts)
  })
  check(
    'pageCycles',
    () => pageCycleProgressCertificates(game, reforge, participants, result, { renders, states }),
    ['gameCycles', 'motion', 'gamePresentation', 'presentation', 'actions'],
  )
  check(
    'automaticLanguages',
    () => verifyAutomaticLanguageReceipts(game, reforge, participants, result),
    ['waits', 'slots', 'handoffs', 'pageCycles'],
  )
  if (!result.errors.length)
    check('stationaryCycles', () =>
      stationaryAutomaticCertificates(game, reforge, result.automaticLanguages),
    )
  if (!result.errors.length)
    check('closedCycles', () =>
      closedAutomaticCertificates(game, reforge, result.automaticLanguages, result),
    )
  if (!result.errors.length)
    check('restoredAutomatic', () => {
      const bindings = result.automaticLanguages.bindings.filter((binding) => {
        const graph = automaticLanguageGraphs(binding).authored
        return (
          binding.runs.length > 1 &&
          isRestoredAutomaticCandidate(binding) &&
          graph.nodes.some((node) => node.value?.kind === 'step') &&
          graph.nodes.every(
            (node) => node.kind !== 'effect' || ['step', 'animate'].includes(node.value.kind),
          )
        )
      })
      return bindings.map((binding) => {
        try {
          return verifyRestoredAutomaticActivations(game, reforge, binding, {
            handoffs: result.handoffs,
            motion: result.motion,
          })
        } catch (error) {
          throw new Error(
            `${binding.entity}: ${error instanceof Error ? error.message : String(error)}`,
          )
        }
      })
    })
  if (!result.errors.length && capturedAncestors)
    check('capturedAmbient', () =>
      verifyCapturedAmbientCycle(game, reforge, result, capturedAncestors),
    )
  if (!result.errors.length)
    check('interruptedRoute', () => verifyInterruptedMiaoRoute(game, reforge, result, { renders }))
  if (!result.errors.length)
    check('mountedRower', () => verifyMountedRower(game, reforge, result, { renders, moves }))
  if (!result.errors.length)
    check('reportingRoute', () => verifyReportingRoute(game, reforge, result, { renders, moves }))
  result.status = result.errors.length ? 'needs-review' : 'passed'
  const count = (value) => value?.length ?? null
  return {
    status: result.status,
    errors: result.errors,
    drawClocks: result.drawClocks,
    coverage: {
      handoffs: count(result.handoffs?.projections),
      actions: count(result.actions?.frames),
      slots: result.slots?.slots.size ?? null,
      motions: count(result.motion),
      partyMotions: count(result.partyMotion),
      resourceWaits: count(result.workIO?.completed),
      waits: count(result.waits),
      dialogues: count(result.dialogues),
      gameBatches: count(result.gameBatches),
      gameCycles: count(result.gameCycles),
    },
    presentation: result.presentation ? { actors: result.presentation.actors } : undefined,
    gamePresentation: result.gamePresentation,
    routeEvidence:
      result.motion && result.gameCycles
        ? {
            authored: result.motion.map(({ actor, scene, sceneVisit, commits, registration }) => ({
              actor,
              scene,
              sceneVisit,
              commits,
              command: leaf(registration),
              timing: registration.occurrence.timing,
            })),
            source: result.gameCycles,
          }
        : undefined,
    automaticLanguages: result.automaticLanguages,
    continuations: result.motion?.resumedOneShots ?? [],
    restoredAutomatic: result.restoredAutomatic,
    stationaryCycles: result.stationaryCycles,
    closedCycles: result.closedCycles,
    capturedAmbient: result.capturedAmbient,
    pageCycles: result.pageCycles,
    interruptedRoute: result.interruptedRoute,
    mountedRower: result.mountedRower,
    reportingRoute: result.reportingRoute,
    holdSchedule: result.holdSchedule,
  }
}
