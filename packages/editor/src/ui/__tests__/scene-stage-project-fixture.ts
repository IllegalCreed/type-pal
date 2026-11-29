import { formatProjectMap, type MapIndexV1 } from '@type-pal/content'
import type { ProjectMap } from '@type-pal/reforge'
import { buildBlankProject } from '../../core/seed.js'
import { loadLegalUiProjectFiles } from './authoring-project-fixture.js'

/** An extra map file used by callers that supply the index without an in-memory map. */
export async function loadLegalProjectWithDiskMaps(
  name: string,
  extraDiskMaps: readonly { id: string; map: ProjectMap }[],
) {
  const files = await buildBlankProject(name)
  for (const { id, map } of extraDiskMaps) files[`content/maps/${id}.json`] = formatProjectMap(map)
  return loadLegalUiProjectFiles(files)
}

export function diskMapIndex(maps: MapIndexV1['maps']): MapIndexV1 {
  return { version: 1, maps }
}
