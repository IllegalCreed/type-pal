import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'

function verifyLoadOwner(events, run, load, select) {
  const starts = events.filter((e) => e.runId === load.runId && e.phase === 'run-started')
  const [start] = starts
  const inheritsRunner = (e) =>
    e.engine === 'reforge' &&
    e.runId === start.runId &&
    e.activityId === start.activityId &&
    e.runnerId === start.runnerId
  assert(
    starts.length === 1 &&
      start.author?.kind === 'entity-behavior' &&
      start.author.channel === 'trigger' &&
      start.scene === load.scene &&
      start.sceneVisit === load.sceneVisit &&
      start.order < run[0].order &&
      Number.isSafeInteger(start.activityId) &&
      Number.isSafeInteger(start.runnerId) &&
      run.every(inheritsRunner),
    'execution-arrival-runner: load and selector need the same started runner',
  )
  const loads = events.filter(
    (e) =>
      e.phase === 'command' &&
      e.runId !== load.runId &&
      e.order < select.order &&
      e.occurrence?.command?.command?.kind === 'loadScene',
  )
  assert(
    loads.every((e) =>
      events.some(
        (end) =>
          end.phase === 'run-ended' &&
          end.runId === e.runId &&
          end.order > e.order &&
          end.order < load.order,
      ),
    ),
    'execution-arrival-owner: another runner can own the scene switch',
  )
  return { start, inheritsRunner }
}

function verifyArrivalBoundary(sceneEvents, load, select, destination) {
  const boundaries = sceneEvents.filter(
    (e) =>
      e.kind === 'scene-lifecycle' &&
      ['materialized', 'ready'].includes(e.phase) &&
      load.order < e.order &&
      e.order < select.order,
  )
  const [materialized, ready] = boundaries
  assert(
    boundaries.length === 2 &&
      materialized.phase === 'materialized' &&
      materialized.source === 'commit:scene-materialized' &&
      ready.phase === 'ready' &&
      ready.source === 'commit:scene-ready' &&
      materialized.scene === destination &&
      ready.scene === destination &&
      Number.isSafeInteger(ready.sceneVisit) &&
      ready.sceneVisit > load.sceneVisit &&
      materialized.sceneVisit === ready.sceneVisit &&
      materialized.order < ready.order,
    'execution-arrival-lifecycle: missing owned materialized and ready receipts',
  )
  return { materialized, ready }
}

function verifyLeafCompletion(events, command, ready, inheritsRunner) {
  const ends = events.filter(
    (e) =>
      e.runId === command.runId &&
      e.phase === 'leaf-completed' &&
      e.occurrence?.id === command.occurrence?.id,
  )
  const [end] = ends
  assert(
    ends.length === 1 &&
      inheritsRunner(end) &&
      end.scene === ready.scene &&
      end.sceneVisit === ready.sceneVisit &&
      end.source === 'script-runner-core' &&
      isDeepStrictEqual(end.occurrence, command.occurrence),
    'execution-arrival-completion: missing the original leaf settlement in the destination',
  )
  return end
}

function verifyOffSceneSelection(events, start, select, selectEnd, choice) {
  assert(
    !events.some(
      (e) =>
        e.phase === 'command' &&
        start.order < e.order &&
        e.order < select.order &&
        isDeepStrictEqual(e.occurrence?.command?.command, choice),
    ),
    'execution-arrival-selection: source auto behavior was already registered during the voyage',
  )
  assert(
    select.worldSource === 'observe:causal' && selectEnd.worldSource === 'observe:causal',
    'execution-arrival-selection-source: require both observed world snapshots',
  )
  const selection = (e) =>
    e.world?.script?.behaviors?.entities?.[choice.target.scene]?.[choice.target.entity]?.auto
      ?.selection
  assert(
    selection(select)?.kind === 'disabled' &&
      isDeepStrictEqual(selection(selectEnd), choice.selection),
    'execution-arrival-selection: off-scene automatic selection must commit here',
  )
}

/** An interactive runner can register a background behavior in the source scene
 * after its own load commits. Only a spec requiring that final continuation may
 * cross visits. The load and the off-scene write both need native receipts. */
export function verifySceneContinuation(events, sceneEvents, run, expected, destination) {
  const load = run.at(-2),
    select = run.at(-1)
  const authoredLoads = expected.filter((step) => step.command.command?.kind === 'loadScene')
  const choice = expected.at(-1)?.command.command
  assert(
    authoredLoads.length === 1 &&
      authoredLoads[0] === expected.at(-2) &&
      authoredLoads[0].command.command.scene === destination &&
      choice?.kind === 'selectEntityBehavior' &&
      choice.channel === 'auto' &&
      choice.target.scene === run[0].scene &&
      choice.selection.kind === 'use',
    'execution-arrival-author: expected a final source-scene automatic selector after the load',
  )
  assert(load && select, 'execution-arrival-continuation: missing last commands')
  const { start, inheritsRunner } = verifyLoadOwner(events, run, load, select)
  const { materialized, ready } = verifyArrivalBoundary(sceneEvents, load, select, destination)
  const loadEnd = verifyLeafCompletion(events, load, ready, inheritsRunner)
  const selectEnd = verifyLeafCompletion(events, select, ready, inheritsRunner)
  assert(
    ready.order < loadEnd.order && loadEnd.order < select.order && select.order < selectEnd.order,
    'execution-arrival-order: selector must run after the actual load completion',
  )
  verifyOffSceneSelection(events, start, select, selectEnd, choice)
  return {
    scene: ready.scene,
    sceneVisit: ready.sceneVisit,
    load: load.order,
    materialized: materialized.order,
    ready: ready.order,
    loaded: loadEnd.order,
    command: select.order,
    completed: selectEnd.order,
  }
}
