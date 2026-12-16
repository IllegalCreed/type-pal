import assert from 'node:assert/strict'
import original from '../../data/extracted/events/all.json' with { type: 'json' }
import { verifyKitchenSourceCycle } from './kitchen-presentation-intent.mjs'
import { actorTransitions, renderedPoseEvidence } from './npc-transition-contract.mjs'
import { commandCompletion } from './script-command-origin.mjs'

const leaf = (event) => event.occurrence?.command?.command

function verifySourceDisable(game, sourceSetter) {
  const sourceDisabled = game.causes.find(
    (e) =>
      e.phase === 'command' &&
      e.runId === sourceSetter.runId &&
      e.command?.op === 'raw' &&
      e.command.opcode === 36 &&
      e.command.operands[0] === 65535 &&
      e.command.operands[1] === 0 &&
      e.order > sourceSetter.order,
  )
  assert(sourceDisabled, 'ambient source foreground pose did not stop its automatic owner')
  assert.equal(
    sourceDisabled.currentEventObjectId,
    62,
    'ambient source disable targets another owner',
  )
  assert.deepEqual(sourceDisabled.command, original.segments[0].commands[sourceDisabled.ip])
  const nextCommand = game.causes.find(
      (e) => e.phase === 'command' && e.order > sourceDisabled.order,
    ),
    committedDisable = game.causes.filter(
      (e) =>
        e.phase === 'auto-selection-committed' &&
        e.entity === 62 &&
        e.order > sourceDisabled.order &&
        e.order < nextCommand.order,
    )
  assert.equal(
    committedDisable.length,
    1,
    'ambient source disable lacks its own committed selection',
  )
  assert.equal(committedDisable[0].operand, 65535)
  assert.equal(committedDisable[0].label, null)
  assert.equal(committedDisable[0].cursor, null)
}

function verifyCyclicDraws(reforge, automaticRuns, authoredSetter, initialFrame) {
  const setters = reforge.causes.filter(
    (e) =>
      e.phase === 'leaf-completed' &&
      automaticRuns.has(e.runId) &&
      leaf(e)?.kind === 'setEntityFrame',
  )
  assert(setters.length, 'ambient restored cycle has no actual setters')
  for (const setter of setters)
    assert([0, 1].includes(leaf(setter).frame), 'ambient cycle frame escaped')
  for (const draw of renderedPoseEvidence(reforge, 'e62', 's003').filter(
    (e) => e.order < authoredSetter.order,
  )) {
    const setter = setters.findLast((e) => e.order < draw.order),
      expected = setter ? leaf(setter).frame : initialFrame
    if (draw.drawStatus === 'drawn')
      assert.equal(draw.frame, expected, 'ambient actual draw loses its saved/cyclic phase')
  }
}

function verifyFinalPose(game, reforge, sourceSetter, completed) {
  for (const [trace, order] of [
    [game, sourceSetter.order],
    [reforge, completed.order],
  ])
    for (const draw of renderedPoseEvidence(trace, 'e62', 's003').filter((e) => e.order > order))
      if (draw.drawStatus === 'drawn')
        assert.equal(draw.frame, 2, 'ambient draw escaped its common terminal pose')
  for (const trace of [game, reforge]) {
    const terminal = actorTransitions(trace, 'e62', 's003').at(-1).state
    assert.equal(terminal.visible, false)
    assert.equal(terminal.state, 0)
    assert.equal(trace === game ? terminal.frame : terminal.frameDebug.override, 2)
    if (trace === game)
      assert.equal(terminal.auto, null, 'ambient source automatic owner remains selected')
    else
      assert.equal(
        terminal.behavior.auto.selection.kind,
        'disabled',
        'ambient authored automatic owner remains selected',
      )
  }
}

// The kitchen gift script takes control and sets frame 2. A matching final
// pose alone does not establish which script committed it or stopped the loop.
export function verifyAmbientGift(game, reforge, runs, initialFrame) {
  const sourceSetter = game.causes.find(
      (e) =>
        e.phase === 'command' &&
        e.channel === 'trigger' &&
        e.currentEventObjectId === 62 &&
        e.command?.op === 'raw' &&
        e.command.opcode === 20 &&
        e.command.operands[0] === 2,
    ),
    authoredSetter = reforge.causes.find(
      (e) =>
        e.phase === 'command' &&
        leaf(e)?.kind === 'setEntityFrame' &&
        leaf(e).target.scene === 's003' &&
        leaf(e).target.entity === 'e62' &&
        leaf(e).frame === 2,
    )
  assert(sourceSetter && authoredSetter, 'ambient lacks actual common foreground pose setter')
  assert.deepEqual(sourceSetter.command, original.segments[0].commands[sourceSetter.ip])
  const take = reforge.causes.find(
    (e) =>
      e.phase === 'command' &&
      e.runId === authoredSetter.runId &&
      leaf(e)?.kind === 'takeEntity' &&
      leaf(e).target.entity === 'e62' &&
      e.order < authoredSetter.order,
  )
  assert(take, 'ambient foreground setter lacks its own real take')
  const disabled = reforge.causes.find(
    (e) =>
      e.phase === 'command' &&
      e.runId === authoredSetter.runId &&
      leaf(e)?.kind === 'selectEntityBehavior' &&
      leaf(e).target.entity === 'e62' &&
      leaf(e).channel === 'auto' &&
      leaf(e).selection.kind === 'disabled' &&
      e.order < authoredSetter.order &&
      e.order > take.order,
  )
  assert(disabled, 'ambient foreground pose did not stop its automatic owner')

  verifySourceDisable(game, sourceSetter)
  const automaticRuns = new Set(runs.map((run) => run.runId))
  assert(
    !reforge.causes.some(
      (e) => e.phase === 'command' && automaticRuns.has(e.runId) && e.order > disabled.order,
    ),
    'ambient automatic owner continued after disable',
  )
  const sourceCycle = verifyKitchenSourceCycle(
    { ...game, causes: game.causes.filter((e) => e.order < sourceSetter.order) },
    (trace, id, scene) =>
      renderedPoseEvidence(trace, id, scene).filter((e) => e.order < sourceSetter.order),
    (state) => state.frame,
  )

  verifyCyclicDraws(reforge, automaticRuns, authoredSetter, initialFrame)
  const completed = commandCompletion(
    reforge.causes,
    authoredSetter,
    'ambient foreground completion',
  )
  assert.equal(
    completed.poses.e62.state.frameDebug.override,
    2,
    'ambient common pose never committed',
  )
  const ended = reforge.causes.find((e) => e.phase === 'run-ended' && e.runId === runs.at(-1).runId)
  assert(
    ended?.aborted && ended.order > disabled.order && ended.order < completed.order,
    'ambient disabled automatic owner was not actually terminated',
  )

  verifyFinalPose(game, reforge, sourceSetter, completed)
  return { sourceCycle, sourceSetter: sourceSetter.order, authoredSetter: authoredSetter.order }
}
