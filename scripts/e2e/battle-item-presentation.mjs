import {
  BATTLE_FRAME_MS,
  EDGE_TOLERANCE_MS,
  firstNumberDraws,
  frameStamp,
  playerPose,
  samePosition,
} from './battle-rendered-frames.mjs'
export function compareThrowRecovery(frames, animations, probe, fail) {
  const { actionIndex, slot, targetSlot, damage, casterHeal, restFrame, entryFrame } = probe
  const start = animations[actionIndex]
  const next = animations.slice(actionIndex + 1).find(Boolean)
  const selection =
    start &&
    frames.find(
      (frame) =>
        frame.seq < start.seq &&
        frame.payload.selecting &&
        frame.payload.turn === start.payload.turn,
    )
  const home = selection && playerPose(selection, slot)
  const base = home && { ...home, frameIndex: restFrame ?? home.frameIndex }
  const hit =
    start &&
    next &&
    frames.find(
      (frame) =>
        frame.seq >= start.seq &&
        frame.seq < next.seq &&
        frame.payload.numbers.some(
          (number) =>
            number.side === 'enemy' &&
            number.slot === targetSlot &&
            number.tone === 'blue' &&
            number.value === damage,
        ),
    )
  const release = hit && playerPose(hit, slot)
  if (entryFrame !== undefined) {
    const arm =
      start &&
      hit &&
      frames.find(
        (frame) =>
          frame.seq >= start.seq &&
          frame.seq < hit.seq &&
          playerPose(frame, slot)?.frameIndex === 5,
      )
    const approach = arm
      ? frames
          .filter(({ seq }) => seq >= start.seq && seq < arm.seq)
          .map((frame) => playerPose(frame, slot))
      : []
    // CLASSIC walks four steps before the throwing stance replaces the entry frame.
    const moved = approach.filter((draw) => !samePosition(draw, home))
    const positions = [...new Set(moved.map((draw) => draw && `${draw.x},${draw.y}`))]
    const offsets = [
      [4, 2],
      [7, 3],
      [9, 4],
      [10, 4],
    ]
    if (
      home?.frameIndex !== entryFrame ||
      moved.some((draw) => draw?.frameIndex !== entryFrame) ||
      positions.join(';') !== offsets.map(([dx, dy]) => `${home.x - dx},${home.y - dy}`).join(';')
    )
      fail('business', 'throw-windup-preserves-entry-pose', {
        entryFrame,
        home,
        positions,
        approach,
      })
  }
  const holdsPose = (frame, expected) => {
    const actual = playerPose(frame, slot)
    return samePosition(actual, expected) && actual?.frameIndex === expected?.frameIndex
  }
  const recovery =
    hit && next && frames.filter((frame) => frame.seq >= hit.seq && frame.seq <= next.seq)
  const returned = base && recovery?.find((frame) => holdsPose(frame, base))
  const ended = hit && recovery?.find((frame) => frame.payload.animation?.kind !== 'throw')
  const heal =
    casterHeal === undefined
      ? undefined
      : firstNumberDraws(recovery ?? []).find(
          ({ number }) =>
            number.side === 'player' && number.tone === 'yellow' && number.slot === slot,
        )
  const beforeReturnMs = returned && returned.clockMs - hit.clockMs
  const afterReturnMs = returned && ended && ended.clockMs - returned.clockMs
  const beforeNextMs = ended && next && next.clockMs - ended.clockMs
  const wrongPose =
    returned &&
    recovery.find((frame) => !holdsPose(frame, frame.seq < returned.seq ? release : base))
  const reopened =
    ended &&
    next &&
    recovery.find(
      (frame) => frame.seq >= ended.seq && frame.seq < next.seq && frame.payload.animation !== null,
    )
  const expectedMs = 4 * BATTLE_FRAME_MS
  const observed = {
    hit: hit && frameStamp(hit),
    returned: returned && frameStamp(returned),
    ended: ended && frameStamp(ended),
    next: next && frameStamp(next),
    ...(heal ? { heal: { ...frameStamp(heal.frame), ...heal.number } } : {}),
    beforeReturnMs,
    afterReturnMs,
    beforeNextMs,
    wrongPose: wrongPose && { ...frameStamp(wrongPose), pose: playerPose(wrongPose, slot) },
    reopened: reopened && frameStamp(reopened),
  }
  if (
    !base ||
    !hit ||
    !returned ||
    !ended ||
    !next ||
    release?.frameIndex !== 6 ||
    samePosition(release, base) ||
    wrongPose ||
    reopened ||
    Math.abs(beforeReturnMs - expectedMs) > BATTLE_FRAME_MS / 2 ||
    Math.abs(afterReturnMs - expectedMs) > BATTLE_FRAME_MS / 2 ||
    beforeNextMs > EDGE_TOLERANCE_MS
  )
    fail('business', 'throw-recovery-render-window', observed)
  if (
    casterHeal !== undefined &&
    (!hit ||
      !heal ||
      heal.frame.seq !== hit.seq ||
      heal.number.value !== casterHeal ||
      heal.number.right !== release?.x + 6 ||
      heal.number.y + heal.number.age !== Math.max(10, release?.y - 75))
  )
    fail('business', 'throw-heal-at-release', observed)
  return observed
}

export function compareItemFeedback(frames, expected, animations, fail) {
  const { actionIndex, numbers, glowSlots } = expected.itemFeedback
  const action = expected.actions[actionIndex]
  const start = animations[actionIndex]
  const next = animations.slice(actionIndex + 1).find(Boolean)
  const casterSlot = action.before.players.find(({ id }) => id === action.actorId)?.slot
  const home =
    start &&
    frames.findLast(
      ({ seq, payload }) => seq < start.seq && payload.turn === action.turn && payload.selecting,
    )
  const casterHome = home && playerPose(home, casterSlot)
  const window = start && next ? frames.filter(({ seq }) => seq >= start.seq && seq < next.seq) : []
  const raised = window.find((frame) => {
    const caster = playerPose(frame, casterSlot)
    return caster && caster.frameIndex === 5 && !samePosition(caster, casterHome)
  })
  const drawn = firstNumberDraws(frames).filter(
    ({ frame, number }) =>
      start && next && frame.seq >= start.seq && frame.seq < next.seq && number.side === 'player',
  )
  const shown = drawn[0]?.frame
  const colored = ({ payload }) => payload.players.filter((player) => player.colorShift > 0)
  const peak = window.find((frame) => {
    const glows = colored(frame)
    return (
      glows.length === glowSlots.length &&
      glowSlots.every((slot) =>
        glows.some((player) => player.slot === slot && player.colorShift === 6),
      )
    )
  })
  const extraGlow = window.find((frame) =>
    colored(frame).some(({ slot }) => !glowSlots.includes(slot)),
  )
  const fromRaiseToNumberMs = raised && shown && shown.clockMs - raised.clockMs
  const fromNumberToNextMs = shown && next && next.clockMs - shown.clockMs
  const observed = {
    actionIndex,
    raised: raised && frameStamp(raised),
    peak: peak && frameStamp(peak),
    numberFrame: shown && frameStamp(shown),
    extraGlow: extraGlow && {
      ...frameStamp(extraGlow),
      slots: colored(extraGlow).map(({ slot }) => slot),
    },
    numbers: drawn.map(({ frame, number }) => ({
      ...frameStamp(frame),
      ...number,
      target: playerPose(frame, number.slot),
    })),
    fromRaiseToNumberMs,
    fromNumberToNextMs,
  }
  if (!peak || extraGlow || (shown && peak.seq >= shown.seq))
    fail('business', 'item-glow-targets', observed)
  if (
    !shown ||
    !casterHome ||
    !samePosition(playerPose(shown, casterSlot), casterHome) ||
    drawn.length !== numbers.length ||
    numbers.some(({ slot, value, tone, restFrame }) => {
      const draw = drawn.find(({ number }) => number.slot === slot && number.tone === tone)
      const target = home && playerPose(home, slot)
      const actual = draw && playerPose(draw.frame, slot)
      return (
        !draw ||
        !target ||
        draw.frame.seq !== shown.seq ||
        draw.number.value !== value ||
        draw.number.right !== target.x + 6 ||
        draw.number.y + draw.number.age !== Math.max(10, target.y - (tone === 'cyan' ? 67 : 75)) ||
        !samePosition(actual, target) ||
        actual?.colorShift !== 0 ||
        (restFrame !== undefined && actual?.frameIndex !== restFrame)
      )
    })
  )
    fail('business', 'item-stat-change-at-return', observed)
  // Compare from the raised pose. The approved six-step Reforge approach precedes it.
  if (
    !Number.isFinite(fromRaiseToNumberMs) ||
    Math.abs(fromRaiseToNumberMs - 13 * BATTLE_FRAME_MS) > BATTLE_FRAME_MS ||
    !Number.isFinite(fromNumberToNextMs) ||
    fromNumberToNextMs < 8 * BATTLE_FRAME_MS - BATTLE_FRAME_MS / 2 ||
    fromNumberToNextMs > 8 * BATTLE_FRAME_MS + EDGE_TOLERANCE_MS
  )
    fail('business', 'item-recovery-cadence', observed)
  return observed
}
