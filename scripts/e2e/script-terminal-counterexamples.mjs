import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { isDirectCommand } from '../direct-command.mjs'
import {
  assertCounterBaseline,
  evidenceCounterexamples,
  readCounterRecordings,
} from './evidence-counterexamples.mjs'
import { verifyInnTriggerTerminal } from './inn-timing-intent.mjs'
import { compareNpcStateTraces } from './npc-transition-contract.mjs'

function finiteCounters(terminals, trigger) {
  const variants = []
  for (const receipt of terminals) {
    const reception = receipt === trigger
    for (const [phase, reason] of [
      [
        'stage-settled',
        reception
          ? 'aunt trigger lacks unique terminal'
          : 'finite script lacks unique terminal receipt',
      ],
      [
        'run-ended',
        reception
          ? 'aunt trigger lacks unique ending'
          : 'finite script lacks unique successful end',
      ],
    ])
      variants.push([
        `run${receipt.runId} missing ${phase}`,
        reason,
        (r) => {
          r.causes = r.causes.filter((e) => !(e.runId === receipt.runId && e.phase === phase))
        },
      ])
    variants.push([
      `run${receipt.runId} wrong ownership decision`,
      'terminal decision differs from ownership evidence',
      (r) => {
        r.causes.find((e) => e.order === receipt.terminal).decision =
          receipt.decision === 'stop' ? 'continue' : 'stop'
      },
    ])
  }
  const target = terminals.at(-1)
  for (const [name, reason, mutate] of [
    [
      'aborted end',
      'finite script aborted instead of completing',
      (e) => {
        e.aborted = true
      },
    ],
    [
      'end with wrong occurrence',
      'end belongs to another command',
      (e) => {
        e.occurrence.id++
      },
    ],
    [
      'end with wrong visit',
      'end scene visit changed',
      (e) => {
        e.sceneVisit++
      },
    ],
    [
      'end with wrong ready clock',
      'end missed ready frame',
      (e) => {
        e.clock.frameId++
      },
    ],
    [
      'end after first available draw',
      'finite script did not finish before first available draw',
      (e) => {
        e.order = target.draw + 1
      },
    ],
  ])
    variants.push([name, reason, (r) => mutate(r.causes.find((e) => e.order === target.ended))])
  return variants
}

// Either the old trigger has ended before the replacement, or the new selection
// was committed before the trigger's last command. Interleave just those runs,
// keeping each run's own order and the original set of receipt positions.
function overlapSelection(causes, trigger, replacement) {
  const [start, end] =
    trigger.decision === 'continue' ? [trigger.ended, replacement] : [replacement, trigger.command]
  const from = causes.findIndex((e) => e.order === start)
  const to = causes.findIndex((e) => e.order === end)
  assert(from >= 0 && from < to, 'missing disjoint reception and replacement windows')
  const window = causes.slice(from, to + 1)
  const orders = window.map((e) => e.order)
  const first = window[0].runId
  const reordered = [
    ...window.filter((e) => e.runId !== first),
    ...window.filter((e) => e.runId === first),
  ]
  for (const [i, event] of reordered.entries()) {
    event.order = orders[i]
    causes[from + i] = event
  }
}

function replacementCounters(reforge, trigger) {
  const { replacement } = verifyInnTriggerTerminal(reforge)
  const writer = (trace) =>
    trace.causes.find((e) => e.order === replacement).occurrence.command.command
  // The finite author path rejects a different or absent writer before
  // ownership can be inferred from the committed selection.
  const mismatch = '"rule":"execution-transition"'
  return [
    [
      'replacement target',
      mismatch,
      (r) => {
        writer(r).target.entity = 'e59'
      },
    ],
    [
      'replacement channel',
      mismatch,
      (r) => {
        writer(r).channel = 'auto'
      },
    ],
    [
      'replacement behavior',
      mismatch,
      (r) => {
        writer(r).selection.value = 'default'
      },
    ],
    [
      'overlapping reception and replacement',
      'aunt-replacement-safe-point-order',
      (r) => overlapSelection(r.causes, trigger, replacement),
    ],
    [
      'missing replacement',
      mismatch,
      (r) => {
        r.causes = r.causes.filter((e) => e.order !== replacement)
      },
    ],
  ]
}

/** Require the targeted rejection on recorded runs, including both reception orders. */
export function terminalCounterexamples(game, reforge, fragment) {
  assert(['001', '002'].includes(fragment), 'terminal counter scope must be 001 or 002')
  const baseline = compareNpcStateTraces(game, reforge, fragment)
  assertCounterBaseline(baseline)
  const terminals = (baseline.holdIntent ?? baseline.innTiming).terminals
  assert.equal(terminals.length, fragment === '001' ? 2 : 5)
  const trigger = terminals.find(({ command }) => {
    const { occurrence } = reforge.causes.find((e) => e.order === command)
    return occurrence.timing === 'interactive' && occurrence.self?.entity === 'e56'
  })
  const variants = finiteCounters(terminals, trigger)
  if (fragment === '002') {
    assert(trigger, 'missing reception trigger')
    variants.push(...replacementCounters(reforge, trigger))
  }
  return [
    ...evidenceCounterexamples(game, reforge, fragment),
    ...variants.map(([name, reason, mutate]) => {
      const changed = structuredClone(reforge)
      mutate(changed)
      const comparison = compareNpcStateTraces(game, changed, fragment)
      const { errors } = comparison.holdIntent ?? comparison.innTiming
      const field = fragment === '001' ? 'opening-authored-execution' : 'inn-authored-timing'
      assert(
        errors.some((message) => message.includes(reason)) &&
          comparison.findings.some((finding) => finding.field === field),
        `expected ${reason} for ${fragment} ${name}, got ${errors[0]?.slice(0, 150)}`,
      )
      return { name, status: 'rejected', errors }
    }),
  ]
}

if (isDirectCommand(import.meta.url)) {
  const [fragment, gamePath, reforgePath, output, ...extra] = process.argv.slice(2)
  assert(
    fragment && gamePath && reforgePath && output && !extra.length,
    'usage: script-terminal-counterexamples.mjs FRAGMENT GAME_REPORT REFORGE_REPORT OUTPUT_JSON',
  )
  const { game, reforge, inputs } = await readCounterRecordings(fragment, gamePath, reforgePath)
  const results = terminalCounterexamples(game, reforge, fragment)
  await writeFile(
    output,
    `${JSON.stringify({ status: 'passed', fragment, inputs, results }, null, 2)}\n`,
    { flag: 'wx' },
  )
  console.log(
    `${fragment} real-trace terminal counters: ${results.length}/${results.length} rejected; ${output}`,
  )
}
