import { isDeepStrictEqual as equal } from 'node:util'
import sprites from '../../projects/pal/content/sprites.json' with { type: 'json' }
import { suzhouEntry } from './suzhou-stage-entry.mjs'

const facingOrder = ['down', 'left', 'up', 'right']
const isParty = (id) => id === 'party' || /^party-member-\d+$/u.test(id)
const partyFoot = (position, engine) =>
  engine === 'game' ? position : [16 * (position[0] - position[1]), 8 * (position[0] + position[1])]

function exposesWorld(presentation, frame) {
  const { effects } = frame
  if (!frame.painted || frame.cinematic || !effects) return false
  if (effects.held || effects.blackHold || effects.battle || effects.dither) return false
  // Game uses null outside an active fade. Reforge stores a numeric amount.
  if (presentation.engine === 'game' ? effects.paletteFade != null : effects.paletteFade > 0)
    return false
  if (presentation.ink[frame.ink]?.length) return false
  return !presentation.dialogues[frame.dialogue]?.some(
    ({ lines, speaker, portrait }) => lines?.some(Boolean) || speaker || portrait != null,
  )
}

function visiblePartyComposites(trace, presentation) {
  const scenes = trace.worldRenders
  const bound = new Map()
  let i = 0
  for (const frame of presentation.frames) {
    while (scenes[i + 1]?.atMs <= frame.atMs) i++
    const draw = scenes[i]
    const world = presentation.worlds[frame.world]
    if (!draw || !world || draw.atMs > frame.atMs || world.scene !== draw.scene) continue
    if (!exposesWorld(presentation, frame)) continue
    const earlier = bound.get(draw.renderId)
    const entry = { draw, frame, party: world.cast.filter(({ id }) => isParty(id)) }
    if (earlier) earlier.push(entry)
    else bound.set(draw.renderId, [entry])
  }
  return bound
}

/** Bind a direction change to the two physical edges between its committed moves. */
export function ordinaryDirectionChange(inputs, previous, next) {
  const expected = [
    ['keyup', previous.key],
    ['keydown', next.key],
  ]
  const edges = inputs.filter(
    ({ order, repeat }) => !repeat && previous.order < order && order < next.order,
  )
  return {
    edges,
    expected,
    keydown: equal(
      edges.map(({ type, key }) => [type, key]),
      expected,
    )
      ? edges[1]
      : null,
  }
}

const matchesFrameGeometry = (resource, rect) =>
  resource?.kind === 'sprite-frame' && equal(rect?.slice(2), [resource.width, resource.height])

export function isDrawnSpriteFrame(pose, resource) {
  return (
    pose?.drawStatus === 'drawn' &&
    pose.frameSource === 'drawn' &&
    matchesFrameGeometry(resource, pose.geometry?.worldRect)
  )
}

function actualSprite(render, cast, resources, engine) {
  // Followers are recorded at their canvas blit, whereas the native actor tap also tracks
  // the independent leader. The calling comparators already verify the indexed sprite bytes.
  const resource = resources.get(cast.frameResourceId)
  if (cast.id !== 'party' && !render) return matchesFrameGeometry(resource, cast.rect)
  const state = render?.state
  return (
    isDrawnSpriteFrame(state, resource) &&
    (state.resourceAssetId ?? state.assetId) === cast.asset &&
    state.frame === cast.frame &&
    state.facing === cast.facing &&
    state.frameResourceId === cast.frameResourceId &&
    equal(state.geometry?.worldRect, cast.rect) &&
    equal(partyFoot(state.position, engine), cast.position) &&
    !state.fallback
  )
}

const tickKey = ({ scene, sceneVisit, tick }) => `${scene}/${sceneVisit}/${tick}`

function leaderEvidence(trace, presentation) {
  const battleEntries = presentation.frames.flatMap(({ atMs, effects }, index, frames) =>
    effects?.battle && !frames[index - 1]?.effects?.battle ? [atMs] : [],
  )
  const triggerClaims = (trace.causes ?? []).filter(
    ({ phase, timing, author }) =>
      phase === 'run-started' && timing === 'interactive' && author?.channel === 'trigger',
  )
  const paints = new Map()
  for (const frames of visiblePartyComposites(trace, presentation).values()) {
    for (const { draw, frame, party } of frames) {
      const pose = party.find(({ id }) => id === 'party')
      if (!pose) continue
      const key = tickKey(draw)
      const rows = paints.get(key) ?? []
      rows.push({ draw, frame, pose })
      if (!paints.has(key)) paints.set(key, rows)
    }
  }
  const moves = new Map(
    trace.events
      .filter(({ kind, id }) => kind === 'actor' && id === 'party')
      .map((row) => [row.order, row]),
  )
  return { engine: presentation.engine, moves, paints, battleEntries, triggerClaims, trace }
}

// Reforge may keep painting the committed stride until a touch turn completes,
// even though control and walking already read false. Only an observed,
// completed turn by this trigger before the first paint can settle that foot.
function settledTouch(trace, claim, move, draw) {
  if (
    claim.scope !== 'flow' ||
    !Number.isSafeInteger(claim.runId) ||
    !claim.author.entity ||
    claim.author.scene !== move.scene ||
    move.state.walking !== true
  )
    return false
  const during = (row) =>
    claim.order < row.order && row.order < draw.order && tickKey(row) === tickKey(move)
  const events = trace.events.filter(
    (e) => (e.kind === 'control' || (e.kind === 'actor' && e.id === 'party')) && during(e),
  )
  const [stop, control, ...repaints] = events
  if (
    events.length < 2 ||
    stop.kind !== 'actor' ||
    !['commit:refreshRuntimeProjection', 'before:render'].includes(stop.source) ||
    stop.before?.walking !== true ||
    stop.state?.walking !== false ||
    ![stop.before, stop.state].every(
      (state) => equal(state.position, move.state.position) && state.facing === move.state.facing,
    ) ||
    control.kind !== 'control' ||
    control.before !== true ||
    control.state !== false ||
    repaints.some(
      (e) =>
        e.kind !== 'actor' ||
        !['commit:refreshRuntimeProjection', 'before:render'].includes(e.source) ||
        !equal(e.before, stop.state) ||
        !equal(e.state, stop.state),
    )
  )
    return false
  const run = trace.causes.filter((c) => c.runId === claim.runId && during(c))
  const first = run.find((c) => c.phase === 'command')
  const command = first?.occurrence?.command?.command
  return (
    command?.kind === 'faceEntityToParty' &&
    command.target?.scene === move.scene &&
    command.target.entity === claim.author.entity &&
    Number.isSafeInteger(first.occurrence.id) &&
    run.some(
      (c) =>
        c.phase === 'leaf-completed' &&
        c.order > first.order &&
        c.order > control.order &&
        c.occurrence?.id === first.occurrence.id,
    )
  )
}

// PAL uses four world phases for both layouts. The transformed leader has
// four distinct poses. Bind that layout to the committed sprite and its
// physical draw, before inspecting the frame index or accepting a touch.
const transformed = sprites.filter((s) => ['sprite-512', 'sprite-534'].includes(s.id))
function stepLayout({ engine, trace }, move, draw, pose) {
  const game = engine === 'game'
  const variant = [512, 534].find(
    (n) =>
      move.state?.sprite === (game ? n : `sprite-${n}`) ||
      pose.asset === (game ? n : `sprite.pal.${n}`),
  )
  if (!variant) return 3
  const sprite = game ? variant : `sprite-${variant}`
  const asset = game ? variant : `sprite.pal.${variant}`
  const def = transformed.find((s) => s.id === `sprite-${variant}`)
  if (
    move.state?.sprite !== sprite ||
    pose.asset !== asset ||
    def?.asset !== `sprite.pal.${variant}` ||
    def.layout?.kind !== 'directional' ||
    def.layout.framesPerDir !== 4
  )
    return null
  // Continuous fragments have a bound handoff. Use its current party,
  // including any costume change, instead of the chapter's initial save.
  const { payload, order } = suzhouEntry(trace, game)
  if (order >= move.order) return null
  if (game) {
    const { partyMembers, PlayerRolesRuntime: roles } = payload.gs
    const lead = partyMembers[0]
    if (lead !== 1 || roles.rgwSpriteNum[lead] !== sprite || roles.rgwWalkFrames[lead] !== 4)
      return null
  } else {
    const lead = payload.world.party[0]
    if (lead?.id !== 'zhao-linger' || lead.appearance?.spriteId !== sprite) return null
  }
  const receipts = trace.events.filter(
    (e) =>
      e.kind === 'actor-render' &&
      e.id === 'party' &&
      e.sceneVisit === move.sceneVisit &&
      e.renderId <= draw.renderId &&
      draw.renderId <= (e.throughRenderId ?? e.renderId),
  )
  if (receipts.length !== 1 || receipts[0].state.assetId !== move.state.sprite) return null
  const resources = new Map(trace.resources.map((r) => [r.order, r]))
  return actualSprite(receipts[0], pose, resources, engine) ? 4 : null
}

function leaderLanding(evidence, { phase, replay, inputPlan }, index) {
  const { moves, paints, triggerClaims, battleEntries, engine } = evidence
  const step = replay.steps[index]
  const move = moves.get(step.order)
  if (
    move?.scene !== step.scene ||
    move?.source !== step.source ||
    !Number.isSafeInteger(move?.sceneVisit) ||
    !Number.isSafeInteger(move?.tick)
  ) {
    return { finding: { issue: 'unbound-committed-step-clock', phase, index, order: step.order } }
  }
  const position = partyFoot(step.to, engine)
  const nextOrder = replay.steps[index + 1]?.order ?? Infinity
  const lastStep = index === replay.steps.length - 1
  const battleAt = battleEntries.find((atMs) => atMs >= move.atMs) ?? Infinity
  const composited = paints
    .get(tickKey(move))
    ?.find(
      ({ draw, frame, pose }) =>
        draw.order > move.order &&
        draw.order < nextOrder &&
        frame.atMs < battleAt &&
        equal(pose.position, position),
    )
  if (!composited) {
    const cut =
      lastStep &&
      (step.scene !== inputPlan.completion.scene || inputPlan.completion.mode === 'dialogue')
    if (!cut)
      return {
        finding: {
          issue: 'committed-step-without-matching-leader-paint',
          phase,
          index,
          order: step.order,
        },
      }
    return { pose: null }
  }
  const { draw, frame, pose } = composited
  const framesPerDir = stepLayout(evidence, move, draw, pose)
  if (!framesPerDir)
    return { finding: { issue: 'unbound-leader-frame-layout', phase, index, order: step.order } }
  const stand = facingOrder.indexOf(move.state?.facing) * framesPerDir
  const dialogue = inputPlan.completion.mode === 'dialogue'
  const standingClaim =
    lastStep && stand >= 0
      ? triggerClaims.find(
          (claim) =>
            tickKey(claim) === tickKey(move) &&
            move.order < claim.order &&
            claim.order < draw.order &&
            (dialogue
              ? pose.facing === move.state.facing && pose.frame === stand
              : inputPlan.completion.mode === 'ready' &&
                settledTouch(evidence.trace, claim, move, draw)),
        )
      : undefined
  if (standingClaim && (pose.facing !== move.state.facing || pose.frame !== stand)) {
    return {
      finding: {
        issue: 'walk-pose-outside-native-cycle',
        step: index + 1,
        tick: move.tick,
        facing: pose.facing,
        frame: pose.frame,
        expectedFrames: [stand],
        phase,
        paint: frame.id,
      },
    }
  }
  return {
    pose: {
      position,
      facing: pose.facing,
      frame: pose.frame,
      ...(framesPerDir === 4 && { framesPerDir }),
      paint: frame.id,
      tick: move.tick,
      sceneVisit: move.sceneVisit,
      ...(standingClaim && { triggerClaim: standingClaim.order }),
    },
  }
}

/** The walk pose comes from the first real composite in the committed move's world tick. */
export function inspectRouteLeaderPaints(
  legs,
  trace,
  presentation,
  { threeFrameWalk = false, standingInputs, settledSteps } = {},
) {
  const evidence = leaderEvidence(trace, presentation)
  const findings = []
  const route = legs.map((leg) =>
    leg.replay.steps.map((_, index) => {
      const { pose, finding } = leaderLanding(evidence, leg, index)
      if (finding) findings.push(finding)
      return pose ?? null
    }),
  )
  if (threeFrameWalk) {
    for (const [index, poses] of route.entries()) {
      const { phase } = legs[index]
      const finding = walkCycleFinding(
        poses.map((pose, i) => {
          if (!pose || pose.triggerClaim !== undefined) return null
          return settledSteps?.has(legs[index].replay.steps[i].order)
            ? { ...pose, followsSettlement: true }
            : pose
        }),
        standingInputs?.[phase]?.input?.stepFrame,
      )
      if (finding) findings.push({ ...finding, phase, paint: poses[finding.step - 1]?.paint })
    }
  }
  return { route, findings }
}

/** Validate the native walk phases on consecutive movement ticks. */
export function walkCycleFinding(poses, standingPhase) {
  let phases = []
  let previous
  for (const [index, pose] of poses.entries()) {
    if (!pose) {
      previous = undefined
      continue
    }
    const framesPerDir = pose.framesPerDir ?? 3
    const cycle = framesPerDir === 4 ? [0, 1, 2, 3] : [0, 1, 0, 2]
    const direction = facingOrder.indexOf(pose.facing)
    const adjacent =
      previous && previous.sceneVisit === pose.sceneVisit && previous.tick + 1 === pose.tick
    let possible = adjacent ? phases.map((step) => (step + 1) % cycle.length) : [0, 1, 2, 3]
    // A directional encounter settles the foot once even if the battle
    // freezes the world tick. Preserve the phase through that interruption.
    if (adjacent && pose.followsSettlement)
      possible = phases.map((step) => (((step & 2) ^ 2) + 1) % cycle.length)
    if (index === 0 && Number.isInteger(standingPhase))
      possible = [(standingPhase + 1) % cycle.length]
    phases = possible.filter(
      (step) => direction >= 0 && direction * framesPerDir + cycle[step] === pose.frame,
    )
    if (!phases.length)
      return {
        issue: 'walk-pose-outside-native-cycle',
        step: index + 1,
        tick: pose.tick,
        facing: pose.facing,
        frame: pose.frame,
        expectedFrames: [
          ...new Set(possible.map((step) => direction * framesPerDir + cycle[step])),
        ],
      }
    previous = pose
  }
  return null
}

export function inspectStoryWalkCycle(report, trace, presentation, { settledSteps } = {}) {
  const legs = report.route.legs.filter(({ context }) => context === 'story')
  return inspectRouteLeaderPaints(legs, trace, presentation, { threeFrameWalk: true, settledSteps })
}

function strideEvidence(trace, presentation) {
  const engine = presentation.engine
  const source = engine === 'game' ? 'commit:tickSceneInput' : 'commit:player.input'
  const commits = new Map()
  const actorDraws = new Map()
  for (const event of trace.events) {
    if (!isParty(event.id)) continue
    if (event.kind === 'actor' && event.id === 'party' && event.source === source)
      commits.set(event.order, event)
    if (event.kind !== 'actor-render') continue
    const receipts = actorDraws.get(event.id) ?? []
    receipts.push(event)
    actorDraws.set(event.id, receipts)
  }
  const drawAtWorldTick = new Map()
  for (const draw of trace.worldRenders) {
    const key = `${draw.sceneVisit}/${draw.tick}`
    const samples = drawAtWorldTick.get(key) ?? []
    samples.push(draw)
    drawAtWorldTick.set(key, samples)
  }
  const refCadence = new Map(
    trace.causes
      .filter(({ phase }) => phase === 'cadence')
      .map(({ clock, after }) => [clock?.frameId, after?.tick]),
  )
  const clockTick = ({ causalFrame }) =>
    engine === 'game' ? causalFrame?.frameId : refCadence.get(causalFrame?.frameId)
  const composites = visiblePartyComposites(trace, presentation)
  const resources = new Map(trace.resources.map((resource) => [resource.order, resource]))
  const spriteAt = (draw, id) =>
    actorDraws
      .get(id)
      ?.findLast(
        ({ renderId, throughRenderId }) =>
          renderId <= draw.renderId && draw.renderId <= throughRenderId,
      )
  return { engine, commits, drawAtWorldTick, composites, clockTick, resources, spriteAt }
}

function releaseWindow({ engine, drawAtWorldTick, composites }, from, up, down) {
  const landing = partyFoot(from.state.position, engine)
  const atFoot = ({ party }) =>
    party.some(
      ({ id, position, facing }) =>
        id === 'party' && equal(position, landing) && facing === from.state.facing,
    )
  const samples = (drawAtWorldTick.get(`${from.sceneVisit}/${from.tick}`) ?? [])
    .filter(({ scene, order }) => scene === from.scene && order > from.order && order < down.order)
    .flatMap(({ renderId }) => composites.get(renderId) ?? [])
  const anchor = samples.findLast(
    (sample) => sample.draw.order < up.order && sample.frame.atMs < up.atMs && atFoot(sample),
  )
  const released = samples.filter(
    ({ draw, frame }) => draw.order > up.order && frame.atMs < down.atMs,
  )
  return { anchor, released, missingBaseline: anchor ? [] : released.filter(atFoot) }
}

function compareRelease({ engine, clockTick, resources, spriteAt }, anchor, released, tick) {
  const altered = []
  const unbound = []
  for (const { draw, frame, party } of released) {
    if (clockTick(anchor.draw) !== tick || clockTick(draw) !== tick) {
      unbound.push({ frame: frame.id, draw: draw.order, reason: 'clock' })
      continue
    }
    for (const before of anchor.party) {
      const after = party.find(({ id }) => id === before.id)
      if (!after || !equal(after.position, before.position) || after.facing !== before.facing)
        continue
      const beforeDraw = spriteAt(anchor.draw, before.id)
      const afterDraw = spriteAt(draw, after.id)
      if (
        !actualSprite(beforeDraw, before, resources, engine) ||
        !actualSprite(afterDraw, after, resources, engine)
      ) {
        unbound.push({ frame: frame.id, draw: draw.order, actor: after.id, reason: 'sprite' })
        continue
      }
      if (before.asset !== after.asset || before.frame === after.frame) continue
      altered.push({
        frame: frame.id,
        draw: draw.order,
        actor: after.id,
        facing: after.facing,
        foot: after.position,
        expected: before.frame,
        actual: after.frame,
      })
    }
  }
  return { altered, unbound }
}

/** Retain the submitted directional stride through release until a new world beat or input edge.
 * Route commits, physical key edges, native sprite draws and the composited frame are independent
 * receipts. A route sampling the next position cannot attest to the paints between those inputs.
 */
export function inspectOrdinaryPlayerStride(report, trace, presentation, { settlementEdges } = {}) {
  // The input ledger still binds each exact down/up pair to its own drawn
  // settlement. Only those receipts belong to the battle instead of the turn.
  const movementEdges = settlementEdges
    ? trace.inputs.filter((e) => !settlementEdges.has(e))
    : trace.inputs
  const evidence = strideEvidence(trace, presentation)
  const { commits } = evidence
  let turns = 0
  const windows = []
  const findings = []
  for (const { phase, context, replay } of report.route.legs) {
    if (context !== 'story') continue
    for (const [i, next] of replay.steps.entries()) {
      const previous = replay.steps[i - 1]
      if (!previous || previous.key === next.key) continue
      const from = commits.get(previous.order)
      const to = commits.get(next.order)
      if (!from || !to || from.sceneVisit !== to.sceneVisit || from.tick >= to.tick) continue
      const turn = {
        id: `${phase}/${from.order}`,
        phase,
        scene: from.scene,
        tick: from.tick,
        nextMoveTick: to.tick,
        moveOrder: from.order,
      }
      const {
        edges,
        expected,
        keydown: down,
      } = ordinaryDirectionChange(movementEdges, previous, next)
      if (!down) {
        findings.push({
          issue: 'unbound-player-stride-input-edges',
          ...turn,
          atMs: from.atMs,
          expected,
          actual: edges,
        })
        continue
      }
      const [up] = edges
      turns++
      const { anchor, released, missingBaseline } = releaseWindow(evidence, from, up, down)
      if (!released.length) continue
      const detail = {
        ...turn,
        keyupOrder: up.order,
        nextKeyOrder: down.order,
        baselineFrame: anchor?.frame.id,
        baselineDrawOrder: anchor?.draw.order,
      }
      if (!anchor) {
        if (missingBaseline.length)
          findings.push({
            issue: 'unbound-player-stride-release-frame',
            ...detail,
            paints: missingBaseline.map(({ draw, frame }) => ({
              frame: frame.id,
              draw: draw.order,
              reason: 'baseline',
            })),
          })
        continue
      }
      const { altered, unbound } = compareRelease(evidence, anchor, released, from.tick)
      windows.push({ ...detail, visible: released.length })
      if (unbound.length)
        findings.push({ issue: 'unbound-player-stride-release-frame', ...detail, paints: unbound })
      if (altered.length)
        findings.push({
          issue: 'player-stride-changed-before-world-beat',
          ...detail,
          paints: altered,
        })
    }
  }
  return { turns, windows, findings }
}
