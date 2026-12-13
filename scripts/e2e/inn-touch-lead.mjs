import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { canonicalPosition } from './coordinate-evidence.mjs'
import { originalSpriteNumber, spriteResource } from './game-pose-semantics.mjs'
import { verifyStairEntry } from './landing-nudge-paint.mjs'
import { verifyNativeTouchCadence } from './native-touch-cadence.mjs'
import { renderedPoseEvidence } from './npc-transition-contract.mjs'
import { verifyOpeningDrawClocks } from './opening-hold-intent.mjs'
import { isDrawnSpriteFrame } from './ordinary-player-stride.mjs'
import { projectAuthoredFrame, spriteDefinition } from './story-pose-contract.mjs'

// Contacts accepted by each real route. The exit has a radius of one and its route lands at [101,58].
const kitchenDoor = { scene: 's001', actor: 18, ip: 235, foot: [101, 58] }
const upstairs = { scene: 's003', actor: 46, ip: 35655, foot: [130, 52], delta: [-10, -10] }
const downstairs = { scene: 's003', actor: 47, ip: 35682, foot: [122, 49], delta: [10, 10] }
const cases = {
  '003/story': [downstairs],
  '004/story': [kitchenDoor, upstairs, downstairs],
  '014/stairs': [downstairs, { ...upstairs, fromAunt: true }],
  '018/stairs': [upstairs],
}
const sourceOf = (game, fromAunt) =>
  fromAunt
    ? game
      ? 'commit:partyWalkTo'
      : 'commit:player.pos'
    : game
      ? 'commit:tickSceneInput'
      : 'commit:player.input'
const isParty = (event) => event.kind === 'actor' && event.id === 'party'
const op = (event) => event.occurrence?.command?.command
const inVisit = (one, two) => one.scene === two.scene && one.sceneVisit === two.sceneVisit
const signed = (word) => (word << 16) >> 16
const phaseFrame = (layout, facing, gait) =>
  projectAuthoredFrame(
    layout,
    facing,
    { gait, fixed: null, explicit: null, action: null },
    layout.framesPerDir * 4,
  )

function nativeClaim(event, game, scene, actor, ip) {
  return (
    event.scene === scene &&
    (game
      ? event.phase === 'command' &&
        event.channel === 'trigger' &&
        event.currentEventObjectId === actor &&
        event.ip === ip &&
        event.callStack?.length === 0
      : event.phase === 'run-started' &&
        event.author?.kind === 'entity-behavior' &&
        event.author.scene === scene &&
        event.author.entity === `e${actor}` &&
        event.author.channel === 'trigger' &&
        event.parentRunId === null)
  )
}

function only(rows, message) {
  assert.equal(rows.length, 1, message)
  return rows[0]
}

function expectPose(draw, state, proof, label) {
  const pose = proof.poses.get(draw.renderId)
  const expected = spriteDefinition(state.sprite === 2 ? 'li-xiaoyao' : state.sprite)
  assert(expected?.layout.kind === 'directional', `${label}: missing leader sprite layout`)
  const resource = proof.resources.get(pose?.frameResourceId)
  assert(
    inVisit(draw, pose ?? {}) &&
      pose.visible &&
      isDrawnSpriteFrame(pose, resource) &&
      resource.order < pose.order &&
      originalSpriteNumber(pose.assetId) === originalSpriteNumber(state.sprite) &&
      (proof.game || pose.resourceAssetId === spriteResource(state.sprite)),
    `${label}: missing actual leader bitmap at render ${draw.renderId}`,
  )
  assert.deepEqual(
    [pose.position, pose.facing],
    [canonicalPosition(state.position), state.facing],
    `${label}: wrong leader foot or facing at render ${draw.renderId}`,
  )
  return { layout: expected.layout, frame: pose.frame }
}

/** Older native field collectors expose the actual drawing of earlier strides without stepFrame. */
function landingGait(trace, land, proof, label) {
  assert(land.state.walking === true, `${label}: ordinary touchdown is already standing`)
  const recorded = land.before.stepFrame
  if (Number.isInteger(recorded)) {
    assert(recorded >= 0 && recorded < 4, `${label}: invalid recorded directional gait`)
    return (recorded + 1) % 4
  }
  let next = land
  let phases = [0, 1, 2, 3]
  let distance = 1
  const moves = proof.party.filter(
    (row) =>
      row.order < land.order &&
      inVisit(row, land) &&
      row.source === land.source &&
      row.before &&
      !equal(row.before.position, row.state.position),
  )
  for (const before of moves.toReversed()) {
    if (
      next.before.walking !== true ||
      before.tick !== next.tick - 1 ||
      !equal(before.state.position, next.before.position)
    )
      break
    const draw = trace.worldRenders.find(
      (row) => row.order > before.order && row.order < next.order,
    )
    assert(
      draw?.tick === before.tick && inVisit(draw, before),
      `${label}: missing actual incoming stride`,
    )
    const { layout, frame } = expectPose(draw, before.state, proof, label)
    phases = phases.filter(
      (phase) =>
        phaseFrame(layout, before.state.facing, (phase + 4 - (distance % 4)) % 4) === frame,
    )
    if (phases.length <= 1) break
    next = before
    distance++
  }
  assert.equal(phases.length, 1, `${label}: no independent incoming stride phase`)
  return phases[0]
}

function firstNudge(trace, claim, causes, spec, proof, label) {
  const game = proof.game
  const command = game
    ? causes.find(
        (row) => row.phase === 'command' && row.ip === spec.ip + 1 && row.command?.opcode === 0x6e,
      )
    : verifyStairEntry(claim, causes, proof.party)
  assert(command, `${label}: missing first authored stair command`)
  const raw = op(command)
  const delta = game ? command.command.operands.slice(0, 2).map(signed) : [raw.dx, raw.dy]
  assert.deepEqual(delta, spec.delta, `${label}: wrong first authored stair displacement`)
  const [x, y] = delta
  const point = [spec.foot[0] + x / 32 + y / 16, spec.foot[1] - x / 32 + y / 16]
  const nextCommand = causes.find((row) => row.phase === 'command' && row.order > command.order)
  const effect = only(
    proof.party.filter(
      (row) =>
        inVisit(claim, row) &&
        row.order > command.order &&
        row.order < (nextCommand?.order ?? Infinity) &&
        row.source === (game ? 'commit:applyRawOpcode' : 'commit:nudgeParty') &&
        equal(canonicalPosition(row.before?.position), spec.foot) &&
        !equal(row.before.position, row.state.position),
    ),
    `${label}: missing first native stair position commit`,
  )
  assert.deepEqual(
    canonicalPosition(effect.state.position),
    point,
    `${label}: wrong native stair landing`,
  )
  assert.equal(effect.state.facing, x < 0 ? 'left' : 'right', `${label}: wrong first stair heading`)
  const draw = trace.worldRenders.find((row) => row.order > effect.order)
  assert(
    draw?.tick === effect.tick && inVisit(claim, draw),
    `${label}: first stair movement was not drawn on its beat`,
  )
  return { command, effect, draw }
}

function firstKitchenTransfer(trace, claim, causes, game, label) {
  const command = causes.find(
    (row) =>
      row.phase === 'command' &&
      (game
        ? row.ip === 236 && row.command?.op === 'loadScene' && row.command.sceneId === 4
        : op(row)?.kind === 'loadScene' &&
          op(row).scene === 's003' &&
          op(row).transition?.kind === 'source'),
  )
  assert(command, `${label}: missing kitchen-to-hall load command`)
  const effect = only(
    causes.filter(
      (row) =>
        row.order > command.order &&
        (game
          ? row.phase === 'command' &&
            row.scene === 's003' &&
            row.ip === 237 &&
            row.command?.opcode === 0x50
          : row.phase === 'presentation-start' &&
            inVisit(row, claim) &&
            row.occurrence?.id === command.occurrence.id &&
            row.presentation?.kind === 'fade' &&
            row.presentation.from === 0 &&
            row.presentation.to === 1),
    ),
    `${label}: missing native kitchen fade start`,
  )
  if (game) {
    // The native Game palette opcode is observed. The world collector next observes the destination draw.
    const draw = trace.worldRenders.find((row) => row.order > effect.order)
    assert(
      draw?.scene === 's003' && !inVisit(claim, draw),
      `${label}: next native world paint after the kitchen fade is outside the destination`,
    )
    // Loading advances Game through a scene-index placeholder before the materialized visit.
    const arrived = trace.events.find(
      (row) =>
        row.kind === 'scene-lifecycle' &&
        row.phase === 'materialized' &&
        row.order > effect.order &&
        row.order < draw.order,
    )
    assert(
      arrived && inVisit(arrived, draw),
      `${label}: first hall paint is detached from materialization`,
    )
    return { command, effect, draw }
  }
  const tint = causes.find(
    (row) =>
      row.order > effect.order &&
      row.phase === 'presentation-draw' &&
      inVisit(row, claim) &&
      row.effectId === effect.effectId &&
      row.presentation?.value > 0,
  )
  const draw = tint && trace.worldRenders.findLast((row) => row.order < tint.order)
  assert(
    draw &&
      inVisit(draw, claim) &&
      draw.tick === effect.tick &&
      tint.tick === effect.tick &&
      draw.order > effect.order &&
      tint.presentation.color === 'black' &&
      /^rgba?\(0, 0, 0[,)]/u.test(tint.presentation.style) &&
      tint.clock?.frameId === draw.causalFrame?.frameId,
    `${label}: kitchen fade was not actually first drawn`,
  )
  return { command, effect, draw }
}

/** The RF run tap may precede publishing its actor snapshot within the advanced frame. */
function reforgeWorldTick(proof, row, clock, label) {
  const receipts = proof.cadence.get(clock?.frameId) ?? []
  const cadence = only(receipts, `${label}: missing unique native world cadence`)
  assert(
    cadence.order < row.order &&
      inVisit(cadence, row) &&
      equal(cadence.clock, clock) &&
      !clock.frozen &&
      !clock.stepping &&
      Number.isSafeInteger(cadence.after?.tick),
    `${label}: world beat detached from its active frame`,
  )
  return cadence
}

function verifyContact(trace, engine, spec, proof) {
  const { game, party } = proof
  const label = `${engine} ${spec.scene}/e${spec.actor}`
  const claim = only(
    trace.causes.filter((row) => nativeClaim(row, game, spec.scene, spec.actor, spec.ip)),
    `${label}: missing unique native touch run`,
  )
  const causes = trace.causes.filter((row) => row.runId === claim.runId && row.order >= claim.order)
  const landing = party.findLast(
    (row) =>
      row.order < claim.order &&
      inVisit(row, claim) &&
      row.source === sourceOf(game, spec.fromAunt) &&
      row.before &&
      equal(canonicalPosition(row.state.position), spec.foot) &&
      !equal(row.before.position, row.state.position),
  )
  assert(landing && Number.isSafeInteger(landing.tick), `${label}: missing actual touchdown`)
  if (spec.fromAunt) {
    const source = trace.causes.findLast(
      (row) =>
        row.order < landing.order &&
        inVisit(row, claim) &&
        nativeClaim(row, game, spec.scene, 48, 1810),
    )
    const release = trace.causes.find(
      (row) =>
        inVisit(row, claim) &&
        row.runId === source?.runId &&
        row.order > landing.order &&
        row.order < claim.order &&
        (game
          ? row.phase === 'command' &&
            row.currentEventObjectId === 48 &&
            row.ip === 1828 &&
            row.command?.op === 'end'
          : row.phase === 'run-ended' && row.resolved === true && row.aborted === false),
    )
    assert(
      source && source.runId !== claim.runId && release?.tick === landing.tick,
      `${label}: e48 did not release its actual scripted arrival`,
    )
  }
  const delay = spec.fromAunt ? 3 : 2
  const timing = spec.delta
    ? firstNudge(trace, claim, causes, spec, proof, label)
    : firstKitchenTransfer(trace, claim, causes, game, label)
  const { command, effect, draw } = timing
  const startCauses = [claim, command]
  if (!game)
    verifyOpeningDrawClocks(
      trace.causes,
      startCauses.map((row) => ({
        order: row.order,
        causalFrame: row.clock,
      })),
    )
  const startTicks = startCauses.map((row) => {
    if (game) return row.tick
    const cadence = reforgeWorldTick(proof, row, row.clock, label)
    assert(
      [cadence.before?.tick, cadence.after.tick].includes(row.tick),
      `${label}: emitted command tick is detached from its world commit`,
    )
    return cadence.after.tick
  })
  const sourceDraws = trace.worldRenders.filter(
    (row) => row.order > landing.order && row.order < effect.order,
  )
  verifyNativeTouchCadence({
    landing,
    delay,
    dispatch: { ...claim, tick: startTicks[0] },
    effects: [effect, { ...command, tick: startTicks[1] }],
    sourceDraws,
    label,
  })
  const interval = trace.worldRenders.filter(
    (row) => row.order > landing.order && row.order <= draw.order,
  )
  const previous = trace.worldRenders.findLast((row) => row.order < landing.order)
  assert(
    previous &&
      interval.every((row, index) => {
        const before = interval[index - 1] ?? previous
        return row.previousRenderId === before.renderId && row.renderId === before.renderId + 1
      }),
    `${label}: missing native world paint in the touch lead`,
  )
  verifyOpeningDrawClocks(trace.causes, interval)
  for (const row of interval) {
    const receipt = row.causalFrame
    assert(
      receipt.engine === engine &&
        (game
          ? receipt.frameId === row.tick
          : reforgeWorldTick(proof, row, receipt, label).after.tick === row.tick),
      `${label}: world beat detached from its actual draw clock`,
    )
  }
  const phase = spec.fromAunt ? null : landingGait(trace, landing, proof, label)
  for (const paint of sourceDraws) {
    const { layout, frame } = expectPose(paint, landing.state, proof, label)
    assert.equal(
      frame,
      phaseFrame(layout, landing.state.facing, phase),
      `${label}: wrong source touch stride at render ${paint.renderId}`,
    )
  }
  if (spec.delta) {
    const moved = effect.state
    const { layout, frame } = expectPose(draw, moved, proof, label)
    // Source e48 returns standing before the first e46 nudge, which begins on its first active foot.
    const firstGait = spec.fromAunt ? 1 : (phase + 1) % 4
    assert(moved.walking === true, `${label}: first stair movement is not walking`)
    if (moved.stepFrame !== undefined)
      assert.equal(moved.stepFrame, firstGait, `${label}: wrong first stair gait commit`)
    assert.equal(
      frame,
      phaseFrame(layout, moved.facing, firstGait),
      `${label}: wrong first stair stride at render ${draw.renderId}`,
    )
  }
  return {
    actor: `e${spec.actor}`,
    approach: spec.fromAunt ? 'scripted' : 'field',
    landing: { order: landing.order, tick: landing.tick },
    claim: {
      order: claim.order,
      tick: startTicks[0],
      recordedTick: claim.tick,
      runId: claim.runId,
      frame: claim.clock.frameId,
    },
    command: {
      order: command.order,
      tick: startTicks[1],
      recordedTick: command.tick,
      frame: command.clock.frameId,
    },
    firstEffect: { order: effect.order, tick: effect.tick },
    sourceDraws: sourceDraws.map(({ order, tick, renderId }) => ({ order, tick, renderId })),
    firstEffectDraw: { order: draw.order, tick: draw.tick, renderId: draw.renderId },
  }
}

/** Recompute native touch timing from the same trace used by the fragment comparator. */
export function verifyInnTouchLeads(trace, engine, fragment, mode = 'story') {
  const contacts = cases[`${fragment}/${mode}`]
  assert(contacts?.length, `undeclared inn touch case ${fragment}/${mode}`)
  assert(['game', 'reforge'].includes(engine))
  assert.equal(trace.overflow, false)
  assert.deepEqual(trace.errors, [])
  const proof = {
    game: engine === 'game',
    party: trace.events.filter(isParty),
    poses: new Map(renderedPoseEvidence(trace, 'party').map((row) => [row.renderId, row])),
    resources: new Map(trace.resources.map((row) => [row.order, row])),
    cadence: Map.groupBy(
      trace.causes.filter((row) => row.phase === 'cadence'),
      ({ clock }) => clock.frameId,
    ),
  }
  return contacts.map((contact) => verifyContact(trace, engine, contact, proof))
}
