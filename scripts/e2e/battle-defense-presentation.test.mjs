import assert from 'node:assert/strict'
import { test } from 'node:test'
import { battlePainter } from './battle-hit-fixture.mjs'
import { validateBattlePresentation } from './battle-presentation.mjs'
import { allyStrike, battleState, decision, traceSandbox } from './battle-trace-fixture.mjs'

function guardFixture(kind, cadenceMs) {
  const automatic = kind === 'auto-block'
  const fixture = { id: kind, expected: {} }
  const start = battleState(150, 30, 2)
  const hit = automatic ? start : battleState(149, 30, 2)
  const poisoned = battleState(142, 30, 2)
  if (!automatic) {
    // This probe starts after the poison was applied and spans the seven-point tick.
    for (const snapshot of [start, hit, poisoned]) snapshot.players[0].poisons = [551]
  }
  const attack = {
    ...decision('lantern-a', 'attack', 'hero'),
    actorSide: 'enemy',
    guard: { before: !automatic },
    rawDamage: automatic ? 0 : 1,
    blocked: automatic,
    before: start,
    after: hit,
  }
  const beforeStrike = automatic ? start : poisoned
  const won = structuredClone(beforeStrike)
  Object.assign(won.enemies[0], { hp: 0, alive: false })
  const follow = {
    ...allyStrike,
    turn: automatic ? 1 : 2,
    before: beforeStrike,
    after: won,
  }
  const round = { turn: 1, before: hit, after: poisoned }
  const defend = cadenceMs && decision('hero', 'defend', null)
  const nativeDefend = defend && {
    ...defend,
    before: start,
    after: start,
    guard: { before: false, after: true },
  }
  fixture.expected.start = start
  fixture.expected.actions = nativeDefend ? [nativeDefend, attack, follow] : [attack, follow]
  if (automatic) fixture.expected.automaticBlock = { actionIndex: 0, guardFrame: 3, idleFrame: 0 }
  else {
    fixture.expected.defendRecovery = {
      actionIndex: nativeDefend ? 1 : 0,
      hitFrame: 4,
      guardFrame: 3,
      idleFrame: 0,
      ...(cadenceMs && { cadenceMs }),
    }
    fixture.expected.rounds = [round]
  }
  const observer = traceSandbox('reforge', fixture.id).__battleEvidence
  observer.start(start, 'battle:start')
  const paint = battlePainter(observer, attack)
  paint({ animation: null, phase: 'selectAction', selecting: true })
  if (nativeDefend) {
    observer.command({ ...defend, source: 'BattleCommandSelection:submit:pendingActions.set' })
    observer.action({
      ...nativeDefend,
      source: 'BattleSession:stepBattle:before-lastAction-consumption',
    })
    paint({ animation: null, player: [240, 170, 3, 0] })
  }
  paint({ player: [240, 170, automatic ? 0 : 3, 0], foe: [98, 109, 0] })
  const charge = [196, 154, 1]
  const contact = [196, 154, 2]
  paint({ player: [240, 170, 3, 0], foe: charge })
  paint({
    player: [240, 170, automatic ? 3 : 4, automatic ? 0 : 6],
    foe: contact,
    ...(automatic ? {} : { number: 1 }),
  })
  const recoilFrame = automatic ? 3 : 4
  paint({ player: [248, 174, recoilFrame, 0], foe: contact })
  paint({ player: [250, 175, recoilFrame, 0], foe: contact })
  paint({ player: [240, 170, automatic ? 0 : 3, 0] })
  if (!automatic) {
    const clockMs = paint({ player: [240, 170, 3, 0], phase: 'postAction', animation: null })
    observer.round({ ...round, clockMs, source: 'battle:round-ended' })
    const feedback = { turn: 2, phase: 'selectAction', animation: null }
    paint({ ...feedback, player: [240, 170, 3, 0], number: 7 })
    paint({ ...feedback, player: [240, 170, 3, 0], elapsedMs: 280 })
    paint({ ...feedback, selecting: true })
  }
  paint({ turn: follow.turn, animation: follow })
  paint({ turn: follow.turn, animation: null, fading: true })
  paint({ turn: follow.turn, animation: null, foe: null, phase: 'won', elapsedMs: 1152 })
  const trace = observer.read()
  if (nativeDefend) {
    const [, guardDraw, firstEnemyDraw, , damageDraw] = trace.presentations
    const stamps = new Map([
      [trace.commands[0].order, 100],
      [trace.actions[0].order, 139],
      [guardDraw.order, 140],
      [firstEnemyDraw.order, 180],
      [damageDraw.order, 500],
    ])
    const events = [
      trace.start,
      ...trace.commands,
      ...trace.actions,
      ...trace.presentations,
      ...trace.rounds,
    ].sort((a, b) => a.order - b.order)
    // The synthetic recorder clock is independent of the render clock and Node scheduling.
    let atMs = 0
    for (const event of events) {
      atMs = stamps.get(event.order) ?? atMs + 1
      event.atMs = atMs
    }
  }
  return { fixture, trace }
}

const cadenceMs = { commandToGuard: [20, 65], guardToEnemy: [20, 65], enemyToDamage: [280, 360] }

test('defense cadence rejects independent timing errors even when the total delay is unchanged', () => {
  const { fixture, trace } = guardFixture('defend', cadenceMs)
  const result = validateBattlePresentation(trace, fixture)
  assert.equal(result.status, 'passed')
  const { command, nativeDefend, guard, enemyStart, damage, durationsMs } =
    result.defendRecovery.cadence
  assert.deepEqual(durationsMs, { commandToGuard: 40, guardToEnemy: 40, enemyToDamage: 320 })
  assert.deepEqual(
    [command.atMs, nativeDefend.atMs, guard.atMs, enemyStart.atMs, damage.atMs],
    [100, 139, 140, 180, 500],
  )

  const sameTotal = structuredClone(trace)
  sameTotal.presentations[guard.frame].atMs += 30
  assert.deepEqual(
    validateBattlePresentation(sameTotal, fixture).findings.map(({ rule, actualMs }) => [
      rule,
      actualMs,
    ]),
    [
      ['defend-command-to-guard-cadence', 70],
      ['defend-guard-to-enemy-cadence', 10],
    ],
  )
  const lateDamage = structuredClone(trace)
  for (const event of [...lateDamage.presentations, ...lateDamage.rounds])
    if (event.order >= damage.order) event.atMs += 41
  assert.deepEqual(
    validateBattlePresentation(lateDamage, fixture).findings.map(({ rule, actualMs }) => [
      rule,
      actualMs,
    ]),
    [['defend-enemy-to-damage-cadence', 361]],
  )
  const earlierSameDamage = structuredClone(trace)
  earlierSameDamage.presentations[enemyStart.frame].payload.numbers.push({
    ...damage.number,
    numberId: 99,
  })
  assert.deepEqual(
    validateBattlePresentation(earlierSameDamage, fixture).findings.map(
      ({ rule, firstDraw, impactDraw }) => [rule, firstDraw.order, impactDraw.order],
    ),
    [['defend-cadence-first-damage-draw', enemyStart.order, damage.order]],
  )
})

test('defense cadence needs the native action and refuses a guard pose before it', () => {
  const { fixture, trace } = guardFixture('defend', cadenceMs)
  const noNativeDefend = structuredClone(trace)
  noNativeDefend.actions.length = 0
  assert.deepEqual(
    validateBattlePresentation(noNativeDefend, fixture).findings.map(({ domain, rule }) => [
      domain,
      rule,
    ]),
    [['integrity', 'defend-cadence-native-defend-missing']],
  )
  trace.presentations[0].payload.players[0].frameIndex = 3
  assert.deepEqual(
    validateBattlePresentation(trace, fixture).findings.map(({ domain, rule }) => [domain, rule]),
    [['business', 'defend-cadence-render-order']],
  )
})

test('active defense must be restored on the first base draw and held until round end', () => {
  const { fixture, trace } = guardFixture('defend')
  const result = validateBattlePresentation(trace, fixture)
  assert.equal(result.status, 'passed')
  const { hit, knockback, returned, through, poison, poisonRecovery } = result.defendRecovery
  assert.deepEqual(
    [hit, returned, through, poison, poisonRecovery.recovery].map(
      ({ player }) => player.frameIndex,
    ),
    [4, 3, 3, 3, 0],
  )
  assert.equal(poisonRecovery.holdMs, 320)
  const earlyRecovery = structuredClone(trace)
  earlyRecovery.presentations[knockback.frame].payload.players[0].frameIndex = 3
  assert.deepEqual(
    validateBattlePresentation(earlyRecovery, fixture).findings.map(({ rule }) => rule),
    ['defend-hit-frame'],
  )

  const wrongPose = structuredClone(trace)
  wrongPose.presentations[returned.frame].payload.players[0].frameIndex = 0
  assert.deepEqual(
    validateBattlePresentation(wrongPose, fixture).findings.map(({ rule, draw }) => [
      rule,
      draw.frame,
    ]),
    [['defend-recovery-frame', returned.frame]],
  )
  const interrupted = structuredClone(trace)
  interrupted.presentations[through.frame].payload.players[0].frameIndex = 0
  assert.deepEqual(
    validateBattlePresentation(interrupted, fixture).findings.map(({ rule, draw }) => [
      rule,
      draw.frame,
    ]),
    [['defend-recovery-frame', through.frame]],
  )

  const earlyPoisonPose = structuredClone(trace)
  earlyPoisonPose.presentations[poison.frame].payload.players[0].frameIndex = 0
  assert.deepEqual(
    validateBattlePresentation(earlyPoisonPose, fixture).findings.map(({ rule, holdMs }) => [
      rule,
      holdMs,
    ]),
    [['defend-round-poison-frame', 0]],
  )
  delete trace.presentations[returned.frame].payload.players[0].frameIndex
  assert.deepEqual(
    validateBattlePresentation(trace, fixture).findings.map(({ rule, draw }) => [rule, draw.frame]),
    [['guard-fighter-pose-missing', returned.frame]],
  )
})

test('automatic block starts on the first charge and has no physical damage number', () => {
  const { fixture, trace } = guardFixture('auto-block')
  const result = validateBattlePresentation(trace, fixture)
  assert.equal(result.status, 'passed')
  const { charge, knockback, recoil, returned } = result.automaticBlock
  assert.deepEqual(
    [charge, knockback, recoil, returned].map(({ player }) => player.frameIndex),
    [3, 3, 3, 0],
  )

  const late = structuredClone(trace)
  late.presentations[charge.frame].payload.players[0].frameIndex = 0
  assert.deepEqual(
    validateBattlePresentation(late, fixture).findings.map(({ rule, draw }) => [rule, draw.frame]),
    [['automatic-block-guard-frame', charge.frame]],
  )
  const early = structuredClone(trace)
  early.presentations[charge.frame - 1].payload.players[0].frameIndex = 3
  assert.deepEqual(
    validateBattlePresentation(early, fixture).findings.map(({ rule, draw }) => [rule, draw.frame]),
    [['automatic-block-before-charge', charge.frame - 1]],
  )
  trace.presentations[knockback.frame].payload.numbers.push({
    numberId: 0,
    tone: 'blue',
    side: 'player',
    slot: 0,
    value: 1,
    right: 246,
    y: 95,
    age: 0,
  })
  assert.deepEqual(
    validateBattlePresentation(trace, fixture).findings.map(({ rule, draw }) => [rule, draw.frame]),
    [['automatic-block-damage-number', knockback.frame]],
  )
})
