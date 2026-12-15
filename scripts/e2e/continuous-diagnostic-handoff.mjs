import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { tsImport } from 'tsx/esm/api'
import { isDirectCommand } from '../direct-command.mjs'
import { repoRoot, sha256 } from './browser-journey.mjs'
import { continuousRunProgress } from './continuous-preflight-gate.mjs'
import {
  assertContinuousStoryBoundary,
  continuousEvidencePin,
  continuousStageInputs,
  openContinuousStoryEvidence,
  readContinuousStoryStage,
} from './continuous-story-evidence.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { hashRepositoryFiles } from './evidence-dependencies.mjs'

const engines = ['game', 'reforge']
const stages = Array.from({ length: 24 }, (_, index) => String(index + 1).padStart(3, '0'))
const bridgedPredecessors = { '015': '014', '018': '017' }

/** A passed label is insufficient without its native pair and immutable verdict. */
async function releasedStage(opened, fragment) {
  const { controller, batch, runs } = opened
  const check = batch.comparisons.find((row) => row.fragment === fragment)
  const expected = batch.boundaries.find((row) => row.fragment === fragment)
  assert.equal(check?.status, 'passed', 'fragment was not released by both engines')
  assert(expected, 'missing released chapter boundary')
  const inputs = continuousStageInputs(runs, batch, fragment)
  assert.deepEqual(
    Object.keys(check.inputs).sort(),
    engines,
    'comparison must bind both native inputs',
  )
  const verdict = await readEvidenceArtifact(dirname(controller.path), check.verdict)
  assert.equal(verdict.binding.status, 'verified', 'comparison verdict lacks bound bytes')
  assert.deepEqual(
    [verdict.value.fragment, verdict.value.status, verdict.value.boundary, verdict.value.findings],
    [fragment, 'passed', expected, []],
    'recorded verdict did not release this boundary',
  )
  return { inputs, verdict, expected }
}

export async function readReleasedDiagnosticPair(opened, fragment, binding) {
  const released = binding ?? (await releasedStage(opened, fragment))
  const { inputs, verdict, expected } = released
  // 006 resumes the frame parked by 005. Only 015 and 018 also require a native world cut.
  const needed = fragment === '006' ? '005' : bridgedPredecessors[fragment]
  const upstream = needed && (await readReleasedDiagnosticPair(opened, needed))
  const pair = await Promise.all(
    inputs.map((input, index) =>
      readContinuousStoryStage(input, fragment, engines[index], upstream?.pair[index]),
    ),
  )
  assertContinuousStoryBoundary(fragment, pair, expected)
  for (const [index, stage] of pair.entries()) {
    const recorded =
      verdict.value.recordings?.[index] ??
      Object.values(verdict.value.artifacts?.[engines[index]] ?? {}).flat()
    for (const pin of Object.values(stage.artifacts))
      assert(
        recorded.some(
          (file) =>
            file.path === pin.path &&
            file.sha256 === pin.sha256 &&
            file.byteLength === pin.byteLength,
        ),
        `verdict did not bind the actual ${engines[index]} ${fragment} original ${pin.path}`,
      )
    if (Object.values(bridgedPredecessors).includes(fragment))
      assert(
        Number.isSafeInteger(stage.raw.order) &&
          stage.report.nativeWorldThrough === stage.raw.order,
        'native predecessor does not identify its raw world cut',
      )
  }
  return { pair, upstream, ...released }
}

function reforgeSave(stage) {
  const { report, raw } = stage
  const checkpoint = report.diagnosticHandoff
  assert.equal(checkpoint.status, 'captured')
  assert.equal(
    checkpoint.document,
    report.last.document,
    'snapshot belongs to a different document',
  )
  assert(
    Number.isFinite(checkpoint.atMs) && checkpoint.atMs >= (raw.causes?.at(-1)?.atMs ?? 0),
    'snapshot preceded the recorded terminal evidence',
  )
  let { payload } = checkpoint
  if (checkpoint.sceneRuntimeRef !== undefined) {
    assert.equal(checkpoint.sceneRuntimeRef, 'world.sceneRuntime')
    assert(!Object.hasOwn(payload, 'sceneRuntime'), 'conflicting captured scene runtime')
    payload = { ...payload, sceneRuntime: report.world.sceneRuntime }
  }
  const { sceneId, pos, facing } = payload.position
  assert.deepEqual(
    { sceneId, ...pos, facing },
    report.world.position,
    'snapshot did not capture the released endpoint',
  )
  return payload
}

async function nativeSourceChanges(input, engine) {
  const relevant =
    engine === 'game'
      ? /^(packages\/(game|shared)\/|data\/extracted\/)/u
      : /^(packages\/(reforge|content)\/|projects\/pal\/(manifest\.json|content\/))/u
  const paths = Object.keys(input.hashes).filter((path) => relevant.test(path))
  const changes = await Promise.all(
    paths.map(async (path) => {
      let current
      try {
        current = (await hashRepositoryFiles(repoRoot, [path]))[path]
      } catch (error) {
        if (error.code !== 'ENOENT') throw error
        current = null
      }
      return current === input.hashes[path] ? null : { path, recorded: input.hashes[path], current }
    }),
  )
  return changes.filter(Boolean)
}

async function currentReforgeProjectDigest() {
  const { loadAllScenes, loadCurrentProjectFrom } = await tsImport(
    '../../packages/reforge/src/project-loader.ts',
    import.meta.url,
  )
  const read = (path) =>
    readFile(resolve(repoRoot, 'projects/pal', path)).catch((error) => {
      if (error.code === 'ENOENT') throw new DOMException(path, 'NotFoundError')
      throw error
    })
  const project = await loadCurrentProjectFrom({
    readText: async (path) => (await read(path)).toString(),
    readJson: async (path) => JSON.parse(await read(path)),
    readBytes: async (path) => {
      const bytes = await read(path)
      return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)
    },
    urlFor: async (path) => pathToFileURL(resolve(repoRoot, 'projects/pal', path)).href,
  })
  const scenes = await loadAllScenes(project)
  return sha256(
    JSON.stringify({
      manifest: project.manifest,
      items: project.items,
      sharedScripts: project.sharedScripts,
      scenes,
    }),
  )
}

export function foreignContinuations(payload, expectedDigest) {
  const saved = []
  for (const [scene, entries] of Object.entries(payload.world.script?.behaviors?.entities ?? {}))
    for (const [entity, { auto }] of Object.entries(entries))
      if (auto?.cursor?.resume)
        saved.push({ scene, entity, source: 'world', digest: auto.cursor.resume.digest })
  for (const [scene, { automatic }] of Object.entries(payload.sceneRuntime))
    for (const [entity, { cursor }] of Object.entries(automatic))
      if (cursor.resume)
        saved.push({ scene, entity, source: 'sceneRuntime', digest: cursor.resume.digest })
  return saved.filter(({ digest }) => digest !== expectedDigest)
}

function nativeReferences({ pair, upstream, verdict }) {
  return {
    verdict: continuousEvidencePin(verdict),
    ...Object.fromEntries(
      pair.map(({ artifacts, report }, index) => [
        engines[index],
        {
          ...artifacts,
          ...(report.nativeWorldThrough !== undefined && {
            throughOrder: report.nativeWorldThrough,
          }),
        },
      ]),
    ),
    ...(upstream && { upstream: nativeReferences(upstream) }),
  }
}

/** Return a restore candidate and exact local plan. A restored document carries no chapter credit. */
export async function resolveContinuousDiagnosticHandoff(controllerPath, { engine, before }) {
  const index = engines.indexOf(engine)
  const target = stages.indexOf(before)
  assert(index >= 0 && target > 0, 'expected --engine game|reforge and --before 002–024')
  const opened = await openContinuousStoryEvidence(controllerPath)
  const { batch } = opened
  const length = stages.indexOf(batch.terminal) + 1
  assert(length > 0 && batch.preflight?.released, 'not a released chapter controller')
  assert(
    Array.isArray(batch.comparisons) && Array.isArray(batch.boundaries),
    'controller has no bound comparison history',
  )
  const progress = continuousRunProgress(stages.slice(0, length), batch)
  const skipped = []
  let canonicalDigest
  for (let i = Math.min(target, progress.passed) - 1; i >= 0; i--) {
    const fragment = stages[i]
    const binding = await releasedStage(opened, fragment)
    const input = binding.inputs[index]
    if (engine === 'reforge') {
      const recorded = await readEvidenceArtifact(input.directory, input.receipt)
      assert.equal(recorded.binding.status, 'verified', 'chapter stage receipt lacks bound bytes')
      if (recorded.value.diagnosticHandoff?.status !== 'captured') {
        skipped.push({
          fragment,
          reason: recorded.value.diagnosticHandoff?.status ?? 'missing-native-snapshot',
        })
        continue
      }
    }
    const released = await readReleasedDiagnosticPair(opened, fragment, binding)
    const stage = released.pair[index]
    const codec =
      engine === 'game'
        ? await tsImport('../../packages/game/src/tools/save-io.ts', import.meta.url)
        : await tsImport('../../packages/reforge/src/save/current-structure.ts', import.meta.url)
    let payload
    try {
      if (engine === 'game') {
        payload = stage.report.world
        const bytes = JSON.stringify(payload)
        assert.equal(
          codec.serializeSave(codec.parseImportedSave(bytes)),
          bytes,
          'recorded Game save failed the product import check',
        )
      } else {
        payload = reforgeSave(stage)
        codec.assertCurrentSaveStructure(payload)
      }
    } catch (error) {
      skipped.push({
        fragment,
        reason: 'native-snapshot-unusable',
        detail: error.message,
        originals: nativeReferences(released),
      })
      continue
    }
    if (engine === 'reforge') {
      canonicalDigest ??= await currentReforgeProjectDigest()
      const foreign = foreignContinuations(payload, canonicalDigest)
      if (foreign.length) {
        skipped.push({
          fragment,
          reason: 'native-continuation-digest-mismatch',
          canonicalDigest,
          continuations: foreign,
          originals: nativeReferences(released),
        })
        continue
      }
    }
    return {
      result: {
        scope: 'local-diagnostic',
        status: 'ready',
        controller: continuousEvidencePin(opened.controller),
        engine,
        target: before,
        predecessor: fragment,
        localSegments: stages.slice(i + 1, target + 1),
        nativeWorldUpstream: bridgedPredecessors[before] ?? null,
        nativeReadbackRequired: true,
        ...(canonicalDigest && { canonicalDigest }),
        liveOriginals: nativeReferences(released),
        sourceChanges: await nativeSourceChanges(input, engine),
        skipped,
      },
      payload,
    }
  }
  return {
    result: {
      scope: 'local-diagnostic',
      status: 'unavailable',
      engine,
      target: before,
      controller: continuousEvidencePin(opened.controller),
      skipped,
    },
  }
}

if (isDirectCommand(import.meta.url)) {
  const { values } = parseArgs({
    options: {
      controller: { type: 'string' },
      engine: { type: 'string' },
      before: { type: 'string' },
      out: { type: 'string' },
    },
  })
  assert(values.controller, 'expected --controller <continuous-both.json>')
  const { result, payload } = await resolveContinuousDiagnosticHandoff(values.controller, values)
  if (payload) {
    const bytes = JSON.stringify(payload)
    result.checkpointSha256 = sha256(bytes)
    if (values.out) {
      await writeFile(values.out, bytes, { flag: 'wx' })
      result.checkpoint = resolve(values.out)
    }
  }
  console.log(JSON.stringify(result, null, 2))
  if (!payload) process.exitCode = 1
}
