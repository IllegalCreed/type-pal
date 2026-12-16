import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import {
  compareNpcStateTraces,
  movementTransitions,
  readNpcTrace,
  tracePartyContactEvents,
} from './npc-transition-contract.mjs'
import { actor, drawnSample } from './npc-transition-fixture.mjs'

test('001 report reader retains scene-ready boundaries before classifying author movement', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'pal-opening-reader-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const reportPath = join(dir, 'report.json')
  const a = (order, position, before) => ({
    ...actor(order, 'e10', position, before),
    scene: 's001',
  })
  await writeFile(
    reportPath,
    JSON.stringify({
      fragment: '001',
      storyScope: { start: { afterOrder: -1 }, end: { afterOrder: 7 } },
      matrix: {
        errors: ['collector lost receipt'],
        overflow: true,
        actors: [
          { kind: 'scene', order: 0, scene: 's001', sceneVisit: 1 },
          a(1, [0, 0, 0], null),
          a(3, [60, -23, 0], { position: [0, 0, 0] }),
          a(6, [60, -22.625, 0], { position: [60, -23, 0] }),
        ],
        lifecycle: [
          { kind: 'scene-lifecycle', phase: 'ready', order: 4, scene: 's001', sceneVisit: 1 },
        ],
        renders: [],
        pages: [],
        worldRenders: [],
        controls: [{ kind: 'control', order: 7, scene: 's001', sceneVisit: 1, state: false }],
      },
    }),
  )
  const { trace } = await readNpcTrace(reportPath)
  assert.deepEqual(trace.errors, ['collector lost receipt'])
  assert.equal(trace.overflow, true)
  assert.deepEqual(
    compareNpcStateTraces(trace, trace, '001')
      .findings.filter((e) => e.field === 'collector-integrity')
      .map((e) => e.engine),
    ['game', 'reforge'],
  )
  assert.equal(trace.events.find((event) => event.kind === 'scene-lifecycle')?.order, 4)
  assert.deepEqual(
    movementTransitions(trace, 'e10').map(({ from, to }) => ({ from, to })),
    [{ from: [60, -23], to: [60, -22.625] }],
  )
  const baseline = trace.events.find((event) => event.kind === 'actor')
  assert.equal(baseline.before, null)
  assert.deepEqual(baseline.state.position, [60, -23, 0])
})

test('temporary disappearance is not equivalent to continuous visibility', () => {
  const make = (visibility) => ({
    events: visibility.map((visible, index) =>
      actor(index + 1, 'e56', [124, 45, 0], null, { visible, sprite: null }),
    ),
  })
  assert(
    compareNpcStateTraces(make([true, false, true]), make([true]), '002').findings.some(
      ({ id, field }) => id === 'e56' && field === 'visible',
    ),
  )
})

test('a trigger with explicitly no sprite has no frame contract but retains its state contract', () => {
  const make = (sprite) => ({
    events: [{ ...actor(1, 'e3', [0, 0, 0], null, { sprite }), scene: 's001' }],
  })
  const game = make(0),
    reforge = make(null)
  assert.deepEqual(
    compareNpcStateTraces(game, reforge, '001').findings.filter((e) => e.id === 'e3'),
    [],
  )
  reforge.events[0].state.visible = false
  assert(
    compareNpcStateTraces(game, reforge, '001').findings.some(
      (e) => e.id === 'e3' && e.field === 'visible',
    ),
  )
  reforge.events[0].state.sprite = 'sprite-55'
  assert(
    compareNpcStateTraces(game, reforge, '001').findings.some(
      (e) => e.id === 'e3' && e.type === 'evidence-gap',
    ),
  )
})

test('contact inference uses observed adjacency and dwell, not a command name', () => {
  const trace = {
    events: [
      actor(1, 'party', [126, 45, 0], null),
      actor(2, 'e60', [126.25, 45, 0], null),
      actor(30, 'party', [126, 46, 0], { position: [126, 45, 0] }),
    ],
  }

  const contacts = tracePartyContactEvents(trace)
  assert.deepEqual(
    contacts.map(({ npc, delta }) => [npc, delta]),
    [['e60', [0, 1]]],
  )
  const walking = {
    events: [
      actor(1, 'party', [126, 43, 0], null),
      structuredClone(trace.events[1]),
      actor(29, 'party', [126, 45, 0], { position: [126, 43, 0] }),
      trace.events.at(-1),
    ],
  }
  // The previous move was far enough from the NPC not to start a contact cluster.
  assert.deepEqual(tracePartyContactEvents(walking), [])
  trace.events[1].state.visible = false
  assert.deepEqual(tracePartyContactEvents(trace), [])
})

test('a contact cluster retains every repeated push, even inside the first dwell window', () => {
  const trace = {
    events: [
      actor(1, 'party', [126, 45, 0], null),
      actor(2, 'e60', [124.5, 45, 0], null),
      actor(30, 'party', [126, 46, 0], { position: [126, 45, 0] }),
      actor(31, 'e60', [125.5, 45, 0], { position: [124.5, 45, 0] }),
      actor(32, 'party', [125, 46, 0], { position: [126, 46, 0] }),
      actor(33, 'e61', [124.5, 45, 0], null),
      actor(34, 'party', [124, 46, 0], { position: [125, 46, 0] }),
    ],
  }
  assert.deepEqual(
    tracePartyContactEvents(trace).map(({ delta }) => delta),
    [
      [0, 1],
      [-1, 0],
      [-1, 0],
    ],
  )
})

// These snapshots intentionally omit the command and timing receipts. Preserve
// their independent gaps while testing aggregation of actor and control findings.
function errandTrace() {
  const events = [
    ['e19', 's001', 21],
    ['e62', 's003', 56],
    ['e83', 's004', 20],
    ['e84', 's004', 4],
    ['e123', 's005', 13],
    ['e124', 's005', 41],
    ['e127', 's005', 51],
    ['party', 's005', 1],
  ].map(([id, scene, sprite], index) => ({
    ...actor(2 * index + 1, id, [10, 10, 0], null, {
      frame: id === 'e123' ? 3 : 0,
      sprite,
      facing: id === 'e123' ? 'left' : 'down',
    }),
    scene,
  }))
  events.push({ kind: 'control', order: 19, state: true })
  return { errors: [], overflow: false, events, pages: [{ page: { lines: ['张四'] } }] }
}

test('state-first comparison catches facing change and preserves all findings', () => {
  const game = errandTrace()
  const reforge = errandTrace()
  const zhang = game.events.find((event) => event.id === 'e123')
  game.events.at(-1).state = false
  game.events.splice(-1, 0, {
    ...actor(17, 'e123', [10, 10, 0], structuredClone(zhang.state), {
      sprite: 13,
      facing: 'right',
      frame: 9,
    }),
    scene: 's005',
  })
  for (const trace of [game, reforge]) {
    trace.events = trace.events.flatMap((event) =>
      event.kind === 'actor' && event.id !== 'party' ? [event, drawnSample(event)] : [event],
    )
  }
  const comparison = compareNpcStateTraces(game, reforge, '005')
  assert.deepEqual(
    comparison.violations.map((finding) => finding.field ?? finding.type),
    [
      'facing',
      'rendered-pose',
      'control',
      'story-authored-presentation',
      'npc-authority-admission',
      'follow-camera',
      'follow-camera',
      'commandCoverage',
      'gameLineage',
      'reforgeLineage',
      'reforgeInvocations',
      'gameDialogue',
      'dialogueCorrespondence',
      'automatic-lifecycle',
      'required-story-executions',
    ],
  )

  assert.deepEqual(comparison.findings[0], {
    type: 'actor-field',
    field: 'facing',
    id: 'e123',
    game: ['left', 'right'],
    reforge: ['left'],
  })
  assert.deepEqual(
    comparison.findings.find((f) => f.type === 'control'),
    { type: 'control', game: [false], reforge: [true] },
  )
})

test('missing frame telemetry cannot silently pass', () => {
  const baseline = errandTrace()
  const candidate = errandTrace()
  const candidateActor = candidate.events.find((event) => event.id === 'e123')
  candidateActor.state.facing = 'down'
  delete candidateActor.state.frame
  const comparison = compareNpcStateTraces(baseline, candidate, '005')
  assert.deepEqual(
    comparison.findings.map(({ type, field, id }) => [type, field, id]),
    [
      ['evidence-gap', 'render-evidence-source', 'e19'],
      ['evidence-gap', 'render-evidence-source', 'e62'],
      ['evidence-gap', 'render-evidence-source', 'e83'],
      ['evidence-gap', 'render-evidence-source', 'e84'],
      ['actor-field', 'facing', 'e123'],
      ['evidence-gap', 'render-evidence-source', 'e123'],
      ['evidence-gap', 'render-evidence-source', 'e124'],
      ['evidence-gap', 'render-evidence-source', 'e127'],
      ['evidence-gap', 'story-authored-presentation', undefined],
      ['evidence-gap', 'npc-authority-admission', undefined],
      ['evidence-gap', 'follow-camera', undefined],
      ['evidence-gap', 'follow-camera', undefined],
      ['evidence-gap', 'commandCoverage', undefined],
      ['evidence-gap', 'gameLineage', undefined],
      ['evidence-gap', 'reforgeLineage', undefined],
      ['evidence-gap', 'reforgeInvocations', undefined],
      ['effect-conformance', 'gameDialogue', undefined],
      ['evidence-gap', 'dialogueCorrespondence', undefined],
      ['evidence-gap', 'automatic-lifecycle', undefined],
      ['evidence-gap', 'required-story-executions', undefined],
    ],
  )
  assert.deepEqual(comparison.violations, comparison.findings)
})
