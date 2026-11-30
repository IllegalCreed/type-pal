import type { EditorState } from '../edit-session.js'
import type { EditorDerivedReply, EditorDerivedRequest } from '../editor-derived-contract.js'
import { createEditorDerivedWorkerRuntime } from '../editor-derived-core.js'
import type { EditorDerivedWorkerPort } from '../editor-derived-store.js'
import { editorDiagnosticState } from '../editor-derived-store.js'
import type { ScriptEditorState } from '../script-editor.js'

export class ManualWorker implements EditorDerivedWorkerPort {
  onmessage: ((event: { data: EditorDerivedReply }) => void) | null = null
  onerror: ((event: { message?: string }) => void) | null = null
  onmessageerror: ((event: { data?: unknown }) => void) | null = null
  readonly requests: EditorDerivedRequest[] = []
  terminated = false

  postMessage(message: EditorDerivedRequest): void {
    this.requests.push(structuredClone(message))
  }

  terminate(): void {
    this.terminated = true
  }

  reply(reply: EditorDerivedReply): void {
    this.onmessage?.({ data: structuredClone(reply) })
  }
}

export function coldWorkerData(state: EditorState, canonical: ScriptEditorState) {
  const reply = createEditorDerivedWorkerRuntime().handle({
    kind: 'init',
    epoch: 1,
    jobId: 1,
    revision: { mainHistoryVersion: 0, scriptHistoryVersion: 0 },
    input: { state: editorDiagnosticState(state), canonical },
  })
  if (reply.kind !== 'ready') throw new Error(reply.message)
  return reply.data
}

export async function flushRefresh(): Promise<void> {
  await Promise.resolve()
}
