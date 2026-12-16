import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { canonicalPosition } from './coordinate-evidence.mjs'
import { gameNpcDrawEligible, gameNpcRequestedFrame } from './game-pose-semantics.mjs'
import { actorTransitions, renderedPoseEvidence } from './npc-transition-contract.mjs'

// The language binding counts world passes. A missing actor observation
// must not disappear from that census even when its sprite is off screen.
function cyclePoses(trace, binding, passes) {
  const poses = renderedPoseEvidence(trace, binding.entity, binding.scene)
  assert.equal(poses.length, passes.length, 'closed cycle lacks a pose for every world pass')
  for (const [index, pose] of poses.entries()) {
    const pass = passes[index]
    assert(
      pose.renderId === pass.renderId && pose.sceneVisit === pass.sceneVisit,
      'closed cycle pose belongs to another world pass',
    )
  }
  return poses
}

function verifySourceFrame(draw, view, expected) {
  const [col, row] = draw.position
  const painted = gameNpcDrawEligible([16 * (col - row), 8 * (col + row)], draw.geometry, view)
  assert.equal(
    draw.frame,
    painted ? expected : null,
    'closed source draw loses causal current frame',
  )
  assert.equal(
    draw.drawStatus,
    painted ? 'drawn' : 'not-drawn',
    'closed source changed viewport eligibility',
  )
  assert.equal(draw.frameSource, painted ? 'drawn' : 'none', 'closed source draw source differs')
}

function verifyAuthoredFrame(draw, asset, expected) {
  // renderedPoseEvidence proves the submitted geometry against this exact
  // camera. Culling removes the blit, but still owes the selected sprite/frame.
  if (draw.viewportCull) {
    assert.equal(draw.provedViewportCull, true, 'closed authored viewport rejection is unproved')
    assert.equal(
      draw.viewportCull.resourceAssetId,
      asset,
      'closed authored selection changed sprite',
    )
    assert.equal(
      draw.viewportCull.frame,
      expected,
      'closed authored draw loses primary current frame',
    )
    return
  }
  assert(
    draw.drawStatus === 'drawn' && draw.frameSource === 'drawn',
    'closed authored draw lacks visibility evidence',
  )
  assert.equal(draw.resourceAssetId, asset, 'closed authored selection changed sprite')
  assert.equal(draw.frame, expected, 'closed authored draw loses primary current frame')
}

// Use each engine's own effect order. The recordings have independent clocks.
export function verifySourcePatrolPoses(game, binding, visit, calls, root) {
  const origin = canonicalPosition([root.x, root.y])
  const gamePoses = cyclePoses(game, binding, binding.gameDraws)
  const sourceViews = new Map(game.worldRenders.map((clock) => [clock.renderId, clock.view]))
  let cursor = 0,
    phase = root.currentFrameNum,
    facing = ['down', 'left', 'up', 'right'][root.direction],
    sourcePosition = origin
  for (const draw of gamePoses) {
    while (cursor < calls.length && calls[cursor].after.order < draw.order) {
      const state = calls[cursor++].after.after
      phase = state.frame
      facing = state.facing
      sourcePosition = canonicalPosition(state.position)
    }
    assert.deepEqual(draw.position, sourcePosition, 'closed source draw loses causal position')
    assert.equal(draw.facing, facing, 'closed source draw loses causal facing')
    verifySourceFrame(
      draw,
      sourceViews.get(draw.renderId),
      gameNpcRequestedFrame(root.nSpriteFrames, phase, facing),
    )
  }
  for (const observed of actorTransitions(game, binding.entity, binding.scene).filter(
    (event) => event.sceneVisit === visit,
  )) {
    const enclosing = calls.find(
        ({ before, after }) => before.order < observed.order && observed.order < after.order,
      ),
      previousCall = calls.findLast(({ after }) => after.order < observed.order),
      possible = enclosing
        ? [enclosing.before.before, enclosing.after.after]
        : [
            previousCall?.after.after ?? {
              position: [root.x, root.y],
              facing: ['down', 'left', 'up', 'right'][root.direction],
            },
          ]
    assert(
      possible.some(
        (state) =>
          same(state.position, observed.state.position) && state.facing === observed.state.facing,
      ),
      'closed source observation loses causal position or facing',
    )
  }
}

function verifyTerminalFrame(terminal, entity, phase, phasePeriod) {
  const debug = terminal.state.frameDebug
  for (const field of ['override', 'gait', 'explicit', 'action'])
    assert(
      Object.hasOwn(debug, field) &&
        (debug[field] === null || (Number.isSafeInteger(debug[field]) && debug[field] >= 0)),
      'closed terminal frame input unknown',
    )
  assert.equal(debug.authority, 'world', 'closed terminal has foreign authority')
  assert.equal(debug.action, null, 'closed terminal has independent action frame')
  if (debug.gait !== null) {
    assert.equal(debug.gaitOwner?.source, 'auto', 'closed terminal has foreign gait owner')
    assert.equal(debug.gaitActivationOwner, entity, 'closed terminal has foreign gait activation')
  }
  const observedPhase = debug.override ?? (debug.gait ?? debug.explicit ?? 0) % phasePeriod
  assert.equal(observedPhase, phase, 'closed terminal loses primary current frame')
}

// Position commits first. The later actor observation records the change
// of facing, which may precede the slot acknowledgement.
function observationTimeline(reforge, entity, visit, routes, poseEffects) {
  return [
    ...poseEffects.map((event) => ({ ...event, order: event.poses[entity].commitOrder })),
    ...routes.flatMap(({ event, route }) =>
      route.commits.flatMap((commit) => {
        const acknowledgements = reforge.causes.filter(
          (receipt) =>
            receipt.phase === 'motion-slot-committed' &&
            receipt.slotId === route.slotId &&
            receipt.runId === event.runId &&
            receipt.sceneVisit === visit,
        )
        assert.equal(
          acknowledgements.length,
          1,
          'closed observation lacks unique actual slot commit',
        )
        const acknowledged = acknowledgements[0].poses[entity]
        assert(
          acknowledged.commitOrder >= commit.order &&
            acknowledged.commitOrder < acknowledgements[0].order,
          'closed slot facing acknowledgement precedes actual displacement',
        )
        assert.deepEqual(
          acknowledged.state.position.slice(0, 2),
          commit.to.slice(0, 2),
          'closed slot acknowledgement has wrong position',
        )
        assert.equal(
          acknowledged.state.facing,
          event.occurrence.command.command.dir,
          'closed slot acknowledgement has wrong facing',
        )
        return [
          { ...commit, phase: 'closed-position' },
          {
            order: acknowledged.commitOrder,
            phase: 'closed-facing',
            dir: event.occurrence.command.command.dir,
          },
        ]
      }),
    ),
  ].sort((a, b) => a.order - b.order)
}

export function verifyAuthoredPatrolPoses(
  reforge,
  binding,
  visit,
  routes,
  { root, origin, phasePeriod, asset },
) {
  const poseEffects = reforge.causes.filter(
      (event) =>
        event.phase === 'leaf-completed' &&
        event.runId === binding.runs[0].runId &&
        ['setEntityFrame', 'setEntityFacing', 'animEntity'].includes(
          event.occurrence?.command?.command?.kind,
        ),
    ),
    timeline = [
      ...poseEffects,
      ...routes.flatMap(({ event, route }) =>
        route.commits.map((commit) => ({
          ...commit,
          phase: 'closed-step',
          dir: event.occurrence.command.command.dir,
        })),
      ),
    ].sort((a, b) => a.order - b.order),
    reforgePoses = cyclePoses(reforge, binding, binding.draws)
  let cursor = 0
  let phase = root.currentFrameNum
  let facing = ['down', 'left', 'up', 'right'][root.direction]
  let actualPosition = origin
  const fold = (event) => {
    if (event.phase === 'closed-position') actualPosition = event.to.slice(0, 2)
    else if (event.phase === 'closed-facing') {
      facing = event.dir
      phase = (phase + 1) % phasePeriod
    } else if (event.phase === 'closed-step') {
      actualPosition = event.to.slice(0, 2)
      facing = event.dir
      phase = (phase + 1) % phasePeriod
    } else {
      const command = event.occurrence.command.command
      if (command.kind === 'setEntityFrame') phase = command.frame
      else if (command.kind === 'setEntityFacing') facing = command.facing
      else {
        assert.equal(command.kind, 'animEntity')
        phase = (phase + 1) % phasePeriod
      }
    }
  }
  for (const draw of reforgePoses) {
    while (cursor < timeline.length && timeline[cursor].order < draw.order) {
      fold(timeline[cursor++])
    }
    assert.deepEqual(
      draw.position,
      actualPosition,
      'closed authored draw advances uncommitted position',
    )
    assert.equal(draw.facing, facing, 'closed authored draw loses primary facing')
    verifyAuthoredFrame(draw, asset, gameNpcRequestedFrame(root.nSpriteFrames, phase, facing))
  }
  const terminal = actorTransitions(reforge, binding.entity, binding.scene)
    .filter((event) => event.sceneVisit === visit)
    .at(-1)
  // A proved commit can occur after the last actual draw and before scene exit.
  // Fold independently to the actual terminal, which may precede a compressed
  // draw span's final clock. A cached rendered frame can be stale after a commit;
  // compare the renderer's current-frame inputs, not that previous image.
  cursor = 0
  phase = root.currentFrameNum
  facing = ['down', 'left', 'up', 'right'][root.direction]
  actualPosition = origin
  while (cursor < timeline.length && timeline[cursor].order < terminal.order) {
    fold(timeline[cursor++])
  }
  assert.deepEqual(
    canonicalPosition(terminal.state.position),
    actualPosition,
    'closed terminal position advances an uncommitted step',
  )
  assert.equal(terminal.state.facing, facing, 'closed terminal loses primary facing')
  verifyTerminalFrame(terminal, binding.entity, phase, phasePeriod)
  const observedTimeline = observationTimeline(reforge, binding.entity, visit, routes, poseEffects)
  cursor = 0
  phase = root.currentFrameNum
  facing = ['down', 'left', 'up', 'right'][root.direction]
  actualPosition = origin
  for (const observed of actorTransitions(reforge, binding.entity, binding.scene).filter(
    (event) => event.sceneVisit === visit,
  )) {
    while (cursor < observedTimeline.length && observedTimeline[cursor].order <= observed.order)
      fold(observedTimeline[cursor++])
    assert.deepEqual(
      canonicalPosition(observed.state.position),
      actualPosition,
      'closed authored observation loses causal position',
    )
    assert.equal(
      observed.state.facing,
      facing,
      `closed authored observation ${observed.order} loses causal facing`,
    )
  }
  return terminal
}
