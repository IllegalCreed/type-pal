import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { continuousCausalOwnerTrace } from './continuous-causal-window.mjs'
import { readReleasedDiagnosticPair } from './continuous-diagnostic-handoff.mjs'
import { createEarlyContinuousComparison } from './continuous-early-parity.mjs'
import { openContinuousStoryEvidence } from './continuous-story-evidence.mjs'
import { compareNpcStateTraces, readNpcTrace } from './npc-transition-contract.mjs'
import { checkSpriteResources } from './sprite-resource-contract.mjs'

// In a single page the inn inherits live owners from the opening. Rebuild their
// causal prefix from the released pair, never from an isolated 002 state sample.
async function continuousInn(path) {
  const opened = await openContinuousStoryEvidence(path)
  const replay = createEarlyContinuousComparison()
  const check = async (fragment) => {
    const { inputs, expected } = await readReleasedDiagnosticPair(opened, fragment)
    const result = await replay(fragment, inputs, expected)
    assert.deepEqual(result.detail.findings, [], `unproved continuous ${fragment}`)
    assert.equal(result.detail.status, 'passed')
    return result
  }
  await check('001')
  const { pair, causalWindows } = await check('002')
  const [game, reforge] = causalWindows.map(continuousCausalOwnerTrace)
  return {
    pair,
    options: {
      rawGame: pair[0].raw,
      rawReforge: pair[1].raw,
      causalOwnerTraces: { game, reforge },
    },
  }
}

const paths = process.argv.slice(2)
assert.equal(
  paths.length,
  2,
  'usage: inn-standing-counter.mjs GAME_002_REPORT REFORGE_002_REPORT | --controller CONTINUOUS_BOTH',
)
const {
  pair: [game, reforge],
  options,
} =
  paths[0] === '--controller'
    ? await continuousInn(paths[1])
    : { pair: await Promise.all(paths.map(readNpcTrace)) }
for (const recording of [game, reforge]) assert.equal(recording.report.fragment, '002')
const compare = (trace) => compareNpcStateTraces(game.trace, trace, '002', options)
const positive = compare(reforge.trace)
assert.equal(positive.innTiming.status, 'passed')
assert.deepEqual(positive.findings, [])
const standing = positive.acceptedDifferences.find(
  (event) => event.id === 'e60' && event.type === 'explicit-take-before-first-draw',
)
const culled = positive.acceptedDifferences.find(
  (event) => event.id === 'e60' && event.type === 'offscreen-movement-draw',
)
assert(
  standing?.evidence.length && culled?.evidence.length === 2,
  'counter needs standing and two offscreen commits',
)
const overlay = standing.evidence[0]
assert.deepEqual(
  [overlay.frame, overlay.suspendedFrame],
  [9, 11],
  'unexpected taken idle and stride',
)
const drawn = reforge.trace.events.find(
  (event) => event.kind === 'actor-render' && event.id === 'e60' && event.order === overlay.order,
)
assert(drawn && drawn.state.frame === overlay.frame, 'counter needs the actual taken idle draw')
const rejected = []
for (const frame of [overlay.suspendedFrame, overlay.frame + 1]) {
  const stride = reforge.trace.events.find(
    (event) =>
      event.kind === 'actor-render' &&
      event.id === drawn.id &&
      event.order < drawn.order &&
      event.state.assetId === drawn.state.assetId &&
      event.state.frame === frame &&
      Number.isSafeInteger(event.state.frameResourceId),
  )
  assert(stride, 'counter needs an earlier actual stride resource')
  const mutated = {
    ...reforge.trace,
    events: reforge.trace.events.map((event) =>
      event === drawn
        ? {
            ...event,
            state: {
              ...event.state,
              frame: stride.state.frame,
              frameResourceId: stride.state.frameResourceId,
            },
          }
        : event,
    ),
  }
  const resources = await checkSpriteResources(
    {
      ...mutated,
      // Validate the changed NPC's actual resource. Historical party anchors may differ;
      // the full comparison still includes every participant and is diagnostic only.
      events: mutated.events.filter(
        (event) => event.kind !== 'actor-render' || event.id === drawn.id,
      ),
    },
    'reforge',
    fileURLToPath(new URL('../../', import.meta.url)),
  )
  assert.equal(
    resources.status,
    'proved',
    `mutated stride must remain legal: ${JSON.stringify(resources.witness)}`,
  )
  const counter = compare(mutated)
  assert.equal(counter.innTiming.status, 'needs-review')
  assert(counter.findings.some((event) => event.field === 'inn-authored-timing'))
  assert(
    counter.innTiming.errors.some((message) =>
      message.includes('e60: discontinuous actual walking frame'),
    ),
  )
  // Even the source-equal retained stride is wrong for the chosen taken-idle presentation.
  const movementMismatch = counter.findings.some(
    (event) => event.id === drawn.id && event.field === 'movement-frame',
  )
  assert.equal(movementMismatch, frame !== overlay.suspendedFrame)
  rejected.push({
    frame,
    movementMismatch,
    legalResource: resources.status,
    errors: counter.innTiming.errors,
  })
}
console.log(
  JSON.stringify({
    status: 'passed',
    scope: 'diagnostic on recorded raw; no current E2E acceptance',
    draw: drawn.order,
    idle: drawn.state.frame,
    certifiedOffscreenCommits: culled.evidence.length,
    rejected,
  }),
)
