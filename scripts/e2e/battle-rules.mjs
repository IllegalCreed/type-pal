import { isDeepStrictEqual as same } from 'node:util'
import { animationMatches, firstNumberDraws, validBattleFrames } from './battle-rendered-frames.mjs'
import { isRecord, isSafeCount } from './battle-trace-values.mjs'

const equipmentSpeed = { 'li-xiaoyao': 3, 'wu-hou': 9, anu: 0 }
const speedMultiplier = { defend: 5, cast: 3, item: 3 }
// CLASSIC physical formula, evaluated for the fixed raw data and seeds independently of either engine.
const ordinaryStrikes = {
  'solo-lantern': [252],
  'party-lanterns': [242, 340, 857],
  'herb-settlement': [305],
  'two-round-commands': [350],
}

function expectedDraws(scenario) {
  const { expected, party } = scenario
  if (expected.ruleDraws) return expected.ruleDraws
  const draws = []
  for (const turn of new Set(expected.actions.map(({ turn }) => turn))) {
    const actions = expected.actions.filter((action) => action.turn === turn)
    const { enemies, players } = actions[0].before
    for (const unit of enemies)
      if (unit?.alive)
        draws.push({
          purpose: 'queue-dexterity',
          queue: { turn, side: 'enemy', slot: unit.slot, speed: 21, extra: false },
        })
    for (const { id, slot } of players) {
      const command = expected.commands.find((entry) => entry.turn === turn && entry.actorId === id)
      const speed = (party[slot].speed + equipmentSpeed[id]) * (speedMultiplier[command.kind] ?? 1)
      draws.push({
        purpose: 'queue-dexterity',
        queue: { turn, side: 'player', slot, speed, extra: false },
      })
    }
    for (const action of actions) {
      if (action.actorSide === 'enemy') {
        for (const purpose of [
          'enemy-target',
          'enemy-block',
          'enemy-attack-bonus',
          'enemy-damage-bonus',
          'enemy-equivalent-item',
        ])
          draws.push({ purpose })
      } else if (action.kind === 'attack') {
        draws.push({ purpose: 'strike-bonus' }, { purpose: 'strike-critical' })
        if (action.actorId === 'li-xiaoyao') draws.push({ purpose: 'strike-hero-critical' })
        draws.push({ purpose: 'strike-variance' }, { purpose: 'attack-growth' })
      } else if (action.kind === 'cast') {
        draws.push({ purpose: 'cast-growth' })
      }
    }
  }
  return draws
}

function gameDamageNumbers(native) {
  if (!Array.isArray(native?.animationEffects)) return null
  const numbers = []
  for (const effect of native.animationEffects) {
    if (!isRecord(effect)) return null
    if (effect.damageNum !== undefined) numbers.push(effect.damageNum)
    if (effect.damageNums !== undefined) {
      if (!Array.isArray(effect.damageNums)) return null
      for (const number of effect.damageNums) numbers.push(number)
    }
  }
  if (native.pendingDamageNums !== undefined) {
    if (!Array.isArray(native.pendingDamageNums)) return null
    for (const number of native.pendingDamageNums) numbers.push(number)
  }
  if (
    !numbers.every((n) => isRecord(n?.target) && isSafeCount(n.target.idx) && isSafeCount(n.value))
  )
    return null
  return numbers.filter((number) => number.color === 'blue')
}

function observedRawStrike(engine, native, side, slot) {
  if (engine === 'game') {
    const blue = gameDamageNumbers(native)
    const hit = blue?.length === 1 ? blue[0] : null
    const matches = hit?.target.kind === side && hit.target.idx === slot
    return {
      value: matches ? hit.value : null,
      source: 'game-animation-effect',
      empty: blue?.length === 0 && native.command?.target === slot,
    }
  }
  const action = native?.lastAction
  const hitsPlayer = side === 'player'
  const field = hitsPlayer ? 'damage' : 'firstDamage'
  const source = hitsPlayer ? 'reforge-lastAction-damage' : 'reforge-lastAction-firstDamage'
  const target = hitsPlayer ? action?.targetPlayerIdx : action?.targetEnemyIdx
  if (
    target !== slot ||
    action.kind !== 'attack' ||
    action.side !== (hitsPlayer ? 'enemy' : 'player')
  )
    return { value: null, source }
  if (Object.hasOwn(action, field))
    return { value: isSafeCount(action[field]) ? action[field] : null, source }
  // Older observations may carry only a native log for the amount. Never
  // replace an invalid explicit amount or a different target with log text.
  if (
    !Array.isArray(native.actionLog) ||
    !native.actionLog.every((line) => typeof line === 'string')
  )
    return { value: null, source }
  const entries = native.actionLog.flatMap((line) => {
    const match = / 造成 (\d+)$/u.exec(line)
    return match ? [Number(match[1])] : []
  })
  return {
    value: entries.length === 1 ? entries[0] : null,
    source: 'reforge-action-log',
    empty: entries.length === 0,
  }
}

function growthDelta(native) {
  const before = native?.growthBefore
  const after = native?.growthAfter
  // Reforge omits untouched counters. Both engines emit nonnegative integer weights.
  for (const counters of [before, after])
    if (!isRecord(counters) || !Object.values(counters).every((value) => isSafeCount(value)))
      return null
  const keys = new Set([...Object.keys(before), ...Object.keys(after)])
  const count = (values, key) => (Object.hasOwn(values, key) ? values[key] : 0)
  return Object.fromEntries(
    [...keys].flatMap((key) => {
      const delta = count(after, key) - count(before, key)
      return delta === 0 ? [] : [[key, delta]]
    }),
  )
}

function enemyDamageNumbers(engine, native, kind) {
  if (engine === 'game') {
    const numbers = gameDamageNumbers(native)
    return (
      numbers
        ?.filter((number) => number.target.kind === 'enemy')
        .map((number) => ({ slot: number.target.idx, value: number.value })) ?? null
    )
  }
  const action = native?.lastAction
  if (kind === 'attack')
    return [action?.firstDamage, action?.secondDamage].flatMap((value) =>
      Number.isSafeInteger(value) ? [{ slot: action.targetEnemyIdx, value }] : [],
    )
  const hits = kind === 'throw' ? action?.throwHits : action?.magicHits
  return Array.isArray(hits) &&
    hits.every((hit) => Number.isSafeInteger(hit?.idx) && Number.isSafeInteger(hit?.value))
    ? hits.map(({ idx: slot, value }) => ({ slot, value }))
    : null
}

function compareRepeatedStrikes(engine, action, actionIndex, values, { start, blue }, fail) {
  const before = action.before.enemies.find((unit) => unit?.id === action.targetId)
  const after = action.after.enemies[before.slot]
  const attackerSlot = action.before.players.find(({ id }) => id === action.actorId)?.slot
  const base = start?.payload.enemies.find(({ slot }) => slot === before.slot)
  const expected = values.map((value) => ({ slot: before.slot, value }))
  const native = enemyDamageNumbers(engine, action.native, action.kind)
  const draws = blue.flatMap(({ frame, number }) =>
    number.side === 'enemy'
      ? [
          {
            frame: frame.seq,
            clockMs: frame.clockMs,
            attackFrame: frame.payload.players.find(({ slot }) => slot === attackerSlot)
              ?.frameIndex,
            targetPosition: frame.payload.enemies.find(({ slot }) => slot === before.slot),
            ...number,
          },
        ]
      : [],
  )
  const drawn = draws.map(({ slot, value }) => ({ slot, value }))
  const expectedHpLost = Math.min(
    before.hp,
    values.reduce((total, value) => total + value, 0),
  )
  const hpLost = before.hp - after.hp
  const observed = { actionIndex, actorId: action.actorId, expected, native, draws, hpLost }
  if (!same(expected, native)) fail('native-repeated-strike-damage', observed)
  // The original single-target recoil offsets are (-8, -4), (4, 2), (-2, -1).
  // The next strike uses the resulting live position for its damage number.
  if (
    !same(expected, drawn) ||
    !base ||
    draws.some(
      (draw, i) =>
        draw.numberId === undefined ||
        draw.attackFrame !== 9 ||
        (i > 0 && draw.frame <= draws[i - 1].frame) ||
        draw.targetPosition?.x !== base.x - 6 * i ||
        draw.targetPosition?.y !== base.y - 3 * i ||
        draw.right !== draw.targetPosition.x + 6 ||
        draw.y + draw.age !== Math.max(draw.targetPosition.y - 115, 10),
    )
  )
    fail('rendered-repeated-strike-damage', observed)
  if (hpLost !== expectedHpLost)
    fail('repeated-strike-effective-hp', { ...observed, expectedHpLost })
  return observed
}

function checkDrawPlan(trace, planned, fail) {
  for (let i = 0; i < Math.max(planned.length, trace.randomDraws.length); i++) {
    const draw = trace.randomDraws[i]
    const actual = draw && {
      purpose: draw.purpose,
      ...(draw.queue ? { queue: draw.queue } : {}),
      ...(draw.target ? { target: draw.target } : {}),
      ...(Object.hasOwn(planned[i] ?? {}, 'value') ? { value: draw.value } : {}),
    }
    if (!same(planned[i], actual)) {
      fail('random-draw-purpose', {
        index: i,
        expected: planned[i] ?? null,
        actual: actual ?? null,
        ...(draw ? { atMs: draw.atMs, source: draw.source } : {}),
      })
      break
    }
  }
  const firstGrowth = trace.randomDraws.find(
    (draw) => typeof draw.purpose === 'string' && draw.purpose.startsWith('hidden-growth-'),
  )
  // The recording contract already checks increasing order and a final terminal event.
  if (firstGrowth && !(firstGrowth.order > trace.actions.at(-1)?.order))
    fail('settlement-growth-order', {
      index: firstGrowth.index,
      order: firstGrowth.order,
      lastAction: trace.actions.at(-1)?.order,
    })
}

// Repeated hits, throws and ordinary attacks use the same first-draw interval.
// A poison tick can arrive after a round boundary, so keep the unfiltered view for it.
function actionFrames(frames, numberDraws, animationStarts, index, rounds) {
  const start = animationStarts[index]
  const next = animationStarts.slice(index + 1).find(Boolean)
  const blue = start
    ? numberDraws.filter(
        ({ frame, number }) =>
          frame.seq >= start.seq && (!next || frame.seq < next.seq) && number.tone === 'blue',
      )
    : []
  return { start, next, blue, frames, numberDraws, rounds }
}

function compareEnemyDamage(engine, action, index, wanted, blue, fail) {
  const targets = action.before.enemies.filter(
    (unit) => unit?.alive && (action.targetSide === 'enemy' || unit.id === action.targetId),
  )
  const expected = targets.map(({ slot }, i) => ({ slot, value: wanted.enemyDamage[i] }))
  const drawn = blue
    .filter(({ number }) => number.side === 'enemy')
    .map(({ number }) => ({ slot: number.slot, value: number.value }))
  const native = enemyDamageNumbers(engine, action.native, action.kind)
  const observed = { actionIndex: index, actorId: action.actorId, expected, native, drawn }
  if (!same(expected, native)) fail('native-enemy-damage', observed)
  if (!same(expected, drawn)) fail('rendered-enemy-damage', observed)
  if (wanted.suppressPlayerDamageNumbers) {
    // CLASSIC fight.c:3980 snapshots the party after paying the co-op HP cost.
    const shownCost = blue.filter(({ number }) => number.side === 'player')
    if (shownCost.length) fail('rendered-cooperative-hp-cost', { actionIndex: index, shownCost })
  }
  return observed
}

function observePoisonRound(
  observed,
  action,
  { start, next, frames, numberDraws, rounds },
  slot,
  matches,
  fail,
) {
  const { actionIndex: index, expectedRaw } = observed
  const round = rounds?.find(({ turn }) => turn === action.turn)
  const extra =
    start &&
    round &&
    numberDraws.find(
      ({ frame, number }) =>
        frame.seq >= start.seq &&
        frame.order < round.order &&
        matches(number) &&
        number.value !== expectedRaw,
    )
  if (extra)
    fail('extra-blue-number-before-poison-round', {
      actionIndex: index,
      actorId: action.actorId,
      targetId: action.targetId,
      frame: extra.frame.seq,
      clockMs: extra.frame.clockMs,
      number: extra.number,
    })
  if (round) {
    const tickDamage = round.before.players[slot].hp - round.after.players[slot].hp
    const tickFrame = numberDraws.find(
      ({ frame, number }) =>
        frame.order > round.order &&
        (!next || frame.seq < next.seq) &&
        matches(number) &&
        number.value === tickDamage,
    )?.frame
    const nextSelection = frames.find(
      ({ order, payload }) =>
        order > round.order && payload.turn === round.turn + 1 && payload.selecting,
    )
    observed.poisonRound = {
      turn: round.turn,
      hpLost: tickDamage,
      draw: tickFrame
        ? {
            frame: tickFrame.seq,
            clockMs: tickFrame.clockMs,
            afterRoundMs: tickFrame.atMs - round.atMs,
            untilSelectionMs: nextSelection ? nextSelection.clockMs - tickFrame.clockMs : null,
          }
        : null,
    }
  }
}

function compareSingleStrike(engine, action, index, wanted, expectedRaw, view, audioCues, fail) {
  const isEnemy = action.actorSide === 'enemy'
  const { blue } = view
  const before = (isEnemy ? action.before.players : action.before.enemies).find(
    (unit) => unit?.id === action.targetId,
  )
  const after = (isEnemy ? action.after.players : action.after.enemies).find(
    (unit) => unit?.id === action.targetId,
  )
  const expectsBlock = wanted.blocked === true
  const expectedHpLost = wanted.effectiveHpLoss ?? Math.min(before.hp, expectedRaw)
  const targetSide = isEnemy ? 'player' : 'enemy'
  const raw = observedRawStrike(engine, action.native, targetSide, before.slot)
  const matches = ({ tone, side, slot }) =>
    tone === 'blue' && side === targetSide && slot === before.slot
  const drawing = blue.find(({ number }) => matches(number))
  const { frame: drawFrame, number: visible } = drawing ?? {}
  const observed = {
    actionIndex: index,
    actorId: action.actorId,
    targetId: action.targetId,
    expectedRaw,
    raw: raw.value,
    rawSource: raw.source,
    drawn: visible?.value ?? null,
    firstDraw: visible
      ? { frame: drawFrame.seq, clockMs: drawFrame.clockMs, right: visible.right, y: visible.y }
      : null,
    hpLost: before.hp - after.hp,
    ...(wanted.effectiveHpLoss !== undefined ? { expectedHpLost } : {}),
  }
  if (wanted.effectiveHpLoss !== undefined)
    observePoisonRound(observed, action, view, before.slot, matches, fail)
  if (expectsBlock) {
    const cue = audioCues?.find(
      ({ actionIndex, kind }) => actionIndex === index && kind === 'enemy-impact',
    )
    const blockSound = Number(cue?.assetId.slice(-3))
    observed.blocked =
      engine === 'game'
        ? Array.isArray(action.native?.animationEffects) &&
          action.native.animationEffects.some((effect) => effect?.sound === blockSound)
        : action.native?.lastAction?.blocked === true
    if (!observed.blocked || !raw.empty) fail('physical-block-outcome', observed)
  } else if (raw.value !== expectedRaw) fail('physical-raw-damage', observed)
  if (observed.drawn !== (expectsBlock ? null : expectedRaw))
    fail('physical-damage-number', observed)
  if (observed.hpLost !== expectedHpLost) fail('physical-effective-hp', observed)
  return observed
}

function checkActionGrowth(draws, action, prior, index, wanted, fail) {
  const growthDraw = draws
    .filter((draw) => draw.order < action.order)
    .findLast(
      ({ purpose, order }) =>
        purpose === (action.kind === 'cast' ? 'cast-growth' : 'attack-growth') &&
        (index === 0 || order > prior.order),
    )
  // Reforge applies rule state before rendering. Game records completion after the animation.
  const weight = growthDraw ? 2 + Math.floor(growthDraw.value * 2) : null
  const expectedGrowth =
    wanted.growth ??
    (action.kind === 'attack'
      ? { attack: 1, maxHP: weight }
      : action.kind === 'cast'
        ? { maxMP: weight, magicAttack: 1 }
        : action.kind === 'defend'
          ? { defense: 2 }
          : {})
  const actual = growthDelta(action.native)
  if (!same(expectedGrowth, actual))
    fail('hidden-growth-weight', {
      actionIndex: index,
      actorId: action.actorId,
      expected: expectedGrowth,
      actual,
    })
}

/** Finite rule oracle for the declared PAL fixtures and their physical display boundaries. */
export function validateBattleRules(trace, scenario) {
  const findings = []
  const strikes = []
  const damageActions = []
  const fail = (rule, facts) => findings.push({ domain: 'business', rule, ...facts })
  checkDrawPlan(trace, expectedDraws(scenario), fail)
  const frames = trace.presentations.filter(({ kind }) => kind === 'battle-frame')
  if (!validBattleFrames(frames, trace.engine, trace.actions[0]?.before.players.length)) {
    findings.push({ domain: 'integrity', rule: 'damage-frame-evidence' })
    return {
      engine: trace.engine,
      status: 'rejected',
      draws: trace.randomDraws.length,
      strikes,
      findings,
    }
  }
  const numberDraws = firstNumberDraws(frames)
  const animationStarts = trace.actions.map((action) =>
    frames.find((frame) => animationMatches(frame, action)),
  )
  const damages = ordinaryStrikes[scenario.id]
  let strikeIndex = 0
  for (const [index, action] of trace.actions.entries()) {
    const isEnemy = action.actorSide === 'enemy'
    const wanted = scenario.expected.actions[index]
    if (!wanted) {
      fail('unplanned-action-for-rules', { actionIndex: index, actorId: action.actorId })
      break
    }
    const view = actionFrames(frames, numberDraws, animationStarts, index, trace.rounds)
    if (wanted.enemyDamage)
      damageActions.push(compareEnemyDamage(trace.engine, action, index, wanted, view.blue, fail))
    if (wanted.rawStrikes)
      strikes.push(
        compareRepeatedStrikes(trace.engine, action, index, wanted.rawStrikes, view, fail),
      )
    else if (action.kind === 'attack') {
      const expectedRaw = wanted.rawDamage ?? (isEnemy ? 1 : damages?.[strikeIndex++])
      strikes.push(
        compareSingleStrike(
          trace.engine,
          action,
          index,
          wanted,
          expectedRaw,
          view,
          scenario.expected.audioCues,
          fail,
        ),
      )
    }
    if (!isEnemy)
      checkActionGrowth(trace.randomDraws, action, trace.actions[index - 1], index, wanted, fail)
  }
  return {
    engine: trace.engine,
    status: findings.length ? 'rejected' : 'passed',
    draws: trace.randomDraws.length,
    strikes,
    ...(damageActions.length ? { damageActions } : {}),
    findings,
  }
}
