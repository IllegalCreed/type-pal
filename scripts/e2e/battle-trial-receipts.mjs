import assert from 'node:assert/strict'
import { assertInputLedger } from './input-ledger.mjs'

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
  for (const { runId, commands } of runs) {
    const start = cursor
    while (report.actions[cursor]?.context === runId) cursor++
    assert(cursor > start, `no consecutive physical inputs: ${runId}`)
    checkRunKeys(report.engine, runId, commands, report.actions.slice(start, cursor))
  }
  assert.equal(cursor, report.actions.length, 'inputs outside planned runs')
}

/** Compare the page's entry and exit readings with the separate recorder on that same page. */
export function assertBattleObservations(trace, initial, terminal) {
  const label = `${trace.engine}/${trace.runId}`
  assert.deepEqual(initial?.snapshot, trace.start?.state, `initial observation differs: ${label}`)
  const { result, settlementCount, after } = trace.terminal ?? {}
  assert.deepEqual(
    terminal,
    { result, settlementCount, after },
    `terminal observation differs: ${label}`,
  )
}
