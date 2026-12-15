import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { tsImport } from 'tsx/esm/api'
import {
  foreignContinuations,
  readReleasedDiagnosticPair,
  resolveContinuousDiagnosticHandoff,
} from './continuous-diagnostic-handoff.mjs'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'

const engines = ['game', 'reforge']
const census = {
  document: 30,
  address: 'https://example.invalid/',
  errors: [],
  overflow: false,
  gameRestores: 0,
  restoreCommits: 0,
  saveCaptures: 0,
  saveCompletions: 0,
}
const facing = 'up'
const room = { scene: 's001', point: [89, 46], pixels: [688, 1080], sceneNumber: 2, facing }
const endpoints = {
  '005': { scene: 's004', point: [140, 31], pixels: [1744, 1368], sceneNumber: 5, facing: 'down' },
  '006': { scene: 's014', point: [74, 27], pixels: [752, 808], sceneNumber: 15, facing: 'down' },
}

function observation(engine, fragment) {
  const { scene, sceneNumber, pixels, point, facing } = endpoints[fragment] ?? room
  return engine === 'game'
    ? { scene: sceneNumber, position: pixels, facing }
    : { scene, position: [...point, 0], runtime: { facing } }
}

async function fixture(
  t,
  from,
  to,
  { badVerdict, badInput, badBridge, badVerdictFile, gameSave } = {},
) {
  const bridgesWorld = to === '015' || to === '018'
  const working = await mkdtemp(resolve(tmpdir(), 'pal-continuous-diagnostic-'))
  t.after(() => rm(working, { recursive: true, force: true }))
  const opened = {
    controller: { path: resolve(working, 'continuous-both.json') },
    batch: { comparisons: [], boundaries: [], barriers: { [from]: engines, [to]: engines } },
    runs: [],
  }
  for (const engine of engines) {
    const directory = resolve(working, engine)
    await mkdir(directory)
    opened.runs.push({
      browser: { path: resolve(directory, 'report.json'), value: {} },
      run: { value: { fragments: [] } },
    })
  }
  for (const [index, fragment] of [from, to].entries()) {
    const { scene, sceneNumber, point, facing } = endpoints[fragment] ?? room
    const recordings = []
    const inputs = {}
    for (const [side, engine] of engines.entries()) {
      const { run } = opened.runs[side]
      const directory = resolve(working, engine)
      const order = 41 + index
      const trace = await writeEvidenceArtifact(directory, `${fragment}-live-trace.json`, {
        order,
        ...census,
        gameRestores: [],
        restoreCommits: [],
        saveCaptures: [],
        saveCompletions: [],
      })
      const state = observation(engine, fragment)
      const { position } = state
      let endPosition = endpoints[fragment] ? [...point, 0] : position
      if (fragment === '017') endPosition = point
      if (fragment === '001' && engine === 'reforge')
        endPosition = { col: point[0], row: point[1], height: 0 }
      const report = {
        engine,
        fragment,
        profile: 'continuous',
        status: 'passed',
        route: { status: 'passed' },
        first: census,
        last: census,
        session: census,
        startedAt: index * 10,
        finishedAt: index * 10 + 1,
        state,
        startState: observation(engine, from),
        world:
          engine === 'game'
            ? (gameSave ?? {
                gs: { wNumScene: sceneNumber, party: { x: position[0], y: position[1], facing } },
              })
            : { position: { sceneId: scene, col: point[0], row: point[1], height: 0, facing } },
        endWorld: { scene, position: endPosition, facing, controlReturned: true },
        actions: [],
        contextTraces: [trace],
      }
      if (bridgesWorld && fragment === from) report.nativeWorldThrough = order
      const files = [trace]
      if (bridgesWorld && fragment === to) {
        const afterOrder = badBridge && engine === 'reforge' ? 40 : 41
        const bridge = await writeEvidenceArtifact(
          directory,
          `${fragment}-native-world-bridge.json`,
          {
            document: census.document,
            from,
            to,
            afterOrder,
            throughOrder: 47,
            events: [{ order: 42 }],
            worldRenders: [],
            causes: [],
            pages: [],
            inputs: [],
            heldDraws: [{ kind: 'actor-render', order: 40, throughOrder: 43 }],
          },
        )
        report.nativeWorldBridge = bridge
        files.push(bridge)
      }
      const receipt = await writeEvidenceArtifact(
        directory,
        `continuous-${fragment}-live.json`,
        report,
      )
      run.value.fragments.push({ fragment, receipt })
      inputs[engine] =
        fragment === to && badInput && engine === 'reforge'
          ? { ...receipt, sha256: '1'.repeat(64) }
          : receipt
      files.push(receipt)
      const absolute = files.map((ref) => ({ ...ref, path: resolve(directory, ref.path) }))
      if (fragment === to && badVerdictFile && engine === 'reforge') absolute.pop()
      recordings.push(absolute)
    }
    const boundary = { fragment, scene, position: point, facing }
    const verdict = await writeEvidenceArtifact(working, `${fragment}-comparison.json`, {
      fragment,
      status: fragment === to && badVerdict ? 'needs-review' : 'passed',
      boundary,
      findings: [],
      recordings,
    })
    opened.batch.comparisons.push({ fragment, status: 'passed', inputs, verdict })
    opened.batch.boundaries.push(boundary)
  }
  return opened
}

test('006 verifies both 005 originals even for a pair without a media pause or a world bridge', async (t) => {
  const opened = await fixture(t, '005', '006')
  const proof = await readReleasedDiagnosticPair(opened, '006')
  assert.deepEqual(
    proof.upstream?.pair.map(({ report }) => report.fragment),
    ['005', '005'],
  )
  assert.deepEqual(
    proof.pair.map(({ report }) => report.endWorld.position),
    [
      [74, 27, 0],
      [74, 27, 0],
    ],
  )
  opened.batch.comparisons[0].inputs.reforge = opened.batch.comparisons[0].inputs.game
  await assert.rejects(readReleasedDiagnosticPair(opened, '006'), /published stage differs/u)
})

test('restored diagnostics bind 015 and 018 to the recorded world cut of their own earlier segment', async (t) => {
  for (const [upstream, target] of [
    ['014', '015'],
    ['017', '018'],
  ]) {
    const proof = await readReleasedDiagnosticPair(await fixture(t, upstream, target), target)
    assert.deepEqual(
      proof.upstream.pair.map(({ report }) => report.fragment),
      [upstream, upstream],
    )
    assert.deepEqual(
      proof.pair.map(({ worldBridge }) => worldBridge.afterOrder),
      [41, 41],
    )
  }
})

test('a passed controller label cannot replace the verdict, both browser inputs or the earlier world cut', async (t) => {
  for (const [fault, expected] of [
    ['badVerdict', /recorded verdict did not release/u],
    ['badInput', /published stage differs/u],
    ['badBridge', /world handoff does not start/u],
    ['badVerdictFile', /verdict did not bind the actual reforge/u],
  ]) {
    const opened = await fixture(t, '017', '018', { [fault]: true })
    await assert.rejects(readReleasedDiagnosticPair(opened, '018'), expected)
  }
})

test('continuation compatibility considers both saved world owners and each scene runtime', () => {
  const digest = 'a'.repeat(64)
  const foreign = 'b'.repeat(64)
  const withResume = (digest) => ({ resume: { digest } })
  const payload = {
    world: {
      script: {
        behaviors: {
          entities: {
            s001: { e25: { auto: { cursor: withResume(digest) } } },
            s003: { e62: { auto: { cursor: withResume(foreign) } } },
          },
        },
      },
    },
    sceneRuntime: {
      s001: { automatic: { e25: { cursor: withResume(foreign) } } },
      s003: { automatic: { e62: { cursor: withResume(digest) } } },
    },
  }
  assert.deepEqual(foreignContinuations(payload, digest), [
    { scene: 's003', entity: 'e62', source: 'world', digest: foreign },
    { scene: 's001', entity: 'e25', source: 'sceneRuntime', digest: foreign },
  ])
})

test('a source hash change is disclosed after Game native parse instead of invalidating a save', async (t) => {
  const { createInitialGameState } = await tsImport(
    '../../packages/game/src/core/game-state.ts',
    import.meta.url,
  )
  const { serializeSave } = await tsImport(
    '../../packages/game/src/tools/save-io.ts',
    import.meta.url,
  )
  const gs = createInitialGameState({ x: 688, y: 1080, facing })
  gs.wNumScene = 2
  const gameSave = JSON.parse(serializeSave(gs))
  const opened = await fixture(t, '001', '002', { gameSave })
  const working = resolve(opened.controller.path, '..')
  const path = 'packages/game/src/tools/save-io.ts'
  const recorded = '0'.repeat(64)
  const engineReports = {}
  for (const [index, { browser, run }] of opened.runs.entries()) {
    const engine = engines[index]
    const directory = resolve(working, engine)
    await writeEvidenceArtifact(directory, 'report.json', {
      revision: '1'.repeat(40),
      errors: [],
      hashes: engine === 'game' ? { [path]: recorded } : {},
    })
    await writeEvidenceArtifact(directory, 'continuous-report.json', {
      ...run.value,
      engine,
      execution: 'fragment-drivers',
    })
    engineReports[engine] = browser.path
  }
  await writeEvidenceArtifact(working, 'continuous-both.json', {
    ...opened.batch,
    kind: 'continuous-story-replay',
    execution: 'fragment-drivers',
    terminal: '002',
    preflight: { released: true },
    engineReports,
  })
  const { result, payload } = await resolveContinuousDiagnosticHandoff(opened.controller.path, {
    engine: 'game',
    before: '002',
  })
  assert.deepEqual(payload, gameSave)
  assert.equal(result.status, 'ready')
  assert.equal(result.nativeReadbackRequired, true)
  assert.equal(result.sourceChanges.length, 1)
  assert.deepEqual(
    result.sourceChanges.map(({ path, recorded }) => ({ path, recorded })),
    [{ path, recorded }],
  )
})
