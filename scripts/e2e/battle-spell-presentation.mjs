import {
  BATTLE_FRAME_MS,
  EDGE_TOLERANCE_MS,
  enemyPose,
  firstNumberDraws,
  frameStamp,
  playerPose,
  samePosition,
  validFrameIndex,
} from './battle-rendered-frames.mjs'

// CLASSIC fight.c:4322–4324,3190–3245: four reaction/restore frames and a five-frame hold.
const PLAYER_CAST_RECOVERY_MS = 9 * BATTLE_FRAME_MS

export function compareSpellPaintOrder(frames, animations, expected, probe, fail) {
  const {
    actionIndex,
    skillId,
    effect,
    type,
    targetSide,
    targetSlot,
    points,
    x,
    y,
    layerOffset,
    fireFrames,
  } = probe
  const start = animations[actionIndex]
  const next = animations.slice(actionIndex + 1).find(Boolean)
  const drawn = start
    ? frames.filter(
        ({ seq, payload }) =>
          seq >= start.seq && (!next || seq < next.seq) && payload.magicOverlays?.length,
      )
    : []
  const observed = {
    actionIndex,
    skillId,
    effect,
    layerOffset,
    frames: drawn.length,
    first: drawn[0] && frameStamp(drawn[0]),
    last: drawn.length ? frameStamp(drawn.at(-1)) : undefined,
  }
  if (!drawn.length) {
    fail('integrity', 'spell-paint-draws-missing', observed)
    return observed
  }
  const partySlots =
    type === 'applyToParty'
      ? expected.actions[actionIndex].before.players.map(({ slot }) => slot)
      : []
  const frameIndices = new Set()
  for (const frame of drawn) {
    const { enemies, players, magicOverlays } = frame.payload
    if (partySlots.some((slot) => !playerPose(frame, slot))) {
      fail('business', 'spell-paint-party-recipient-missing', {
        ...observed,
        ...frameStamp(frame),
        partySlots,
        drawnSlots: players.map(({ slot }) => slot),
      })
      return observed
    }
    if (magicOverlays.some(({ spriteChunk }) => !validFrameIndex(spriteChunk))) {
      fail('integrity', 'spell-paint-resource-missing', {
        ...observed,
        ...frameStamp(frame),
        magicOverlays,
      })
      return observed
    }
    if (magicOverlays.some(({ spriteChunk }) => spriteChunk !== effect)) {
      fail('business', 'spell-paint-resource', { ...observed, ...frameStamp(frame), magicOverlays })
      return observed
    }
    const target =
      targetSide === 'player' ? playerPose(frame, targetSlot) : enemyPose(frame, targetSlot)
    const bases = points ?? (type === 'applyToParty' ? players : target ? [target] : [])
    const positions = magicOverlays.map((draw) => `${draw.x},${draw.y}`).sort()
    const expectedPositions = bases.map((base) => `${base.x + x},${base.y + y}`).sort()
    if (
      !expectedPositions.length ||
      positions.join(';') !== expectedPositions.join(';') ||
      magicOverlays.some((draw) => draw.frameIndex >= fireFrames)
    ) {
      fail('business', 'spell-paint-anchor', {
        ...observed,
        ...frameStamp(frame),
        magicOverlays,
        expectedPositions,
      })
      return observed
    }
    const fighters = [
      ...enemies.filter(({ fading }) => !fading).map((draw) => ({ side: 'enemy', ...draw })),
      ...players.map((draw) => ({ side: 'player', ...draw })),
    ]
    const orders = [...magicOverlays, ...fighters].map(({ paintOrder }) => paintOrder)
    if (orders.some((value) => !validFrameIndex(value)) || new Set(orders).size !== orders.length) {
      fail('integrity', 'spell-paint-orders-missing', {
        ...observed,
        ...frameStamp(frame),
        magicOverlays,
        fighters,
      })
      return observed
    }
    for (const draw of magicOverlays) {
      frameIndices.add(draw.frameIndex)
      const sortY = draw.y + layerOffset
      for (const fighter of fighters) {
        // CLASSIC sorts increasing Y plus layer offset, then decreasing X. Identical keys
        // do not specify an order. Compare actual writes after sorting, not the overlay list.
        const relative = sortY - fighter.y || fighter.x - draw.x
        if (
          relative !== 0 &&
          Math.sign(relative) !== Math.sign(draw.paintOrder - fighter.paintOrder)
        ) {
          fail('business', 'spell-paint-order', {
            ...observed,
            ...frameStamp(frame),
            draw,
            sortY,
            fighter,
          })
          return observed
        }
      }
    }
  }
  const renderedFireFrames = [...frameIndices].sort((a, b) => a - b)
  if (renderedFireFrames.length !== fireFrames)
    fail('business', 'spell-paint-frame-coverage', { ...observed, renderedFireFrames, fireFrames })
  return { ...observed, renderedFireFrames }
}

export function compareAllySpell(
  frames,
  animations,
  { actionIndex, targetSlot, offset, fireFrames },
  fail,
) {
  const start = animations[actionIndex]
  const next = animations.slice(actionIndex + 1).find(Boolean)
  const window =
    start && next && frames.filter((frame) => frame.seq >= start.seq && frame.seq < next.seq)
  const draws =
    window?.flatMap((frame) =>
      (frame.payload.magicOverlays ?? []).map((draw) => ({ frame, draw })),
    ) ?? []
  const first = draws[0]?.frame
  const last = draws.at(-1)?.frame
  const wrongAnchor = draws.find(({ frame, draw }) => {
    const target = playerPose(frame, targetSlot)
    return !target || draw.x !== target.x + offset.x || draw.y !== target.y + offset.y
  })
  const wrongPaintOrder = draws.find(({ frame, draw }) => {
    const playerOrder = playerPose(frame, targetSlot)?.paintOrder
    return (
      !Number.isSafeInteger(playerOrder) ||
      !Number.isSafeInteger(draw.paintOrder) ||
      draw.paintOrder <= playerOrder
    )
  })
  const brokenEffect =
    first &&
    last &&
    window.find(
      ({ seq, payload }) =>
        seq >= first.seq && seq <= last.seq && payload.magicOverlays?.length !== 1,
    )
  const frameIndices = draws.flatMap(({ draw }, index) =>
    index === 0 || draws[index - 1].draw.frameIndex !== draw.frameIndex ? [draw.frameIndex] : [],
  )
  const observed = {
    first: first && frameStamp(first),
    last: last && frameStamp(last),
    anchor: draws[0]?.draw,
    distinctFireFrames: frameIndices,
    wrongAnchor: wrongAnchor && { ...frameStamp(wrongAnchor.frame), draw: wrongAnchor.draw },
    wrongPaintOrder: wrongPaintOrder && {
      ...frameStamp(wrongPaintOrder.frame),
      playerOrder: playerPose(wrongPaintOrder.frame, targetSlot)?.paintOrder,
      overlayOrder: wrongPaintOrder.draw.paintOrder,
    },
    brokenEffect: brokenEffect && frameStamp(brokenEffect),
  }
  if (
    !first ||
    !last ||
    wrongAnchor ||
    brokenEffect ||
    frameIndices.length !== fireFrames ||
    frameIndices.some((frameIndex, index) => frameIndex !== index)
  )
    fail('business', 'ally-spell-rendered-overlay', observed)
  if (wrongPaintOrder) fail('business', 'ally-spell-paint-order', observed.wrongPaintOrder)

  let previousShift = 0
  const glow = []
  const wrongRecipient = window?.find((frame) =>
    frame.payload.players.some((player) => player.slot !== targetSlot && player.colorShift !== 0),
  )
  for (const frame of window ?? []) {
    const shift = playerPose(frame, targetSlot)?.colorShift
    if (shift === undefined || shift === previousShift) continue
    glow.push({ ...frameStamp(frame), shift })
    previousShift = shift
  }
  const expectedShifts = [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1, 0]
  const fromFirstShiftMs = glow.length ? glow.at(-1).clockMs - glow[0].clockMs : undefined
  const rest = {
    glow,
    fromFirstShiftMs,
    wrongRecipient: wrongRecipient && frameStamp(wrongRecipient),
    next: next && frameStamp(next),
  }
  if (
    wrongRecipient ||
    glow.length !== expectedShifts.length ||
    glow.some(({ shift }, index) => shift !== expectedShifts[index]) ||
    (last && glow[0]?.frame <= last.seq) ||
    Math.abs(fromFirstShiftMs - (expectedShifts.length - 1) * BATTLE_FRAME_MS) > BATTLE_FRAME_MS
  )
    fail('business', 'ally-spell-recipient-glow', rest)
  return { ...observed, ...rest }
}

export function compareStatusNotice(
  trace,
  frames,
  animations,
  { actionIndex, text, visible },
  fail,
) {
  const start = animations[actionIndex]
  const end =
    start && frames.find((frame) => frame.seq > start.seq && frame.payload.animation === null)
  const next = animations.slice(actionIndex + 1).find(Boolean)
  const matches = ({ payload }) =>
    payload.dialogue?.some(
      ({ active, slot, lines }) => active && slot === 'narration' && lines.includes(text),
    )
  const drawn = frames.filter(matches)
  if (!visible) {
    if (drawn.length)
      fail('business', 'unexpected-status-notice', { text, first: frameStamp(drawn[0]) })
    return
  }
  const first = drawn[0]
  const clear = first && frames.find((frame) => frame.seq > first.seq && !matches(frame))
  const durationMs = clear && clear.clockMs - first.clockMs
  const confirms = trace.presentations.filter(
    ({ kind, order }) =>
      kind === 'battle-dialogue-confirm' && order >= first?.order && order <= clear?.order,
  )
  const observed = {
    text,
    first: first && frameStamp(first),
    clear: clear && frameStamp(clear),
    durationMs,
  }
  if (
    !first ||
    !clear ||
    !end ||
    !next ||
    first.seq < end.seq ||
    clear.seq > next.seq ||
    drawn.some((frame) => frame.seq >= clear.seq || frame.payload.animation !== null) ||
    confirms.length > 0 ||
    Math.abs(durationMs - 1400) > EDGE_TOLERANCE_MS
  )
    fail('business', 'status-notice-rendered', observed)
  return observed
}

export function comparePlayerCastRecovery(frames, animations, expected, fail) {
  const actionIndex = expected.playerCastRecovery
  const action = expected.actions[actionIndex]
  const start = animations[actionIndex]
  const next = animations.slice(actionIndex + 1).find(Boolean)
  const slot = action.before.players.find(({ id }) => id === action.actorId)?.slot
  const base = frames.find(({ payload }) => payload.selecting && payload.turn === action.turn)
  const original = base && playerPose(base, slot)
  const window = start && next ? frames.filter(({ seq }) => seq >= start.seq && seq < next.seq) : []
  const lastFire = window.findLast(({ payload }) => payload.magicOverlays?.length)
  const afterFire = lastFire ? window.filter(({ seq }) => seq > lastFire.seq) : []
  const cleared = afterFire[0]
  const advanced = lastFire && playerPose(lastFire, slot)
  const atOriginalPose = (frame) => {
    const caster = playerPose(frame, slot)
    return (
      caster &&
      original &&
      samePosition(caster, original) &&
      caster.frameIndex === original.frameIndex
    )
  }
  const returned = afterFire.find(atOriginalPose)
  const damage = action.enemyDamage ?? []
  const births = firstNumberDraws(frames).flatMap(({ frame, number }) =>
    start &&
    next &&
    frame.seq >= start.seq &&
    frame.seq < next.seq &&
    number.side === 'enemy' &&
    number.tone === 'blue'
      ? [{ ...frameStamp(frame), ...number, targetPose: enemyPose(frame, number.slot) }]
      : [],
  )
  // Game can render the reaction before the next logical tick delivers its number.
  // A hit must still be drawn in the first reaction pose, at most one tick later.
  const recoveryStart = damage.length > 0 ? births[0] : cleared && frameStamp(cleared)
  const recoveryMs = returned && recoveryStart && returned.clockMs - recoveryStart.clockMs
  const observed = {
    actionIndex,
    actorId: action.actorId,
    skillId: action.skillId,
    start: start && frameStamp(start),
    lastFire: lastFire && frameStamp(lastFire),
    cleared: cleared && frameStamp(cleared),
    recoveryStart,
    returned: returned && frameStamp(returned),
    next: next && { ...frameStamp(next), actorId: next.payload.animation.actorId },
    recoveryMs,
    fromFireEndToNextMs: next && cleared && next.clockMs - cleared.clockMs,
    fromCastStartToNextMs: next && start && next.clockMs - start.clockMs,
  }
  if (
    !original ||
    advanced?.frameIndex !== 6 ||
    samePosition(original, advanced) ||
    !returned ||
    !recoveryStart ||
    afterFire.some((frame) => frame.seq > returned.seq && !atOriginalPose(frame)) ||
    afterFire.some((frame) => {
      const caster = playerPose(frame, slot)
      return (
        frame.seq < returned.seq &&
        (!samePosition(caster, advanced) || caster?.frameIndex !== advanced.frameIndex)
      )
    }) ||
    Math.abs(recoveryMs - PLAYER_CAST_RECOVERY_MS) > BATTLE_FRAME_MS
  )
    fail('business', 'player-cast-recovery-pose-and-duration', observed)

  const targetSlot = action.before.enemies.find((enemy) => enemy?.id === action.targetId)?.slot
  const targets =
    lastFire?.payload.enemies.filter(
      ({ slot: enemySlot }) => action.targetSide === 'enemy' || enemySlot === targetSlot,
    ) ?? []
  if (
    births.length !== damage.length ||
    births.some((draw, i) => {
      const target = targets[i]
      const firstReaction = cleared && target && enemyPose(cleared, target.slot)
      return (
        !target ||
        !firstReaction ||
        draw.frame < cleared.seq ||
        draw.clockMs - cleared.clockMs > BATTLE_FRAME_MS ||
        firstReaction.x !== target.x - 8 ||
        firstReaction.y !== target.y ||
        !samePosition(firstReaction, draw.targetPose) ||
        draw.slot !== target.slot ||
        draw.value !== damage[i] ||
        draw.right !== target.x + 6 ||
        draw.y + draw.age !== Math.max(target.y - 115, 10)
      )
    })
  )
    fail('business', 'player-cast-damage-at-fire-end', { ...observed, births, damage })
  return { ...observed, births }
}
