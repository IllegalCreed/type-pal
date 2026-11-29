/** Complete loader-built current project; mutations are applied only after this baseline passes. */
import { loadCurrentProjectFrom } from '@type-pal/reforge'
import { battleTrialProjectFiles, fixtureSource } from '../core/__tests__/battle-trial-project.js'
import { toEditorState } from '../core/project-io.js'
import type { ScriptEditorState } from '../core/script-editor.js'

import { loadFixtureProjectMaps } from './project-map-fixtures.js'

export async function referenceProject(configure?: (files: Record<string, unknown>) => void) {
  const files = await battleTrialProjectFiles()
  configure?.(files)
  const source = fixtureSource(files)
  const project = await loadCurrentProjectFrom(source)
  const maps = await loadFixtureProjectMaps(project)
  const state = toEditorState(project, [project.authorContent.entryScene], maps, {}, [])
  const canonical: ScriptEditorState = {
    scenes: [structuredClone(project.authorContent.entryScene)],
    items: structuredClone(project.authorContent.items),
    sharedScripts: structuredClone(project.authorContent.sharedScripts),
  }
  return { state, canonical, source, project }
}
