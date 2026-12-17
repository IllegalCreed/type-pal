import assert from 'node:assert/strict'
import vm from 'node:vm'
import { battleObserverScript } from './battle-trace-observer.mjs'

export const random = Object.freeze({ algorithm: 'mulberry32', seed: 1729 })
export const decision = (actorId, kind, targetId, itemId) => ({
  turn: 1,
  actorId,
  kind,
  targetId,
  ...(itemId ? { itemId } : {}),
})
export const useMedicine = Object.freeze(decision('hero', 'item', 'hero', '99'))
export const allyStrike = Object.freeze(decision('ally', 'attack', 'lantern-a'))

export function battleState(heroHP, lanternHP, herbCount, experience = 0, money = 10) {
  return {
    players: [
      {
        id: 'hero',
        slot: 0,
        hp: heroHP,
        maxHP: 150,
        mp: 100,
        maxMP: 100,
        level: 1,
        exp: experience,
        statuses: {},
      },
      {
        id: 'ally',
        slot: 1,
        hp: 150,
        maxHP: 150,
        mp: 100,
        maxMP: 100,
        level: 1,
        exp: experience,
        statuses: {},
      },
    ],
    enemies: [
      {
        id: 'lantern-a',
        slot: 0,
        templateId: 'enemy-399',
        hp: lanternHP,
        maxHP: 30,
        alive: lanternHP > 0,
        statuses: {},
      },
      null,
      null,
      null,
      null,
    ],
    inventory: [{ itemId: '99', count: herbCount }],
    money,
  }
}

// One herb restores 50 HP; victory against a lantern pays 1 EXP and 3 cash.
// Keep the expectation separate from the synthetic commands delivered to the recorder.
export function medicineOracle() {
  return {
    id: 'medicine-then-victory',
    random,
    expected: {
      start: battleState(50, 30, 2),
      commands: [useMedicine, allyStrike],
      actions: [
        { ...useMedicine, before: battleState(50, 30, 2), after: battleState(100, 30, 1) },
        { ...allyStrike, before: battleState(100, 30, 1), after: battleState(100, 0, 1) },
      ],
      terminal: { result: 'victory', settlementCount: 1, after: battleState(125, 0, 1, 1, 13) },
    },
  }
}

// Each recording owns the same three browser globals as an actual newPage.
let run = 0
export function traceSandbox(engine, scenarioId, probes = {}) {
  const page = { performance, structuredClone, TextEncoder }
  vm.runInNewContext(
    battleObserverScript({ ...probes, engine, scenarioId, runId: `run-${++run}`, random }),
    page,
  )
  return page
}

export function soundBuffer() {
  return {
    numberOfChannels: 1,
    sampleRate: 22050,
    length: 3,
    getChannelData: () => new Float32Array([0, -0.5, 0.25]),
  }
}

export function recordMedicineBattle(engine = 'game', options = {}) {
  const page = traceSandbox(engine, 'medicine-then-victory')
  const observer = page.__battleEvidence
  const initial = battleState(50, 30, 2)
  observer.random(0.25, 'rng:queue') // A constructor draw may precede the effective start snapshot.
  observer.start(initial, 'battle:start')
  initial.players[0].hp = 1 // The observer must have detached the original facts.
  observer.command({
    turn: 1,
    actorId: 'hero',
    kind: 'item',
    itemId: '99',
    targetId: 'hero',
    source: 'selection:commit',
  })
  observer.command({
    turn: 1,
    actorId: 'ally',
    kind: 'attack',
    targetId: 'lantern-a',
    source: 'selection:commit',
  })
  const healed = options.wrongTarget ? 50 : 100
  const count = options.doubleCost ? 0 : 1
  observer.action({
    ...useMedicine,
    targetId: options.wrongTarget ? 'ally' : useMedicine.targetId,
    before: battleState(50, 30, 2),
    after: battleState(healed, 30, count),
    source: 'action:medicine',
  })
  observer.presentation({ kind: 'sound-request', assetId: 'sound.pal.078', source: 'audio:play' })
  observer.random(options.changedRandom ? 0.5 : 0.75, 'rng:attack')
  if (!options.omitAction)
    observer.action({
      ...allyStrike,
      before: battleState(healed, 30, count),
      after: battleState(healed, 0, count),
      rawDamage: options.rawDamage ?? (engine === 'game' ? 42 : 55),
      source: 'action:attack',
    })
  observer.presentation({ kind: 'draw', frame: 2, source: 'render:battle' })
  if (options.resource)
    page.__e2eRecordSpriteFrame({
      width: 1,
      height: 1,
      pixels: new Uint8Array([42]),
      opaque: new Uint8Array([1]),
    })
  observer.terminal({
    result: 'victory',
    settlementCount: options.doubleSettlement ? 2 : 1,
    after: battleState(options.wrongTarget ? 100 : 125, 0, count, 1, 13),
    source: 'settlement:commit',
  })
  return { observer, trace: observer.read() }
}

// An accepted trace has no findings. Check the decision before inspecting the precise failure.
export function assertRejection(verdict, domain, rule) {
  assert.equal(verdict.status, 'rejected', rule)
  assert.deepEqual(
    verdict.findings.map((entry) => [entry.domain, entry.rule]),
    [[domain, rule]],
  )
}
