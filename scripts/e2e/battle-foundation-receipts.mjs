import assert from 'node:assert/strict'
import { battleLaunchSpec } from './battle-foundation-scenarios.mjs'
import { assertInputLedger } from './input-ledger.mjs'

// Offline judges execute outside the browser's import graph. Pin the same files on both sides.
export const battleJudges = Object.freeze([
  'scripts/e2e/battle-foundation-compare.mjs',
  'scripts/e2e/battle-foundation-receipts.mjs',
  'scripts/e2e/battle-foundation-scenarios.mjs',
  'scripts/e2e/battle-comparison.mjs',
  'scripts/e2e/battle-presentation.mjs',
  'scripts/e2e/battle-casualty-presentation.mjs',
  'scripts/e2e/battle-enemy-cast-presentation.mjs',
  'scripts/e2e/battle-random-instrumentation.mjs',
  'scripts/e2e/battle-rules.mjs',
  'scripts/e2e/battle-recording.mjs',
  'scripts/e2e/battle-trace-values.mjs',
  'scripts/e2e/battle-trace-contract.mjs',
  'scripts/e2e/battle-trace-observer.mjs',
])

function checkCommandKeys(engine, runId, commands, keys) {
  const confirm = engine === 'game' ? 'Space' : 'Enter'
  for (const [index, command] of commands.entries()) {
    const presses = keys[index]
    const label = `${runId}/${index}`
    const required = command.kind === 'defend' ? 'KeyD' : confirm
    assert(presses.includes(required), `missing ${required} for battle command ${label}`)
    if (command.kind === 'throw')
      assert(presses.includes('KeyW'), `missing throw shortcut: ${label}`)
    if (engine === 'game' && command.kind === 'item')
      assert(presses.includes('KeyE'), `missing item shortcut: ${label}`)
    if (command.cancelTargetId) {
      const cancel = presses.indexOf('Escape')
      assert(
        cancel >= 0 && cancel < presses.lastIndexOf(confirm),
        `no completed physical target cancellation and reselection: ${label}`,
      )
    }
  }
  // The final command may be followed by dialogue and more than one reward page.
  assert(
    keys.at(-1).every((key) => key === confirm),
    `unexpected post-command key: ${runId}`,
  )
}

function checkRunKeys(engine, runId, commands, actions) {
  const allowed = new Set([
    'ArrowUp',
    'ArrowRight',
    'ArrowDown',
    'ArrowLeft',
    'KeyD',
    'KeyW',
    'Escape',
  ])
  if (engine === 'game') {
    allowed.add('Space')
    allowed.add('KeyE')
  } else allowed.add('Enter')
  const keys = Array.from({ length: commands.length + 1 }, () => [])
  let previous = 0
  let lastFrame = 0
  for (const action of actions) {
    const { commandIndex, key } = action
    assert(allowed.has(key), `unexpected ${engine} input: ${runId}/${key}`)
    assert(
      action.kind === 'press' && action.phase === 'battle' && action.scope === 'story',
      `unexpected input outside battle: ${runId}`,
    )
    assert(
      Number.isSafeInteger(commandIndex) &&
        commandIndex >= previous &&
        commandIndex <= commands.length,
      `invalid battle command index: ${runId}`,
    )
    previous = commandIndex
    if (engine === 'game') {
      const { dispatchedFrame, observedFrame } = action.gameLogic ?? {}
      assert(
        Number.isSafeInteger(dispatchedFrame) &&
          dispatchedFrame >= lastFrame &&
          Number.isSafeInteger(observedFrame) &&
          observedFrame > dispatchedFrame,
        `missing Game logic advance: ${runId}/${commandIndex}`,
      )
      lastFrame = observedFrame
    }
    keys[commandIndex].push(key)
  }
  checkCommandKeys(engine, runId, commands, keys)
}

/** An input is attributed to the command pending at dispatch. Native commits are judged separately. */
export function assertBattleInputs(report, runs) {
  const runIds = runs.map(({ runId }) => runId)
  assert.deepEqual(
    report.contexts.map(({ label }) => label),
    runIds,
    'missing distinct fresh contexts',
  )
  for (const context of report.contexts) assert.deepEqual(context.initialDatabases, [])
  assertInputLedger(report.actions, { requireReceipts: true })
  assert.deepEqual(
    report.inputExecution,
    { status: 'passed', actions: report.actions.length },
    'input execution receipt mismatch',
  )
  let cursor = 0
  for (const { runId, scenario } of runs) {
    const start = cursor
    while (report.actions[cursor]?.context === runId) cursor++
    assert(cursor > start, `no consecutive physical inputs: ${runId}`)
    checkRunKeys(
      report.engine,
      runId,
      scenario.expected.commands,
      report.actions.slice(start, cursor),
    )
  }
  assert.equal(cursor, report.actions.length, 'inputs outside planned runs')
}

export function assertBattleRun(engine, entry, trace, scenario) {
  const label = `${engine}/${entry.runId}`
  assert.deepEqual(entry.configured, battleLaunchSpec(scenario), `wrong battle setup: ${label}`)
  assert.deepEqual(
    entry.initial?.snapshot,
    trace.start?.state,
    `initial observation differs: ${label}`,
  )
  const { result, settlementCount, after } = trace.terminal ?? {}
  assert.deepEqual(
    entry.last?.terminal,
    { result, settlementCount, after },
    `terminal observation differs: ${label}`,
  )
  for (const stage of ['initial', 'last']) {
    const view = entry[stage]
    assert.equal(view?.engine, engine, `wrong observation owner: ${label}/${stage}`)
    const players = view.nativePlayers
    assert(
      Array.isArray(players) && players.length === scenario.party.length,
      `incomplete party: ${label}/${stage}`,
    )
    for (const [slot, member] of scenario.party.entries()) {
      const player = players[slot]
      assert(
        player?.id === member.id && player.slot === slot,
        `wrong party slot: ${label}/${stage}/${slot}`,
      )
      if (engine === 'game')
        assert.equal(player.gameRole, member.gameRole, `wrong Game role: ${label}/${slot}`)
      assert(
        Array.isArray(player.equipment) && player.equipment.length === 6,
        `incomplete equipment: ${label}/${slot}`,
      )
    }
    for (const { slot, equipmentIndex, itemId } of scenario.expected.retainedEquipment ?? [])
      assert.equal(
        players[slot].equipment[equipmentIndex],
        itemId,
        `${label}: equipped item ${itemId} at ${stage}`,
      )
  }
}
