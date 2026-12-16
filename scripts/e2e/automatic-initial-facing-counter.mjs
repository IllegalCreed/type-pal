import assert from 'node:assert/strict'
import { initialFacingInterval } from './automatic-initial-facing.mjs'
import { readCounterReports } from './evidence-counterexamples.mjs'
import { actorTransitions, renderedPoseEvidence } from './npc-transition-contract.mjs'
import { comparePatrol } from './patrol-counter-input.mjs'
import { substitutePatrolFrame } from './patrol-draw-counterexample.mjs'
import { checkSpriteResources } from './sprite-resource-contract.mjs'

const paths = process.argv.slice(2)
assert.equal(paths.length, 2, 'usage: automatic-initial-facing-counter.mjs GAME_005 RF_005')
const [game, reforge] = await readCounterReports('005', paths)
const { comparison: positive } = await comparePatrol(game, reforge.trace, reforge.rawTrace)
assert.equal(positive.storyTiming.status, 'passed')
assert.deepEqual(positive.findings, [])
const difference = positive.acceptedDifferences.find(
  (event) => event.id === 'e84' && event.type === 'approved-automatic-initial-facing',
)
const gameTransitions = actorTransitions(game.trace, 'e84', 's004')
const gameRenders = renderedPoseEvidence(game.trace, 'e84', 's004')
const certificate = (trace) =>
  initialFacingInterval({
    fragment: '005',
    id: 'e84',
    game: game.trace,
    reforge: trace,
    gameTransitions,
    reforgeTransitions: actorTransitions(trace, 'e84', 's004'),
    gameRenders,
    reforgeRenders: renderedPoseEvidence(trace, 'e84', 's004'),
    storyTiming: positive.storyTiming,
  })
const receipt = certificate(reforge.trace)
assert(receipt, '005 lacks the actual initial poses and first turn')
if (receipt.game.seed.facing === receipt.reforge.seed.facing)
  assert.equal(difference, undefined, 'equal initial poses classified as different')
else assert.deepEqual(difference, { type: 'approved-automatic-initial-facing', ...receipt })
console.log(JSON.stringify({ phase: 'baseline', findings: 0, receipt }))
const raw = reforge.trace.events,
  prefixDraw = raw.find(
    (event) =>
      event.kind === 'actor-render' &&
      event.id === 'e84' &&
      event.scene === 's004' &&
      event.sceneVisit === receipt.reforge.seed.sceneVisit &&
      event.source === 'render:world' &&
      event.state.drawStatus === 'drawn' &&
      event.order < receipt.reforge.writer.observation,
  )
assert(prefixDraw, 'needs an actual initial draw')
const wrongPrefix = {
  ...reforge.trace,
  events: raw.map((event) =>
    event === prefixDraw ? { ...event, state: { ...event.state, facing: 'left' } } : event,
  ),
}
assert.equal(certificate(wrongPrefix), null)
const prefixResource = await checkSpriteResources(wrongPrefix, 'reforge', process.cwd())
assert.equal(prefixResource.status, 'proved')
const {
  draw: drawn,
  replacement,
  trace: wrongDraw,
  rawTrace: wrongRaw,
} = substitutePatrolFrame(reforge, 'e84', receipt.reforge.writer.observation)
assert.deepEqual(
  certificate(wrongDraw),
  receipt,
  'later draw must not be folded into the initial interval',
)
const { comparison: counter, resourceProof } = await comparePatrol(game, wrongDraw, wrongRaw)
assert(
  counter.storyTiming.errors.some((error) =>
    error.includes('e84: incorrect actual rendered frame'),
  ),
)
assert(counter.findings.length)
assert(
  !counter.acceptedDifferences.some((event) => event.type === 'approved-automatic-initial-facing'),
)
const rejected = ['legal-wrong-initial-facing', 'legal-wrong-post-initial-draw']
for (const [name, trace] of [
  [
    'missing-real-writer',
    {
      ...reforge.trace,
      causes: reforge.trace.causes.filter(
        (event) => event.order !== receipt.reforge.writer.command,
      ),
    },
  ],
  [
    'borrowed-visit',
    {
      ...reforge.trace,
      events: raw.map((event) =>
        event === prefixDraw ? { ...event, sceneVisit: event.sceneVisit + 1 } : event,
      ),
    },
  ],
  [
    'wrong-post-initial-facing',
    {
      ...reforge.trace,
      events: raw.map((event) =>
        event.order === receipt.reforge.writer.observation
          ? { ...event, state: { ...event.state, facing: 'left' } }
          : event,
      ),
    },
  ],
]) {
  if (name === 'borrowed-visit')
    assert.throws(() => certificate(trace), /incomplete render span/, name)
  else assert.equal(certificate(trace), null, name)
  rejected.push(name)
}
console.log(
  JSON.stringify({
    status: 'passed',
    scope: 'current raw diagnostic counter; no final E2E acceptance',
    baseline: { findings: positive.findings.length, storyTiming: positive.storyTiming.status },
    receipt,
    mutation: {
      order: drawn.order,
      from: drawn.state.frame,
      to: replacement.state.frame,
    },
    resourceProof,
    rejected,
  }),
)
