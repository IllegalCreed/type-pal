import assert from 'node:assert/strict'
import { nextGameBattleKey } from './battle-game-input.mjs'
import { pressBattleKey, waitForBattlePaint } from './battle-key-dispatch.mjs'
import { recordBattleCase } from './battle-page.mjs'
import { nextReforgeBattleKey } from './battle-reforge-input.mjs'
import { launchBattleTrial } from './battle-trial-entry.mjs'

async function playPlan(
  page,
  { health, report },
  read,
  { runId, commands, timeoutMs, inspectMenu },
) {
  const { engine } = report
  const nextKey = engine === 'game' ? nextGameBattleKey : nextReforgeBattleKey
  const started = Date.now()
  for (;;) {
    health()
    const state = await read()
    const submitted = engine === 'game' ? state.commands.length : state.commands
    if (engine === 'game')
      assert.deepEqual(
        state.commands,
        commands.slice(0, submitted),
        `${runId}: native Game command differs from the input plan`,
      )
    if (state.terminal) return { terminal: state.terminal, submitted }
    const command = commands[submitted]
    if (!state.busy && state.phase === 'selectAction' && state.selectingPlayerId) {
      assert(
        command && state.turn === command.turn && state.selectingPlayerId === command.actorId,
        `unexpected real menu in ${runId}: ${state.turn}/${state.selectingPlayerId} at ${submitted}`,
      )
    }
    if (Date.now() - started >= timeoutMs)
      throw new Error(`battle did not finish: ${runId} ${JSON.stringify(state)}`)

    // Game acknowledges a key on its next logic tick. Reforge publishes the current
    // reward page only when it has been drawn and the trial's own hold has elapsed.
    const step = async (key) => {
      if (key) {
        await pressBattleKey(page, engine, report.actions, {
          key,
          context: runId,
          commandIndex: submitted,
        })
        if (engine === 'game') return
      }
      await waitForBattlePaint(page)
    }
    if (inspectMenu && (await inspectMenu(state, step, read))) continue
    await step(nextKey(state, command))
  }
}

export function requireFullPlan(runId, submitted, commands) {
  assert.equal(submitted, commands.length, `${runId} ended before all commands`)
}

export async function recordBattlePlan(journey, failures, plan) {
  const { newPage, out, report, capture } = journey
  const { result, runId, fragment, probes, verifyEnd } = plan
  const page = await newPage(runId)
  const trace = await recordBattleCase({ page, out, runId, result }, failures, async () => {
    const { read, initial } = await launchBattleTrial(
      page,
      journey,
      runId,
      result.configured,
      probes,
    )
    result.initial = initial
    if (capture.enabled) {
      report.fragment = fragment
      report.predecessor = { kind: 'battle-fixture', setup: result.configured }
      await capture.arm(page, { event: 'battle-fixture-ready', runId, state: initial.snapshot })
    }
    const { terminal, submitted } = await playPlan(page, journey, read, plan)
    result.terminal = terminal
    verifyEnd(terminal, submitted)
    if (capture.enabled)
      await capture.finish(page, { event: 'battle-result', runId, state: terminal })
  })
  if (trace.errors.length || trace.overflow || !trace.terminal)
    failures.push(`${runId}: incomplete native trace ${JSON.stringify(trace.errors)}`)
  console.log(
    `[${report.engine}] ${runId}: ${trace.actions.length} actions, ${trace.terminal?.result ?? 'incomplete'}`,
  )
  return trace
}
