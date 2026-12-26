import assert from 'node:assert/strict'
import test from 'node:test'
import { errandCausalObserverScript, installErrandObserver } from './errand-observer.mjs'
import { createEvidenceRecorder } from './evidence-recorder.mjs'
import {
  decodeLongEvidence,
  encodeLongEvidence,
  longEvidenceArtifact,
  readLongEvidenceArchive,
} from './long-evidence.mjs'
import { createScriptCausalObserver } from './script-causal-observer.mjs'
import { createSnapshotGraph } from './snapshot-graph.mjs'
import { completedWorldDraw } from './world-draw-test-fixture.mjs'

test('real long collector preserves pre-encoding causal facts, historical snapshots, progress and draw payloads', async () => {
  let poses = {}
  const host = { addEventListener() {} },
    expected = []
  const causal = new Function('globalThis', `return (${createScriptCausalObserver})`)(host)
  new Function(
    'globalThis',
    'causal',
    'recorder',
    'graph',
    `(${installErrandObserver})(causal, recorder, graph)`,
  )(
    host,
    (options) =>
      causal({
        ...options,
        append: (list, value, limit) => {
          const event = options.append(list, value, limit)
          if (event) {
            const { snapshotRefs: _, ...envelope } = event
            expected.push(
              JSON.parse(
                JSON.stringify({
                  ...envelope,
                  ...value,
                  ...(Object.hasOwn(value, 'poses') ? { poses } : {}),
                  order: event.order,
                  seq: event.seq,
                }),
              ),
            )
          }
          return event
        },
      }),
    new Function('globalThis', `return (${createEvidenceRecorder})`)(host),
    () => {
      const graph = createSnapshotGraph()
      // Keep an independent, uncompressed table of the ordered pre-pack commits.
      return {
        ...graph,
        commitPose(id, state, commitOrder) {
          poses[id] = { state: structuredClone(state), commitOrder }
          graph.commitPose(id, state, commitOrder)
        },
        resetPoses() {
          poses = {}
          graph.resetPoses()
        },
      }
    },
  )
  const world = { script: { ordered: { z: 1, a: 2 } }, party: [{ id: 'hero' }] },
    actor = { position: [3, 4, 0], facing: 'left', visible: true },
    state = {
      scene: 's004',
      control: true,
      actors: { e83: actor },
      persistent: { e83: { value: 1 } },
      hooks: {},
      money: 550,
    }
  host.__openingCauseSnapshot = () => {
    host.__errandPoint('observe:causal', state)
    host.__openingCauseWorld(world)
  }
  host.__errandPoint('commit:initial', state)
  const runner = {},
    signal = {}
  host.__openingCauseBinding(runner, {
    kind: 'entity-behavior',
    scene: 's004',
    entity: 'e83',
    channel: 'auto',
    behavior: 'default',
  })
  host.__openingCauseRun(runner, signal, { self: { scene: 's004', entity: 'e83' } })
  const resource = host.__e2eRecordSpriteFrame({ width: 1, height: 1, pixels: [7], opaque: [1] })
  for (const value of [1, 2, 1]) {
    world.script.ordered.a = value
    state.persistent.e83.value = value
    actor.position = [value, 4, 0]
    host.__errandPoint('commit:move', state)
    host.__openingCauseStep(runner, {
      command: { kind: 'leaf', command: { kind: 'wait', ms: 1 } },
      path: ['routine', value],
    })
    host.__openingCauseLeafCompleted(runner)
    host.__openingCauseRuntimeConsume(
      signal,
      null,
      {},
      {
        kind: 'command',
        entity: 'e83',
        durationMs: 0,
        remainingMs: 0,
      },
    )
    state.renderEvidence = {
      actors: {
        e83: { position: actor.position, facing: 'left', frame: value, frameResourceId: resource },
      },
    }
    host.__errandPoint('render:world', {
      ...state,
      renderEvidence: completedWorldDraw(state.renderEvidence),
    })
  }
  host.__openingCauseEnded(runner, { aborted: false, resolved: true })
  state.scene = 's005'
  host.__errandPoint('commit:scene-ready', state)
  const logical = JSON.parse(JSON.stringify(host.__readErrandEvidence())),
    wire = JSON.parse(JSON.stringify(host.__readErrandArchive())),
    decoded = decodeLongEvidence(structuredClone(wire))
  assert.deepEqual(decoded, logical)
  assert.deepEqual(decoded.causes, expected)
  assert(
    decoded.causes.some(
      (event) => event.kind === 'command' && event.phase === 'runtime-wait-consumed',
    ),
  )
  assert.equal(JSON.stringify(decoded.causes[0].world.script.ordered), '{"z":1,"a":2}')
  assert.equal(
    decoded.causes[0].world.script.ordered.a,
    2,
    'later in-place writes must not change old snapshots',
  )
  assert(decoded.events.some((e) => e.kind === 'scene' && e.sceneVisit === 2))
  assert.deepEqual(decoded.resources[0].pixels, [7])
  assert.deepEqual(
    encodeLongEvidence(decoded),
    wire,
    'physical re-export must not expand snapshots/progress',
  )
  assert.throws(() => {
    decoded.causes[0].world.party[0].id = 'mutated'
  }, TypeError)
  assert.throws(() => {
    decoded.causes[0].author.behavior = 'mutated'
  }, TypeError)
  const page = {
    evaluateHandle(fn, name) {
      const cut = new Function('window', 'name', `return (${fn})(name)`)(host, name)
      return { evaluate: (read, data) => read(cut, data), dispose() {} }
    },
  }
  assert.deepEqual(await readLongEvidenceArchive(page), logical)
  const archive = longEvidenceArtifact(decoded)
  assert.deepEqual(decodeLongEvidence(JSON.parse(archive.bytes)), logical)
  assert.throws(() => longEvidenceArtifact(decoded, archive.byteLength - 1), /byte budget/)
})

function installCollector() {
  const host = new EventTarget()
  new Function('globalThis', errandCausalObserverScript())(host)
  return host
}

test('long collector keeps state commits beyond the shared short-list ceiling', () => {
  const host = installCollector()
  for (let position = 0; position < 16_001; position++)
    host.__errandPoint('commit:move', {
      scene: 's004',
      control: true,
      money: 0,
      persistent: {},
      hooks: {},
      actors: { e83: { position: [position, 0, 0] } },
    })
  const trace = host.__readErrandEvidence()
  assert.equal(trace.overflow, false)
  assert.deepEqual(trace.errors, [])
  const commits = trace.events.filter((event) => event.kind === 'actor')
  assert.equal(commits.length, 16_001)
  assert.deepEqual(commits.at(-1).state.position, [16_000, 0, 0])
})

test('long recordings require a recognized format before expansion', () => {
  assert.throws(() => decodeLongEvidence({ evidenceFormat: 'unknown' }), /current snapshot format/)
})

test('collector preserves added and removed hook keys through a physical export', () => {
  const host = installCollector()
  const point = (hooks) =>
    host.__errandPoint('commit:scene-ready', {
      scene: 's004',
      actors: {},
      control: true,
      persistent: {},
      hooks,
      money: 0,
    })
  point({})
  point({ ['__proto__']: {}, constructor: 0 })
  point({ constructor: 1 })
  const read = decodeLongEvidence(JSON.parse(JSON.stringify(host.__readErrandArchive())))
  assert.deepEqual(read.errors, [])
  const steps = read.events.filter((event) => event.kind === 'progress')
  assert.deepEqual(
    steps.map((step) => step.state.hooks),
    [{}, { ['__proto__']: {}, constructor: 0 }, { constructor: 1 }],
  )
  assert.deepEqual(steps[2].before.hooks, { ['__proto__']: {}, constructor: 0 })
})

test('an observed entity without a matching draw or cull is not painted', () => {
  const host = installCollector()
  const actor = { position: [1, 2, 0], facing: 'up', visible: true }
  const pass = completedWorldDraw({ atMs: 8 })
  host.__e2eNpcViewportCulls = new WeakMap([[pass.actors, {}]])
  host.__errandPoint('render:world', {
    scene: 's004',
    control: false,
    actors: { constructor: actor },
    renderEvidence: pass,
  })
  const raw = host.__readErrandEvidence()
  assert.deepEqual(raw.errors, [])
  const row = raw.events.find(
    (event) => event.id === 'constructor' && event.kind === 'actor-render',
  )
  assert.equal(row.state.drawStatus, 'not-drawn')
  assert.equal(row.state.viewportCull, undefined)
  assert.deepEqual(raw.resources, [])
})

test('final actor projection retains an entity named __proto__', () => {
  const host = installCollector()
  const actor = { position: [1, 2, 0], facing: 'up', visible: true }
  host.__errandPoint('commit:scene-ready', {
    scene: 's004',
    control: true,
    actors: { ['__proto__']: actor },
  })
  assert.deepEqual(host.__readErrandStatus().final.actors, { ['__proto__']: actor })
})

test('a looping scene retains every commit and its actual predecessor without copying each pose', () => {
  const host = installCollector()
  const state = { position: [95, 49, 0], frame: 0, frameDebug: { action: 0, override: null } }
  const expected = []
  for (let tick = 0; tick < 80; tick++) {
    state.frameDebug.action = tick % 4
    state.frame = Math.floor(tick / 2) % 4
    expected.push(structuredClone(state))
    host.__errandPoint('commit:refreshRuntimeProjection', {
      scene: 's004',
      actors: { e83: state, e84: { ...state, frame: 3 } },
      tick,
    })
  }
  const wire = JSON.parse(JSON.stringify(host.__readErrandArchiveCut()))
  const rows = wire.events.filter(({ kind, id }) => kind === 'actor' && id === 'e83')
  const decoded = decodeLongEvidence(structuredClone(wire))
  assert.deepEqual(decoded.errors, [])
  assert.equal(decoded.overflow, false)
  const actual = decoded.events.filter(({ kind, id }) => kind === 'actor' && id === 'e83')
  assert.deepEqual(
    actual.map((row) => row.state),
    expected,
  )
  assert.deepEqual(
    actual.map((row) => row.before),
    [null, ...expected.slice(0, -1)],
  )
  assert.deepEqual(
    host.__readErrandWorldTail(rows.at(-3).order).events.filter((row) => row.id === 'e83'),
    actual.slice(-2),
  )
  assert.deepEqual(encodeLongEvidence(decoded), wire)
  assert.equal(rows.filter((row) => Object.hasOwn(row, 'state')).length, 8)
  const foreign = wire.events.find((row) => row.id === 'e84')
  for (const invalid of [foreign.seq, rows[8].seq, rows[9].seq, -1, '0']) {
    rows[8].stateSeq = invalid
    assert.throws(() => decodeLongEvidence(structuredClone(wire)), /actor state/)
  }
})
