import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { committedRouteReceipt } from './committed-route.mjs'
import { continuousGrid } from './continuous-route.mjs'
import { MEAL_KITCHEN_EXIT_STANDING_PHASE } from './meal-contract.mjs'
import { renderedPoseEvidence } from './npc-transition-contract.mjs'
import { isDrawnSpriteFrame, ordinaryDirectionChange } from './ordinary-player-stride.mjs'
import { storyInputPlan } from './story-input-plans.mjs'
import { projectAuthoredFrame, spriteDefinition } from './story-pose-contract.mjs'

const carryingMeal = 208
const costume = spriteDefinition(carryingMeal)
const leaf = (row) => row.occurrence?.command?.command
const sameVisit = (a, b) => a.scene === b.scene && a.sceneVisit === b.sceneVisit

function verifiedLeg(report, trace, phase) {
  const { legs } = report.route
  const id = legs.findIndex((row) => row.phase === phase)
  assert(id >= 0, `004 ${phase} has no recorded route`)
  assert.equal(
    legs.findLastIndex((row) => row.phase === phase),
    id,
    `004 duplicate ${phase} route`,
  )
  const leg = legs[id]
  const { engine, case: variant } = report
  const plan = storyInputPlan('004', engine, phase, variant)
  assert.deepEqual(leg.inputPlan, plan)
  // The meal journey allocates numeric receipt IDs in recording order, independently of the plan name.
  assert.equal(leg.replay.id, id, `004 ${phase} route id differs from recording order`)
  assert.equal(leg.scene, plan.steps[0].scene, `004 ${phase} route scene differs from plan`)
  const { startOrder, endOrder, replay } = leg
  assert(
    Number.isSafeInteger(startOrder) && Number.isSafeInteger(endOrder) && endOrder > startOrder,
  )
  const { scene, position } = plan.completion
  assert.deepEqual(
    committedRouteReceipt({
      id,
      engine,
      trace,
      startOrder,
      endOrder,
      scene: plan.steps[0].scene,
      end: { scene: engine === 'game' ? Number(scene.slice(1)) + 1 : scene, position },
      ready: true,
      inputCount: plan.steps.length,
    }),
    replay,
    `004 ${phase} route detached from actual commits`,
  )
  assert.deepEqual(
    replay.steps.map(({ order: _order, ...step }) => step),
    plan.steps,
  )
  return leg
}

function kitchenDoor(causes, engine, last, end) {
  const [exit, extra] = causes.filter(
    (row) =>
      row.phase === 'command' &&
      row.scene === last.scene &&
      row.order > last.order &&
      row.order <= end &&
      (engine === 'game'
        ? row.actor === 18 && row.channel === 'trigger' && row.ip === 236
        : row.occurrence?.self?.entity === 'e18' &&
          leaf(row)?.kind === 'loadScene' &&
          leaf(row).scene === 's003'),
  )
  assert(exit && !extra, '004 missing unique native kitchen exit e18')
  if (engine === 'reforge')
    assert(
      causes.some(
        (row) =>
          row.phase === 'run-started' &&
          row.runId === exit.runId &&
          sameVisit(row, exit) &&
          row.order > last.order &&
          row.order < exit.order &&
          row.author?.kind === 'entity-behavior' &&
          row.author.channel === 'trigger' &&
          row.author.entity === 'e18',
      ),
      '004 kitchen transfer lacks its own native e18 trigger',
    )
  return exit
}

function stairTakeover(causes, engine, last, end) {
  const window = causes.filter(
    (row) => row.scene === last.scene && row.order > last.order && row.order <= end,
  )
  const game = engine === 'game'
  const claim = window.find((row) =>
    game
      ? row.phase === 'command' && row.actor === 46 && row.channel === 'trigger' && row.ip === 35655
      : row.phase === 'run-started' &&
        row.author?.kind === 'entity-behavior' &&
        row.author.channel === 'trigger' &&
        row.author.entity === 'e46',
  )
  assert(claim, '004 missing native stair trigger e46')
  if (game) return claim
  // Reforge may dispatch the turn before the landing is drawn. The actual pose write follows it.
  const turn = window.find(
    (row) =>
      row.runId === claim.runId &&
      row.order > claim.order &&
      row.phase === 'leaf-completed' &&
      leaf(row)?.kind === 'setPartyFacing',
  )
  assert(turn, '004 stair pose takeover has no actual completion')
  return turn
}

function strideEnd(first, next, end, inputs) {
  if (!next || next.key === first.key) return next?.order ?? end
  // A real request for the next heading ends the preceding stride's display window.
  const { keydown } = ordinaryDirectionChange(inputs, first, next)
  assert(keydown, `004 unbound native direction change after move ${first.order}`)
  return keydown.order
}

function carriedPose(draw, pose, resources, position, facing, gait) {
  const layout = costume.layout
  assert.equal(layout.kind, 'directional')
  const frame = projectAuthoredFrame(
    layout,
    facing,
    { fixed: null, gait, explicit: null, action: null },
    layout.framesPerDir * 4,
  )
  const bitmap = resources.get(pose?.frameResourceId)
  assert(
    isDrawnSpriteFrame(pose, bitmap) &&
      [carryingMeal, costume.id, costume.asset].includes(pose.resourceAssetId ?? pose.assetId),
    `004 missing drawn meal-carrying pose at native render ${draw.renderId}`,
  )
  assert.deepEqual(
    [pose.position, pose.facing, pose.frame],
    [position, facing, frame],
    `004 wrong drawn meal-carrying pose at native render ${draw.renderId}`,
  )
}

/** Ordinary inputs and their presented footsteps through the actual kitchen-to-hall transfer. */
export function verifyMealApproaches(report, trace) {
  const { engine } = report
  const kitchen = verifiedLeg(report, trace, 'kitchen-exit')
  const stairs = verifiedLeg(report, trace, 'stairs-up')
  const moves = (leg) => leg.replay.steps
  const exitStep = moves(kitchen).at(-1)
  const firstHallStep = moves(stairs)[0]
  const stairStep = moves(stairs).at(-1)
  const exit = kitchenDoor(trace.causes, engine, exitStep, firstHallStep.order)
  const turn = stairTakeover(trace.causes, engine, stairStep, stairs.endOrder)
  const hallDraw = trace.worldRenders.find(
    (draw) => !sameVisit(draw, exit) && draw.order > exit.order && draw.order < firstHallStep.order,
  )
  assert.equal(hallDraw?.scene, 's003', '004 kitchen exit never painted the destination hall')
  const firstMove = moves(kitchen)[0].order
  const draws = trace.worldRenders.filter((row) => row.order > firstMove && row.order < turn.order)
  const before = trace.worldRenders.findLast(({ order }) => order < firstMove)
  const after = trace.worldRenders.find(({ order }) => order > turn.order)
  const sequence = [before, ...draws, after].filter(Boolean)
  assert(
    sequence.every(
      ({ renderId }, index) => !index || renderId === sequence[index - 1].renderId + 1,
    ),
    '004 missing native world submission between the two approaches',
  )
  const parties = trace.events.filter(({ kind, id }) => kind === 'actor' && id === 'party')
  const byMove = new Map(parties.map((row) => [row.order, row]))
  assert(
    sameVisit(exit, byMove.get(exitStep.order)) &&
      sameVisit(hallDraw, byMove.get(firstHallStep.order)) &&
      sameVisit(turn, byMove.get(stairStep.order)),
    '004 route moved in a different scene visit from the native transfer or stair trigger',
  )
  const poses = new Map(renderedPoseEvidence(trace, 'party').map((row) => [row.renderId, row]))
  const resources = new Map(trace.resources.map((row) => [row.order, row]))
  let gait = MEAL_KITCHEN_EXIT_STANDING_PHASE
  const verifyLeg = (leg, end) => {
    let previous
    return moves(leg).map((step, index, all) => {
      const move = byMove.get(step.order)
      assert(
        move?.before?.stepFrame === gait &&
          Number.isSafeInteger(move.tick) &&
          (!previous || (sameVisit(previous, move) && move.tick === previous.tick + 1)),
        `004 ${leg.phase} lost a native stride at move ${step.order}`,
      )
      gait = (gait + 1) % 4
      const next = strideEnd(step, all[index + 1], end, trace.inputs)
      const paints = draws.filter(
        (row) => sameVisit(row, move) && row.order > move.order && row.order < next,
      )
      assert(
        paints.length && paints[0].tick === move.tick,
        `004 ${leg.phase} move ${move.order} lacks its actual world paint`,
      )
      const footpoint = continuousGrid(step.to, engine)
      const facing = step.key.slice('Arrow'.length).toLowerCase()
      for (const paint of paints)
        carriedPose(paint, poses.get(paint.renderId), resources, footpoint, facing, gait)
      previous = move
      return { move: move.order, firstDraw: paints[0].order, gait }
    })
  }
  const kitchenSteps = verifyLeg(kitchen, hallDraw.order)
  const landing = continuousGrid(kitchen.replay.completion.position, engine)
  const landingStates = parties.filter(
    (row) =>
      sameVisit(row, hallDraw) &&
      row.order > exit.order &&
      row.order < firstHallStep.order &&
      equal(continuousGrid(row.state.position, engine), landing),
  )
  const standing = landingStates.findLast((row) => row.order < hallDraw.order)
  assert(
    standing?.state.walking === false &&
      landingStates.every(({ state }) => state.stepFrame === gait),
    '004 hall entry reset the last kitchen step phase',
  )
  for (const draw of draws.filter(
    (row) =>
      sameVisit(row, hallDraw) && row.order >= hallDraw.order && row.order < firstHallStep.order,
  ))
    carriedPose(draw, poses.get(draw.renderId), resources, landing, standing.state.facing, null)
  assert.equal(standing.state.facing, 'right', '004 hall entry turned the meal carrier')
  const hall = { exit: exit.order, draw: hallDraw.order, gait, move: firstHallStep.order }
  const stairSteps = verifyLeg(stairs, turn.order)
  return { kitchenSteps, hall, stairSteps, stairTakeover: turn.order }
}
