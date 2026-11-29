import { formatProjectMap, MAP_INDEX_PATH, validateMapIndex } from '@type-pal/content'
import type { ProjectMap } from '@type-pal/reforge'
import { buildBlankProject } from '../../core/seed.js'
import { loadLegalUiProjectFiles } from './authoring-project-fixture.js'

/** Register disk maps before loading, so a fallback sees the same index as the editor. */
export async function loadLegalProjectWithDiskMaps(
  name: string,
  extraDiskMaps: readonly { id: string; map: ProjectMap }[],
) {
  const files = await buildBlankProject(name)
  const index = validateMapIndex(files[MAP_INDEX_PATH])
  for (const { id, map } of extraDiskMaps) {
    const path = `content/maps/${id}.json`
    index.maps.push({ id, name: id, path })
    files[path] = formatProjectMap(map)
  }
  files[MAP_INDEX_PATH] = index
  return loadLegalUiProjectFiles(files)
}
