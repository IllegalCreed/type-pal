import { isDeepStrictEqual as equal } from 'node:util'

const facingOrder = ['down', 'left', 'up', 'right']
const isParty = (id) => id === 'party' || /^party-member-\d+$/u.test(id)
const partyFoot = (position, engine) =>
  engine === 'game' ? position : [16 * (position[0] - position[1]), 8 * (position[0] + position[1])]

function visiblePartyComposites(trace, presentation) {
  const scenes = trace.worldRenders
  const bound = new Map()
  let i = 0
  for (const frame of presentation.frames) {
    while (scenes[i + 1]?.atMs <= frame.atMs) i++
    const draw = scenes[i]
    const world = presentation.worlds[frame.world]
    const effects = frame.effects
    if (
      !draw ||
      !world ||
      !effects ||
      draw.atMs > frame.atMs ||
      world.scene !== draw.scene ||
      !frame.painted ||
      frame.cinematic ||
      effects.held ||
      effects.blackHold ||
      effects.battle ||
      effects.dither ||
      (presentation.engine === 'game' ? effects.paletteFade != null : effects.paletteFade > 0) ||
      presentation.ink[frame.ink]?.length ||
      presentation.dialogues[frame.dialogue]?.some(
        ({ lines, speaker, portrait }) => lines?.some(Boolean) || speaker || portrait != null,
      )
    )
      continue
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

/** The walk pose comes from the first real composite in the committed move's world tick. */
export function inspectRouteLeaderPaints(
  legs,
  trace,
  presentation,
  { threeFrameWalk = false, standingInputs } = {},
) {
  const engine = presentation.engine
  const tickKey = ({ scene, sceneVisit, tick }) => `${scene}/${sceneVisit}/${tick}`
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
  const findings = []
  const route = legs.map(({ phase, replay, inputPlan }) =>
    replay.steps.map((step, index) => {
      const move = moves.get(step.order)
      if (
        move?.scene !== step.scene ||
        move?.source !== step.source ||
        !Number.isSafeInteger(move?.sceneVisit) ||
        !Number.isSafeInteger(move?.tick)
      ) {
        findings.push({ issue: 'unbound-committed-step-clock', phase, index, order: step.order })
        return null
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
          findings.push({
            issue: 'committed-step-without-matching-leader-paint',
            phase,
            index,
            order: step.order,
          })
        return null
      }
      const { draw, frame, pose } = composited
      // A directional talk can render standing immediately after its actual trigger takes over.
      // The frame still proves the landing position and facing. It belongs to the script's pose.
      const standingClaim =
        lastStep &&
        inputPlan.completion.mode === 'dialogue' &&
        pose.facing === move.state?.facing &&
        pose.frame >= 0 &&
        pose.frame === facingOrder.indexOf(pose.facing) * 3
          ? triggerClaims.find(
              (claim) =>
                tickKey(claim) === tickKey(move) &&
                move.order < claim.order &&
                claim.order < draw.order,
            )
          : undefined
      return {
        position,
        facing: pose.facing,
        frame: pose.frame,
        paint: frame.id,
        tick: move.tick,
        sceneVisit: move.sceneVisit,
        ...(standingClaim && { triggerClaim: standingClaim.order }),
      }
    }),
  )
  if (threeFrameWalk) {
    for (const [index, poses] of route.entries()) {
      const { phase } = legs[index]
      const finding = walkCycleFinding(
        poses.map((pose) => (pose?.triggerClaim === undefined ? pose : null)),
        standingInputs?.[phase]?.input?.stepFrame,
      )
      if (finding) findings.push({ ...finding, phase, paint: poses[finding.step - 1]?.paint })
    }
  }
  return { route, findings }
}

/** Validate the original three-poses-per-direction cycle on consecutive movement ticks. */
export function walkCycleFinding(poses, standingPhase) {
  const cycle = [0, 1, 0, 2]
  let phases = []
  let previous
  for (const [index, pose] of poses.entries()) {
    if (!pose) {
      previous = undefined
      continue
    }
    const direction = facingOrder.indexOf(pose.facing)
    const adjacent =
      previous && previous.sceneVisit === pose.sceneVisit && previous.tick + 1 === pose.tick
    let possible = adjacent ? phases.map((step) => (step + 1) % cycle.length) : [0, 1, 2, 3]
    if (index === 0 && Number.isInteger(standingPhase))
      possible = [(standingPhase + 1) % cycle.length]
    phases = possible.filter((step) => direction >= 0 && direction * 3 + cycle[step] === pose.frame)
    if (!phases.length)
      return {
        issue: 'walk-pose-outside-native-cycle',
        step: index + 1,
        tick: pose.tick,
        facing: pose.facing,
        frame: pose.frame,
        expectedFrames: [...new Set(possible.map((step) => direction * 3 + cycle[step]))],
      }
    previous = pose
  }
  return null
}

export function inspectStoryWalkCycle(report, trace, presentation) {
  const legs = report.route.legs.filter(({ context }) => context === 'story')
  return inspectRouteLeaderPaints(legs, trace, presentation, { threeFrameWalk: true })
}

/** Retain the submitted directional stride through release until a new world beat or input edge.
 * Route commits, physical key edges, native sprite draws and the composited frame are independent
 * receipts. A route sampling the next position cannot attest to the paints between those inputs.
 */
export function inspectOrdinaryPlayerStride(report, trace, presentation) {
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
      } = ordinaryDirectionChange(trace.inputs, previous, next)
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
      const samples = (drawAtWorldTick.get(`${from.sceneVisit}/${from.tick}`) ?? [])
        .filter(
          ({ scene, order }) => scene === from.scene && order > from.order && order < down.order,
        )
        .flatMap(({ renderId }) => composites.get(renderId) ?? [])
      const anchor = samples.findLast(
        ({ draw, frame, party }) =>
          draw.order < up.order &&
          frame.atMs < up.atMs &&
          party.some(
            ({ id, position, facing }) =>
              id === 'party' &&
              equal(position, partyFoot(from.state.position, engine)) &&
              facing === from.state.facing,
          ),
      )
      const released = samples.filter(
        ({ draw, frame }) => draw.order > up.order && frame.atMs < down.atMs,
      )
      if (!released.length) continue
      const detail = {
        ...turn,
        keyupOrder: up.order,
        nextKeyOrder: down.order,
        baselineFrame: anchor?.frame.id,
        baselineDrawOrder: anchor?.draw.order,
      }
      if (!anchor) {
        const atCommit = released.filter(({ party }) =>
          party.some(
            ({ id, position, facing }) =>
              id === 'party' &&
              equal(position, partyFoot(from.state.position, engine)) &&
              facing === from.state.facing,
          ),
        )
        if (atCommit.length)
          findings.push({
            issue: 'unbound-player-stride-release-frame',
            ...detail,
            paints: atCommit.map(({ draw, frame }) => ({
              frame: frame.id,
              draw: draw.order,
              reason: 'baseline',
            })),
          })
        continue
      }
      const altered = []
      const unbound = []
      for (const { draw, frame, party } of released) {
        if (clockTick(anchor.draw) !== from.tick || clockTick(draw) !== from.tick) {
          unbound.push({ frame: frame.id, draw: draw.order, reason: 'clock' })
          continue
        }
        for (const before of anchor.party) {
          const after = party.find(({ id }) => id === before.id)
          if (!after || !equal(after.position, before.position) || after.facing !== before.facing)
            continue
          const a = spriteAt(anchor.draw, before.id)
          const b = spriteAt(draw, after.id)
          if (
            !actualSprite(a, before, resources, engine) ||
            !actualSprite(b, after, resources, engine)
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
