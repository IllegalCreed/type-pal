import { act, type ComponentProps, useMemo, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { vi } from 'vitest'
import { installBrowserHardwarePorts } from '../../__tests__/bitmap-test-port.js'
import { createEditorAssetReader } from '../../core/editor-asset-reader.js'
import type { EditorHistoryCoordinator } from '../../core/editor-history-coordinator.js'
import { collectCurrentProjectReferenceIndex } from '../../core/project-reference-adapters.js'
import { ItemTab } from '../ItemTab.js'
import type { ItemAuthoringProject } from './item-authoring-project.js'

type StatusNotice = { kind: 'info' | 'error'; message: string } | undefined
type ItemTabProps = ComponentProps<typeof ItemTab>
type ItemWorkbenchView = Pick<
  ItemTabProps,
  'focusObjectId' | 'focusPrivateScript' | 'onOpenScript' | 'onOpenReference'
> & {
  referenceSnapshot?: Pick<ItemTabProps, 'referenceIndex' | 'referenceStatus'>
  getCurrentReferenceIndex?: ItemTabProps['getCurrentReferenceIndex']
}

function ItemWorkbench({
  project,
  notices,
  referenceSnapshot,
  getCurrentReferenceIndex,
  ...navigation
}: ItemWorkbenchView & { project: ItemAuthoringProject; notices: StatusNotice[] }) {
  const { session, scriptSession, source, history, assetBase } = project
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
      referenceIndex={
        referenceSnapshot
          ? referenceSnapshot.referenceIndex
          : collectCurrentProjectReferenceIndex(current, canonical)
      }
      referenceStatus={referenceSnapshot?.referenceStatus ?? 'current'}
      getCurrentReferenceIndex={
        getCurrentReferenceIndex ??
        ((state) => collectCurrentProjectReferenceIndex(state, scriptSession.getStateSnapshot()))
      }
      {...navigation}
      onStatusNotice={(notice) => notices.push(notice)}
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
    render: async (project: ItemAuthoringProject, view?: ItemWorkbenchView) => {
      if (project.history) coordinators.add(project.history)
      const notices: StatusNotice[] = []
      await act(async () =>
        root.render(
          <ItemWorkbench
            key={project.session.getState().manifest.id}
            project={project}
            notices={notices}
            {...view}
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
