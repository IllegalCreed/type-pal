import assert from 'node:assert/strict'
import { verifyGameAutoBatches, verifyGameAutoCycles } from './game-auto-contract.mjs'
import { movementTransitions, renderedPoseEvidence } from './npc-transition-contract.mjs'
import { verifyReportingRoute } from './reporting-route-contract.mjs'
import { readRoutePair, verifyRouteMotion } from './route-counter-motion.mjs'

const paths = process.argv.slice(2)
assert.equal(paths.length, 2, 'usage: reporting-route-counter.mjs GAME_005 REFORGE_005')
const { game: g, reforge: r, reports, frameCounts } = await readRoutePair('005', paths)
const actors = [{ entity: 'e83', scene: 's004' }]
function prove(left, right) {
  const gameBatches = verifyGameAutoBatches(left)
  return verifyReportingRoute(
    left,
    right,
    {
      motion: verifyRouteMotion(right, actors, frameCounts),
      gameBatches,
      gameCycles: verifyGameAutoCycles(left, actors, gameBatches),
      // Counts claim coverage only. Full comparison additionally runs both pose/draw oracles.
      gamePresentation: [{ id: 'e83', draws: renderedPoseEvidence(left, 'e83', 's004').length }],
      presentation: {
        actors: [{ id: 'e83', draws: renderedPoseEvidence(right, 'e83', 's004').length }],
      },
    },
    { moves: movementTransitions, renders: renderedPoseEvidence },
  )
}
const baseline = prove(g, r)
assert.equal(baseline.status, 'proved')
const relative = r.causes.find(
  (event) =>
    event.phase === 'command' &&
    event.occurrence?.command?.command?.kind === 'setEntityPosRelParty' &&
    event.occurrence.self.entity === 'e83',
)
assert(relative, 'missing report placement command')
const wrongRelative = {
  ...r,
  causes: r.causes.map((event) => {
    if (event.order !== relative.order) return event
    const result = structuredClone(event)
    result.occurrence.command.command.dcol += 0.25
    return result
  }),
}
assert.equal(wrongRelative.events, r.events)
assert.notEqual(
  wrongRelative.causes.find((event) => event.order === relative.order).occurrence.command.command
    .dcol,
  relative.occurrence.command.command.dcol,
)
assert.throws(() => prove(g, wrongRelative), /report occurrence differs from canonical author/)
const installed = g.causes.find(
  (event) =>
    event.phase === 'auto-selection-committed' && event.entity === 83 && event.label === 'L_886',
)
assert(installed)
assert.throws(
  () => prove({ ...g, causes: g.causes.filter((event) => event !== installed) }, r),
  /actual source selection\/cursor/,
)
const reset = g.events.find((event) => event.order === baseline.resets.game)
assert(reset, 'missing primary reset')
const wrongReset = {
  ...g,
  events: g.events.map((event) =>
    event === reset
      ? {
          ...event,
          state: {
            ...event.state,
            position: [event.state.position[0] + 4, event.state.position[1]],
          },
        }
      : event,
  ),
}
assert.throws(() => prove(wrongReset, r), /source reset borrowed its target/)
const page = r.pages.find(
  (event) => event.scene === 's004' && event.page && event.order > baseline.resets.reforge,
)
assert(page?.actors?.e83, 'missing actual report page')
const borrowed = {
  ...r,
  pages: r.pages.map((event) =>
    event === page
      ? {
          ...event,
          actors: { ...event.actors, e83: { ...event.actors.e83, position: [139.5, 34.25, 0] } },
        }
      : event,
  ),
}
assert.throws(() => prove(g, borrowed), /report page borrowed its standing actor/)
assert.throws(
  () => prove(g, { ...r, pages: r.pages.filter((event) => event !== page) }),
  /complete approved dialogue/,
)
const end = g.causes.find((event) => event.phase === 'wait-end' && event.occurrence?.ip === 907)
assert(end)
const wrongOwner = g.causes.with(g.causes.indexOf(end), { ...end, runId: end.runId + 1 })
assert.throws(() => prove({ ...g, causes: wrongOwner }, r), /twelve-frame primary wait/)
const hidden = r.pages.with(r.pages.indexOf(page), {
  ...page,
  actors: { ...page.actors, e83: { ...page.actors.e83, visible: false } },
})
assert.throws(() => prove(g, { ...r, pages: hidden }), /report page borrowed its standing actor/)
console.log(
  JSON.stringify({
    kind: 'reporting-route-counter',
    scope: 'diagnostic raw only; no acceptance',
    reports,
    baseline,
    counters: [
      'legal wrong relative offset retaining every actor/draw',
      'missing actual primary selector',
      'wrong actual reset target',
      'borrowed quarter-tile page position',
      'missing real dialogue page',
      'wait ended by another command runner',
      'invisible speaker at the correct position',
    ],
    result: 'rejected',
  }),
)
