import { act, useState, useSyncExternalStore } from 'react'
import type { Root } from 'react-dom/client'
import { EditSession } from '../../core/edit-session.js'
import { createEditorAssetReader, type EditorAssetReader } from '../../core/editor-asset-reader.js'
import { collectCurrentProjectReferenceIndex } from '../../core/project-reference-adapters.js'
import { EnemyTab } from '../EnemyTab.js'
import { type EnemyAuthoringSeed, loadEnemyAuthoringProject } from './enemy-authoring-project.js'

interface WorkbenchEvents {
  focus: Array<string | undefined>
  notices: Array<{ kind: 'info' | 'error'; message: string } | undefined>
  sounds: string[]
  teams: string[]
}

function EnemyAuthoringHarness(props: {
  session: EditSession
  reader: EditorAssetReader
  initialFocus?: string
  events: WorkbenchEvents
}) {
  const { session, reader, initialFocus, events } = props
  useSyncExternalStore(
    (callback) => session.subscribe(callback),
    () => session.getVersion(),
  )
  const [focus, setFocus] = useState(initialFocus)
  const state = session.getState()
  return (
    <EnemyTab
      enemies={state.enemies ?? []}
      enemyTeams={state.enemyTeams ?? []}
      skills={state.skills}
      items={state.items}
      locale={state.locale}
      session={session}
      assetCatalog={state.assetCatalog}
      assetReader={reader}
      battleSprites={state.battleSprites}
      referenceIndex={collectCurrentProjectReferenceIndex(state)}
      referenceStatus="current"
      getCurrentReferenceIndex={collectCurrentProjectReferenceIndex}
      focusObjectId={focus}
      onObjectFocus={(id) => {
        events.focus.push(id)
        setFocus(id)
      }}
      onStatusNotice={(notice) => events.notices.push(notice)}
      onOpenSound={(id) => events.sounds.push(id)}
      onOpenEnemyTeam={(id) => events.teams.push(id)}
    />
  )
}

export async function mountEnemyAuthoring(
  root: Root,
  seed: EnemyAuthoringSeed & { initialFocus?: string },
) {
  const project = await loadEnemyAuthoringProject(seed)
  const session = new EditSession(project.state)
  const reader = createEditorAssetReader(project.source, () => session.getState())
  const events: WorkbenchEvents = { focus: [], notices: [], sounds: [], teams: [] }
  await act(async () =>
    root.render(
      <EnemyAuthoringHarness
        key={seed.name}
        session={session}
        reader={reader}
        initialFocus={seed.initialFocus}
        events={events}
      />,
    ),
  )
  return { session, events }
}
