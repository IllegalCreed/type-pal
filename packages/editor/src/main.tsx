/**
 * @type-pal/editor 入口。
 * dev(VITE_PROJECT_ID 注入)→ 自动载入该项目(开发便利);`?picker` 强制启动屏(测试用)，
 * `?ui_samples` 只在内存追加视觉评审数据，不改仓库项目。
 * 生产(无 env)→ ProjectPicker 启动屏:新建(克隆/空白)/ 打开本地 / 最近项目(P4)。
 */
import type { AuthorSceneDef } from '@type-pal/content'
import type { LoadedCurrentProject } from '@type-pal/reforge'
import {
  httpSource,
  loadAllAuthorScenes,
  loadCurrentProjectFrom,
  loadProjectMap,
  loadStampTemplates,
  withStableProjectRead,
} from '@type-pal/reforge'
import { StrictMode, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { type AuthorDiskBaseline, observeAuthorSource } from './core/author-disk-baseline.js'
import {
  assertBattleSimulatorPathAvailable,
  loadBattleSimulatorLibrary,
} from './core/battle-simulator-library.js'
import { EditSession } from './core/edit-session.js'
import { EditorHistoryCoordinator } from './core/editor-history-coordinator.js'
import type { Opened } from './core/open-actions.js'
import { toEditorState } from './core/project-io.js'
import { ScriptEditSession } from './core/script-editor.js'
import { projectEditorItemShells } from './core/script-editor-projection.js'
import {
  assertScriptPreviewPathAvailable,
  loadScriptPreviewLibrary,
} from './core/script-preview-library.js'
import { withUiReviewSamples } from './core/ui-review-samples.js'
import {
  assertSamePalDevelopmentProof,
  createLocalWorkspaceContext,
  createPalDevelopmentWorkspaceContext,
  createSandboxWorkspaceContext,
  type WorkspaceContext,
} from './core/workspace-context.js'
import { App } from './ui/App.js'
import { ProjectPicker } from './ui/ProjectPicker.js'
import './ui/design-system/index.css'
import './ui/editor.css'
import './ui/design-system/form-scope.css'

const PROJECT_ID = import.meta.env.VITE_PROJECT_ID
const SEARCH_PARAMS = new URLSearchParams(window.location.search)
const FORCE_PICKER = SEARCH_PARAMS.has('picker')
const UI_REVIEW_SAMPLES = import.meta.env.DEV && SEARCH_PARAMS.has('ui_samples')
const DEV_AUTO = !!PROJECT_ID && !FORCE_PICKER

interface Booted {
  session: EditSession
  history: EditorHistoryCoordinator
  project: LoadedCurrentProject
  script: {
    session: ScriptEditSession
  }
  dir?: FileSystemDirectoryHandle
  workspace: WorkspaceContext
  authorBaseline: AuthorDiskBaseline
  saveWarning?: string
}

function createEditorSessions(
  project: LoadedCurrentProject,
  scenes: AuthorSceneDef[],
  resources: Pick<Opened, 'stamps' | 'battleSimulator' | 'scriptPreview'>,
): Pick<Booted, 'session' | 'history' | 'script'> {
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

/** 开发模式仅在首次启动时加载默认项目，返回项目选择页时保留选择界面。 */
type Boot = Booted | { error: string } | 'loading' | 'picker'

function Root() {
  const [boot, setBoot] = useState<Boot>(DEV_AUTO ? 'loading' : 'picker')
  // Reopening the same workspace is still a new author session/baseline. This mount identity is
  // deliberately not the persisted workspace id used for navigation or player saves.
  const openedInstanceRef = useRef(0)

  useEffect(() => {
    if (!DEV_AUTO || !PROJECT_ID) return
    let alive = true
    const loadDevProject = async (): Promise<Booted> => {
      const observed = observeAuthorSource(httpSource(`projects/${PROJECT_ID}`))
      const source = observed.source
      return withStableProjectRead(source, async () => {
        const palProofBefore =
          !UI_REVIEW_SAMPLES && PROJECT_ID === 'pal'
            ? await createPalDevelopmentWorkspaceContext(source)
            : undefined
        const project = await loadCurrentProjectFrom(source)
        // Workspace mode is fixed before any ui_samples projection mutates author data. Normal PAL
        // dev freezes a trusted HTTP proof; ui_samples never receives that authority and is sandbox.
        const workspace = UI_REVIEW_SAMPLES
          ? createSandboxWorkspaceContext(project.manifest.id, 'ui-samples')
          : project.manifest.id === 'pal'
            ? await createPalDevelopmentWorkspaceContext(source, project.manifest).then((after) => {
                if (!palProofBefore) throw new Error('PAL 开发基线载入缺少启动前的可信快照证明')
                assertSamePalDevelopmentProof(palProofBefore, after)
                return after
              })
            : createLocalWorkspaceContext(project.manifest.id, 'local-directory')
        assertBattleSimulatorPathAvailable(project)
        assertScriptPreviewPathAvailable(project)
        const [scenes, stamps, battleSimulator, scriptPreview] = await Promise.all([
          loadAllAuthorScenes(project),
          loadStampTemplates(project),
          loadBattleSimulatorLibrary(source),
          loadScriptPreviewLibrary(source),
        ])
        const authorBaseline = await observed.finish(project)
        const reviewData = UI_REVIEW_SAMPLES
          ? withUiReviewSamples({
              scenes,
              sharedScripts: project.authorContent.sharedScripts,
              stamps,
              worldVariables: project.worldVariables,
              tilesetId: project.tilesets[0]?.id,
            })
          : {
              scenes,
              sharedScripts: project.authorContent.sharedScripts,
              stamps,
              worldVariables: project.worldVariables,
            }
        const reviewProject = UI_REVIEW_SAMPLES
          ? {
              ...project,
              authorContent: { ...project.authorContent, sharedScripts: reviewData.sharedScripts },
              worldVariables: reviewData.worldVariables,
            }
          : project
        return {
          ...createEditorSessions(reviewProject, reviewData.scenes, {
            stamps: reviewData.stamps,
            battleSimulator,
            scriptPreview,
          }),
          project: reviewProject,
          workspace,
          authorBaseline,
        }
      })
    }
    loadDevProject()
      .then((booted) => {
        if (!alive) return
        setBoot(booted)
      })
      .catch((e: unknown) => {
        if (alive) setBoot({ error: e instanceof Error ? e.message : String(e) })
      })
    return () => {
      alive = false
    }
  }, [])

  const onOpened = (opened: Opened): void => {
    openedInstanceRef.current += 1
    setBoot({
      ...createEditorSessions(opened.project, opened.scenes, opened),
      project: opened.project,
      dir: opened.dir,
      workspace: opened.workspace,
      authorBaseline: opened.authorBaseline,
      saveWarning: opened.recoveryWarning,
    })
  }

  if (boot === 'loading') return <div className="boot">载入项目…</div>
  if (boot === 'picker')
    return <ProjectPicker onOpened={onOpened} forceSandbox={UI_REVIEW_SAMPLES} />
  if ('error' in boot)
    return (
      <div className="boot">
        <div className="err">载入失败: {boot.error}</div>
        {/* 错误也不能是死胡同:回启动屏换条路(打开/克隆/新建) */}
        <button type="button" onClick={() => setBoot('picker')}>
          回启动屏
        </button>
      </div>
    )
  return (
    <App
      key={`${boot.workspace.workspaceId}:${openedInstanceRef.current}`}
      session={boot.session}
      history={boot.history}
      project={boot.project}
      script={boot.script}
      initialDir={boot.dir}
      initialSaveWarning={boot.saveWarning}
      workspace={boot.workspace}
      authorBaseline={boot.authorBaseline}
      forceSandbox={UI_REVIEW_SAMPLES}
      onOpened={onOpened}
      onBackToPicker={() => setBoot('picker')}
    />
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
