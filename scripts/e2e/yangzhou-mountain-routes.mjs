import assert from 'node:assert/strict'
import { capital, cow, runCapital, runCow } from './yangzhou-capital.mjs'
import {
  revisit,
  runRevisit,
  runWarning,
  runWarningAgain,
  warningAgain,
  warningVisit,
} from './yangzhou-cave.mjs'
import { descent, innTrack, runDescent, runInnTrack } from './yangzhou-descent.mjs'
import { exitGate } from './yangzhou-exit-gate.mjs'
import { forest, runForest } from './yangzhou-forest.mjs'
import { bridge, merchant, plank, runBridge, runMerchant, runPlank } from './yangzhou-merchant.mjs'
import { northRoad, runNorthRoad } from './yangzhou-north-road.mjs'
import { pass, runPass } from './yangzhou-pass.mjs'
import { pearl, runPearl, runUpperPassage, upperPassage } from './yangzhou-pearl.mjs'
import { corpses, rescue, runCorpses, runRescue } from './yangzhou-rescue.mjs'
import { bargain, runBargain, runScholar, scholar } from './yangzhou-scholar.mjs'
import { runScouts, runSword, runUnescorted, scouts, sword, unescorted } from './yangzhou-sword.mjs'
import { runToad, toad } from './yangzhou-toad.mjs'

// The side trips only read their own parent. A branch endpoint cannot
// silently replace the mainline checkpoint with the same grid position.
const main = [
  [northRoad, runNorthRoad],
  [scholar, runScholar],
  [sword, runSword],
  [pass, runPass],
  [merchant, runMerchant],
  [bridge, runBridge],
  [warningVisit, runWarning],
  [revisit, runRevisit],
  [toad, runToad],
  [pearl, runPearl],
  [descent, runDescent],
  [innTrack, runInnTrack],
  [forest, runForest],
  [rescue, runRescue],
  [capital, runCapital],
]
const branches = [
  [bargain, runBargain, northRoad],
  [scouts, runScouts, scholar],
  [unescorted, runUnescorted, northRoad],
  [plank, runPlank, merchant],
  [warningAgain, runWarningAgain, warningVisit],
  [upperPassage, runUpperPassage, toad],
  [corpses, runCorpses, forest],
  [cow, runCow, rescue],
]
export const mountainRoutes = [...main, ...branches].map(([spec, run, source], i) => {
  const parent = source ?? (i === 0 ? exitGate : main[i - 1][0])
  const { fragment } = spec
  if (!source) assert.equal(fragment, String(i + 82).padStart(3, '0'))
  assert.deepEqual([spec.start, spec.startEvent], [parent.end, parent.endEvent])
  assert.equal(typeof run, 'function')
  assert(!Object.hasOwn(spec.maps, 's112'))
  return { spec, run, from: parent.fragment, branch: Boolean(source) }
})
export const mountainMain = main.map(([spec, run]) => [spec, run])
assert.deepEqual(capital.end, { scene: 's107', position: [83, 22], facing: 'up' })
