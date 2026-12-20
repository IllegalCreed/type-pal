import { act, type ComponentProps, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { vi } from 'vitest'
import { installNodeFilePorts } from '../../__tests__/node-file-ports.js'
import { EditSession } from '../../core/edit-session.js'
import { createEditorAssetReader } from '../../core/editor-asset-reader.js'
import { collectCurrentProjectReferenceIndex } from '../../core/project-reference-adapters.js'
import { DataMode } from '../DataMode.js'
import type { LegalProject } from './authoring-project-fixture.js'

type DataModeProps = ComponentProps<typeof DataMode>

export function dataModeProps(project: LegalProject, session = new EditSession(project.state)) {
  const state = session.getState()
  const reader = createEditorAssetReader(project.source, () => session.getState())
  return {
    playIdentity: {
      projectId: state.manifest.id,
      workspaceId: '11111111-1111-4111-8111-111111111111',
      source: 'http',
    },
    sprites: state.sprites,
    battleSprites: state.battleSprites,
    skills: Object.fromEntries(state.skills.map((skill) => [skill.id, skill])),
    itemList: state.items,
    locale: state.locale,
    assetBase: project.assetBase,
    session,
    enemies: state.enemies ?? [],
    enemyTeams: state.enemyTeams ?? [],
    assetCatalog: state.assetCatalog,
    assetReader: reader,
    audioResolver: reader,
    tilesets: state.tilesets ?? [],
    stamps: state.stamps,
    mapIndex: state.mapIndex,
    sceneIndex: state.sceneIndex,
    battleFields: state.battleFields ?? [],
    poisons: state.poisons ?? [],
    ambiences: state.ambiences ?? [],
    shops: state.shops ?? [],
    skillList: state.skills,
    scenes: state.scenes,
    manifest: state.manifest,
    projectReferenceIndex: collectCurrentProjectReferenceIndex(state),
    projectReferenceStatus: 'current',
    getCurrentProjectReferenceIndex: collectCurrentProjectReferenceIndex,
    onOpenProjectReference: () => {},
    actors: state.actors,
    tabBar: <nav aria-label="测试导航" />,
  } satisfies Omit<DataModeProps, 'tab'>
}

export async function mountDataMode() {
  installNodeFilePorts()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  return {
    host,
    render: async (props: DataModeProps) => act(async () => root.render(<DataMode {...props} />)),
    renderSession: async (project: LegalProject, session: EditSession, route: DataModeRoute) =>
      act(async () =>
        root.render(<SessionDataMode project={project} session={session} route={route} />),
      ),
    unmount: async () => {
      try {
        await act(async () => root.unmount())
      } finally {
        host.remove()
        vi.unstubAllGlobals()
      }
    },
  }
}

type DataModeRoute = Pick<DataModeProps, 'tab' | 'focusObjectId'>

function SessionDataMode(props: {
  project: LegalProject
  session: EditSession
  route: DataModeRoute
}) {
  const { project, session, route } = props
  useSyncExternalStore(
    (callback) => session.subscribe(callback),
    () => session.getVersion(),
  )
  return <DataMode {...dataModeProps(project, session)} {...route} />
}
