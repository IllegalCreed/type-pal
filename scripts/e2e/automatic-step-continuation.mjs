import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { automaticStepProjection } from './automatic-step-projection.mjs'
import { canonicalPosition } from './coordinate-evidence.mjs'
import { canonicalScenes } from './entity-action-contract.mjs'
import { proveReforgeEventCull } from './reforge-viewport-evidence.mjs'
import { verifyReforgeTimerRegistration } from './runtime-handoff-contract.mjs'
import { verifySourceExitGateCancellation } from './source-exit-wait.mjs'
import { projectAuthoredFrame, spriteDefinition } from './story-pose-contract.mjs'

function one(rows, message) {
  assert.equal(rows.length, 1, message)
  return rows[0]
}

function verifyPassiveStepTimer(start, preceding, claim, index) {
  verifyReforgeTimerRegistration(start, index.firstClock)
  assert.equal(start.ms, 120, 'passive step recheck interval changed')
  assert(
    preceding.order < start.order &&
      start.order < claim.order &&
      equal(preceding.clock, start.clock),
    'passive step recheck started outside the touch reservation',
  )
  const end = one(
    index.endings.get(start.waitId) ?? [],
    'passive step recheck lacks its settlement',
  )
  assert(
    end.reason === 'deadline' &&
      end.sceneVisit === start.sceneVisit &&
      end.scene === start.scene &&
      end.runId === start.runId &&
      end.activityId === start.activityId &&
      end.runnerId === start.runnerId &&
      equal(end.occurrence, start.occurrence),
    'passive step recheck changed its clock owner',
  )
  const lifetime = index.through(start.order, end.order)
  assert(
    lifetime.every(
      (event) =>
        event.waitId !== start.waitId || !['wait-pause', 'wait-resume'].includes(event.phase),
    ),
    'passive step recheck borrowed a paused author timer',
  )
  const due = lifetime.find(
    (event) => event.phase === 'clock' && !event.frozen && event.now >= start.deadline,
  )
  assert(
    due && due.order < end.order && end.now === due.now && equal(end.clock, due.clock),
    'passive step recheck missed its first eligible clock',
  )
  return end
}

/** Validate the selected sprite even when only an edge of it remains on screen. */
export function verifyExitStepPaint(draw, pose, move, dir, frameCounts) {
  const actor = canonicalScenes[move.scene].entities.find((entry) => entry.id === move.id)
  const sprite = spriteDefinition(actor.sprite ?? actor.actor)
  assert.equal(spriteDefinition(move.state.sprite).id, sprite.id)
  assert.equal(move.state.visible, true)
  const prior = move.state.frameDebug
  const frame = projectAuthoredFrame(
    sprite.layout,
    dir,
    {
      fixed: null,
      explicit: null,
      action: null,
      held: false,
      gaitSource: 'auto',
      gait: (prior.explicit ?? prior.gait ?? 0) + 1,
    },
    frameCounts[sprite.asset],
  )
  for (const key of ['renderId', 'sceneVisit', 'scene', 'tick', 'atMs'])
    assert.equal(pose[key], draw[key])
  assert.deepEqual(pose.position, canonicalPosition(move.state.position))
  assert.equal(pose.facing, dir)
  if (pose.viewportCull) {
    assert(proveReforgeEventCull(pose, draw, frame))
    // The normalized pose only keeps the two ground axes. Tie the renderer's
    // original height and sprite selection back to the committed step.
    const selection = pose.viewportCull
    assert.deepEqual(selection.position, move.state.position, 'culled step changed position')
    assert.equal(selection.assetId, sprite.id, 'culled step changed sprite definition')
    assert.equal(selection.resourceAssetId, sprite.asset)
    return
  }
  assert.equal(pose.visible, true)
  assert.equal(pose.frameSource, 'drawn')
  assert.equal(pose.drawStatus, 'drawn')
  assert.equal(pose.assetId, sprite.id)
  assert.equal(pose.resourceAssetId, sprite.asset)
  assert(Number.isSafeInteger(pose.frameResourceId))
  assert.equal(pose.frame, frame)
  const [col, row, height] = move.state.position
  const [x, y, width, h] = pose.geometry.worldRect
  assert(width > 0 && h > 0)
  assert.equal(x, 16 * (col - row) - Math.floor(width / 2))
  assert.equal(y, 8 * (col + row) - 16 * height - h + 7)
  const [scale] = draw.view.transform
  assert.deepEqual(draw.view.transform, [scale, 0, 0, scale, 0, 0])
  assert(scale > 0 && draw.view.pixelRounding === 'round-after-camera')
  const left = Math.round(x - draw.view.camera.x),
    top = Math.round(y - draw.view.camera.y)
  assert.deepEqual(
    pose.screenRect,
    [left, top, width, h].map((size) => size * scale),
  )
  assert(left >= -width && left * scale < draw.view.canvasSize[0])
  assert(top + 4 >= -h && (top + 4) * scale < draw.view.canvasSize[1])
}

// The timer proves when the actor may continue. Its intervening draws must
// still show exactly one displacement, even when it leaves the viewport.
function verifyHeldStepPaints(trace, renders, frameCounts, step) {
  const { registration, committed, settled, completed, through } = step
  const { target, dir } = committed.occurrence.command.command
  const sameVisit = (row) =>
    row.scene === committed.scene && row.sceneVisit === committed.sceneVisit
  const moves = trace.events.filter(
    (row) =>
      row.kind === 'actor' &&
      row.id === target.entity &&
      sameVisit(row) &&
      registration.order < row.order &&
      row.order < through &&
      !equal(row.before?.position, row.state.position),
  )
  const move = one(moves, 'passive step recheck added or lost a source displacement')
  assert(
    move.source === 'commit:meta.entity.pos' &&
      move.tick === committed.tick &&
      move.order < committed.order,
    'passive step recheck borrowed a separate source displacement',
  )
  const changes = trace.events.filter(
    (row) =>
      row.kind === 'actor' &&
      row.id === target.entity &&
      sameVisit(row) &&
      row.tick === committed.tick &&
      row.order < completed.order,
  )
  assert.equal(automaticStepProjection(changes, committed, settled, completed).move, move)
  const byRender = Map.groupBy(
    renders(trace, target.entity, committed.scene).filter(sameVisit),
    (pose) => pose.renderId,
  )
  const displayed = trace.worldRenders.filter(
    (row) => settled.order < row.order && row.order < through && sameVisit(row),
  )
  assert(displayed.length, 'passive step recheck lacks source paints')
  for (const draw of displayed) {
    const pose = one(byRender.get(draw.renderId) ?? [], 'missing or repeated source paint')
    verifyExitStepPaint(draw, pose, move, dir, frameCounts)
  }
}

/** Prove a committed auto step's passive rechecks while an actual source exit owns the world. */
export function verifySourceExitStepTimers(
  trace,
  starts,
  index,
  slots,
  exits,
  renders,
  frameCounts,
) {
  const results = []
  for (const group of Map.groupBy(starts, (row) => row.occurrence.id).values()) {
    const [first] = group
    const occurrence = first.occurrence
    const target = occurrence.command.command.target
    const sameVisit = (row) => row.scene === first.scene && row.sceneVisit === first.sceneVisit
    const sameOwner = (row) =>
      row.runId === first.runId &&
      row.activityId === first.activityId &&
      row.runnerId === first.runnerId &&
      equal(row.occurrence, occurrence)
    assert(
      occurrence.timing === 'auto' && group.every((row) => sameVisit(row) && sameOwner(row)),
      'passive step recheck lacks its automatic owner',
    )
    const {
      registration,
      events: [, committed, settled],
    } = one(
      [...slots.slots.values()].filter(({ registration }) => sameOwner(registration)),
      'passive step recheck lacks one real committed slot',
    )
    assert(
      committed?.phase === 'motion-slot-committed' &&
        settled?.phase === 'motion-slot-settled' &&
        settled.outcome === 'attempted' &&
        [registration, committed, settled].every(sameVisit) &&
        !settled.lifecycle.authority[target.entity] &&
        !settled.lifecycle.authority[occurrence.self.entity] &&
        settled.lifecycle.activations.some(
          (activation) =>
            activation.activityId === first.activityId &&
            activation.epoch === registration.slot.activationEpoch &&
            activation.sceneSession === registration.slot.sceneSessionId &&
            !activation.aborted,
        ),
      'passive step recheck is detached from an attempted automatic step',
    )
    const source = one(
      [...exits.values()].filter(
        ({ preparation: { touch } }) =>
          sameVisit(touch.landing) &&
          touch.landing.order < settled.order &&
          touch.landing.tick === settled.tick &&
          first.order < touch.claim.order,
      ),
      'passive step recheck lacks the proved landed source exit',
    )
    const {
      io,
      touch: { claim },
    } = source.preparation
    const endings = []
    for (const start of group)
      endings.push(verifyPassiveStepTimer(start, endings.at(-1) ?? settled, claim, index))
    const end = endings.at(-1)
    assert(
      claim.order < end.order && end.tick === io.tick,
      'passive step recheck continued before the claim or past its source world beat',
    )

    const events = trace.causes
    const gate = one(
      events.filter((row) => row.phase === 'gate-wait' && sameOwner(row) && row.order > end.order),
      'passive step recheck lacks its owned source wake gate',
    )
    const cancel = one(
      events.filter(
        (row) =>
          row.phase === 'auto-aborted' &&
          row.activationId === first.activityId &&
          row.order > gate.order &&
          sameVisit(row),
      ),
      'passive step recheck lacks its source activation cancellation',
    )
    const continuation = index.nextContinuation(first.runId, end.order)
    assert(
      cancel.aborted &&
        equal(cancel.clock, source.finish.clock) &&
        continuation?.phase === 'run-ended' &&
        continuation.aborted &&
        sameOwner(continuation) &&
        continuation.order < source.after.order &&
        equal(continuation.clock, cancel.clock),
      'passive step recheck advanced author work as the source exited',
    )
    const { completed } = verifySourceExitGateCancellation(first, end, continuation, events, {
      ...source,
      gate,
      abort: cancel,
    })
    assert(
      sameOwner(completed) && equal(completed.clock, end.clock),
      'passive step recheck missed its actual continuation frame',
    )

    verifyHeldStepPaints(trace, renders, frameCounts, {
      registration,
      committed,
      settled,
      completed,
      through: source.finish.order,
    })
    for (const [i, start] of group.entries())
      results.push({
        start: start.order,
        end: endings[i].order,
        waitId: start.waitId,
        runId: start.runId,
        occurrence: occurrence.id,
        ms: start.ms,
        next: (group[i + 1] ?? completed).order,
        reason: 'passive-source-exit-step',
        slot: registration.slotId,
        gate: gate.order,
      })
  }
  return results
}
