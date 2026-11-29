import { MAP_INDEX_PATH, type ProjectMap, validateMapIndex } from '@type-pal/content'
import {
  fsaSource,
  loadAllAuthorScenes,
  loadCurrentProjectFrom,
  loadProjectMap,
  loadStampTemplates,
} from '@type-pal/reforge'
import type { EditorState } from '../edit-session.js'
import { assertProjectSaveValid } from '../project-diagnostics.js'
import { toEditorState } from '../project-io.js'
import { buildBlankProject } from '../seed.js'
import { deferred, memoryAuthorDirectory } from './author-save-fixture.js'

interface MapReferenceProject {
  state: EditorState
  mapIds: readonly string[]
  readMapAtPath: (path: string) => Promise<ProjectMap>
}

/** Opens an author project whose map index is ready while document bodies are still on disk. */
export async function openMapReferenceProject(extraMaps: number): Promise<MapReferenceProject> {
  const files = await buildBlankProject('map-reference-project')
  const index = validateMapIndex(files[MAP_INDEX_PATH])
  const startPath = index.maps.find(({ id }) => id === 'start')?.path
  if (!startPath) throw new Error('Seed project has no starting map')
  const sourceMap = files[startPath]
  for (let order = 1; order <= extraMaps; order++) {
    const id = `indexed-${order}`
    const path = `content/maps/${id}.json`
    files[path] = structuredClone(sourceMap)
    index.maps.push({ id, name: `索引地图 ${order}`, path })
  }
  files[MAP_INDEX_PATH] = index

  const disk = memoryAuthorDirectory(files)
  const project = await loadCurrentProjectFrom(fsaSource(disk.dir))
  const [scenes, stamps] = await Promise.all([
    loadAllAuthorScenes(project),
    loadStampTemplates(project),
  ])
  const state = toEditorState(project, scenes, {}, {}, stamps)
  assertProjectSaveValid(state)
  return {
    state,
    mapIds: state.mapIndex.maps.map(({ id }) => id),
    readMapAtPath: (path) => loadProjectMap(project.assetBase, path),
  }
}

/** Hold the real loader at entry, where tests can observe the scheduler's actual reads. */
export function holdMapReads(
  project: MapReferenceProject,
  failureFor?: (id: string) => string | Error | undefined,
) {
  const started: string[] = []
  const releaseById = new Map<string, ReturnType<typeof deferred>>()
  const startSignals = new Map<number, ReturnType<typeof deferred>>()
  let activeReads = 0
  let peakActiveReads = 0

  function gateFor(id: string) {
    const prior = releaseById.get(id)
    if (prior) return prior
    const gate = deferred()
    releaseById.set(id, gate)
    return gate
  }

  return {
    started,
    get peakActiveReads() {
      return peakActiveReads
    },
    async waitForReads(count: number) {
      if (started.length >= count) return
      const signal = startSignals.get(count) ?? deferred()
      startSignals.set(count, signal)
      await signal.promise
    },
    release(id: string) {
      gateFor(id).resolve()
    },
    async loadMap(id: string, path: string) {
      started.push(id)
      startSignals.get(started.length)?.resolve()
      startSignals.delete(started.length)
      const failure = failureFor?.(id)
      if (failure !== undefined) throw failure
      activeReads++
      peakActiveReads = Math.max(peakActiveReads, activeReads)
      try {
        await gateFor(id).promise
        return await project.readMapAtPath(path)
      } finally {
        activeReads--
      }
    },
  }
}
