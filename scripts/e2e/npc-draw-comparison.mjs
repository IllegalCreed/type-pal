import {
  comparablePoseWindows,
  compareRenderedHolds,
  movementFrameParity,
  renderEvidenceSource,
  renderedPoseSequence,
} from './npc-rendered-poses.mjs'
import { approvedOpeningTerminalViewport } from './opening-terminal-motion.mjs'

function compareHoldTiming(
  { id, scene, renderedGame, renderedReforge },
  { holdIntent, innTiming, storyTiming },
  { kitchenCoverage, kitchenSource, kitchenActor },
  { acceptedDifferences, findings },
) {
  const gameCoverage =
    innTiming?.status === 'passed' && innTiming.gamePresentation.find((event) => event.id === id)
  const reforgeCoverage =
    innTiming?.status === 'passed' && innTiming.presentation.actors.find((event) => event.id === id)
  const innHold =
    gameCoverage &&
    reforgeCoverage &&
    gameCoverage.draws === renderedGame.length &&
    reforgeCoverage.draws === renderedReforge.length &&
    innTiming.holdSchedule.reduce((sum, event) => sum + event.draws, 0) === renderedReforge.length
  if (innHold)
    acceptedDifferences.push({
      type: 'causal-hold-attribution',
      id,
      reason:
        '按源等待、真实对白消费、运动/接管和完成后静止逐draw归因；两浏览器draw数量和人工输入耗时不作相等要求。',
      game: gameCoverage,
      reforge: reforgeCoverage,
      schedule: 'innTiming.holdSchedule',
    })
  if (kitchenCoverage)
    acceptedDifferences.push({
      type: 'causal-hold-attribution',
      id,
      reason:
        '003每次实际绘制绑定作者姿态、运动、等待、对白消费或真实脚本终结；保留所有原始draw与离场尾轮。',
      game: kitchenSource,
      reforge: kitchenActor,
      schedule: 'kitchenTiming.holdSchedule',
    })
  const storyCoverage =
    storyTiming?.status === 'passed' &&
    storyTiming.presentation.actors.find(
      (actor) => actor.id === id && actor.scene === scene && actor.draws === renderedReforge.length,
    ) &&
    storyTiming.gamePresentation.find(
      (actor) => actor.id === id && actor.draws === renderedGame.length,
    )
  if (storyCoverage)
    acceptedDifferences.push({
      type: 'causal-hold-attribution',
      id,
      reason:
        '完整来源链、计时/门控/移动义务和每次绘制均通过；此证明不豁免坐标、帧序列或其它差异。',
      schedule: 'storyTiming.holdSchedule',
    })
  if (holdIntent?.status !== 'passed' && !innHold && !kitchenCoverage && !storyCoverage)
    findings.push(...compareRenderedHolds(renderedGame, renderedReforge, id))
}

// Raw actor frames have engine-specific meanings (direction-local vs display index).
// Animation verdicts use only the actual draw records above and movement-bound draws.

function compareMoveDraws(
  {
    id,
    scene,
    gameTrace,
    reforgeTrace,
    renderedGame,
    renderedReforge,
    movement,
    otherMovement,
    alignedMoves,
  },
  { pageCycle, mountedRower, standing, routeProgress },
  { findings, acceptedDifferences },
) {
  const frameParity = movementFrameParity(gameTrace, reforgeTrace, id, scene, !alignedMoves)

  const matchesMoves = (orders, summary) =>
    JSON.stringify(orders) === JSON.stringify(summary.transitions.map((move) => move.order))
  const matchesVoyage = (orders) =>
    !frameParity.missing &&
    alignedMoves &&
    orders &&
    matchesMoves(orders.game, movement) &&
    matchesMoves(orders.reforge, otherMovement)
  const pageCycleMovement = matchesVoyage(pageCycle?.voyageMovements)
  const mountedFrameProgress =
    mountedRower?.entity === id &&
    mountedRower.gameDraws === renderedGame.length &&
    mountedRower.reforgeDraws === renderedReforge.length &&
    matchesVoyage(mountedRower.movements)
  if (pageCycleMovement && !frameParity.equal)
    acceptedDifferences.push({
      type: 'causal-voyage-page-cycle',
      id,
      reason: '双端逐步提交与完整页面原生帧均已核，载具步态沿用各自页面时钟的真实相位。',
      evidence: pageCycle.voyageMovements,
    })
  if (mountedFrameProgress && !frameParity.equal)
    acceptedDifferences.push({
      type: 'causal-mounted-rower-frame-progress',
      id,
      reason:
        '实际安装的划船语言、每个 effect/wait/run/draw、载具权威及精确移动均已核实；仅动画在不同实际时钟下的循环进度不同。',
      evidence: mountedRower,
    })
  if (frameParity.culled.length)
    acceptedDifferences.push({
      type: 'offscreen-movement-draw',
      id,
      reason:
        'Both exact committed positions are wholly outside their actual viewports; draw-call culling differs.',
      evidence: frameParity.culled,
    })
  if (frameParity.opportunities.length)
    acceptedDifferences.push({
      type: 'scene-exit-before-movement-draw',
      id,
      reason:
        '位移已提交，但旧场景在下一次完整世界绘制前已成功退出；只解除该次旧场景绘制义务，位置及演出帧语义仍单独检查。',
      evidence: frameParity.opportunities,
    })
  const standingFirstDraws = frameParity.reforge.flatMap((step, index) => {
    const overlay = standing.find((event) => event.order === step.renderOrder)
    return overlay &&
      frameParity.game[index]?.frame === overlay.suspendedFrame &&
      step.frame === overlay.frame &&
      JSON.stringify(step.position) === JSON.stringify(overlay.position)
      ? [{ index, ...overlay }]
      : []
  })
  const standingFrameEquivalent =
    !frameParity.missing &&
    !frameParity.equal &&
    frameParity.game.every(
      (_step, index) =>
        frameParity.equivalentSteps[index] ||
        standingFirstDraws.some((event) => event.index === index),
    )
  if (standingFrameEquivalent)
    acceptedDifferences.push({
      type: 'explicit-take-before-first-draw',
      id,
      reason:
        '同一实际帧先提交位移、后明确接管；首draw呈现最终站姿，不强行闪一次已被接管的抬脚帧。',
      evidence: standingFirstDraws,
    })
  if (
    (frameParity.missing || (!frameParity.equal && !standingFrameEquivalent)) &&
    !routeProgress &&
    !pageCycleMovement &&
    !mountedFrameProgress
  )
    findings.push({
      type: frameParity.missing ? 'evidence-gap' : 'actor-frame-sequence',
      id,
      field: 'movement-frame',
      game: frameParity.game,
      reforge: frameParity.reforge,
    })
}

export function compareNpcDraws(
  actor,
  timing,
  { approvedTerminal, routeProgress, kitchen },
  result,
) {
  const {
    id,
    scene,
    gameTrace,
    reforgeTrace,
    renderedGame,
    renderedReforge,
    movement,
    otherMovement,
    alignedMoves,
  } = actor
  const { innTiming, kitchenTiming, storyTiming } = timing
  const { kitchenCoverage } = kitchen
  const { acceptedDifferences, findings } = result
  const gameSource = renderEvidenceSource(renderedGame),
    reforgeSource = renderEvidenceSource(renderedReforge)
  if (
    !gameSource.observed ||
    !reforgeSource.observed ||
    gameSource.invalid.length ||
    reforgeSource.invalid.length
  )
    findings.push({
      type: 'evidence-gap',
      id,
      field: 'render-evidence-source',
      game: gameSource,
      reforge: reforgeSource,
    })
  const poseWindows = comparablePoseWindows(
    renderedGame,
    renderedReforge,
    movement.transitions,
    otherMovement.transitions,
    alignedMoves,
  )
  const terminalViewport = approvedOpeningTerminalViewport(
    approvedTerminal,
    { renders: renderedGame, worldRenders: gameTrace.worldRenders ?? [] },
    { renders: renderedReforge, worldRenders: reforgeTrace.worldRenders ?? [] },
  )
  if (approvedTerminal)
    poseWindows.push({
      kind: 'after-approved-terminal-arrival',
      ...(terminalViewport ? { terminalViewport } : {}),
      game: renderedGame.filter((event) => event.order >= approvedTerminal.game.endpointOrder),
      reforge: renderedReforge.filter(
        (event) => event.order >= approvedTerminal.reforge.endpointOrder,
      ),
    })
  const differentWindows = poseWindows.filter(
    (window) =>
      JSON.stringify(renderedPoseSequence(window.game, window.terminalViewport?.gameAnchor)) !==
      JSON.stringify(
        renderedPoseSequence(
          window.reforge,
          window.terminalViewport?.reforgeAnchor,
          window.terminalViewport?.reforgeCulledAnchor
            ? [window.terminalViewport.reforgeCulledAnchor]
            : [],
        ),
      ),
  )
  const standing =
    innTiming?.status === 'passed'
      ? innTiming.presentation.standingOverlays.filter((event) => event.id === id)
      : []
  const standingEquivalent =
    differentWindows.length &&
    standing.length &&
    differentWindows.every(
      (window) =>
        JSON.stringify(renderedPoseSequence(window.game)) ===
        JSON.stringify(renderedPoseSequence(window.reforge, undefined, standing)),
    )
  if (standingEquivalent)
    acceptedDifferences.push({
      type: 'explicit-take-standing-pose',
      id,
      reason: '明确接管期间原地站定，释放后保留原步态相位；除此逐帧序列相同。',
      evidence: standing,
    })
  const kitchenCycle =
    id === 'e62' &&
    kitchenCoverage &&
    kitchenTiming.sourceCycle &&
    kitchenTiming.automaticTake.status === 'passed'
  if (kitchenCycle)
    acceptedDifferences.push({
      type: 'causal-ambient-cycle',
      id,
      reason:
        '原版实际auto调用2/13拍与作者200/1300ms逐轮核验；明确接管冻结余时及全部实际draw已核，不要求不同对白/行路耗时拥有相同循环次数。',
      game: kitchenTiming.sourceCycle,
      reforge: kitchenTiming.automaticWaits.filter((e) => e.actor === id),
    })
  const stationaryCycle =
    storyTiming?.status === 'passed' &&
    storyTiming.stationaryCycles?.proved.find(
      (proof) => proof.entity === id && proof.scene === scene,
    )
  if (stationaryCycle)
    acceptedDifferences.push({
      type: 'causal-stationary-cycle',
      id,
      reason:
        '同primary初始状态、单visit自姿态语言、完整incoming writer census及实际control/effect/wait/draw均证明；不同正文耗时的合法循环采样次数不要求相等。',
      evidence: stationaryCycle,
    })
  const capturedCycle =
    storyTiming?.status === 'passed' &&
    storyTiming.capturedAmbient?.entity === id &&
    storyTiming.capturedAmbient.scene === scene &&
    storyTiming.capturedAmbient.gameDraws === renderedGame.length &&
    storyTiming.capturedAmbient.reforgeDraws === renderedReforge.length &&
    storyTiming.capturedAmbient
  if (capturedCycle)
    acceptedDifferences.push({
      type: 'causal-captured-ambient-cycle',
      id,
      reason:
        '独立前驱真实cycle/take/draw、保存字节、自身恢复姿态/余时、实际控制字与共同foreground setter/停auto已绑定；仅解释循环采样和冻结时保留自身相位。',
      evidence: capturedCycle,
    })
  const pageCycle =
    storyTiming?.status === 'passed' &&
    storyTiming.pageCycles?.proved.find(
      (proof) =>
        proof.entity === id &&
        proof.scene === scene &&
        proof.gameDraws === renderedGame.length &&
        proof.reforgeDraws === renderedReforge.length,
    )
  if (pageCycle)
    acceptedDifferences.push({
      type: 'causal-page-cycle-progress',
      id,
      reason:
        '纯自身primary帧循环与canonical页面动作、实际安装/选择/未暂停gate/advance及两轨完整draw已核；每个实际帧等于自身时钟预测，不复制Game对白全局冻结。',
      evidence: pageCycle,
    })
  if (
    differentWindows.length &&
    !standingEquivalent &&
    !kitchenCycle &&
    !stationaryCycle &&
    !routeProgress &&
    !capturedCycle &&
    !pageCycle
  )
    findings.push({
      type: 'actor-render-sequence',
      id,
      field: 'rendered-pose',
      game: renderedGame,
      reforge: renderedReforge,
      windows: differentWindows,
    })

  compareHoldTiming(actor, timing, kitchen, result)
  const mountedRower = storyTiming?.status === 'passed' && storyTiming.mountedRower
  compareMoveDraws(actor, { pageCycle, mountedRower, standing, routeProgress }, result)
}
