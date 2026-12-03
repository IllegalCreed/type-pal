import type { EditSession } from '../core/edit-session.js'
import {
  type EditorDerivedStore,
  editorDerivedDisplayData,
  effectiveEditorDerivedStatus,
} from '../core/editor-derived-store.js'
import type { ScriptEditSession } from '../core/script-editor.js'
import { DsButton } from './design-system/index.js'
import {
  useEditorDerivedSelector,
  useEditSessionSelector,
  useScriptEditSessionSelector,
} from './session-selector.js'
import type { ProjectOperationNotice } from './use-editor-project-session.js'

export function EditorDiagnosticsBar(props: {
  session: EditSession
  scriptSession: ScriptEditSession
  derivedStore: EditorDerivedStore
  activePageLabel: string
  workspaceLabel: string
  workspaceNotice?: { kind: 'info' | 'error'; message: string }
  projectNotice?: ProjectOperationNotice
  busy?: boolean
}) {
  const { session, scriptSession, derivedStore } = props
  const mainDirty = useEditSessionSelector(session, (snapshot) => snapshot.dirty)
  const scriptDirty = useScriptEditSessionSelector(scriptSession, (snapshot) => snapshot.dirty)
  const derivedSnapshot = useEditorDerivedSelector(derivedStore, (snapshot) => snapshot)
  const derivedData = editorDerivedDisplayData(derivedSnapshot)
  const derivedStatus = effectiveEditorDerivedStatus(derivedSnapshot, {
    mainHistoryVersion: session.getHistoryVersion(),
    scriptHistoryVersion: scriptSession.getHistoryVersion(),
  })
  const statusIssues = derivedData?.statusIssues ?? []
  const notice = props.projectNotice
  const failed = notice?.kind === 'error'
  const workspaceStatus = `${props.workspaceLabel} · ${mainDirty || scriptDirty ? '未保存改动' : '已保存'}`

  return (
    <div className="valbar" inert={props.busy ? true : undefined}>
      {derivedStatus === 'current' ? (
        statusIssues.length > 0 ? (
          <>
            <span className="pill warn">⚠ {statusIssues.length} 项待处理</span>
            <span className="msg">
              {statusIssues
                .slice(0, 2)
                .map((issue) => issue.message)
                .join(' · ')}
            </span>
          </>
        ) : (
          <span className="pill is-success">✓ 引用与项目诊断无问题</span>
        )
      ) : derivedStatus === 'failed' ? (
        <>
          <span className="pill warn">⚠ 诊断失败</span>
          <span className="msg">
            {derivedSnapshot.status === 'failed' ? derivedSnapshot.message : '派生诊断失败'}
            {derivedData ? ` · 保留上一版 ${derivedData.statusIssues.length} 项结果` : ''}
          </span>
          <DsButton size="compact" variant="quiet" onClick={() => derivedStore.retry()}>
            重试
          </DsButton>
        </>
      ) : derivedStatus === 'stale' ? (
        <>
          <span className="pill warn">⟳ 正在重新检查</span>
          <span className="msg">上一版 {derivedData?.statusIssues.length ?? 0} 项结果仅供查看</span>
        </>
      ) : (
        <>
          <span className="pill">⟳ 检查中</span>
          <span className="msg">正在建立当前项目诊断快照…</span>
        </>
      )}
      {props.workspaceNotice ? (
        <span className="valbar-status" role="status" aria-live="polite">
          <span className={`pill${props.workspaceNotice.kind === 'error' ? ' warn' : ''}`}>
            {props.workspaceNotice.kind === 'error' ? '⚠' : 'ⓘ'} {props.activePageLabel}
          </span>
          <span className="msg">{props.workspaceNotice.message}</span>
        </span>
      ) : null}
      <span className="spacer" />
      <span
        role={notice ? (failed ? 'alert' : 'status') : undefined}
        style={{
          color: failed ? 'var(--err)' : 'var(--faint)',
          fontSize: 11,
        }}
      >
        {failed ? `${notice.title}: ${notice.message}` : (notice?.message ?? workspaceStatus)}
      </span>
    </div>
  )
}
