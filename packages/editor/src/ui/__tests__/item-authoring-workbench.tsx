import { act, useMemo, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { vi } from 'vitest'
import { installBrowserHardwarePorts } from '../../__tests__/bitmap-test-port.js'
import { createEditorAssetReader } from '../../core/editor-asset-reader.js'
import type { EditorHistoryCoordinator } from '../../core/editor-history-coordinator.js'
import { collectCurrentProjectReferenceIndex } from '../../core/project-reference-adapters.js'
import { ItemTab } from '../ItemTab.js'
import type { ItemAuthoringProject } from './item-authoring-project.js'

type StatusNotice = { kind: 'info' | 'error'; message: string } | undefined

function ItemWorkbench(props: {
  project: ItemAuthoringProject
  notices: StatusNotice[]
  onOpenScript?: (id: string) => void
}) {
  const { session, scriptSession, source, history, assetBase } = props.project
  useSyncExternalStore(
    (callback) => session.subscribe(callback),
    () => session.getVersion(),
  )
  useSyncExternalStore(
    (callback) => scriptSession.subscribe(callback),
    () => scriptSession.getVersion(),
  )
  const current = session.getState()
  const canonical = scriptSession.getStateSnapshot()
  const reader = useMemo(
    () => createEditorAssetReader(source, () => session.getState()),
    [session, source],
  )
  return (
    <ItemTab
      items={current.items}
      actors={current.actors}
      skills={current.skills}
      poisons={current.poisons ?? []}
      locale={current.locale}
      session={session}
      assetCatalog={current.assetCatalog}
      assetReader={reader}
      assetBase={assetBase}
      battleSprites={current.battleSprites}
      battleFields={current.battleFields}
      script={{ state: canonical, session: scriptSession }}
      historyCoordinator={history}
      referenceIndex={collectCurrentProjectReferenceIndex(current, canonical)}
      referenceStatus="current"
      getCurrentReferenceIndex={(state) =>
        collectCurrentProjectReferenceIndex(state, scriptSession.getStateSnapshot())
      }
      onOpenScript={props.onOpenScript}
      onStatusNotice={(notice) => props.notices.push(notice)}
    />
  )
}

export function mountItemAuthoringWorkbench() {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  installBrowserHardwarePorts()
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const coordinators = new Set<EditorHistoryCoordinator>()
  return {
    host,
    render: async (
      project: ItemAuthoringProject,
      navigation?: Pick<Parameters<typeof ItemWorkbench>[0], 'onOpenScript'>,
    ) => {
      if (project.history) coordinators.add(project.history)
      const notices: StatusNotice[] = []
      await act(async () =>
        root.render(
          <ItemWorkbench
            key={project.session.getState().manifest.id}
            project={project}
            notices={notices}
            {...navigation}
          />,
        ),
      )
      return { notices }
    },
    unmount: async () => {
      try {
        await act(async () => root.unmount())
      } finally {
        try {
          for (const coordinator of coordinators) coordinator.dispose()
        } finally {
          host.remove()
          vi.restoreAllMocks()
          vi.unstubAllGlobals()
        }
      }
    },
  }
}
