import type { AuthorStagesFlow } from '@type-pal/content'
import { useEffect, useRef, useState } from 'react'
import type { ScriptEditorCommand } from '../core/script-editor.js'
import { registeredValue } from '../core/script-editor-state.js'
import type { ScriptPreviewDetailsRequest, ScriptSchemeDetailsDraft } from './ScriptEditor.js'

/** A remembered ID may belong to the previous scene or entity. Both the
 * inspector and preview fall back to the first displayed scheme. */
export function selectScriptScheme<T extends { order: number }>(
  registry: Readonly<Record<string, T>> | undefined,
  requestedId: string | undefined,
) {
  const entries = Object.entries(registry ?? {}).sort(
    ([leftId, left], [rightId, right]) => left.order - right.order || leftId.localeCompare(rightId),
  )
  const selectedId =
    requestedId && registeredValue(registry, requestedId) ? requestedId : (entries[0]?.[0] ?? '')
  return { entries, selectedId, selected: registeredValue(registry, selectedId) }
}

export function emptyScriptScheme(label: string): {
  label: string
  order: number
  flow: AuthorStagesFlow
} {
  return {
    label,
    order: 0,
    flow: { kind: 'stages', initial: 'start', stages: [{ id: 'start', body: [] }] },
  }
}

interface InspectorActions {
  onDispatch(command: ScriptEditorCommand): void
  onError?(message: string): void
  detailsRequest?: ScriptPreviewDetailsRequest
}

/** Each return from the initial-state library restores a draft only once.
 * Manually opening the same scheme starts from the current saved values. */
export function useSchemeInspector({ onDispatch, onError, detailsRequest }: InspectorActions) {
  const [details, setDetails] = useState<{ id: string; draft?: ScriptSchemeDetailsDraft }>()
  const appliedRevision = useRef<number | undefined>(undefined)
  useEffect(() => {
    if (detailsRequest?.kind !== 'scheme' || appliedRevision.current === detailsRequest.revision)
      return
    appliedRevision.current = detailsRequest.revision
    setDetails({ id: detailsRequest.schemeId, draft: detailsRequest.draft })
  }, [detailsRequest])

  function dispatch(command: ScriptEditorCommand) {
    try {
      onDispatch(command)
      return true
    } catch (error) {
      onError?.(error instanceof Error ? error.message : String(error))
      return false
    }
  }

  return {
    details,
    openDetails: (id: string) => setDetails({ id }),
    closeDetails: () => setDetails(undefined),
    dispatch,
  }
}
