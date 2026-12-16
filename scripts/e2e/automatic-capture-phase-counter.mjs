import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { parseArgs, isDeepStrictEqual as same } from 'node:util'
import { verifyAutomaticCapturePhase } from './automatic-capture-phase.mjs'
import { automaticLanguageGraphs } from './automatic-language-receipts.mjs'
import { readNpcTrace } from './npc-transition-contract.mjs'
import { patrolMotionReceipts } from './patrol-counter-input.mjs'
import { isRestoredAutomaticCandidate, storyProofPrefix } from './story-presentation-intent.mjs'

// Opt-in raw evidence counter. Never writes recordings or acceptance reports.
const { values } = parseArgs({ options: { acceptance: { type: 'string' } } })
assert(values.acceptance, 'actual acceptance required')
const acceptance = JSON.parse(await readFile(values.acceptance, 'utf8'))
assert.deepEqual(acceptance.sourceChanges, [])
assert.equal(acceptance.comparison.storyTiming.status, 'passed')
const matches = acceptance.recordings.filter((recording) => recording.engine === 'reforge')
assert.equal(matches.length, 1, 'capture counter needs one Reforge recording')
const [recording] = matches
const loaded = await readNpcTrace(recording.report.path)
assert.equal(loaded.report.engine, 'reforge')
assert.equal(loaded.report.fragment, acceptance.fragment)
assert.equal(loaded.report.status, 'passed')
assert.equal(loaded.artifactBinding.status, 'verified')
assert.equal(loaded.reportSha256, recording.report.sha256)
assert.equal(loaded.traceSha256, recording.trace.sha256)
const trace = storyProofPrefix(loaded.trace, loaded.rawTrace),
  bindings = acceptance.comparison.storyTiming.automaticLanguages.bindings.filter((binding) => {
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
assert(bindings.length, 'actual restored increment-only word required')

// Increment one actual snapshot throughout capture, storage, save and restore.
// A script animation and a walking step advance the same cumulative counter,
// but the runtime persists only whichever register was last written.
function shiftPhase(trace, binding, capture, proof, delta) {
  const { scene, entity } = binding
  const { mode, counter, projections } = proof
  assert(mode === 'explicit' || mode === 'gait', 'expected a nonempty projected register')
  const changeMotion = (motion) => {
    if (mode === 'gait') {
      assert.equal(motion.gait.phase, counter)
      motion.gait.phase += delta
    } else {
      assert.equal(motion.explicitAnimation, counter)
      motion.explicitAnimation += delta
    }
  }
  const modifiedPoses = new Set([capture.poses[entity].commitOrder])
  for (const order of projections) {
    const event = trace.causes.find((event) => event.order === order)
    assert.equal(event.phase, 'runtime-projection-pose')
    modifiedPoses.add(event.poses[entity].commitOrder)
  }
  const causes = trace.causes.map((event) => {
    const storage =
      event === capture ||
      (event.phase === 'runtime-stored' && event.snapshotId === capture.snapshotId)
    const projection = projections.includes(event.order)
    const carried = ['scenes', 'output'].filter((field) =>
      same(event[field]?.[scene], capture.saved),
    )
    const pose = modifiedPoses.has(event.poses?.[entity]?.commitOrder)
    if (!storage && !projection && !pose && !carried.length) return event
    const changed = structuredClone(event)
    if (storage) changeMotion(changed.saved.entities[entity].motion)
    for (const field of carried) changeMotion(changed[field][scene].entities[entity].motion)
    if (projection) {
      changeMotion(changed.motion)
      changeMotion(changed.actualMotion)
    }
    if (pose) {
      const debug = changed.poses[entity].state.frameDebug
      assert.equal(debug[mode], counter)
      debug[mode] += delta
    }
    return changed
  })
  const events = trace.events.map((event) => {
    if (event.kind !== 'actor' || event.id !== entity || !modifiedPoses.has(event.order))
      return event
    const changed = structuredClone(event)
    changed.state.frameDebug[mode] += delta
    return changed
  })
  return { ...trace, causes, events }
}
function rebindActorVisit(trace, entity, order, visit) {
  const at = trace.events.findIndex(
    (event) => event.kind === 'actor' && event.id === entity && event.order === order,
  )
  assert(at >= 0, 'missing actor to move across visits')
  const actor = trace.events[at]
  assert.notEqual(actor.sceneVisit, visit)
  return { ...trace, events: trace.events.with(at, { ...actor, sceneVisit: visit }) }
}

const results = []
let rejected = 0
for (const binding of bindings) {
  const original = patrolMotionReceipts(trace, binding)
  const positive = verifyAutomaticCapturePhase(trace, binding, original)
  const proof = positive.captures.find((row) => row.projections.length)
  assert(proof, 'actual projected capture required')
  const capture = trace.causes.find((event) => event.order === proof.order)
  const { entity } = binding
  for (const delta of [1, 2]) {
    const variant = shiftPhase(trace, binding, capture, proof, delta)
    const native = patrolMotionReceipts(variant, binding)
    // The handoff agrees throughout. Even a full two-frame period must be
    // refused by the independent count of executed instructions.
    const reason =
      proof.mode === 'gait'
        ? /capture phase gait differs from actual effect word/
        : /capture phase explicit register differs from actual effect word/
    assert.throws(
      () => verifyAutomaticCapturePhase(variant, binding, native),
      reason,
      `consistent capture/projection/activation phase +${delta}`,
    )
    rejected++
  }
  const borrowedCapture = {
    ...trace,
    causes: trace.causes.map((event) => {
      if (event !== capture) return event
      const changed = structuredClone(event)
      changed.poses[entity].commitOrder--
      return changed
    }),
  }
  assert.throws(
    () =>
      verifyAutomaticCapturePhase(
        borrowedCapture,
        binding,
        patrolMotionReceipts(borrowedCapture, binding),
      ),
    /borrowed an old observation/,
    'capture must own its latest observed pose',
  )
  rejected++

  const actors = trace.events.filter(
      (event) => event.kind === 'actor' && event.id === entity && event.scene === binding.scene,
    ),
    animation = trace.causes.find(
      (event) =>
        event.phase === 'leaf-completed' &&
        binding.runs.slice(1).some((run) => run.runId === event.runId) &&
        event.occurrence?.command?.command?.kind === 'animEntity' &&
        event.occurrence.command.command.target?.entity === entity &&
        event.occurrence.command.command.target?.scene === binding.scene &&
        event.poses?.[entity],
    )
  assert(animation, 'actual resumed animation counter input missing')
  const animationCommand = trace.causes.find(
    (event) =>
      event.phase === 'command' &&
      event.runId === animation.runId &&
      event.occurrence?.id === animation.occurrence?.id,
  )
  assert(animationCommand, 'actual animation command counter input missing')
  const previousActor = actors.findLast(
    (event) => event.sceneVisit === animation.sceneVisit && event.order < animationCommand.order,
  )
  assert(previousActor, 'actual animation observation window is incomplete')
  const staleAnimation = {
    ...trace,
    causes: trace.causes.map((event) => {
      if (event !== animation) return event
      const changed = structuredClone(event)
      changed.poses[entity].commitOrder = previousActor.order
      return changed
    }),
  }
  assert.throws(
    () =>
      verifyAutomaticCapturePhase(
        staleAnimation,
        binding,
        patrolMotionReceipts(staleAnimation, binding),
      ),
    /outside command completion window/,
    'animation completion cannot borrow a pre-command actor observation',
  )
  rejected++

  const changedAnimationState = {
    ...trace,
    causes: trace.causes.map((event) => {
      if (event !== animation) return event
      const changed = structuredClone(event)
      changed.poses[entity].state.facing =
        changed.poses[entity].state.facing === 'up' ? 'down' : 'up'
      return changed
    }),
  }
  assert.throws(
    () =>
      verifyAutomaticCapturePhase(
        changedAnimationState,
        binding,
        patrolMotionReceipts(changedAnimationState, binding),
      ),
    /differs from its actor observation/,
    'animation completion must carry its own actor state',
  )
  rejected++

  const latestActor = actors.find(
      (event) =>
        event.sceneVisit === animation.sceneVisit &&
        event.order === animation.poses[entity].commitOrder,
    ),
    insertedLatest = structuredClone(latestActor)
  assert(latestActor, 'actual animation actor observation missing')
  // Deliberately corrupt just the observation sequence, preserving the
  // original global orders and every real reference in the recording.
  insertedLatest.order = animation.order - 0.5
  const borrowedLatest = {
    ...trace,
    events: [...trace.events, insertedLatest].sort((a, b) => a.order - b.order),
  }
  assert.throws(
    () =>
      verifyAutomaticCapturePhase(
        borrowedLatest,
        binding,
        patrolMotionReceipts(borrowedLatest, binding),
      ),
    /borrowed an old actor observation/,
    'animation completion must use the latest actor observation',
  )
  rejected++

  const step = original.motion.find(
    (route) => route.registration.order > capture.order && route.commits.length,
  )
  assert(step, 'actual resumed step counter input missing')
  const acknowledgement = trace.causes.find(
    (event) => event.phase === 'motion-slot-committed' && event.slotId === step.slotId,
  )
  assert(acknowledgement, 'actual resumed step acknowledgement missing')
  const stepActor = actors.findLast(
    (event) => event.sceneVisit === step.sceneVisit && event.order < step.commits[0].order,
  )
  assert(stepActor, 'actual step pre-commit actor observation missing')
  const borrowedStep = {
    ...trace,
    causes: trace.causes.map((event) => {
      if (event !== acknowledgement) return event
      const changed = structuredClone(event)
      changed.poses[entity].commitOrder = stepActor.order
      return changed
    }),
  }
  assert.throws(
    () =>
      verifyAutomaticCapturePhase(
        borrowedStep,
        binding,
        patrolMotionReceipts(borrowedStep, binding),
      ),
    /outside commit acknowledgement window/,
    'step acknowledgement cannot borrow a pre-commit actor observation',
  )
  rejected++

  // Replay the historical borrowed-order defect with this visit's real
  // pre-capture poses. Global event numbers differ between recordings.
  const beforeCapture = actors
    .filter((event) => event.sceneVisit === capture.sceneVisit && event.order < capture.order)
    .slice(-2)
  const completions = trace.causes
    .filter(
      (event) =>
        event.runId === animation.runId &&
        event.phase === 'leaf-completed' &&
        event.occurrence?.command?.command?.kind === 'animEntity',
    )
    .slice(0, 2)
  assert.equal(beforeCapture.length, 2)
  assert.equal(completions.length, 2)
  const borrowedVisit = {
    ...trace,
    causes: trace.causes.map((event) => {
      const index = completions.indexOf(event)
      if (index < 0) return event
      const changed = structuredClone(event)
      changed.poses[entity].commitOrder = beforeCapture[index].order
      return changed
    }),
  }
  assert.throws(
    () =>
      verifyAutomaticCapturePhase(
        borrowedVisit,
        binding,
        patrolMotionReceipts(borrowedVisit, binding),
      ),
    /capture phase animation lacks actual actor observation/,
    'completion borrowed a pose from before capture',
  )
  rejected++
  const projection = trace.causes.find((event) => event.order === proof.projections[0])
  const wrongVisit = rebindActorVisit(
    trace,
    entity,
    projection.poses[entity].commitOrder,
    capture.sceneVisit,
  )
  const wrongVisitReceipts = patrolMotionReceipts(wrongVisit, binding)
  assert.throws(
    () => verifyAutomaticCapturePhase(wrongVisit, binding, wrongVisitReceipts),
    /capture phase projection borrowed a pose/,
  )
  rejected++

  // Leave every command and occurrence intact, but attach the first
  // instruction of the initial visit to the activation on return.
  const [first, second, ...others] = binding.runs
  const wrongRun = {
    ...binding,
    runs: [
      { ...first, leaves: first.leaves.slice(1) },
      { ...second, leaves: [first.leaves[0], ...second.leaves] },
      ...others,
    ],
  }
  assert.throws(
    () => verifyAutomaticCapturePhase(trace, wrongRun, original),
    /capture phase leaf belongs to another activation/,
  )
  rejected++
  results.push(positive)
}
console.log(
  JSON.stringify({
    status: 'diagnostic-capture-phase-passed',
    results,
    rejected,
    note: 'No restored control-flow, staging, draw or final E2E credit.',
  }),
)
