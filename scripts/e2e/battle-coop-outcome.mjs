import assert from 'node:assert/strict'
import { battlePlaybackIssue } from './battle-audio-cues.mjs'
import { animationMatches, firstNumberDraws, validBattleFrames } from './battle-rendered-frames.mjs'

const leader = 'li-xiaoyao'
const party = [leader, 'zhao-linger', 'lin-yueru']

function checkCast(trace, skillId, targetId) {
  assert.equal(trace.commands.length, 1, 'expected one cooperative command')
  const [command] = trace.commands
  const expected = [1, leader, 'coop', skillId, targetId]
  const move = ({ turn, actorId, kind, skillId, targetId }) => [
    turn,
    actorId,
    kind,
    skillId,
    targetId,
  ]
  assert.deepEqual(move(command), expected, 'cooperative command')
  assert.equal(command.source, 'BattleCommandSelection:submit:pendingActions.set')
  const [cast] = trace.actions
  assert.equal(
    trace.actions.filter((a) => a.kind === 'coop').length,
    1,
    'expected one cooperative action',
  )
  assert.deepEqual(move(cast), expected, 'first cooperative action')
  assert.equal(cast.source, 'BattleSession:stepBattle:before-lastAction-consumption')
  assert(command.order < cast.order, 'action before submission')
  const native = cast.native?.lastAction
  assert(native, 'missing native cooperative action')
  assert.deepEqual(
    [native.side, native.idx, native.kind, native.skillId, native.coopContributors],
    ['player', 0, 'coop', skillId, [0, 1]],
    'native cooperative contributors',
  )
  for (const state of [cast.before, cast.after]) {
    assert.deepEqual(
      state.players.map((p) => p.id),
      party,
      'cooperative player order',
    )
    assert.deepEqual(
      state.players.map((p) => p.mp),
      [4, 3, 5],
      'cooperative MP changed',
    )
  }
  assert.deepEqual(
    cast.before.players.map((p) => p.hp),
    [90, 130, 1],
  )
  assert.deepEqual(
    cast.before.enemies.map((e) => e && [e.id, e.slot, e.hp]),
    [['bee-1', 0, 32], ['bee-2', 1, 32], null, null, null],
    'initial enemies',
  )
  assert.deepEqual(cast.before, trace.start.state, 'initial state changed before casting')
  assert.deepEqual(cast.after.inventory, cast.before.inventory)
  assert.equal(cast.after.money, cast.before.money)
  assert.deepEqual(cast.native.growthAfter, cast.native.growthBefore)
  return cast
}

function checkSound(trace, cast, assetId) {
  const issue = battlePlaybackIssue(trace)
  assert.equal(issue, null, issue ?? 'invalid cooperative audio')
  const nextAction = trace.actions[1]?.order ?? Infinity
  const request = trace.audioEvents.find(
    (event) =>
      event.kind === 'sfx-request' &&
      event.assetId === assetId &&
      event.order > cast.order &&
      event.order < nextAction,
  )
  assert(
    request &&
      trace.audioEvents.some(
        (event) => event.kind === 'sfx-start' && event.cueId === request.cueId,
      ),
    'cooperative sound was not started',
  )
}

// Redraws can repeat the same image. Neither authored spell loops its effect sheet.
function checkSpriteSequence(draws, frameCount, x, y, label) {
  let last = -1
  for (const draw of draws) {
    assert.equal(draw.x, x, label)
    assert.equal(draw.y, y, label)
    assert(draw.frameIndex === last || draw.frameIndex === last + 1, label)
    last = draw.frameIndex
  }
  assert.equal(last, frameCount - 1, label)
  return draws[0]
}

function checkSummon(trace, selection, frames, settledHp, firstFire) {
  const [cast] = trace.actions
  assert.equal(selection.phase, 'menu')
  assert.equal(trace.commands[0].targetSide, 'enemy')
  assert.equal(cast.targetSide, 'enemy')
  assert.deepEqual(cast.native.lastAction.hpAfterContribution, [2, 42, 1], 'summon contribution')
  assert.deepEqual(settledHp, [2, 42, 1])
  const hits = cast.native.lastAction.magicHits
  assert.deepEqual(
    hits.map(({ idx, hpLost }) => [idx, hpLost]),
    [
      [0, 32],
      [1, 32],
    ],
    'summon damage',
  )
  assert.deepEqual(
    cast.after.enemies.map((e) => e && [e.id, e.slot, e.hp, e.alive]),
    [['bee-1', 0, 0, false], ['bee-2', 1, 0, false], null, null, null],
    'summon enemies',
  )
  const spirit = frames.flatMap(({ payload }) => (payload.summon ? [payload.summon] : []))
  const first = checkSpriteSequence(spirit, 4, 232, 187, '武神 spirit frames')
  assert(
    frames.some(({ payload }) => payload.players.length === 0),
    'missing summon fade',
  )
  assert(
    trace.presentations.some(
      ({ kind, order, payload }) =>
        kind === 'battle-frame' &&
        order > frames.at(-1).order &&
        payload.phase === 'won' &&
        payload.settlement === 'exp-cash',
    ),
    'missing victory settlement',
  )
  return {
    selection,
    settledHp,
    hits,
    summon: { first, distinctFrames: new Set(spirit.map((draw) => draw.frameIndex)).size },
    firstFire,
  }
}

function checkSupport(trace, selection, frames, settledHp, firstFire, predecessor) {
  const [cast, next] = trace.actions
  assert.deepEqual(
    [selection.phase, selection.targetIndex, selection.targetSide],
    ['target', 1, predecessor ? 'enemy' : 'ally'],
    'cooperative target',
  )
  assert(next && next.order > cast.order, 'missing cooperative pass')
  assert.deepEqual(cast.after.enemies, cast.before.enemies)
  // A following enemy strike may hit the same slot. Read the first appearance of
  // each number before the party's next action, after the formation has dispersed.
  const observed = firstNumberDraws(
    frames.filter((f) => f.order > cast.order && f.order < next.order),
  )
  if (predecessor) {
    assert.equal(cast.native.lastAction.targetEnemyIdx, 1)
    assert.deepEqual(settledHp, [1, 10, 1])
    assert.equal(observed.length, 0, 'unexpected predecessor recovery')
    return { selection, settledHp, targetId: cast.targetId, firstFire }
  }
  assert.equal(cast.native.lastAction.targetAllyIdx, 1)
  assert.deepEqual(cast.native.lastAction.hpAfterContribution, [1, 10, 1], 'healing contribution')
  assert.deepEqual(settledHp, [1, 47, 1])
  assert.deepEqual(
    observed.map(({ number: n }) => [n.side, n.slot, n.tone, n.value, n.age]),
    [['player', 1, 'yellow', 37, 0]],
    'target recovery number',
  )
  const [{ frame, number }] = observed
  assert.deepEqual(
    frame.payload.players.map(({ slot, x, y }) => [slot, x, y]),
    [
      [0, 180, 180],
      [1, 234, 170],
      [2, 270, 146],
    ],
    'recovery must appear after party poses return',
  )
  assert.equal(frame.payload.magicOverlays, undefined)
  assert(
    !frames.some(
      ({ payload }) =>
        payload.animation?.kind === 'coop' && payload.numbers.some((n) => n.tone === 'blue'),
    ),
    'HP contribution damage was rendered as a hit',
  )
  const teammates = trace.actions.filter((a) => a.turn === 1 && !a.actorSide && a !== cast)
  assert.deepEqual(
    teammates.map((a) => [a.actorId, a.kind, a.native.inaction]),
    [
      ['zhao-linger', 'pass', 'cooperative-action'],
      ['lin-yueru', 'pass', 'cooperative-action'],
    ],
    'cooperative pass',
  )
  return { selection, settledHp, targetId: cast.targetId, firstFire, recovery: number }
}

function checkTraceIdentity(trace, runId, skillId) {
  assert(trace && !trace.overflow && trace.errors.length === 0, JSON.stringify(trace?.errors))
  assert.deepEqual(
    [trace.engine, trace.scenarioId, trace.runId, trace.random],
    ['reforge', skillId, runId, { algorithm: 'mulberry32', seed: 6 }],
    'cooperative identity',
  )
  for (const group of [
    [trace.start],
    trace.commands,
    trace.actions,
    trace.audioEvents,
    trace.presentations,
  ]) {
    assert(
      group.every(
        (event) =>
          event?.engine === 'reforge' && event.scenarioId === skillId && event.runId === runId,
      ),
      'cooperative event identity',
    )
  }
}

// The driver stops at turn two or the first victory screen. Check the observed
// interval only. A full trial, including dismissal of the settlement, would need a terminal.
export function verifyCoopOutcome(trace, { selection, skillId, predecessor, runId }) {
  checkTraceIdentity(trace, runId, skillId)
  const summon = skillId === '351'
  assert.equal(selection.menuIndex, 2, 'cooperative menu')
  const targetId = summon ? null : predecessor ? 'bee-2' : 'zhao-linger'
  const cast = checkCast(trace, skillId, targetId)
  const settledHp = cast.after.players.map((p) => p.hp)
  const rendered = trace.presentations.filter((event) => event.kind === 'battle-frame')
  assert(validBattleFrames(rendered, 'reforge', 3), 'invalid rendered cooperative frames')
  const frames = rendered.filter(
    (f) => f.payload.turn === 1 && f.payload.animation?.kind === 'coop',
  )
  assert(
    frames.length && frames.every((f) => f.order > cast.order && animationMatches(f, cast)),
    'cooperative animation',
  )
  const fire = frames.flatMap(({ payload }) => payload.magicOverlays ?? [])
  assert(
    fire.every((m) => m.spriteChunk === (summon ? 13 : 27)),
    'FIRE source',
  )
  checkSound(trace, cast, summon ? 'sound.pal.303' : 'sound.pal.138')
  if (summon) {
    const firstFire = checkSpriteSequence(fire, 8, 120, 146, 'FIRE13')
    return checkSummon(trace, selection, frames, settledHp, firstFire)
  }
  // On the frozen predecessor, a single-ally effect was aimed at the second bee.
  const firstFire = checkSpriteSequence(
    fire,
    20,
    predecessor ? 130 : 224,
    predecessor ? 100 : 164,
    'FIRE27',
  )
  return checkSupport(trace, selection, rendered, settledHp, firstFire, predecessor)
}
