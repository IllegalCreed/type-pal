import assert from 'node:assert/strict'
import { verifyEntityActionTimelines } from './entity-action-contract.mjs'
import { scopeNpcStoryTrace } from './npc-story-scope.mjs'
import {
  actorTransitions,
  compareNpcStateTraces,
  readNpcTrace,
  renderedPoseEvidence,
} from './npc-transition-contract.mjs'
import { pageCycleProgressCertificates } from './page-cycle-progress.mjs'
import { recompareRecording } from './recompare-recording.mjs'
import { checkSpriteResources } from './sprite-resource-contract.mjs'
import { storyProofPrefix } from './story-presentation-intent.mjs'

const paths = process.argv.slice(2)
assert.equal(paths.length, 2, 'usage: page-cycle-progress-counter.mjs GAME_006 RF_006')
const positive = await recompareRecording('006', ...paths)
assert.equal(positive.status, 'passed')
assert.deepEqual(positive.sourceChanges, [])
assert.deepEqual(positive.comparison.findings, [])
const timing = positive.comparison.storyTiming,
  receipt = positive.comparison.acceptedDifferences.find(
    (event) => event.id === 'e203' && event.type === 'causal-page-cycle-progress',
  )
assert(receipt, 'full comparison did not exercise actual island page cycle')
console.log(JSON.stringify({ phase: 'baseline', findings: 0, sourceChanges: 0, receipt }))
const [game, reforge] = await Promise.all(paths.map(readNpcTrace)),
  fullGame = storyProofPrefix(game.trace, game.rawTrace),
  fullReforge = storyProofPrefix(reforge.trace, reforge.rawTrace),
  actions = verifyEntityActionTimelines(fullReforge),
  // The story receipt keeps verified calls in routeEvidence. coverage.gameCycles is only a count.
  gameCycles = timing.routeEvidence.source,
  access = { renders: renderedPoseEvidence, states: actorTransitions },
  participants = [{ scene: 's014', entity: 'e203' }],
  certificate = (trace) =>
    pageCycleProgressCertificates(
      fullGame,
      trace,
      participants,
      {
        gamePresentation: timing.gamePresentation,
        presentation: timing.presentation,
        gameCycles,
        actions,
      },
      access,
    )
assert.equal(gameCycles.length, timing.coverage.gameCycles)
assert.deepEqual(certificate(fullReforge).proved, [receipt.evidence])
const raw = reforge.rawTrace,
  drawn = raw.events.find(
    (event) =>
      event.kind === 'actor-render' &&
      event.id === 'e203' &&
      event.scene === 's014' &&
      event.state.drawStatus === 'drawn' &&
      event.state.frame === 1,
  )
assert(drawn, 'needs an actual moving page frame')
const replacement = raw.events.find(
  (event) =>
    event.kind === 'actor-render' &&
    event.id === 'e203' &&
    event.sceneVisit === drawn.sceneVisit &&
    event.state.drawStatus === 'drawn' &&
    event.state.frame === 0 &&
    event.state.frameResourceId < drawn.order,
)
assert(replacement, 'needs an earlier actual decoded frame-zero resource')
assert.deepEqual(drawn.state.geometry.worldRect, replacement.state.geometry.worldRect)
const wrongRaw = {
    ...raw,
    events: raw.events.map((event) =>
      event === drawn
        ? {
            ...event,
            state: {
              ...event.state,
              frame: replacement.state.frame,
              frameResourceId: replacement.state.frameResourceId,
            },
          }
        : event,
    ),
  },
  wrong = scopeNpcStoryTrace(wrongRaw, reforge.report.storyScope),
  resources = await checkSpriteResources(wrong, 'reforge', process.cwd())
assert.equal(resources.status, 'proved', JSON.stringify(resources.witness))
const rejectedDraw = certificate(storyProofPrefix(wrong, wrongRaw))
assert.equal(rejectedDraw.proved.length, 0)
assert.match(rejectedDraw.declined[0].reason, /page cycle has the wrong actual drawn frame/)
const counter = compareNpcStateTraces(game.trace, wrong, '006', {
  rawGame: game.rawTrace,
  rawReforge: wrongRaw,
  frameCounts: resources.frameCounts,
})
assert(
  counter.storyTiming.errors.some((error) =>
    error.includes('e203: incorrect actual rendered frame'),
  ),
)
assert(counter.findings.length)
assert(!counter.acceptedDifferences.some((event) => event.type === receipt.type))
console.log(
  JSON.stringify({
    phase: 'legal-wrong-draw',
    order: drawn.order,
    from: 1,
    to: 0,
    resources: resources.status,
    rejected: true,
  }),
)
// replaceScene and syncBases may both register the same track before the first draw.
// Removing only the last receipt still leaves evidence for the installation.
const installations = new Set(
  fullReforge.causes.filter(
    (event) =>
      event.phase === 'action-installed' &&
      event.installed.some(
        (entry) => entry.entity === receipt.id && entry.base?.trackId === receipt.evidence.trackId,
      ),
  ),
)
assert([...installations].some((event) => event.order === receipt.evidence.installation))
const gate = fullReforge.causes.find(
  (event) =>
    event.phase === 'action-gate' && event.trackId === receipt.evidence.trackId && !event.paused,
)
assert(gate, 'expected a gate that actually advanced this track')
const mutations = [
  [
    'missing-installation',
    fullReforge.causes.filter((event) => !installations.has(event)),
    /page cycle lacks actual install\/selection/,
    /selected action is not installed on this entity/,
  ],
  [
    'borrowed-installation-visit',
    fullReforge.causes.map((event) =>
      installations.has(event) ? { ...event, sceneVisit: event.sceneVisit + 1 } : event,
    ),
    /page cycle lacks actual install\/selection/,
    /rendered scene missing page-action installation evidence/,
  ],
  [
    'unrelated-cycle-held',
    fullReforge.causes.map((event) =>
      event === gate ? { ...event, paused: true, inputs: { ...event.inputs, held: true } } : event,
    ),
    /page cycle advance coverage missing/,
    /action advanced without unpaused gate/,
  ],
]
for (const [name, causes, pageFailure, timelineFailure] of mutations) {
  const trace = { ...fullReforge, causes }
  const { proved, declined } = certificate(trace)
  assert.equal(proved.length, 0, name)
  assert.equal(declined.length, 1, name)
  assert.match(declined[0].reason, pageFailure)
  assert.throws(
    () => verifyEntityActionTimelines(trace),
    { code: 'ERR_ASSERTION', message: timelineFailure },
    name,
  )
}
console.log(
  JSON.stringify({
    status: 'passed',
    scope: 'actual raw diagnostic counter; no final E2E acceptance',
    baseline: { findings: 0, sourceChanges: 0, storyTiming: timing.status },
    receipt,
    rejected: ['legal-wrong-draw', ...mutations.map(([name]) => name)],
  }),
)
