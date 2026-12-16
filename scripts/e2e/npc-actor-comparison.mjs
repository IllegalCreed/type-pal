import { approvedAutomaticInitialFacing } from './automatic-initial-facing.mjs'
import { automaticLanguageGraphs } from './automatic-language-receipts.mjs'
import { canonicalPosition } from './coordinate-evidence.mjs'
import { compareNpcDraws } from './npc-draw-comparison.mjs'
import { invisibleInitialFacingProjection } from './npc-initial-facing.mjs'
import { renderedPoseEvidence } from './npc-rendered-poses.mjs'
import { hasAuthoredRouteProgress } from './npc-route-progress.mjs'
import { approvedOpeningTerminalMotion } from './opening-terminal-motion.mjs'

function fieldDifference(game, reforge, id, field) {
  const left = game.fields[field] ?? [],
    right = reforge.fields[field] ?? []
  if (!left.length && !right.length) return null
  if (JSON.stringify(left) === JSON.stringify(right)) return null
  return { type: 'actor-field', id, field, game: left, reforge: right }
}

function hasNoSprite(actor) {
  // A sprite-less trigger has state but no animation. Missing metadata is not
  // proof of absence, and any visual appearance still requires frame evidence.
  return actor.transitions.every(
    ({ state }) => Object.hasOwn(state, 'sprite') && (state.sprite === null || state.sprite === 0),
  )
}

function facingPrefix(left, right) {
  const gameFacing = left.fields.facing ?? [],
    reforgeFacing = right.fields.facing ?? [],
    shorter = gameFacing.length <= reforgeFacing.length ? gameFacing : reforgeFacing,
    longer = gameFacing.length <= reforgeFacing.length ? reforgeFacing : gameFacing
  return shorter.every((value, index) => value === longer[index])
}

function restoredProgress(storyTiming, id, renderedGame, renderedReforge) {
  if (storyTiming?.status !== 'passed') return false
  const proof = storyTiming.restoredAutomatic?.find((entry) => entry.entity === id)
  return (
    !!proof &&
    proof.phase?.increments > 0 &&
    proof.restorations?.length > 0 &&
    storyTiming.gamePresentation?.find(
      (actor) => actor.id === id && actor.draws === renderedGame.length,
    ) &&
    storyTiming.presentation?.actors.find(
      (actor) => actor.id === id && actor.draws === renderedReforge.length,
    )
  )
}

function languageProgress(storyTiming, { scene, id, renderedGame, renderedReforge, right }) {
  if (storyTiming?.status !== 'passed') return false
  const binding = storyTiming.automaticLanguages?.bindings?.find(
      (entry) => entry.entity === id && entry.scene === scene,
    ),
    gameCoverage = storyTiming.gamePresentation?.find((actor) => actor.id === id),
    reforgeCoverage = storyTiming.presentation?.actors.find((actor) => actor.id === id)
  if (
    !binding?.runs?.length ||
    !binding.sourceCalls?.length ||
    gameCoverage?.draws !== renderedGame.length ||
    reforgeCoverage?.draws !== renderedReforge.length
  )
    return false
  const graph = automaticLanguageGraphs(binding),
    effects = (value) =>
      value.nodes.filter((node) => node.kind === 'effect').map((node) => node.value),
    framesCausal = (transitions, renders) =>
      renders.every((render) => {
        if (render.frame === null) return true
        const transition = transitions.findLast(
          (event) => event.sceneVisit === render.sceneVisit && event.order <= render.order,
        )
        return transition?.state.frame === render.frame
      })
  return (
    JSON.stringify(effects(graph.source)) === JSON.stringify(effects(graph.authored)) &&
    effects(graph.source).every((effect) =>
      ['step', 'animate', 'frame', 'facing'].includes(effect.kind),
    ) &&
    framesCausal(right.transitions, renderedReforge)
  )
}

function comparePositions(
  { id, left, right },
  {
    sameAuthoredRouteProgress,
    interruptedRoute,
    restoredAutomaticCycle,
    closedCycle,
    automaticLanguageProgress,
  },
  findings,
) {
  for (const [boundary, index] of [
    ['initial', 0],
    ['final', -1],
  ]) {
    const gamePosition = canonicalPosition(left.transitions.at(index)?.state.position),
      reforgePosition = canonicalPosition(right.transitions.at(index)?.state.position)
    if (
      boundary === 'final' &&
      (sameAuthoredRouteProgress ||
        interruptedRoute ||
        restoredAutomaticCycle ||
        (closedCycle &&
          JSON.stringify(gamePosition) === JSON.stringify(closedCycle.terminal.game.position) &&
          JSON.stringify(reforgePosition) ===
            JSON.stringify(closedCycle.terminal.reforge.position)))
    )
      continue
    if (
      !gamePosition ||
      !reforgePosition ||
      (JSON.stringify(gamePosition) !== JSON.stringify(reforgePosition) &&
        !sameAuthoredRouteProgress &&
        !interruptedRoute &&
        !restoredAutomaticCycle &&
        !automaticLanguageProgress)
    )
      findings.push({
        type: gamePosition && reforgePosition ? 'actor-position-boundary' : 'evidence-gap',
        id,
        boundary,
        game: gamePosition,
        reforge: reforgePosition,
      })
  }
}

export function compareNpcActor(
  { id, scene, fragment, left, right, gameTrace, reforgeTrace },
  timing,
  result,
) {
  const { findings, acceptedDifferences } = result
  const { storyTiming, kitchenTiming, innTiming } = timing
  if (!left?.observed || !right?.observed) {
    findings.push({
      type: 'missing-actor-observation',
      id,
      game: left?.observed ?? false,
      reforge: right?.observed ?? false,
    })
    return
  }
  if (id === 'party') return
  const movement = left.movement,
    otherMovement = right.movement,
    path = (value) => value.transitions.map(({ scene, from, to }) => ({ scene, from, to })),
    alignedMoves = JSON.stringify(path(movement)) === JSON.stringify(path(otherMovement)),
    renderedGame = renderedPoseEvidence(gameTrace, id, scene),
    renderedReforge = renderedPoseEvidence(reforgeTrace, id, scene)
  const actor = {
    id,
    scene,
    gameTrace,
    reforgeTrace,
    renderedGame,
    renderedReforge,
    movement,
    otherMovement,
    alignedMoves,
  }
  const approvedTerminal = approvedOpeningTerminalMotion({
    fragment,
    id,
    game: {
      moves: movement.transitions,
      renders: renderedGame,
      states: left.transitions,
      worldRenders: gameTrace.worldRenders ?? [],
    },
    reforge: {
      moves: otherMovement.transitions,
      renders: renderedReforge,
      states: right.transitions,
      worldRenders: reforgeTrace.worldRenders ?? [],
    },
  })
  const initialFacingProjection =
    approvedAutomaticInitialFacing({
      fragment,
      id,
      game: gameTrace,
      reforge: reforgeTrace,
      gameTransitions: left.transitions,
      reforgeTransitions: right.transitions,
      gameRenders: renderedGame,
      reforgeRenders: renderedReforge,
      storyTiming,
    }) ??
    invisibleInitialFacingProjection({
      game: gameTrace,
      reforge: reforgeTrace,
      gameTransitions: left.transitions,
      reforgeTransitions: right.transitions,
      gameRenders: renderedGame,
      reforgeRenders: renderedReforge,
      id,
    })
  if (initialFacingProjection) acceptedDifferences.push(initialFacingProjection)
  if (approvedTerminal) acceptedDifferences.push(approvedTerminal)
  const closedCycle =
    storyTiming?.status === 'passed' &&
    storyTiming.closedCycles?.proved.find(
      (proof) =>
        proof.entity === id &&
        proof.scene === scene &&
        proof.gameDraws === renderedGame.length &&
        proof.reforgeDraws === renderedReforge.length,
    )
  if (closedCycle)
    acceptedDifferences.push({
      type: 'causal-closed-automatic-cycle',
      id,
      reason:
        '相同primary根、单visit闭合空间势能、真实control/effect/slot及每draw当前帧和终点姿态均已核；两轨正文耗时产生的合法循环相位不同。',
      evidence: closedCycle,
    })
  const interruptedRoute =
    storyTiming?.status === 'passed' &&
    storyTiming.interruptedRoute?.entity === id &&
    storyTiming.interruptedRoute.gameDraws === renderedGame.length &&
    storyTiming.interruptedRoute.reforgeDraws === renderedReforge.length &&
    storyTiming.interruptedRoute
  if (interruptedRoute)
    acceptedDifferences.push({
      type: 'causal-interrupted-automatic-route',
      id,
      reason:
        '同一实际primary selector和两条已执行慢速leg，逐call/stride/current-phase、真实slot/cancel/take/release和完整draw已核；仅解释各自实际触发/离场前缀的进度，不授予终点容差。',
      evidence: interruptedRoute,
    })

  const sameAuthoredRouteProgress = hasAuthoredRouteProgress({
    id,
    scene,
    storyTiming,
    left,
    right,
    gameDraws: renderedGame.length,
    reforgeDraws: renderedReforge.length,
  })
  if (sameAuthoredRouteProgress)
    acceptedDifferences.push({
      type: 'causal-authored-route-progress',
      id,
      reason:
        '每个真实transition绑定独立source call和authored motion slot，逐目标/leg/stride及完整draw已核；仅允许该已执行路线的正文时序进度不同。',
    })

  const sameRouteTiming = sameAuthoredRouteProgress && facingPrefix(left, right)
  const restoredAutomaticCycle = restoredProgress(storyTiming, id, renderedGame, renderedReforge)
  const automaticLanguageProgress = languageProgress(storyTiming, {
    id,
    scene,
    renderedGame,
    renderedReforge,
    right,
  })
  if (automaticLanguageProgress)
    acceptedDifferences.push({
      type: 'causal-automatic-language-progress',
      id,
      reason:
        'source/authored automatic language、真实 runs/sourceCalls/slot-wait-draw receipts 和每个实际渲染帧到最近 actor observation 的因果绑定均通过；仅保留同一语言在不同正文时序下的进度差异。',
    })
  const kitchenActor =
    kitchenTiming?.status === 'passed' && kitchenTiming.presentation.find((e) => e.id === id)
  const kitchenSource =
    kitchenTiming?.status === 'passed' && kitchenTiming.gamePresentation.find((e) => e.id === id)
  const kitchenCoverage =
    kitchenActor &&
    kitchenSource &&
    kitchenActor.draws === renderedReforge.length &&
    kitchenSource.draws === renderedGame.length
  const kitchenWalk =
    id === 'e56' &&
    kitchenCoverage &&
    kitchenTiming.sourceWalk &&
    kitchenTiming.motionCadence.length === 3
  if (kitchenWalk)
    acceptedDifferences.push({
      type: 'approved-uniform-terminal-steps',
      id,
      reason:
        '003已批准三段末半格保持匀速；逐源像素步、每个应执行运动拍、完整实际步帧及精确终点均已核验。',
      game: kitchenTiming.sourceWalk,
      reforge: kitchenTiming.motionCadence,
    })
  const innDeparture = id === 'e56' && innTiming?.status === 'passed' && innTiming.sourceDeparture
  if (innDeparture)
    acceptedDifferences.push({
      type: 'authored-uniform-departure',
      id,
      reason:
        '李大娘说去准备酒菜后，按六个原始目标匀速离开；仅三苗人被接管，不复制Game对白期间的全局auto冻结。',
      game: innDeparture,
      reforge: innTiming.motionCadence.filter((event) => event.actor === id),
    })

  // These proofs relate *movement* observed at different phases. Fields and
  // endpoint checks below each have narrower, independent acceptance rules.
  const routeProgress = Boolean(
    closedCycle ||
      sameAuthoredRouteProgress ||
      interruptedRoute ||
      restoredAutomaticCycle ||
      automaticLanguageProgress,
  )
  if (!alignedMoves && !routeProgress && !approvedTerminal && !innDeparture && !kitchenWalk)
    findings.push({
      type: 'evidence-gap',
      id,
      field: 'movement-leg-alignment',
      game: path(movement),
      reforge: path(otherMovement),
    })
  // Automatic progress can explain a different turn. It never grants
  // permission to drop visibility, native state or sprite changes.
  const facingExplained =
    initialFacingProjection ||
    closedCycle ||
    sameRouteTiming ||
    restoredAutomaticCycle ||
    automaticLanguageProgress
  for (const field of ['visible', 'facing', 'state', 'sprite']) {
    if (field === 'facing' && facingExplained) continue
    const difference = fieldDifference(left, right, id, field)
    if (difference) findings.push(difference)
  }

  comparePositions(
    { id, left, right },
    {
      sameAuthoredRouteProgress,
      interruptedRoute,
      restoredAutomaticCycle,
      closedCycle,
      automaticLanguageProgress,
    },
    findings,
  )
  if (!(hasNoSprite(left) && hasNoSprite(right))) {
    compareNpcDraws(
      actor,
      timing,
      {
        approvedTerminal,
        routeProgress,
        kitchen: { kitchenCoverage, kitchenSource, kitchenActor },
      },
      result,
    )
  }
  if (
    movement.directions.length &&
    otherMovement.directions.length &&
    JSON.stringify(movement.directions) !== JSON.stringify(otherMovement.directions) &&
    !routeProgress
  )
    findings.push({
      type: 'movement-path',
      id,
      game: movement.directions,
      reforge: otherMovement.directions,
    })
}
