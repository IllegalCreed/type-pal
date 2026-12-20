import {
  type FileSource,
  fsaSource,
  loadAllAuthorScenes,
  loadCurrentProjectFrom,
} from '@type-pal/reforge'
import { loadFixtureProjectMaps } from '../../__tests__/project-map-fixtures.js'
import { memoryAuthorDirectory } from '../../core/__tests__/author-save-fixture.js'
import type { EditorState } from '../../core/edit-session.js'
import { assertProjectSaveValid } from '../../core/project-diagnostics.js'
import { toEditorState } from '../../core/project-io.js'
import { buildBlankProject } from '../../core/seed.js'

export interface LegalProject {
  source: FileSource
  state: EditorState
  /** 正式 AssetBase（source + assetResolver），供组件真实资产准备边界使用。 */
  assetBase: import('@type-pal/reforge').AssetBase
}

export interface MemoryProject extends LegalProject {
  disk: ReturnType<typeof memoryAuthorDirectory>
}

/** Read all maps and scenes and run the save preflight. jsdom callers supply Node file ports. */
export async function loadLegalUiProject(name: string): Promise<MemoryProject> {
  return loadLegalUiProjectFiles(await buildBlankProject(name))
}

/** Read a test-specific author project through the same loader and save preflight. */
export async function loadLegalUiProjectFiles(
  files: Record<string, unknown>,
): Promise<MemoryProject> {
  const disk = memoryAuthorDirectory(files)
  const source = fsaSource(disk.dir)
  const project = await loadCurrentProjectFrom(source)
  const scenes = await loadAllAuthorScenes(project)
  const maps = await loadFixtureProjectMaps(project)
  const state = toEditorState(project, scenes, maps, {}, [])
  assertProjectSaveValid(state)
  return { disk, source, state, assetBase: project.assetBase }
}
