import assert from 'node:assert/strict'
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gunzipSync, gzipSync } from 'node:zlib'
import { tsImport } from 'tsx/esm/api'
import { repoRoot, sha256 } from './browser-journey.mjs'

const archive = resolve(repoRoot, 'build/e2e/checkpoint-content')

let runtime
export async function openCheckpointProject() {
  runtime ??= tsImport('./reforge-checkpoint-runtime.mts', import.meta.url)
  const {
    loadAllScenes,
    loadCurrentProjectFrom,
    projectProgramDigest,
    verifyCheckpointSource,
    preflightCurrentSave,
    normalizeCurrentSave,
    buildEntityLifecycleReferenceIndex,
  } = await runtime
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
  const digest = await projectProgramDigest(project, scenes)
  await rememberScenes(archive, digest, scenes)
  await rememberLibrary(archive, project.sharedScripts)
  await rememberItems(archive, project.items)
  const references = buildEntityLifecycleReferenceIndex(scenes)
  async function normalize(payload) {
    const resolver = await preflightCurrentSave({ manifest: project.manifest, payload })
    return normalizeCurrentSave(payload, resolver, references)
  }
  return { project, scenes, digest, verifyCheckpointSource, normalize, projectProgramDigest }
}

// One compressed, immutable scene set per canonical program, shared by every
// segment. A cache hit alone conveys no authority to read a checkpoint.
export async function rememberScenes(directory, digest, scenes) {
  assert.match(digest, /^[0-9a-f]{64}$/u)
  await mkdir(directory, { recursive: true })
  const file = resolve(directory, `${digest}.json.gz`)
  const data = JSON.stringify(scenes)
  try {
    assert.equal(
      gunzipSync(await readFile(file)).toString() === data,
      true,
      'checkpoint cache corrupted',
    )
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    try {
      await writeFile(file, gzipSync(data), { flag: 'wx' })
    } catch (collision) {
      if (collision.code !== 'EEXIST') throw collision
      assert(gunzipSync(await readFile(file)).toString() === data, 'conflicting checkpoint cache')
    }
  }
}

// Scene sets share one immutable copy of each distinct library. Older
// checkpoints can use it only if the whole reconstructed program matches.
export async function rememberLibrary(directory, scripts) {
  return rememberScenes(resolve(directory, 'libraries'), sha256(JSON.stringify(scripts)), scripts)
}
export async function rememberItems(directory, items) {
  return rememberScenes(resolve(directory, 'items'), sha256(JSON.stringify(items)), items)
}
async function* previousCatalogues(root, current) {
  yield undefined
  const active = sha256(JSON.stringify(current))
  const names = await readdir(root).catch((error) => {
    if (error.code === 'ENOENT') return []
    throw error
  })
  for (const name of names) {
    if (!/^[0-9a-f]{64}\.json\.gz$/u.test(name)) continue
    const raw = gunzipSync(await readFile(resolve(root, name)))
    assert.equal(sha256(raw), name.slice(0, 64), 'checkpoint library damaged')
    if (name.slice(0, 64) !== active) yield JSON.parse(raw)
  }
}
async function sourceEvidence(directory, current, old, originals, origin) {
  const { project, projectProgramDigest } = current
  // Always try live definitions first. Both archives are content-addressed
  // and the complete old program must match a single saved continuation ID.
  for await (const items of previousCatalogues(resolve(directory, 'items'), project.items)) {
    for await (const sharedScripts of previousCatalogues(
      resolve(directory, 'libraries'),
      project.sharedScripts,
    )) {
      if ((await projectProgramDigest(project, old, sharedScripts, items)) !== origin) continue
      if (!items && !sharedScripts) return originals
      return { scenes: originals, ...(items && { items }), ...(sharedScripts && { sharedScripts }) }
    }
  }
  throw new Error('checkpoint archive or shared dependencies changed')
}
function continuations(payload) {
  const saved = []
  for (const [scene, entries] of Object.entries(payload.world.script?.behaviors?.entities ?? {}))
    for (const [entity, { auto }] of Object.entries(entries))
      if (auto?.cursor?.resume)
        saved.push({ scene, entity, source: 'world', digest: auto.cursor.resume.digest })
  for (const [scene, { automatic }] of Object.entries(payload.sceneRuntime))
    for (const [entity, { cursor }] of Object.entries(automatic))
      if (cursor.resume)
        saved.push({ scene, entity, source: 'sceneRuntime', digest: cursor.resume.digest })
  return saved
}
export function foreignContinuations(payload, expectedDigest) {
  return continuations(payload).filter(({ digest }) => digest !== expectedDigest)
}

export async function checkpointSource(input, current, directory = archive) {
  const { project, scenes, digest, verifyCheckpointSource } = current
  const payload = await current.normalize(input)
  const all = continuations(payload)
  const identities = new Set(all.map((c) => c.digest))
  if (!all.length || (identities.size === 1 && identities.has(digest))) return
  assert.equal(identities.size, 1, 'mixed checkpoint identities')
  const origin = all[0].digest
  assert.match(origin, /^[0-9a-f]{64}$/u)
  const data = await readFile(resolve(directory, `${origin}.json.gz`))
  const old = JSON.parse(gunzipSync(data))
  assert.deepEqual(
    old.map((s) => s.id),
    scenes.map((s) => s.id),
    'scene catalogue changed',
  )
  const originals = old.filter((s, i) => JSON.stringify(s) !== JSON.stringify(scenes[i]))
  const evidence = await sourceEvidence(directory, current, old, originals, origin)
  const { sharedScripts, items } = evidence
  const { preflight } = await verifyCheckpointSource(project, scenes, payload, evidence)
  const signal = new AbortController().signal
  for (const [id, saved] of Object.entries(payload.sceneRuntime)) {
    await preflight.validateAutomaticContinuations(payload.world, signal, saved.chaseClaims, id)
    await preflight.validateSceneRuntimeContinuations(payload.world, signal, id, saved)
  }
  return {
    originals,
    evidence,
    receipt: {
      origin,
      current: digest,
      scenes: originals.map((s) => s.id),
      ...(sharedScripts && {
        shared: Object.keys(sharedScripts).filter(
          (id) => JSON.stringify(project.sharedScripts[id]) !== JSON.stringify(sharedScripts[id]),
        ),
      }),
      ...(items && {
        items: Object.keys(items).filter(
          (id) => JSON.stringify(project.items[id]) !== JSON.stringify(items[id]),
        ),
      }),
      proofSha256: sha256(JSON.stringify(evidence)),
      continuations: all.filter((c) => c.source === 'world').length,
    },
  }
}
