import { compareAudioCues } from './battle-audio-cues.mjs'
import {
  compareCasualtyDialogue,
  compareMagicCasualty,
  comparePoisonCasualty,
} from './battle-casualty-presentation.mjs'
import { compareEnemyCast, matchesEnemyCastPlan } from './battle-enemy-cast-presentation.mjs'
import {
  compareAutomaticBlock,
  compareDefendRecovery,
  comparePlayerCasualties,
  enemyPhysicalMotion,
} from './battle-hit-presentation.mjs'
import { compareItemFeedback, compareThrowRecovery } from './battle-item-presentation.mjs'
import {
  animationMatches,
  BATTLE_FRAME_MS,
  EDGE_TOLERANCE_MS,
  enemyPose,
  firstNumberDraws,
  frameStamp,
  playerPose,
  samePosition,
  validBattleFrames,
} from './battle-rendered-frames.mjs'
import {
  compareAllySpell,
  comparePlayerCastRecovery,
  compareSpellPaintOrder,
  compareStatusNotice,
} from './battle-spell-presentation.mjs'

export { firstNumberDraws }

const DEATH_FADE_MS = 72 * 16
// CLASSIC fight.c waits eight battle frames (battle.h: 40 ms per frame) after displaying changes.
const ROUND_FEEDBACK_MS = 8 * BATTLE_FRAME_MS
const position = ({ slot, x, y }) => ({ slot, x, y })
const byte = (value) => Number.isInteger(value) && value >= 0 && value <= 255
const validChannels = (values, count) =>
  Array.isArray(values) && values.length === count && values.every(byte)
const equalChannels = (left, right) => left.every((value, i) => value === right[i])

function comparePortraitSamples(frames, scenario, engine, fail) {
  const expected = scenario.expected.portraitSamples
  const probe = scenario.portraitProbe
  const size = scenario.expected.portraitSize
  if (
    !Array.isArray(expected) ||
    !expected.length ||
    !Number.isInteger(probe?.slot) ||
    !Array.isArray(probe?.points) ||
    !probe.points.length ||
    !Array.isArray(size) ||
    size.length !== 2 ||
    !size.every((value) => Number.isInteger(value) && value > 0) ||
    !expected.every(
      (entry) =>
        Number.isInteger(entry?.turn) &&
        entry.turn > 0 &&
        Number.isInteger(entry.hp) &&
        entry.hp >= 0 &&
        Array.isArray(entry.rgbs) &&
        entry.rgbs.length === probe.points.length &&
        entry.rgbs.every((rgb) => rgb === null || validChannels(rgb, 3)),
    )
  ) {
    fail('oracle', 'portrait-expectation')
    return []
  }
  const observed = frames.filter(({ payload }) => payload.portrait !== undefined)
  if (observed.length !== expected.length)
    fail('integrity', 'portrait-sample-count', {
      expected: expected.length,
      actual: observed.length,
    })
  const source = engine === 'game' ? 'game:blitPortrait' : 'reforge:drawPlayerInfoBox'
  const pixel = (value) =>
    validChannels(value?.rgba, 4) &&
    (engine === 'game' ? byte(value.index) : value.index === undefined)
  return observed.flatMap((frame, i) => {
    const { portrait, turn, selecting, panels } = frame.payload
    const frameAt = frameStamp(frame)
    if (
      portrait?.source !== source ||
      !Number.isInteger(portrait.x) ||
      !Number.isInteger(portrait.y) ||
      !Array.isArray(portrait.samples) ||
      portrait.samples.length !== probe.points.length ||
      !portrait.samples.every(
        (entry, j) =>
          entry?.x === probe.points[j].x &&
          entry.y === probe.points[j].y &&
          pixel(entry.before) &&
          pixel(entry.after),
      ) ||
      !selecting ||
      !panels.includes(portrait.slot)
    ) {
      fail('integrity', 'portrait-native-pixels', { ...frameAt, turn, portrait })
      return []
    }
    const drawn = { ...frameAt, turn, ...portrait }
    const wanted = expected[i]
    if (!wanted) return [drawn]
    if (
      turn !== wanted.turn ||
      portrait.hp !== wanted.hp ||
      portrait.slot !== probe.slot ||
      portrait.width !== size[0] ||
      portrait.height !== size[1]
    )
      fail('business', 'portrait-selection-state', {
        ...frameAt,
        turn,
        hp: portrait.hp,
        slot: portrait.slot,
        size: [portrait.width, portrait.height],
        expected: { turn: wanted.turn, hp: wanted.hp, slot: probe.slot, size },
      })
    const palette = [],
      transparent = []
    for (const [j, sample] of portrait.samples.entries()) {
      const rgb = wanted.rgbs[j]
      const facts = { ...sample, logicalX: portrait.x + sample.x, logicalY: portrait.y + sample.y }
      if (rgb === null) {
        if (
          !equalChannels(sample.before.rgba, sample.after.rgba) ||
          sample.before.index !== sample.after.index
        )
          transparent.push(facts)
      } else if (!equalChannels([...rgb, 255], sample.after.rgba)) {
        palette.push({ ...facts, expected: [...rgb, 255] })
      }
    }
    if (palette.length)
      fail('business', 'portrait-palette', { ...frameAt, turn, hp: portrait.hp, samples: palette })
    if (transparent.length)
      fail('business', 'portrait-transparent-pixel', {
        ...frameAt,
        turn,
        hp: portrait.hp,
        samples: transparent,
      })
    return [drawn]
  })
}

function comparePoisonRoundEnds(trace, frames, scenario, playerCount, fail) {
  const missingId = frames.find(({ payload }) =>
    payload.numbers.some(({ numberId }) => numberId === undefined),
  )
  if (missingId) {
    fail('integrity', 'round-end-number-identity', frameStamp(missingId))
    return []
  }
  const numbers = firstNumberDraws(frames)
  return scenario.expected.rounds.flatMap((expected) => {
    const { turn } = expected
    const round = trace.rounds?.find((entry) => entry.turn === turn)
    const boundary = {
      turn,
      order: round?.order,
      clockMs: round?.clockMs,
      atMs: round?.atMs,
      source: round?.source,
    }
    if (!Number.isFinite(boundary.clockMs) || boundary.clockMs < 0) {
      fail('integrity', 'round-end-clock-missing', boundary)
      return []
    }
    const next = frames.find(
      ({ order, payload }) =>
        order > round.order && payload.turn === turn + 1 && payload.panels.length > 0,
    )
    const selection = next && { ...frameStamp(next), slots: next.payload.panels }
    if (!next?.payload.selecting || next.payload.panels.length !== playerCount) {
      fail('integrity', 'round-end-selection-frame-missing', { ...boundary, selection })
      return []
    }
    const hpBefore = expected.before.players[0].hp
    const hpAfter = expected.after.players[0].hp
    const lostHp = hpBefore - hpAfter
    const draws = numbers
      .filter(({ frame }) => frame.order > round.order && frame.order <= next.order)
      .map(({ frame, number }) => ({ ...frameStamp(frame), ...number }))
    const draw = draws[0]
    const observed = { ...boundary, hpBefore, hpAfter, selection, draws }
    if (
      lostHp > 0
        ? draws.length !== 1 ||
          draw.tone !== 'blue' ||
          draw.side !== 'player' ||
          draw.slot !== 0 ||
          draw.value !== lostHp
        : draws.length !== 0
    ) {
      fail('business', 'round-end-number', observed)
      return [observed]
    }
    if ((draw?.clockMs ?? selection.clockMs) < boundary.clockMs) {
      fail('integrity', 'round-end-clock-order', observed)
      return [observed]
    }
    // The first number and next HUD are sampled at draw time, with up to one tick per edge.
    const delayMs = selection.clockMs - (draw?.clockMs ?? boundary.clockMs)
    const rangeMs = draw
      ? [ROUND_FEEDBACK_MS - BATTLE_FRAME_MS, ROUND_FEEDBACK_MS + EDGE_TOLERANCE_MS]
      : [0, EDGE_TOLERANCE_MS]
    const timing = { ...observed, delayMs, rangeMs }
    if (delayMs < rangeMs[0]) fail('business', 'round-end-selection-early', timing)
    if (delayMs > rangeMs[1]) fail('business', 'round-end-selection-delay', timing)
    return [timing]
  })
}

function checkVictoryPages(frames, { start, terminal }, fail) {
  const pages = frames.filter(({ payload }) => payload.settlement !== null)
  const first = pages[0]
  if (!first) {
    fail('integrity', 'settlement-draw-missing')
    return undefined
  }
  const outsideVictory = pages.find(({ payload }) => payload.phase !== 'won' || payload.selecting)
  if (outsideVictory)
    fail('business', 'settlement-draw-phase', {
      ...frameStamp(outsideVictory),
      phase: outsideVictory.payload.phase,
      page: outsideVictory.payload.settlement,
    })
  // Both engines present positive experience before level-ups and newly learned spells.
  // A zero-EXP battle need not have a reward page (SDLPal PAL_BattleWon).
  const gainedExperience = terminal?.after.players.some((player) => {
    const prior = start.players.find(({ id }) => id === player.id)
    return prior && (player.exp > prior.exp || player.level > prior.level)
  })
  if (gainedExperience && first.payload.settlement !== 'exp-cash')
    fail('business', 'settlement-reward-page', {
      ...frameStamp(first),
      page: first.payload.settlement,
    })
  return first
}

/** Judge rendered output from the normal battle independently of logical action timestamps. */
export function validateBattlePresentation(trace, scenario) {
  const frames = Array.isArray(trace?.presentations)
    ? trace.presentations.filter((entry) => entry?.kind === 'battle-frame')
    : []
  const playerCount = scenario.expected.start.players.length
  const findings = [],
    deaths = [],
    heals = []
  let portraits, roundEnds, audio, defendRecovery, automaticBlock, playerCasualties
  let casualtyDialogue, magicCasualties, poisonCasualties
  let statusNotice,
    throwRecovery,
    itemFeedback,
    allySpellPresentation,
    spellPaintOrder,
    playerCastRecovery,
    enemyCasts
  const fail = (domain, rule, facts) => findings.push({ domain, rule, ...facts })
  const result = () => ({
    status: findings.length ? 'rejected' : 'passed',
    engine: trace?.engine,
    frames: frames.length,
    deaths,
    heals,
    ...(portraits === undefined ? {} : { portraits }),
    ...(roundEnds === undefined ? {} : { roundEnds }),
    ...(audio === undefined ? {} : { audio }),
    ...(defendRecovery === undefined ? {} : { defendRecovery }),
    ...(automaticBlock === undefined ? {} : { automaticBlock }),
    ...(playerCasualties === undefined ? {} : { playerCasualties }),
    ...(casualtyDialogue === undefined ? {} : { casualtyDialogue }),
    ...(magicCasualties === undefined ? {} : { magicCasualties }),
    ...(poisonCasualties === undefined ? {} : { poisonCasualties }),
    ...(statusNotice === undefined ? {} : { statusNotice }),
    ...(throwRecovery === undefined ? {} : { throwRecovery }),
    ...(itemFeedback === undefined ? {} : { itemFeedback }),
    ...(allySpellPresentation === undefined ? {} : { allySpellPresentation }),
    ...(spellPaintOrder === undefined ? {} : { spellPaintOrder }),
    ...(playerCastRecovery === undefined ? {} : { playerCastRecovery }),
    ...(enemyCasts === undefined ? {} : { enemyCasts }),
    findings,
  })
  if (!validBattleFrames(frames, trace?.engine, playerCount)) {
    fail('integrity', 'rendered-frame-stream', { count: frames.length })
    return result()
  }

  if (!matchesEnemyCastPlan(scenario.expected)) {
    fail('oracle', 'enemy-cast-expectation', { probes: scenario.expected.enemyCasts })
    return result()
  }

  const ready = frames.find(({ payload }) => payload.selecting)
  if (!ready) fail('integrity', 'selection-frame-missing')
  const extraHud =
    frames.find(({ payload }) => payload.panels.length && payload.phase === 'performAction') ??
    frames.find(({ payload }) => payload.panels.length && payload.phase !== 'selectAction')
  if (extraHud)
    fail('business', 'hud-visible-outside-selection', {
      ...frameStamp(extraHud),
      phase: extraHud.payload.phase,
      slots: extraHud.payload.panels,
    })
  const missingHud = frames.find(
    ({ payload }) => payload.selecting && payload.panels.length !== playerCount,
  )
  if (missingHud)
    fail('business', 'hud-missing-during-selection', {
      ...frameStamp(missingHud),
      slots: missingHud.payload.panels,
    })
  if (scenario.expected.portraitSamples !== undefined)
    portraits = comparePortraitSamples(frames, scenario, trace.engine, fail)
  if (scenario.id === 'equivalent-poison')
    roundEnds = comparePoisonRoundEnds(trace, frames, scenario, playerCount, fail)

  const settlement = checkVictoryPages(frames, scenario.expected, fail)
  const animations = scenario.expected.actions.map((action) =>
    ['defend', 'pass'].includes(action.kind)
      ? null
      : frames.find((frame) => animationMatches(frame, action)),
  )
  if (scenario.expected.throwRecovery)
    throwRecovery = compareThrowRecovery(frames, animations, scenario.expected.throwRecovery, fail)
  if (scenario.expected.emptyThrowActionIndex !== undefined) {
    const index = scenario.expected.emptyThrowActionIndex
    const action = scenario.expected.actions[index]
    const start = animations[index]
    const next = animations.slice(index + 1).find(Boolean) ?? settlement
    const slot = action.before.players.find(({ id }) => id === action.actorId)?.slot
    const window =
      start && next ? frames.filter(({ seq }) => seq >= start.seq && seq < next.seq) : []
    const raised = window.find((frame) => playerPose(frame, slot)?.frameIndex === 5)
    const released =
      raised &&
      window.find((frame) => frame.seq > raised.seq && playerPose(frame, slot)?.frameIndex === 6)
    const feedback = window.find(
      ({ payload }) =>
        payload.numbers.length || payload.magicOverlays?.length || payload.dialogue?.length,
    )
    if (!released || feedback)
      fail('business', 'empty-throw-windup-and-no-effects', {
        actionIndex: index,
        raised: raised && frameStamp(raised),
        released: released && frameStamp(released),
        feedback: feedback && frameStamp(feedback),
      })
  }
  if (scenario.expected.itemFeedback)
    itemFeedback = compareItemFeedback(frames, scenario.expected, animations, fail)
  if (scenario.expected.spellPaintOrder)
    spellPaintOrder = scenario.expected.spellPaintOrder.map((probe) =>
      compareSpellPaintOrder(frames, animations, scenario.expected, probe, fail),
    )
  if (scenario.expected.allySpellPresentation)
    allySpellPresentation = compareAllySpell(
      frames,
      animations,
      scenario.expected.allySpellPresentation,
      fail,
    )
  if (scenario.expected.statusNotice)
    statusNotice = compareStatusNotice(
      trace,
      frames,
      animations,
      scenario.expected.statusNotice,
      fail,
    )
  if (scenario.expected.playerCastRecovery !== undefined)
    playerCastRecovery = comparePlayerCastRecovery(frames, animations, scenario.expected, fail)
  if (scenario.expected.defendRecovery !== undefined)
    defendRecovery = compareDefendRecovery(trace, frames, scenario.expected, animations, fail)
  if (scenario.expected.automaticBlock !== undefined)
    automaticBlock = compareAutomaticBlock(frames, scenario.expected, animations, fail)
  if (scenario.expected.playerCasualties !== undefined)
    playerCasualties = comparePlayerCasualties(frames, scenario.expected, animations, fail)
  const judgeProbes = (name, compare) => {
    const probes = scenario.expected[name]
    if (probes === undefined) return undefined
    if (
      !Array.isArray(probes) ||
      !probes.length ||
      probes.some((probe) => !probe || typeof probe !== 'object')
    ) {
      fail('oracle', 'casualty-probes', { name, probes })
      return []
    }
    return probes.map(compare).filter(Boolean)
  }
  casualtyDialogue = judgeProbes('casualtyDialogue', (probe) => {
    const motion = enemyPhysicalMotion(
      frames,
      scenario.expected,
      animations,
      probe,
      fail,
      'casualty-dialogue',
    )
    if (motion)
      return compareCasualtyDialogue(trace, frames, scenario.expected, probe, motion, fail)
  })
  const numbers =
    scenario.expected.magicCasualties ||
    scenario.expected.poisonCasualties ||
    scenario.expected.enemyCasts
      ? firstNumberDraws(frames)
      : []
  magicCasualties = judgeProbes('magicCasualties', (probe) =>
    compareMagicCasualty(trace, frames, numbers, scenario.expected, animations, probe, fail),
  )
  poisonCasualties = judgeProbes('poisonCasualties', (probe) =>
    comparePoisonCasualty(trace, frames, numbers, probe, fail),
  )

  for (const [index, action] of scenario.expected.actions.entries()) {
    if (['defend', 'pass'].includes(action.kind)) continue
    const current = animations[index]
    if (!current) {
      fail('integrity', 'action-animation-draw-missing', {
        actorId: action.actorId,
        kind: action.kind,
      })
      continue
    }
    const next = animations.slice(index + 1).find(Boolean) ?? settlement
    for (const unit of action.before.enemies) {
      if (!unit?.alive || action.after.enemies[unit.slot]?.alive) continue
      const firstFade = frames.find(
        (frame) => frame.seq > current.seq && enemyPose(frame, unit.slot)?.fading,
      )
      const gone =
        firstFade &&
        frames.find((frame) => frame.seq > firstFade.seq && !enemyPose(frame, unit.slot))
      if (enemyPose(current, unit.slot)?.fading !== false || !firstFade || !gone || !next) {
        fail('integrity', 'death-render-edges-missing', {
          enemyId: unit.id,
          actorId: action.actorId,
        })
        continue
      }
      const observed = {
        enemyId: unit.id,
        slot: unit.slot,
        start: frameStamp(firstFade),
        gone: frameStamp(gone),
        next: {
          ...frameStamp(next),
          ...(next.payload.animation
            ? { actorId: next.payload.animation.actorId }
            : { settlement: next.payload.settlement }),
        },
        durationMs: gone.clockMs - firstFade.clockMs,
        nextDelayMs: next.clockMs - gone.clockMs,
      }
      deaths.push(observed)
      if (Math.abs(observed.durationMs - DEATH_FADE_MS) > EDGE_TOLERANCE_MS)
        fail('business', 'death-fade-duration', observed)
      if (next.seq < gone.seq) fail('business', 'death-fade-overlaps-next-presentation', observed)
      else if (
        scenario.id === 'party-lanterns' &&
        next.payload.animation?.kind === 'attack' &&
        observed.nextDelayMs > EDGE_TOLERANCE_MS
      )
        fail('business', 'death-fade-delays-next-attack', observed)
    }

    if (action.kind !== 'item' || action.itemId !== '99') continue
    const actorSlot = action.before.players.find(({ id }) => id === action.actorId)?.slot
    const targetSlot = action.before.players.find(({ id }) => id === action.targetId)?.slot
    const start = frames.find(
      (frame) =>
        frame.seq <= current.seq && frame.payload.selecting && frame.payload.turn === action.turn,
    )
    const casterBase = start && playerPose(start, actorSlot)
    const targetBase = start && playerPose(start, targetSlot)
    const itemFrames = frames.filter(
      (frame) => frame.seq >= current.seq && (next === undefined || frame.seq < next.seq),
    )
    const departed = itemFrames.find(
      (frame) =>
        playerPose(frame, actorSlot) && !samePosition(playerPose(frame, actorSlot), casterBase),
    )
    const returned =
      departed &&
      itemFrames.find(
        (frame) =>
          frame.seq > departed.seq && samePosition(playerPose(frame, actorSlot), casterBase),
      )
    const herbNumber = ({ tone, value }) => tone === 'yellow' && value === 50
    const visible = itemFrames.find(({ payload }) => payload.numbers.some(herbNumber))
    const number = visible?.payload.numbers.find(herbNumber)
    if (!casterBase || !targetBase || !departed || !returned || !visible || !number) {
      fail('integrity', 'herb-render-edges-missing', {
        actorId: action.actorId,
        targetId: action.targetId,
      })
      continue
    }
    const observed = {
      actorId: action.actorId,
      targetId: action.targetId,
      departed: frameStamp(departed),
      returned: frameStamp(returned),
      draw: { ...frameStamp(visible), ...number, casterPose: playerPose(visible, actorSlot) },
      casterBase: position(casterBase),
      targetBase: position(targetBase),
    }
    heals.push(observed)
    if (visible.seq < returned.seq) fail('business', 'herb-number-before-return', observed)
    if (
      number.side !== 'player' ||
      number.slot !== targetSlot ||
      number.right !== targetBase.x + 6 ||
      number.y + number.age !== Math.max(targetBase.y - 75, 10)
    )
      fail('business', 'herb-number-target-or-anchor', observed)
  }
  if (
    scenario.expected.audioCues !== undefined ||
    playerCasualties !== undefined ||
    magicCasualties !== undefined
  )
    audio = compareAudioCues(
      trace,
      scenario.expected,
      frames,
      animations,
      deaths,
      playerCasualties,
      magicCasualties,
      fail,
    )
  if (scenario.expected.enemyCasts)
    enemyCasts = scenario.expected.enemyCasts.map((probe) =>
      compareEnemyCast(frames, animations, scenario.expected, audio, numbers, probe, fail),
    )
  if (automaticBlock && audio) {
    const impact = audio.cues.find(
      ({ actionIndex, kind }) =>
        actionIndex === automaticBlock.actionIndex && kind === 'enemy-impact',
    )
    if (
      impact &&
      (impact.request.order < automaticBlock.charge.order ||
        impact.request.order >= automaticBlock.knockback.order)
    )
      fail('business', 'automatic-block-impact-edge', {
        request: impact.request,
        charge: automaticBlock.charge,
        knockback: automaticBlock.knockback,
      })
  }
  return result()
}
