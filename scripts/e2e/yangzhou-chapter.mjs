import assert from 'node:assert/strict'
import { continuousJourneyBudget } from './continuous-action-policy.mjs'
import { arrival, runArrival } from './yangzhou-arrival.mjs'
import { delivery, runDelivery } from './yangzhou-delivery.mjs'
import { exitGate, runExitGate } from './yangzhou-exit-gate.mjs'
import { inn, runInn } from './yangzhou-inn.mjs'
import { lodging, runLodging } from './yangzhou-lodging.mjs'
import { mansion, runMansion } from './yangzhou-mansion.mjs'
import { mountainMain } from './yangzhou-mountain-routes.mjs'
import { night, runNight } from './yangzhou-night.mjs'
import { passage, runPassage } from './yangzhou-passage.mjs'
import { patrol, runPatrol } from './yangzhou-patrol.mjs'
import { pickup, runPickup } from './yangzhou-pickup.mjs'
import { pursuit, runPursuit } from './yangzhou-pursuit.mjs'
import { roof, runRoof } from './yangzhou-roof.mjs'
import { runTrial, trial } from './yangzhou-trial.mjs'
import { runVerdict, verdict } from './yangzhou-verdict.mjs'
import { runWell, well } from './yangzhou-well.mjs'
import { rooftopWindow, runWindow } from './yangzhou-window.mjs'
export const yangzhouMain = [
  [arrival, runArrival],
  [lodging, runLodging],
  [night, runNight],
  [inn, runInn],
  [rooftopWindow, runWindow],
  [patrol, runPatrol],
  [roof, runRoof],
  [pickup, runPickup],
  [delivery, runDelivery],
  [mansion, runMansion],
  [pursuit, runPursuit],
  [well, runWell],
  [trial, runTrial],
  [passage, runPassage],
  [verdict, runVerdict],
  [exitGate, runExitGate],
  ...mountainMain,
]

export const yangzhouDrivers = new Map()
for (const [index, [spec, run]] of yangzhouMain.entries()) {
  assert.equal(spec.fragment, String(66 + index).padStart(3, '0'))
  assert.equal(typeof run, 'function')
  if (index) {
    const prior = yangzhouMain[index - 1][0]
    assert.deepEqual(spec.start, prior.end)
    assert.equal(spec.startEvent, prior.endEvent)
  }
  assert(!Object.hasOwn(spec.maps, 's112'))
  yangzhouDrivers.set(spec.fragment, run)
}
export const yangzhouEntry = arrival
export const capitalGoal = yangzhouMain.at(-1)[0]
assert.equal(capitalGoal.fragment, '096')
assert.deepEqual(capitalGoal.end, { scene: 's107', position: [83, 22], facing: 'up' })
export function yangzhouPlan(last = capitalGoal.fragment) {
  const ids = [...yangzhouDrivers.keys()]
  assert(yangzhouDrivers.has(last), 'unregistered Yangzhou terminal')
  return ids.slice(0, ids.indexOf(last) + 1)
}

export function yangzhouJourneyBudget(plan, hold) {
  assert.deepEqual(plan, yangzhouPlan(plan.at(-1)))
  const gate = plan.indexOf(exitGate.fragment)
  const city = gate < 0 ? plan.length : gate + 1
  const first = continuousJourneyBudget(city, hold)
  if (city === plan.length) return first
  const second = continuousJourneyBudget(plan.length - city, hold)
  // Review time is a single deadline shared by both chapters.
  return hold ? first : first + second
}

export function verifyCapitalRoad(trace, game) {
  const { control, routeReady, routeDialogue, scene } = trace.final
  assert.deepEqual([control, routeReady, routeDialogue, scene], [true, true, false, 's107'])
  assert(trace.worldRenders.some((q) => q.scene === 's107'))
  assert(!trace.worldRenders.some((q) => q.scene === 's112'), 'entered capital')
  assert(
    !trace.causes.some((e) =>
      game
        ? e.phase === 'command' && e.channel === 'trigger' && (e.actor === 1991 || e.ip === 15499)
        : e.phase === 'run-started' && e.author?.entity === 'e1991',
    ),
    'capital trigger fired',
  )
}

// The two chapters share one pair of browser documents. The fifth ends
// just outside the gate. Chapter six consumes that live world directly.
export function yangzhouChapters(boundaries) {
  const ids = yangzhouPlan()
  assert.deepEqual(
    boundaries.map((b) => b.fragment),
    ids,
  )
  const gate = ids.indexOf(exitGate.fragment)
  assert.equal(gate, 15)
  assert.deepEqual(exitGate.end, { scene: 's105', position: [74, 60], facing: 'up' })
  assert.equal(ids[gate + 1], '082')
  const sections = [
    [5, ids.slice(0, gate + 1), exitGate],
    [6, ids.slice(gate + 1), capitalGoal],
  ]
  return sections.map(([chapter, fragments, goal]) => {
    const last = boundaries[ids.indexOf(goal.fragment)]
    assert.deepEqual(
      last.engines.map((e) => e.engine),
      ['game', 'reforge'],
    )
    for (const [index, e] of last.engines.entries()) {
      assert.deepEqual(e.end, { ...goal.end, controlReturned: true })
      assert(Number.isFinite(e.document) && /^[a-f0-9]{64}$/u.test(e.receipt))
      for (const edge of boundaries) {
        assert.equal(edge.engines[index].engine, e.engine)
        assert.equal(edge.engines[index].document, e.document)
      }
    }
    return { chapter, fragments, end: last }
  })
}
