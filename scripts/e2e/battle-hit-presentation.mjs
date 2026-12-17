import { isCasualtySound } from './battle-audio-cues.mjs'
import { observePoisonRecovery } from './battle-casualty-presentation.mjs'
import {
  animationMatches,
  enemyPose,
  firstNumberDraws,
  frameStamp,
  indexedFighter,
  playerPose,
  samePosition,
  validFrameIndex,
} from './battle-rendered-frames.mjs'

const hasSpritePose = (draw, frameIndex, colorShift = 0) =>
  draw.frameIndex === frameIndex && draw.colorShift === colorShift
const atOffset = (draw, base, dx, dy) => draw.x === base.x + dx && draw.y === base.y + dy

export function enemyPhysicalMotion(frames, expected, animations, probe, fail, subject) {
  const actionIndex = probe?.actionIndex
  const action = expected.actions[actionIndex]
  if (
    !Number.isSafeInteger(actionIndex) ||
    action?.kind !== 'attack' ||
    action.actorSide !== 'enemy'
  ) {
    fail('oracle', `${subject}-pose-expectation`, { probe })
    return undefined
  }
  const target = action.before.players.find(({ id }) => id === action.targetId)
  const attacker = action.before.enemies.find((unit) => unit?.id === action.actorId)
  const start = animations[actionIndex]
  const next = animations.slice(actionIndex + 1).find(Boolean)
  const selection =
    start &&
    frames.findLast(
      (frame) =>
        frame.seq < start.seq && frame.payload.turn === action.turn && frame.payload.selecting,
    )
  const identity = {
    actionIndex,
    turn: action.turn,
    actorId: action.actorId,
    targetId: action.targetId,
  }
  if (!target || !attacker || !selection || !next) {
    fail('integrity', `${subject}-render-window-missing`, identity)
    return undefined
  }
  const visible = frames.filter((frame) => frame.seq >= start.seq && frame.seq < next.seq)
  const player = (frame) => playerPose(frame, target.slot)
  const foe = (frame) => enemyPose(frame, attacker.slot)
  const sample = (frame) =>
    frame && { ...frameStamp(frame), order: frame.order, player: player(frame), enemy: foe(frame) }
  const missing = [selection, ...visible].find(
    (frame) => !indexedFighter(player(frame)) || !indexedFighter(foe(frame)),
  )
  if (missing) {
    fail('integrity', `${subject}-fighter-pose-missing`, { ...identity, draw: sample(missing) })
    return undefined
  }
  const base = player(selection)
  // CLASSIC positions are relative to the target's feet (fight.c:5007–5125).
  const charge = visible.find((frame) => atOffset(foe(frame), base, -44, -16))
  const knockback =
    charge && visible.find((frame) => frame.seq > charge.seq && atOffset(player(frame), base, 8, 4))
  const returned =
    knockback &&
    visible.find((frame) => frame.seq > knockback.seq && samePosition(player(frame), base))
  const recoil =
    returned &&
    visible.find(
      (frame) =>
        frame.seq > knockback.seq &&
        frame.seq < returned.seq &&
        atOffset(player(frame), base, 10, 5),
    )
  const observed = {
    ...identity,
    home: sample(selection),
    charge: sample(charge),
    knockback: sample(knockback),
    recoil: sample(recoil),
    returned: sample(returned),
  }
  if (!charge || !knockback || !recoil || !returned) {
    fail('business', `${subject}-motion-edges`, observed)
    return undefined
  }
  const playerNumbers = firstNumberDraws(frames).filter(
    ({ number }) =>
      number.side === 'player' && number.slot === target.slot && number.tone === 'blue',
  )
  const numbers = playerNumbers.filter(
    ({ frame }) => frame.seq >= start.seq && frame.seq < next.seq,
  )
  return { action, target, start, next, observed, visible, player, sample, numbers, playerNumbers }
}

function guardMotion(frames, expected, animations, probe, fail) {
  if (![probe?.guardFrame, probe?.idleFrame].every(validFrameIndex)) {
    fail('oracle', 'guard-pose-expectation', { probe })
    return undefined
  }
  return enemyPhysicalMotion(frames, expected, animations, probe, fail, 'guard')
}

const DEFEND_CADENCE_SEGMENTS = [
  { key: 'commandToGuard', from: 'command', to: 'guard', rule: 'defend-command-to-guard-cadence' },
  { key: 'guardToEnemy', from: 'guard', to: 'enemyStart', rule: 'defend-guard-to-enemy-cadence' },
  {
    key: 'enemyToDamage',
    from: 'enemyStart',
    to: 'damage',
    rule: 'defend-enemy-to-damage-cadence',
  },
]

function compareDefendCadence(trace, frames, expected, motion, hit, fail) {
  const { action, player, sample, start, playerNumbers } = motion
  const { actionIndex, turn, actorId, targetId } = motion.observed
  const { cadenceMs: rangesMs, guardFrame } = expected.defendRecovery
  const identity = { actionIndex, turn, actorId, targetId }
  const defendActionIndex = actionIndex - 1
  const isDefend = (entry) =>
    entry?.turn === turn &&
    entry.actorId === targetId &&
    entry.actorSide === undefined &&
    entry.kind === 'defend' &&
    entry.targetId === null
  const validRange = (range) =>
    Array.isArray(range) &&
    range.length === 2 &&
    range.every((bound) => Number.isFinite(bound) && bound >= 0) &&
    range[0] <= range[1]
  if (
    !isDefend(expected.actions[defendActionIndex]) ||
    !DEFEND_CADENCE_SEGMENTS.every(({ key }) => validRange(rangesMs?.[key]))
  ) {
    fail('oracle', 'defend-cadence-expectation', { ...identity, rangesMs })
    return undefined
  }
  const commands = trace.commands?.filter(isDefend) ?? []
  const nativeDefend = trace.actions?.[defendActionIndex]
  if (
    commands.length !== 1 ||
    !isDefend(nativeDefend) ||
    nativeDefend.guard?.before !== false ||
    nativeDefend.guard.after !== true
  ) {
    fail('integrity', 'defend-cadence-native-defend-missing', {
      ...identity,
      defendActionIndex,
      commands: commands.length,
      nativeDefend,
    })
    return undefined
  }
  const beforeAttack = frames.filter(
    (frame) => frame.seq <= start.seq && frame.payload.turn === turn,
  )
  const missingPose = beforeAttack.find((frame) => !indexedFighter(player(frame)))
  if (missingPose) {
    fail('integrity', 'defend-cadence-pose-missing', { ...identity, draw: sample(missingPose) })
    return undefined
  }
  // Read the first guard draw even if it was premature or coincides with enemy motion.
  const guard = beforeAttack.find((frame) => player(frame).frameIndex === guardFrame)
  const event = ({ order, atMs, source, kind, actorId, turn }) => ({
    order,
    atMs,
    source,
    kind,
    actorId,
    turn,
  })
  const draw = (frame) => frame && { ...sample(frame), source: frame.source }
  const numberDraw = (entry) => entry && { ...draw(entry.frame), number: entry.number }
  const firstDamage = playerNumbers.find(
    ({ frame, number }) =>
      frame.order > commands[0].order &&
      frame.payload.turn === turn &&
      number.value === action.rawDamage,
  )
  // A later identical numeral must not replace an earlier first draw outside the impact window.
  if (firstDamage !== hit) {
    fail('business', 'defend-cadence-first-damage-draw', {
      ...identity,
      firstDraw: numberDraw(firstDamage),
      impactDraw: numberDraw(hit),
      charge: motion.observed.charge,
      knockback: motion.observed.knockback,
    })
    return undefined
  }
  const points = {
    command: event(commands[0]),
    nativeDefend: { ...event(nativeDefend), guard: nativeDefend.guard },
    guard: draw(guard),
    enemyStart: draw(start),
    damage: numberDraw(firstDamage),
  }
  const ordered = Object.values(points)
  if (
    ordered.some(
      (point) =>
        !Number.isSafeInteger(point?.order) ||
        point.order < 0 ||
        !Number.isFinite(point.atMs) ||
        point.atMs < 0,
    )
  ) {
    fail('integrity', 'defend-cadence-edges-missing', { ...identity, ...points })
    return undefined
  }
  if (ordered.some((point, index) => index > 0 && point.order <= ordered[index - 1].order)) {
    fail('business', 'defend-cadence-render-order', { ...identity, ...points })
    return undefined
  }
  if (ordered.some((point, index) => index > 0 && point.atMs < ordered[index - 1].atMs)) {
    fail('integrity', 'defend-cadence-clock-order', { ...identity, ...points })
    return undefined
  }
  const durationsMs = {}
  // Command, rule completion and actual paint all use the recorder clock for this comparison.
  for (const { key, from, to, rule } of DEFEND_CADENCE_SEGMENTS) {
    const actualMs = points[to].atMs - points[from].atMs
    const rangeMs = rangesMs[key]
    durationsMs[key] = actualMs
    if (actualMs < rangeMs[0] || actualMs > rangeMs[1])
      fail('business', rule, { ...identity, from: points[from], to: points[to], actualMs, rangeMs })
  }
  return { ...points, durationsMs, rangesMs }
}

export function compareDefendRecovery(trace, frames, expected, animations, fail) {
  const probe = expected.defendRecovery
  const motion = guardMotion(frames, expected, animations, probe, fail)
  if (!motion) return undefined
  const { action, target, observed, visible, player, sample, numbers } = motion
  const wantedRound = expected.rounds?.find(({ turn }) => turn === action.turn)
  if (!validFrameIndex(probe.hitFrame) || action.guard?.before !== true || !wantedRound) {
    fail('oracle', 'defend-recovery-expectation', { probe })
    return undefined
  }
  const round = trace.rounds?.find(({ turn }) => turn === action.turn)
  const waiting =
    round &&
    visible.filter((frame) => frame.seq >= observed.returned.frame && frame.order < round.order)
  if (!waiting?.length) {
    fail('integrity', 'defend-recovery-round-missing', observed)
    return undefined
  }
  const hit = numbers.find(
    ({ frame, number }) =>
      frame.seq >= observed.charge.frame &&
      frame.seq < observed.knockback.frame &&
      number.value === action.rawDamage,
  )
  const roundDamage =
    wantedRound.before.players[target.slot].hp - wantedRound.after.players[target.slot].hp
  const poison = numbers.find(
    ({ frame, number }) => frame.order > round.order && number.value === roundDamage,
  )
  const ready = visible.find(
    ({ order, payload }) =>
      order > round.order && payload.turn === action.turn + 1 && payload.selecting,
  )
  const feedback = observePoisonRecovery(visible, poison?.frame, ready, target.slot, {
    home: observed.returned.player,
    holdFrame: probe.guardFrame,
    recoveryFrame: probe.idleFrame,
  })
  const through = sample(waiting.at(-1))
  const result = {
    ...observed,
    hit: hit && { ...sample(hit.frame), number: hit.number },
    through,
    waitingFrames: waiting.length,
    round: { order: round.order, clockMs: round.clockMs },
    poison: poison && { ...sample(poison.frame), number: poison.number },
    poisonRecovery: { recovery: feedback.recovery, ready: feedback.ready, holdMs: feedback.holdMs },
  }
  if (
    !hasSpritePose(observed.charge.player, probe.guardFrame) ||
    !hit ||
    !hasSpritePose(player(hit.frame), probe.hitFrame, 6) ||
    ![observed.knockback, observed.recoil].every(({ player }) =>
      hasSpritePose(player, probe.hitFrame),
    )
  )
    fail('business', 'defend-hit-frame', {
      ...observed,
      hit: result.hit,
      expectedFrame: probe.hitFrame,
      expectedChargeFrame: probe.guardFrame,
    })
  const wrong = waiting.find((frame) => !hasSpritePose(player(frame), probe.guardFrame))
  if (wrong)
    fail('business', 'defend-recovery-frame', {
      ...observed,
      draw: sample(wrong),
      expectedFrame: probe.guardFrame,
    })
  if (!feedback.valid)
    fail('business', 'defend-round-poison-frame', {
      ...observed,
      poison: result.poison,
      ...result.poisonRecovery,
      wrong: feedback.wrong,
      expected: { holdFrame: probe.guardFrame, recoveryFrame: probe.idleFrame },
    })
  if (probe.cadenceMs !== undefined)
    result.cadence = compareDefendCadence(trace, frames, expected, motion, hit, fail)
  return result
}

export function compareAutomaticBlock(frames, expected, animations, fail) {
  const probe = expected.automaticBlock
  const motion = guardMotion(frames, expected, animations, probe, fail)
  if (!motion) return undefined
  const { action, observed, visible, player, sample, numbers } = motion
  if (action.blocked !== true || action.rawDamage !== 0 || action.guard?.before !== false) {
    fail('oracle', 'automatic-block-expectation', { probe })
    return undefined
  }
  const early = visible.find(
    (frame) => frame.seq < observed.charge.frame && !hasSpritePose(player(frame), probe.idleFrame),
  )
  if (early)
    fail('business', 'automatic-block-before-charge', {
      ...observed,
      draw: sample(early),
      expectedFrame: probe.idleFrame,
    })
  const guarding = visible.filter(
    (frame) => frame.seq >= observed.charge.frame && frame.seq < observed.returned.frame,
  )
  const wrong = guarding.find((frame) => !hasSpritePose(player(frame), probe.guardFrame))
  if (wrong)
    fail('business', 'automatic-block-guard-frame', {
      ...observed,
      draw: sample(wrong),
      expectedFrame: probe.guardFrame,
    })
  if (!hasSpritePose(observed.returned.player, probe.idleFrame))
    fail('business', 'automatic-block-recovery-frame', {
      ...observed,
      expectedFrame: probe.idleFrame,
    })
  const extra = numbers[0]
  if (extra)
    fail('business', 'automatic-block-damage-number', {
      ...observed,
      draw: sample(extra.frame),
      number: extra.number,
    })
  return { ...observed, through: sample(guarding.at(-1)), guardFrames: guarding.length }
}

export function comparePlayerCasualties(frames, expected, animations, fail) {
  const probes = expected.playerCasualties
  if (
    !Array.isArray(probes) ||
    !probes.length ||
    new Set(probes.map((probe) => probe?.actionIndex)).size !== probes.length
  ) {
    fail('oracle', 'player-casualty-expectation', { probes })
    return []
  }
  return probes.flatMap((probe) => {
    const motion = enemyPhysicalMotion(frames, expected, animations, probe, fail, 'player-casualty')
    if (!motion) return []
    const { action, target, start, next, observed, visible, player, sample, playerNumbers } = motion
    const { actionIndex, turn, targetId } = observed
    const { recoveryFrame, soundKind, survivorTurn = turn } = probe
    const dead = soundKind === 'player-death'
    const hpAfter = action.after.players[target.slot]?.hp
    const dyingThreshold = Math.min(100, Math.floor(target.maxHP / 5))
    if (
      !isCasualtySound(soundKind) ||
      !validFrameIndex(recoveryFrame) ||
      !(action.rawDamage > 0) ||
      target.hp - hpAfter !== action.rawDamage ||
      (dead
        ? hpAfter !== 0
        : target.hp < dyingThreshold || hpAfter <= 0 || hpAfter >= dyingThreshold)
    ) {
      fail('oracle', 'player-casualty-expectation', { probe, hpBefore: target.hp, hpAfter })
      return []
    }

    const first = playerNumbers.find(({ frame }) => frame.payload.turn === turn)
    const hit = first && { ...sample(first.frame), number: first.number }
    const finish = sample(visible.find((frame) => !animationMatches(frame, action)) ?? next)
    const nextDraw = { ...sample(next), animation: next.payload.animation }
    const afterReturn = visible.filter((frame) => frame.seq >= observed.returned.frame)
    if (dead) afterReturn.push(next)
    const nextSelection = afterReturn.find(
      ({ payload }) => payload.turn === turn + 1 && payload.selecting,
    )
    const wrong = afterReturn.find((frame) => {
      const draw = player(frame)
      return (
        !draw || !hasSpritePose(draw, recoveryFrame) || !samePosition(draw, observed.home.player)
      )
    })
    const result = {
      ...observed,
      soundKind,
      hpBefore: target.hp,
      hpAfter,
      hit,
      finish,
      next: nextDraw,
      nextSelection: sample(nextSelection),
      through: sample(afterReturn.at(-1)),
    }
    if (
      !hit ||
      hit.number.value !== action.rawDamage ||
      hit.frame < observed.charge.frame ||
      hit.frame >= observed.knockback.frame ||
      !animationMatches(first.frame, action) ||
      !hasSpritePose(hit.player, 4, 6) ||
      !samePosition(hit.player, observed.home.player) ||
      ![observed.knockback, observed.recoil].every(({ player }) => hasSpritePose(player, 4)) ||
      finish.frame <= observed.returned.frame ||
      !samePosition(observed.returned.enemy, observed.home.enemy)
    )
      fail('business', 'player-casualty-hit-frame', { ...result, rawDamage: action.rawDamage })
    if (wrong)
      fail('business', 'player-casualty-recovery-frame', {
        ...result,
        draw: sample(wrong),
        expectedFrame: recoveryFrame,
      })
    const intervening = visible.find(
      (frame) => frame.payload.animation && !animationMatches(frame, action),
    )
    if (dead) {
      const survivor = action.after.players.find(({ id }) => id === next.payload.animation.actorId)
      const deadAction = frames.find(
        (frame) => frame.seq > start.seq && frame.payload.animation?.actorId === targetId,
      )
      if (deadAction)
        fail('business', 'dead-player-animation', {
          actionIndex,
          targetId,
          draw: sample(deadAction),
        })
      if (
        !(survivor?.hp > 0) ||
        next.payload.turn !== survivorTurn ||
        (survivorTurn > turn && !nextSelection) ||
        intervening
      )
        fail('business', 'player-casualty-survivor-action', {
          ...result,
          intervening: sample(intervening),
        })
    } else if (intervening || !nextSelection)
      fail('business', 'player-casualty-next-selection', {
        ...result,
        intervening: sample(intervening),
      })
    return [result]
  })
}
