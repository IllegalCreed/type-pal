import type { AuthorSceneDef } from '@type-pal/content'
import { type LoadedCurrentProject, loadProjectMap } from '@type-pal/reforge'
import { EditSession } from './edit-session.js'
import { EditorHistoryCoordinator } from './editor-history-coordinator.js'
import type { OpenedProject } from './open-local.js'
import { toEditorState } from './project-io.js'
import { ScriptEditSession } from './script-editor.js'
import { projectEditorItemShells } from './script-editor-projection.js'

export interface EditorSessions {
  session: EditSession
  history: EditorHistoryCoordinator
  script: { session: ScriptEditSession }
}

/** Each open owns a new pair of sessions and one shared undo timeline, even for the same project. */
export function createEditorSessions(
  project: LoadedCurrentProject,
  scenes: AuthorSceneDef[],
  resources: Pick<OpenedProject, 'stamps' | 'battleSimulator' | 'scriptPreview'>,
): EditorSessions {
  const { stamps, battleSimulator, scriptPreview } = resources
  const session = new EditSession(
    {
      ...toEditorState(project, scenes, {}, {}, stamps, battleSimulator, scriptPreview),
      items: projectEditorItemShells(project),
    },
    { loadMap: (_mapId, path) => loadProjectMap(project.assetBase, path) },
  )
  const scriptSession = new ScriptEditSession({
    scenes,
    items: project.authorContent.items,
    sharedScripts: project.authorContent.sharedScripts,
  })
  return {
    session,
    history: new EditorHistoryCoordinator(session, scriptSession),
    script: { session: scriptSession },
  }
}
