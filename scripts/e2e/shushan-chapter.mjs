import assert from 'node:assert/strict'
import { gate, runGate } from './shushan-gate.mjs'
import { halls, runHalls } from './shushan-halls.mjs'
import { pillarMain } from './shushan-pillars.mjs'
import { towerMain } from './shushan-tower.mjs'

export const shushanMain = [
  { spec: gate, run: runGate },
  ...[halls.hall, halls.pearl, halls.farewell].map((spec) => ({
    spec,
    run: (args, live) => runHalls(spec, args, live),
  })),
  ...towerMain,
  ...pillarMain,
]

export const shushanEntry = gate
export const bedsideGoal = shushanMain.at(-1).spec
export const shushanDrivers = new Map()
for (const [index, { spec, run }] of shushanMain.entries()) {
  assert.equal(spec.fragment, String(121 + index))
  assert.equal(typeof run, 'function')
  if (index) {
    const prior = shushanMain[index - 1].spec
    assert.deepEqual(spec.start, prior.end)
    assert.equal(spec.startEvent, prior.endEvent)
  }
  shushanDrivers.set(spec.fragment, run)
}
assert.equal(bedsideGoal.fragment, '157')
assert.deepEqual(bedsideGoal.end, { scene: 's174', position: [47, 14], facing: 'right' })

export function shushanPlan(last = bedsideGoal.fragment) {
  assert(shushanDrivers.has(last), 'unregistered Shushan terminal')
  const ids = [...shushanDrivers.keys()]
  return ids.slice(0, ids.indexOf(last) + 1)
}
