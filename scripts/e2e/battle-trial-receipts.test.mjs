import assert from 'node:assert/strict'
import test from 'node:test'
import { assertBattleRun } from './battle-foundation-receipts.mjs'
import { battleFoundationScenario, battleLaunchSpec } from './battle-foundation-scenarios.mjs'
import { pressBattleKey } from './battle-key-dispatch.mjs'
import { assertBattleInputs } from './battle-trial-receipts.mjs'

test('a paired dispatch receipt still needs its own battle, command and later Game tick', async () => {
  const scenario = battleFoundationScenario('player-cooperative-fallback')
  const runs = [1, 2].map((index) => ({
    runId: `${scenario.id}-${index}`,
    commands: scenario.expected.commands,
  }))
  const actions = []
  const contexts = []
  for (const { runId } of runs) {
    contexts.push({ label: runId, initialDatabases: [] })
    let frame = 2
    const page = {
      keyboard: { async down() {}, async up() {} },
      async evaluate() {
        return frame
      },
      async waitForFunction() {
        frame++
        return { jsonValue: async () => frame, async dispose() {} }
      },
    }
    // Enter the combo, attack on turn two, then advance the reward.
    for (const [commandIndex, key] of [
      [0, 'ArrowRight'],
      [0, 'Space'],
      [1, 'Space'],
      [2, 'Space'],
    ])
      await pressBattleKey(page, 'game', actions, { key, context: runId, commandIndex })
  }
  const verify = (entries) =>
    assertBattleInputs(
      {
        engine: 'game',
        contexts,
        actions: entries,
        inputExecution: { status: 'passed', actions: entries.length },
      },
      runs,
    )
  verify(actions)
  assert.throws(
    () => verify(actions.toSpliced(2, 1)),
    /missing Space for battle command player-cooperative-fallback-1\/1/,
  )
  assert.throws(
    () => verify([...actions.slice(4), ...actions.slice(0, 4)]),
    /no consecutive physical inputs/,
  )
  const stalled = structuredClone(actions)
  stalled[1].gameLogic.observedFrame = stalled[1].gameLogic.dispatchedFrame
  assert.throws(() => verify(stalled), /missing Game logic advance/)
})

test('target cancellation needs a new confirmation before the following defense', async () => {
  const scenario = battleFoundationScenario('player-sleep-hit')
  const runId = `${scenario.id}-1`
  const page = { keyboard: { async down() {}, async up() {} } }
  const keys = [
    ['ArrowLeft', 'Enter', 'Enter', 'ArrowRight', 'Escape', 'Enter', 'Enter', 'Enter'],
    ['KeyD'],
    ['KeyD'],
    ['Enter', 'Enter'],
    ['KeyD'],
    ['Enter', 'Enter'],
    ['Enter'],
  ]
  const verify = async (sequence) => {
    const actions = []
    for (const [commandIndex, presses] of sequence.entries())
      for (const key of presses)
        await pressBattleKey(page, 'reforge', actions, { key, context: runId, commandIndex })
    assertBattleInputs(
      {
        engine: 'reforge',
        contexts: [{ label: runId, initialDatabases: [] }],
        actions,
        inputExecution: { status: 'passed', actions: actions.length },
      },
      [{ runId, commands: scenario.expected.commands }],
    )
  }
  await verify(keys)
  await assert.rejects(
    verify(keys.with(0, keys[0].slice(0, 5))),
    /target cancellation and reselection/,
  )
  await assert.rejects(verify(keys.with(1, ['ArrowDown'])), /missing KeyD for battle command/)
})

test('a correct terminal event cannot cover a last read from before victory recovery', () => {
  const scenario = battleFoundationScenario('herb-settlement')
  const { start, terminal } = scenario.expected
  const view = (snapshot) => ({
    engine: 'reforge',
    nativePlayers: scenario.party.map(({ id }, slot) => ({
      id,
      slot,
      equipment: [0, 0, 0, 0, 0, 0],
    })),
    snapshot,
  })
  const runId = 'herb-settlement-1'
  const trace = { engine: 'reforge', runId, start: { state: start }, terminal }
  const entry = {
    runId,
    configured: battleLaunchSpec(scenario),
    initial: view(start),
    last: { ...view(structuredClone(terminal.after)), terminal },
  }
  const check = () => assertBattleRun('reforge', entry, trace, scenario)
  check()
  // After using the herb the hero had 100 HP. Half recovery brings it to 125.
  entry.last.snapshot.players[0].hp = 100
  assert.throws(check, /final snapshot differs: reforge\/herb-settlement-1/)
})
