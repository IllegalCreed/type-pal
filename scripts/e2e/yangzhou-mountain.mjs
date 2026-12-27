import assert from 'node:assert/strict'
import { compareHike } from './guiyin-hike-compare.mjs'
import { compareMountainCrossing } from './mountain-field-ledger.mjs'
import { capital, cow } from './yangzhou-capital.mjs'
import { compareCapital, compareCow } from './yangzhou-capital-compare.mjs'
import { revisit, warningAgain, warningVisit } from './yangzhou-cave.mjs'
import { compareRevisit, compareWarning, compareWarningAgain } from './yangzhou-cave-compare.mjs'
import { descent, innTrack } from './yangzhou-descent.mjs'
import { compareInnTrack, comparePearl, compareUpperPassage } from './yangzhou-descent-compare.mjs'
import {
  compareBridge,
  compareMerchant,
  comparePlank,
  compareScouts,
  compareSword,
  compareUnescorted,
} from './yangzhou-field-compare.mjs'
import { forest } from './yangzhou-forest.mjs'
import { compareForest } from './yangzhou-forest-compare.mjs'
import { bridge, merchant, plank } from './yangzhou-merchant.mjs'
import { mountainRoutes } from './yangzhou-mountain-routes.mjs'
import { northRoad } from './yangzhou-north-road.mjs'
import { pass } from './yangzhou-pass.mjs'
import { pearl, upperPassage } from './yangzhou-pearl.mjs'
import { corpses, rescue } from './yangzhou-rescue.mjs'
import { compareCorpses, compareRescue } from './yangzhou-rescue-compare.mjs'
import { bargain, scholar } from './yangzhou-scholar.mjs'
import { compareBargain, compareScholar } from './yangzhou-scholar-compare.mjs'
import { scouts, sword, unescorted } from './yangzhou-sword.mjs'
import { toad } from './yangzhou-toad.mjs'
import { compareToad } from './yangzhou-toad-compare.mjs'

// Keep comparison-only modules outside the browser's dependency graph.
const checks = new Map([
  [northRoad, (game, reforge) => compareHike(northRoad, game, reforge)],
  [scholar, compareScholar],
  [sword, compareSword],
  [pass, compareMountainCrossing(pass)],
  [merchant, compareMerchant],
  [bridge, compareBridge],
  [warningVisit, compareWarning],
  [revisit, compareRevisit],
  [toad, compareToad],
  [pearl, comparePearl],
  [descent, compareMountainCrossing(descent)],
  [innTrack, compareInnTrack],
  [forest, compareForest],
  [rescue, compareRescue],
  [capital, compareCapital],
  [bargain, compareBargain],
  [scouts, compareScouts],
  [unescorted, compareUnescorted],
  [plank, comparePlank],
  [warningAgain, compareWarningAgain],
  [upperPassage, compareUpperPassage],
  [corpses, compareCorpses],
  [cow, compareCow],
])
assert.equal(checks.size, mountainRoutes.length)
export const mountainSegments = mountainRoutes.map((route) => {
  const compare = checks.get(route.spec)
  assert.equal(typeof compare, 'function')
  return { ...route, compare }
})
export const mountainComparators = new Map(
  mountainSegments.map(({ spec, compare }) => [spec.fragment, compare]),
)
assert.equal(mountainComparators.size, mountainSegments.length)
