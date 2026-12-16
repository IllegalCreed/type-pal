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
import { actor } from './npc-transition-fixture.mjs'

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
  assert.equal(tracePartyContactEvents(trace).length, 1)
  assert.equal(tracePartyContactEvents(trace)[0].npc, 'e60')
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

test('state-first comparison catches facing change and preserves all findings', () => {
  const otherActors = ['e19', 'e62', 'e83', 'e84', 'e124', 'e127', 'party'].map((id) =>
    actor(1, id, [2, 2, 0], null, { frame: 0, sprite: 'npc' }),
  )
  const game = {
      errors: [],
      overflow: false,
      events: [
        ...otherActors,
        actor(1, 'e123', [1, 1, 0], null, { facing: 'left', frame: 0, sprite: 'npc' }),
        actor(
          2,
          'e123',
          [1, 1, 0],
          { position: [1, 1, 0], facing: 'left' },
          { facing: 'right', frame: 1, sprite: 'npc' },
        ),
        { kind: 'control', order: 3, state: false },
      ],
      pages: [{ page: { lines: ['张四'] } }],
    },
    reforge = {
      errors: [],
      overflow: false,
      events: [
        ...otherActors.map((event) => structuredClone(event)),
        actor(1, 'e123', [1, 1, 0], null, { facing: 'left', frame: 0, sprite: 'npc' }),
        { kind: 'control', order: 2, state: true },
      ],
      pages: [{ page: { lines: ['张四'] } }],
    }
  const scenes = {
    e19: 's001',
    e62: 's003',
    e83: 's004',
    e84: 's004',
    e123: 's005',
    e124: 's005',
    e127: 's005',
    party: 's005',
  }
  for (const trace of [game, reforge]) {
    for (const event of trace.events) if (event.kind === 'actor') event.scene = scenes[event.id]
    trace.events.push(
      ...trace.events
        .filter((event) => event.kind === 'actor' && event.id !== 'party')
        .map((event) => ({
          ...event,
          order: event.order + 0.25,
          kind: 'actor-render',
          source: 'render:world',
          state: { ...event.state, frameSource: 'drawn', drawStatus: 'drawn' },
        })),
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
  assert.equal(comparison.violations[0].field, 'facing')
  assert.equal(
    comparison.findings.some((finding) => finding.type === 'actor-field'),
    true,
  )
  assert.equal(
    comparison.findings.some((finding) => finding.type === 'control'),
    true,
  )
})

test('missing frame telemetry cannot silently pass', () => {
  const scenes = {
    e19: 's001',
    e62: 's003',
    e83: 's004',
    e84: 's004',
    e123: 's005',
    e124: 's005',
    e127: 's005',
    party: 's005',
  }
  const baseline = {
    errors: [],
    overflow: false,
    events: [
      ...['e19', 'e62', 'e83', 'e84', 'e124', 'e127', 'party'].map((id) =>
        actor(1, id, [10, 10, 0], null, { frame: 0, sprite: 'npc' }),
      ),
      actor(1, 'e123', [10, 10, 0], null, { frame: 0, sprite: 'npc' }),
      { kind: 'control', order: 2, state: true },
    ],
    pages: [{ page: { lines: ['测试'] } }],
  }
  const candidate = structuredClone(baseline)
  for (const trace of [baseline, candidate])
    for (const event of trace.events) if (event.kind === 'actor') event.scene = scenes[event.id]
  const candidateActor = candidate.events.find((event) => event.id === 'e123')
  candidateActor.state.facing = 'left'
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
