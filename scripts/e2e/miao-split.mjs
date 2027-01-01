import assert from 'node:assert/strict'
import { ginkgo } from './miao-bough.mjs'
import { cavernRoutes } from './miao-cavern.mjs'
import { miaoMain } from './miao-chapter.mjs'
import { miaoComparators } from './miao-chapter-checks.mjs'
import { daliRoutes } from './miao-dali.mjs'
import { trialFruit } from './miao-descent.mjs'
import { retrace } from './miao-farside.mjs'
import { gardens } from './miao-gardens.mjs'
import { noTarget } from './miao-no-target.mjs'
import { canopyBranches } from './miao-orchard.mjs'
import { peachRoutes } from './miao-peach.mjs'
import { woodBattlePages } from './miao-peach-lines.mjs'
import { taoist } from './miao-peach-taoist.mjs'
import { checkSplitOrder } from './story-action-order.mjs'
import { publishStoryBattleSplit } from './story-battle-split.mjs'
import { chapterSplitOptions } from './story-chapter-split.mjs'
import { directStoryCommand } from './story-journey.mjs'

export function miaoSplitOptions(spec) {
  // Count manual pages, with one timed notice for a pickup that takes
  // no input. The missed offering has a notice without a visit.
  const worldPages =
    spec.fragment === noTarget.fragment
      ? 1
      : (spec.worldPages ??
        spec.pages ??
        spec.visits.reduce((n, v) => n + (v.pages || Number(v.item !== undefined)), 0))
  const battlePages = spec === taoist ? woodBattlePages : spec.battlePages
  return chapterSplitOptions(spec, { worldPages, battlePages })
}

// The same definitions drive the main journey and publication. Every
// detour needs its own comparator and must stay out of the live driver.
export function miaoSplitRoutes() {
  const routes = new Map(miaoMain.map(([s]) => [s.fragment, s]))
  assert.equal(routes.size, miaoMain.length)
  const add = (s) => {
    assert(s.fragment.includes('-') && !routes.has(s.fragment), s.fragment)
    routes.set(s.fragment, s)
  }
  for (const s of [...gardens, ...canopyBranches, ginkgo, noTarget, trialFruit, retrace]) add(s)
  for (const [s] of [...cavernRoutes, ...peachRoutes, ...daliRoutes]) {
    if (s.fragment.includes('-')) add(s)
    else assert.equal(routes.get(s.fragment), s)
  }
  assert.deepEqual(new Set(routes.keys()), new Set(miaoComparators.keys()))
  for (const [id, spec] of routes) {
    assert.equal(typeof miaoComparators.get(id), 'function')
    miaoSplitOptions(spec)
  }
  return routes
}

if (directStoryCommand(import.meta.url)) {
  const [fragment, ...paths] = process.argv.slice(2)
  const spec = miaoSplitRoutes().get(fragment)
  assert(spec)
  await checkSplitOrder(fragment, paths)
  await publishStoryBattleSplit(miaoSplitOptions(spec), paths)
}
