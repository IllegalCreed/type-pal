import assert from 'node:assert/strict'
import { playCapital } from './capital-quay.mjs'
import { bough } from './miao-bough.mjs'
import { cavernMain } from './miao-cavern.mjs'
import { cavity, herbs } from './miao-clearing.mjs'
import { daliRoad } from './miao-dali.mjs'
import { descent, family, lower, roots } from './miao-descent.mjs'
import { farSide } from './miao-farside.mjs'
import { lift } from './miao-first-flight.mjs'
import { firstGift } from './miao-first-gift.mjs'
import { ride } from './miao-flight.mjs'
import { hollows } from './miao-hollows.mjs'
import { home } from './miao-home.mjs'
import { runMarch } from './miao-march.mjs'
import { atNest, nest, nestRoutes } from './miao-nest.mjs'
import { atNorth, north } from './miao-north.mjs'
import { shareFruit } from './miao-offering.mjs'
import { peachMain } from './miao-peach.mjs'
import { atPerch, perch } from './miao-perch.mjs'
import { phoenix, runPhoenix } from './miao-phoenix.mjs'
import { runGathering } from './miao-pickups.mjs'
import { raptor } from './miao-raptor.mjs'
import { journeys, runRoad } from './miao-road.mjs'
import { secondLift } from './miao-second-flight.mjs'
import { secondGift } from './miao-second-gift.mjs'
import { canopy, runTreetops } from './miao-treetops.mjs'
import { twig } from './miao-twig.mjs'

function forestLeg(spec, select = () => spec) {
  return [
    spec,
    (_spec, args, live) => runMarch(select(args[args.indexOf('--engine') + 1]), args, live),
  ]
}

// Keep forks out of the main line. The only engine-specific detours
// are the very same audited input sequences used by each fragment.
export const miaoMain = [
  [home, playCapital],
  ...journeys.map((s) => [s, runRoad]),
  [canopy, runTreetops],
  [hollows, runMarch],
  [firstGift, shareFruit],
  forestLeg(perch, atPerch),
  [lift, ride],
  forestLeg(north, atNorth),
  ...[raptor, bough].map((s) => [s, runMarch]),
  [secondLift, ride],
  ...[descent, lower, roots, family].map((s) => [s, runMarch]),
  [secondGift, shareFruit],
  [twig, runMarch],
  [farSide, playCapital],
  ...nestRoutes.map((s) => (s === nest ? forestLeg(nest, atNest) : forestLeg(s))),
  [phoenix, (_spec, args, live) => runPhoenix(args, live)],
  [herbs, runGathering],
  [cavity, playCapital],
  ...cavernMain,
  ...peachMain,
  ...daliRoad,
]

export const miaoEntry = home
export const miaoDrivers = new Map()
for (const [i, [s, run]] of miaoMain.entries()) {
  assert.equal(s.fragment, String(158 + i))
  if (i) {
    const [prior] = miaoMain[i - 1]
    assert.deepEqual(s.start, prior.end)
    assert.equal(s.startEvent, prior.endEvent)
  }
  miaoDrivers.set(s.fragment, (args, live) => run(s, args, live))
}
export const miaoGoal = daliRoad.at(-1)[0]
export function miaoPlan(last = miaoGoal.fragment) {
  assert(miaoDrivers.has(last), 'unregistered Miao terminal')
  const ids = [...miaoDrivers.keys()]
  return ids.slice(0, ids.indexOf(last) + 1)
}
